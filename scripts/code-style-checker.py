import ast
import os
import py_compile
import re
import subprocess
from pathlib import Path

UI_JS_PATH = os.path.join("public", "assets", "js", "ui-config.js")
STD_PY_FUNC_EXCEPTIONS = {
    "main", "do_GET", "do_POST", "do_PUT", "do_DELETE",
    "do_HEAD", "do_OPTIONS", "log_message", "translate_path",
}
GENERATED_CODE_FILES = {"public/assets/js/ui-config.js"}

def ExtractAssignedNames(target_node):
    if isinstance(target_node, ast.Name):
        return [target_node.id]
    if isinstance(target_node, (ast.Tuple, ast.List)):
        names = []
        for elem in target_node.elts:
            names.extend(ExtractAssignedNames(elem))
        return names
    return []

def IsMainGuard(stmt):
    return (
        isinstance(stmt, ast.If)
        and isinstance(stmt.test, ast.Compare)
        and isinstance(stmt.test.left, ast.Name)
        and stmt.test.left.id == '__name__'
        and len(stmt.test.comparators) == 1
        and isinstance(stmt.test.comparators[0], ast.Constant)
        and stmt.test.comparators[0].value == '__main__'
    )

def IterDirectScopeStatements(body_nodes, skip_main=False):
    for stmt in body_nodes:
        if skip_main and IsMainGuard(stmt):
            continue
        yield stmt
        if isinstance(stmt, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            continue
        for child in ast.iter_child_nodes(stmt):
            if isinstance(child, ast.stmt):
                yield from IterDirectScopeStatements([child], skip_main=skip_main)

def StripKeepNewlines(match_obj):
    return re.sub(r"[^\n]", " ", match_obj.group(0))

def LineOfOffset(text, offset):
    return text.count("\n", 0, offset) + 1

def CheckIndent4(rel, text, ext, errors, js_strip_rx):
    skip_lines = set()
    if ext == ".py":
        tree = ast.parse(text)
        for node in ast.walk(tree):
            if isinstance(node, ast.Constant) and isinstance(node.value, str) and node.end_lineno and node.end_lineno > node.lineno:
                skip_lines.update(range(node.lineno + 1, node.end_lineno + 1))
    else:
        cleaned = js_strip_rx.sub(StripKeepNewlines, text)
        for idx, (orig, cl) in enumerate(zip(text.splitlines(), cleaned.splitlines()), 1):
            if orig.strip() and not cl.strip():
                skip_lines.add(idx)
    paren_depth = 0
    for idx, line in enumerate(text.splitlines(), 1):
        stripped = line.lstrip(" ")
        if idx not in skip_lines and stripped and paren_depth == 0:
            if not (ext == ".py" and stripped.startswith("#")) and not (ext == ".js" and stripped.startswith("//")):
                lead = len(line) - len(stripped)
                if lead % 4 != 0:
                    errors.append(f"INDENT_NOT_4 | {rel}:{idx} | spaces={lead}")
        paren_depth = max(0, paren_depth + line.count("(") + line.count("[") + line.count("{") - line.count(")") - line.count("]") - line.count("}"))

def CheckStagedDocsSync():
    res = subprocess.run(["git", "diff", "--cached", "--name-only", "--diff-filter=ACMD"], capture_output=True, text=True, check=False)
    staged = [ln.strip() for ln in res.stdout.splitlines() if ln.strip()]
    code_changed = [p for p in staged if re.match(r"^(public/assets/|public/.*\.html$|scripts/|\.githooks/)", p)]
    docs_changed = [p for p in staged if p in {"README.md", "docs/architecture-and-rules.md"}]
    if code_changed and not {"README.md", "docs/architecture-and-rules.md"}.issubset(set(docs_changed)):
        return ["DOCS_SYNC | git:staged | modifica a codice/UI senza README.md e docs/architecture-and-rules.md in stage"]
    return []

def CheckCodeStyleAndNaming(report_only=False):
    js_strip = re.compile(r"//[^\n]*|/\*[\s\S]*?\*/|`(?:\\.|[^`\\])*`|\"(?:\\.|[^\"\\])*\"|'(?:\\.|[^'\\])*'")
    kebab_rx = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+)+$")
    skip_dirs = {".git", "__pycache__", "node_modules", "reports", "data", "docs", "templates"}
    errors = []
    for p in sorted(Path(".").rglob("*")):
        if not p.is_file() or any(x in skip_dirs for x in p.parts):
            continue
        if not any(x in {"public", "scripts"} for x in p.parts) or p.suffix.lower() not in {".py", ".js", ".css", ".html"}:
            continue
        ext, rel = p.suffix.lower(), p.as_posix()
        if rel in GENERATED_CODE_FILES:
            continue
        if p.name not in {"pre-commit", "__init__.py"} and not kebab_rx.match(p.name):
            errors.append(f"FILE_NOT_KEBAB | {rel}:1 | {p.name}")
        raw = p.read_bytes()
        if raw.startswith(b"\xef\xbb\xbf"):
            errors.append(f"UTF8_BOM | {rel}:1 | BOM")
        t = raw.decode("utf-8-sig")
        for idx, line in enumerate(t.splitlines(), 1):
            if "\t" in line:
                errors.append(f"TAB_CHAR | {rel}:{idx} | \\t")
        CheckIndent4(rel, t, ext, errors, js_strip)
        if ext in {".html", ".css"}:
            for m in re.finditer(r"!important", t):
                errors.append(f"CSS_IMPORTANT | {rel}:{LineOfOffset(t, m.start())} | !important")
        if ext == ".html":
            for m in re.finditer(r"\sstyle\s*=\s*[\"']", t, flags=re.I):
                errors.append(f"INLINE_STYLE | {rel}:{LineOfOffset(t, m.start())} | style=")
            if re.search(r"<button(?![^>]*\btype\s*=)", t, flags=re.I) or re.search(r'\btype\s*=\s*["\']submit["\']', t, flags=re.I):
                errors.append(f"HTML_NATIVE_SUBMIT_FORBIDDEN | {rel}:1 | button")
        if ext == ".js":
            for m in re.finditer(r"\.style\.|setAttribute\([\"']style[\"']|\sstyle\s*=\s*[\"']", t, flags=re.I):
                errors.append(f"INLINE_STYLE | {rel}:{LineOfOffset(t, m.start())} | {m.group(0).strip()}")
            cl = js_strip.sub(StripKeepNewlines, t)
            for rx, tg, ok in (
                (r"\bclass\s+(\w+)", "JS_CLASS_CASE", r"^_[A-Z][a-zA-Z0-9]*$"),
                (r"\bfunction\s+(\w+)\s*\(", "JS_FUNC_CASE", r"^[A-Z][a-zA-Z0-9]*$"),
                (r"^const\s+(\w+)\s*=", "JS_TOP_CONST_CASE", r"^[A-Z][A-Z0-9_]*$"),
                (r"^(?:    )+const\s+(\w+)\s*=", "JS_LOCAL_CONST_CASE", r"^(?:[a-z_][a-z0-9_]*|[A-Z][A-Z0-9_]*)$"),
                (r"\b(?:let|var)\s+(\w+)\b", "JS_VAR_CASE", r"^[a-z_][a-z0-9_]*$"),
            ):
                for m in re.finditer(rx, cl, flags=re.M):
                    if not re.match(ok, m.group(1)):
                        errors.append(f"{tg} | {rel}:{LineOfOffset(cl, m.start())} | {m.group(1)}")
        if ext == ".py":
            py_compile.compile(str(p), doraise=True)
            tr = ast.parse(t)
            for n in ast.walk(tr):
                if isinstance(n, ast.ClassDef) and not re.match(r"^_[A-Z][a-zA-Z0-9]*$", n.name):
                    errors.append(f"PY_CLASS_CASE | {rel}:{n.lineno} | {n.name}")
                if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef)):
                    ok_fn = n.name in STD_PY_FUNC_EXCEPTIONS or re.match(r"^(?:__[a-z0-9_]+__|[A-Z][a-zA-Z0-9]*)$", n.name)
                    if not ok_fn:
                        errors.append(f"PY_FUNC_CASE | {rel}:{n.lineno} | {n.name}")
                    for s in IterDirectScopeStatements(n.body):
                        tgts = s.targets if isinstance(s, ast.Assign) else ([s.target] if isinstance(s, ast.AnnAssign) else [])
                        for tg in tgts:
                            for nm in ExtractAssignedNames(tg):
                                if not re.match(r"^(?:[a-z_][a-z0-9_]*|[A-Z][A-Z0-9_]*)$", nm):
                                    errors.append(f"PY_LOCAL_VAR_CASE | {rel}:{s.lineno} | {nm}")
            for s in IterDirectScopeStatements(tr.body, skip_main=True):
                tgts = s.targets if isinstance(s, ast.Assign) else ([s.target] if isinstance(s, ast.AnnAssign) else [])
                for tg in tgts:
                    for nm in ExtractAssignedNames(tg):
                        if not re.match(r"^[A-Z][A-Z0-9_]*$", nm):
                            errors.append(f"PY_TOP_CONST_CASE | {rel}:{s.lineno} | {nm}")
    tracked_res = subprocess.run(["git", "ls-files", "--", "public"], capture_output=True, text=True, check=False)
    for tracked_rel in (ln.strip() for ln in tracked_res.stdout.splitlines() if ".local." in Path(ln.strip()).name):
        errors.append(f"PRIVATE_FILE_IN_PUBLIC | {tracked_rel}:1 | {Path(tracked_rel).name}")
    theme_css = Path("public/assets/css/theme.css")
    if theme_css.is_file():
        theme_txt = theme_css.read_text(encoding="utf-8-sig")
        for tok in ("dialog[open]", "overflow: hidden", "overscroll-behavior: none", "overscroll-behavior: contain"):
            if tok not in theme_txt:
                errors.append(f"MODAL_GUARD_MISSING | public/assets/css/theme.css:1 | {tok}")
    ui_cfg_js = Path(UI_JS_PATH)
    if ui_cfg_js.is_file() and not re.search(r'addEventListener\s*\(\s*["\']cancel["\']', ui_cfg_js.read_text(encoding="utf-8-sig")):
        errors.append(f"MODAL_GUARD_MISSING | {UI_JS_PATH}:1 | cancel")
    for md_p in sorted(Path('.').rglob('*.md')):
        if any(x in {'.git', '__pycache__', 'node_modules', 'reports'} for x in md_p.parts):
            continue
        md_lines = md_p.read_text(encoding='utf-8-sig').splitlines()
        if sum(1 for ln in md_lines if ln.lstrip().startswith(chr(96) * 3)) % 2 != 0:
            errors.append(f'MD_UNBALANCED_FENCES | {md_p.as_posix()}:1 | fence')
    if errors:
        for line in errors:
            print(line)
        if not report_only:
            raise SystemExit(1)
    return errors
