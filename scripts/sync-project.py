import ast
from pathlib import Path
import json
import os
import py_compile
import re
import shutil
import subprocess
import sys

CFG_PATH = os.path.join("public", "data", "project-config.json")
UI_JS_PATH = os.path.join("public", "assets", "js", "ui-config.js")
HTML_PATHS = [os.path.join("public", "index.html"), os.path.join("public", "plan.html"), os.path.join("public", "trip.html"), os.path.join("public", "report.html")]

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

def IterDirectScopeStatements(body_nodes):
    for stmt in body_nodes:
        yield stmt
        if isinstance(stmt, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            continue
        for child in ast.iter_child_nodes(stmt):
            if isinstance(child, ast.stmt):
                yield from IterDirectScopeStatements([child])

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
    if code_changed and not docs_changed:
        return ["DOCS_SYNC | git:staged | modifica a codice/UI senza README.md o docs/architecture-and-rules.md in stage"]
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
            for s in IterDirectScopeStatements(tr.body):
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
    if errors:
        for line in errors:
            print(line)
        if not report_only:
            raise SystemExit(1)
    return errors

def ValidateAllJson():
    for cur, dirs, files in os.walk("public"):
        dirs[:] = [d for d in dirs if d != "__pycache__"]
        for name in files:
            if name.endswith(".json"):
                with open(os.path.join(cur, name), "r", encoding="utf-8-sig") as f:
                    json.load(f)

def BuildUiJs(cfg):
    keys = (
        "version",
        "races_page_size",
        "pb_fields",
        "coach_only_block_titles",
        "export_labels",
        "button_selector",
        "rules_modal",
        "race_enum_labels",
        "effort_model",
        "category_badges",
        "nutrition_meal_columns",
        "reminder_defaults",
        "completeness_rules",
        "schedule_tokens",
        "subtitle_strip_patterns",
        "trip_privacy_strip_fields",
        "repo_tree_roles",
        "race_form_info_help",
        "exercise_catalog_path",
        "recovery_model",
        "garmin_sport_rules",
        "monthly_sport_columns",
        "discipline_profiles",
        "season_summary_totals",
    )
    runtime = {k: cfg[k] for k in keys if k in cfg}
    helpers = r"""window.TrainingHubUI = {
    GetWeekdayNameIt: function (ref_date) {
        const d = ref_date instanceof Date ? ref_date : new Date();
        const raw = new Intl.DateTimeFormat("it-IT", { weekday: "long" }).format(d);
        return raw ? (raw.charAt(0).toUpperCase() + raw.slice(1)) : "";
    },
    GetLocalIsoDate: function (ref_date) {
        const d = ref_date instanceof Date ? ref_date : new Date();
        return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    },
    IsDateInPlanWindow: function (iso_date, meta_data) {
        if (!meta_data || !/^\d{4}-\d{2}-\d{2}$/.test(String(iso_date || ""))) return false;
        if (meta_data.end_date === "forever" || meta_data.plan_type === "cyclic") return true;
        if (meta_data.start_date && iso_date < meta_data.start_date) return false;
        if (meta_data.end_date && iso_date > meta_data.end_date) return false;
        return Boolean(meta_data.start_date || meta_data.end_date);
    },

    FormatItalianDate: function (iso_date) {
        if (!iso_date) return '';
        const p = String(iso_date).split('-');
        if (p.length !== 3) return String(iso_date);
        const m = ['Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno','Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'];
        return parseInt(p[2], 10) + ' ' + (m[parseInt(p[1], 10) - 1] || p[1]) + ' ' + p[0];
    },
    IsCoachOnlyBlock: function (block) {
        if (!block) return false;
        if (block.audience === "coach") return true;
        if (block.audience === "athlete") return false;
        const up = String(block.title || "").toUpperCase();
        return window.TRAINING_HUB_UI.coach_only_block_titles.some(function (t) {
            return up.indexOf(t) !== -1;
        });
    },
    FormatEnumLabel: function (group, val) {
        if (val === null || val === undefined || val === "") return "";
        const raw = String(val);
        const all = (window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.race_enum_labels) || {};
        const dict = all[group] || {};
        if (dict[raw]) return dict[raw];
        const clean = raw.replace(/_/g, " ");
        return clean.charAt(0).toUpperCase() + clean.slice(1);
    },
    FormatRelativeEffort: function (val, thr_pace) {
        if (val === null || val === undefined || isNaN(Number(val))) return "";
        const num = Number(val);
        const model = (window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.effort_model) || {};
        const bands = Array.isArray(model.labels) ? model.labels.slice().sort(function (a, b) { return Number(b.min) - Number(a.min); }) : [];
        let desc = "Sforzo relativo";
        for (let i = 0; i < bands.length; i++) {
            if (num >= Number(bands[i].min)) {
                desc = bands[i].label;
                break;
            }
        }
        const thr_txt = thr_pace ? " (soglia stimata pre-gara: " + thr_pace + "/km)" : "";
        return desc + " — indice " + num.toFixed(2) + thr_txt;
    },
    FormatSeriesDelta: function (prev_date, delta_pct) {
        if (!prev_date || delta_pct === null || delta_pct === undefined || isNaN(Number(delta_pct))) return "";
        const val = Number(delta_pct);
        const abs_txt = Math.abs(val).toFixed(1) + "%";
        const trend = val < -0.2 ? "più veloce" : (val > 0.2 ? "più lento" : "in linea");
        const parts = String(prev_date).split("-");
        const date_it = parts.length === 3 ? (parts[2] + "/" + parts[1] + "/" + parts[0]) : String(prev_date);
        return trend + " (" + (val > 0 ? "+" : "") + val.toFixed(1) + "% rispetto al " + date_it + ", scarto " + abs_txt + ")";
    },
    FormatRoadPbs: function (pbs) {
        if (!pbs) return "";
        const items = [];
        window.TRAINING_HUB_UI.pb_fields.forEach(function (f) {
            const raw = pbs[f.key] || (f.alt ? pbs[f.alt] : "");
            if (raw) items.push(f.label + ": " + String(raw).split(" ")[0]);
        });
        return items.join(" &bull; ");
    },
    BindButtonHover: function () {
        if (window.__th_hover_bound) return;
        window.__th_hover_bound = true;
        const sel = window.TRAINING_HUB_UI.button_selector;
        let active_el = null;
        document.addEventListener("pointermove", function (e) {
            if (e.pointerType !== "mouse") return;
            const hit = e.target.closest(sel);
            if (hit === active_el) return;
            if (active_el) active_el.classList.remove("btn-hover-on");
            active_el = (hit && !hit.disabled) ? hit : null;
            if (active_el) active_el.classList.add("btn-hover-on");
        }, true);
        document.addEventListener("mouseleave", function () {
            if (active_el) { active_el.classList.remove("btn-hover-on"); active_el = null; }
        });
    },
    StripDistanceSubtitle: function (raw_sub) {
        return String(raw_sub || "").split("|").map(function (s) { return s.trim(); }).filter(function (s) {
            const pats = (window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.subtitle_strip_patterns) || [];
            return s && !pats.some(function (p) { return new RegExp(p, "i").test(s); });
        });
    },
    RenderEventHeaderIdentity: function (title_el, raw_title, media_items) {
        if (!title_el) return;
        const full_t = String(raw_title || "").trim();
        const m_t = full_t.match(/^(.*?)\s+(\d{2,4})$/);
        title_el.textContent = "";
        if (m_t) {
            title_el.classList.add("trip-title-display");
            title_el.appendChild(document.createTextNode(m_t[1] + " "));
            const sp = document.createElement("span");
            sp.className = "title-year-outline";
            sp.textContent = m_t[2].slice(-2);
            title_el.appendChild(sp);
        } else {
            title_el.classList.remove("trip-title-display");
            title_el.textContent = full_t;
        }
        const hdr = (title_el.parentElement && title_el.parentElement.classList.contains("brand-title")) ? title_el.parentElement.parentElement : title_el.parentElement;
        if (!hdr) return;
        hdr.querySelectorAll(".trip-media-strip[data-header-identity]").forEach(function (n) { n.remove(); });
        const valid = (Array.isArray(media_items) ? media_items : []).filter(function (it) { return it && it.src; });
        if (!valid.length) return;
        const box = document.createElement("div");
        box.className = "trip-media-strip";
        box.setAttribute("data-header-identity", "1");
        valid.forEach(function (it) {
            const im = document.createElement("img");
            im.className = "trip-media-strip-img";
            im.onerror = function () { im.remove(); };
            im.src = it.src;
            im.alt = String(it.alt || "");
            box.appendChild(im);
        });
        hdr.appendChild(box);
    },
    BindBackToTopVisibility: function () {
        if (window.__th_btt_bound) return;
        window.__th_btt_bound = true;
        const sync = function () {
            const root = document.documentElement;
            const scrollable = root.scrollHeight > window.innerHeight + 24;
            const show = scrollable && window.scrollY > 40;
            document.querySelectorAll(".back-to-top-btn").forEach(function (el) {
                el.classList.toggle("is-hidden", !show);
            });
        };
        window.addEventListener("scroll", sync, { passive: true });
        window.addEventListener("resize", sync);
        window.addEventListener("load", sync);
        if (window.ResizeObserver) new ResizeObserver(sync).observe(document.documentElement);
        sync();
    },
    AttachInputClearButtons: function () {
        const enhance = function (root) {
            const scope = root && root.querySelectorAll ? root : document;
            scope.querySelectorAll('input[type="text"], input[type="search"], input[type="email"], input[type="url"], input[type="tel"], input[type="number"], input:not([type])').forEach(function (inp) {
                if (inp.disabled || inp.readOnly || inp.dataset.noClear === "1") return;
                if (inp.parentElement && (inp.parentElement.classList.contains("clearable-input-wrap") || inp.parentElement.classList.contains("search-bar-wrap"))) return;
                if (!inp.getAttribute("placeholder")) inp.setAttribute("placeholder", " ");
                const wrap = document.createElement("span");
                wrap.className = "clearable-input-wrap";
                inp.parentNode.insertBefore(wrap, inp);
                wrap.appendChild(inp);
                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = "no-print clear-input-btn";
                btn.setAttribute("aria-label", "Cancella campo");
                btn.title = "Cancella campo";
                btn.textContent = "\u2715";
                btn.onclick = function (ev) {
                    ev.preventDefault();
                    ev.stopPropagation();
                    inp.value = "";
                    inp.dispatchEvent(new Event("input", { bubbles: true }));
                    inp.dispatchEvent(new Event("change", { bubbles: true }));
                    inp.focus();
                };
                wrap.appendChild(btn);
            });
        };
        if (window.__th_clear_bound) {
            enhance(document);
            return;
        }
        window.__th_clear_bound = true;
        const start = function () {
            enhance(document);
            if (window.MutationObserver && document.body) {
                new MutationObserver(function () { enhance(document); }).observe(document.body, { childList: true, subtree: true });
            }
        };
        if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
        else start();
    },
    PopulateOrderedSelect: function (sel, items, opts) {
        if (!sel) return;
        const o = opts || {}, pinned = [], detail = [];
        (Array.isArray(items) ? items : []).forEach(function (it) { (it && it.pinned ? pinned : detail).push(it); });
        if (o.reverse_detail !== false) detail.reverse();
        sel.innerHTML = "";
        pinned.concat(detail).forEach(function (it) {
            const opt = document.createElement("option");
            opt.value = String(it.value); opt.textContent = String(it.label);
            sel.appendChild(opt);
        });
        if (o.default_value !== undefined && o.default_value !== null) sel.value = String(o.default_value);
        else if (sel.options.length) sel.selectedIndex = 0;
    },
    GetPageSize: function (mobile_fallback, desktop_fallback) {
        const rd = (window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.reminder_defaults) || {};
        const is_mob = window.matchMedia && window.matchMedia("(max-width: 768px)").matches;
        const v = is_mob ? (rd.page_size_mobile || rd.page_size || mobile_fallback) : (rd.page_size_desktop || rd.page_size || desktop_fallback);
        return Math.max(1, Number(v) || 10);
    },
    BuildPaginationBar: function (o) {
        o = o || {};
        const lbl = ((window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.reminder_defaults) || {}).labels || {};
        const cur = Math.max(1, Number(o.current_page) || 1), tot = Math.max(1, Number(o.total_pages) || 1);
        const bar = document.createElement("div");
        bar.className = "races-pagination" + (o.extra_class ? " " + o.extra_class : "");
        if (o.id) bar.id = o.id;
        const mk = function (txt, pg, dis, aria) {
            const b = document.createElement("button");
            b.type = "button"; b.className = "btn-secondary"; b.textContent = txt; b.disabled = Boolean(dis);
            if (aria) b.setAttribute("aria-label", aria);
            b.onclick = function () {
                if (b.disabled || typeof o.on_page_change !== "function") return;
                o.on_page_change(pg);
                if (o.scroll_anchor && window.TrainingHubUI) window.TrainingHubUI.ScrollToPaginationTop(o.scroll_anchor);
            };
            return b;
        };
        const info = document.createElement("span"), pg = document.createElement("span");
        info.className = "races-page-info"; pg.textContent = (lbl.page_prefix || "") + cur + " / " + tot; info.appendChild(pg);
        if (typeof o.total_items === "number") {
            const sub = document.createElement("span"); sub.className = "races-page-total";
            sub.textContent = "(" + o.total_items + (o.item_label ? " " + o.item_label : "") + ")"; info.appendChild(sub);
        }
        bar.append(mk("\u00ab", 1, cur <= 1, "Prima pagina"), mk(lbl.prev || "", cur - 1, cur <= 1), info, mk(lbl.next || "", cur + 1, cur >= tot), mk("\u00bb", tot, cur >= tot, "Ultima pagina"));
        return bar;
    },
    ScrollToPaginationTop: function (anchor_el) {
        const modal_body = anchor_el && anchor_el.closest ? anchor_el.closest(".app-modal-body, .rules-modal-body") : null;
        if (modal_body) {
            modal_body.scrollTop = 0;
            return;
        }
        const desired_y = anchor_el ? Math.max(0, Math.round(anchor_el.getBoundingClientRect().top + window.scrollY - 12)) : 0;
        const max_y = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        window.scrollTo({ top: desired_y <= max_y ? desired_y : 0, left: 0, behavior: "instant" });
    },
    SetPageTitle: function (label) {
        const clean = String(label || "").trim();
        document.title = clean ? (clean + " \u2014 Training Hub") : "Training Hub";
    },
    BindModalGuard: function () {
        if (window.__th_modal_guard_bound) return;
        window.__th_modal_guard_bound = true;
        document.addEventListener("cancel", function (e) {
            if (e.target && e.target.tagName === "DIALOG") e.preventDefault();
        }, true);
    }
};
window.TrainingHubUI.BindButtonHover();
window.TrainingHubUI.AttachInputClearButtons();
window.TrainingHubUI.BindModalGuard();
window.TrainingHubUI.BindBackToTopVisibility();
"""
    return "window.TRAINING_HUB_UI = " + json.dumps(runtime, ensure_ascii=False, indent=4) + ";\n\n" + helpers

from datetime import date

def ParseDurationSec(val):
    if not val or not isinstance(val, str):
        return None
    parts = val.strip().split(":")
    try:
        nums = [float(x) for x in parts]
    except ValueError:
        return None
    if len(nums) == 2:
        return nums[0] * 60.0 + nums[1]
    if len(nums) == 3:
        return nums[0] * 3600.0 + nums[1] * 60.0 + nums[2]
    return None

def FormatPace(sec_per_km):
    total = int(round(sec_per_km))
    return f"{total // 60}:{total % 60:02d}"

def ComputeEffortPaceSec(rec, model):
    km = rec.get("actual_km")
    if not isinstance(km, (int, float)) or km <= 0:
        return None
    d_plus_div = float(model.get("d_plus_per_km_equiv", 130.0))
    ref_km = float(model.get("reference_km", 10.0))
    fatigue_exp = float(model.get("fatigue_exponent", 1.06))
    d_plus = rec.get("elevation_d_plus_m")
    d_val = float(d_plus) if isinstance(d_plus, (int, float)) and d_plus > 0 else 0.0
    eq_km = float(km) + (d_val / d_plus_div)
    if eq_km <= 0:
        return None
    dur = ParseDurationSec(rec.get("best_time_str"))
    if dur and dur > 0:
        raw_eq_pace = dur / eq_km
    else:
        pace_sec = ParseDurationSec(rec.get("avg_pace"))
        if not pace_sec or pace_sec <= 0:
            return None
        raw_eq_pace = (pace_sec * float(km)) / eq_km
    terrain_factors = model.get("terrain_factors") or {}
    t_grade = rec.get("terrain_grade")
    eff_grade = t_grade or model.get("default_terrain_grade", "road")
    if eff_grade in terrain_factors:
        raw_eq_pace /= float(terrain_factors[eff_grade])
    return raw_eq_pace * ((ref_km / eq_km) ** (fatigue_exp - 1.0))

def ApplyEffortTrend(races, parsed_dates, model, disc_profiles=None):
    lookback = int(model.get("lookback_days", 90))
    pct = float(model.get("trend_percentile", 0.5))
    eligible_types = set(model.get("eligible_trend_efforts", ["competitive_max"]))
    steps = sorted(model.get("detraining_steps", []), key=lambda s: int(s["min_gap_days"]))
    pain_factor = float(model.get("active_pain_factor", 1.0))
    history = []
    last_active_date = None
    for idx, r in enumerate(races):
        cur_d = parsed_dates[idx]
        eff_pace = ComputeEffortPaceSec(r, model)
        dom_groups = model.get("domain_groups") or {}
        cur_grade = r.get("terrain_grade") or model.get("default_terrain_grade", "road")
        cur_disc = r.get("discipline") or model.get("default_discipline", "run")
        if not ((disc_profiles or {}).get(cur_disc) or {}).get("effort_enabled"):
            r["trend_threshold_pace"] = None
            r["relative_effort_index"] = None
            continue
        cur_dom = next((dg for dg, gs in dom_groups.items() if cur_grade in gs), cur_grade)
        dom_win = sorted(p for d, p, dm in history if dm == cur_dom and 0 < (cur_d - d).days <= lookback)
        window = dom_win if dom_win else sorted(p for d, p, _ in history if 0 < (cur_d - d).days <= lookback)
        if window:
            q_idx = min(len(window) - 1, max(0, int(round((len(window) - 1) * pct))))
            base_thr = window[q_idx]
            gap = (cur_d - last_active_date).days if last_active_date else 0
            factor = 1.0
            for st in steps:
                if gap >= int(st["min_gap_days"]):
                    factor = float(st["factor"])
            if r.get("raced_with_active_pain"):
                factor *= pain_factor
            adj_thr = base_thr * factor
            km_val = float(r["actual_km"])
            d_plus = r.get("elevation_d_plus_m")
            d_val = float(d_plus) if isinstance(d_plus, (int, float)) and d_plus > 0 else 0.0
            d_plus_div = float(model.get("d_plus_per_km_equiv", 130.0))
            ref_km = float(model.get("reference_km", 10.0))
            fatigue_exp = float(model.get("fatigue_exponent", 1.06))
            eq_km = km_val + (d_val / d_plus_div)
            t_factors = model.get("terrain_factors") or {}
            t_grade = r.get("terrain_grade")
            eff_grade = t_grade or model.get("default_terrain_grade", "road")
            t_mult = float(t_factors.get(eff_grade, 1.0))
            course_thr_sec = (adj_thr / ((ref_km / eq_km) ** (fatigue_exp - 1.0))) * t_mult * (eq_km / km_val)
            r["trend_threshold_pace"] = FormatPace(course_thr_sec)
            r["relative_effort_index"] = round(adj_thr / eff_pace, 3) if eff_pace else None
        else:
            r["trend_threshold_pace"] = None
            r["relative_effort_index"] = None
        if r.get("finish_status", "finished") != "dns" and isinstance(r.get("actual_km"), (int, float)) and r["actual_km"] > 0:
            last_active_date = cur_d
        if (
            eff_pace
            and r.get("effort_type") in eligible_types
            and r.get("finish_status", "finished") == "finished" and r.get("issue_onset") not in ("pre_race", "in_race")
            and not r.get("raced_with_active_pain")
        ):
            history.append((cur_d, eff_pace, cur_dom))

def ApplySeriesComparison(races, parsed_dates, model, disc_profiles=None):
    eligible_types = set(model.get("eligible_trend_efforts", ["competitive_max"]))
    max_km_delta = float(model.get("series_max_km_delta_ratio", 0.15))
    by_slug = {}
    for idx, r in enumerate(races):
        cur_d = parsed_dates[idx]
        slug = r.get("race_series_slug")
        km = r.get("actual_km")
        eff_pace = ComputeEffortPaceSec(r, model)
        is_eligible = (
            bool(slug)
            and isinstance(km, (int, float))
            and km > 0
            and bool(eff_pace)
            and r.get("effort_type") in eligible_types
            and r.get("finish_status", "finished") == "finished" and r.get("issue_onset") not in ("pre_race", "in_race")
        )
        r["series_prev_date"] = None
        r["series_delta_pct"] = None
        cur_disc = r.get("discipline") or model.get("default_discipline", "run")
        if not is_eligible or not ((disc_profiles or {}).get(cur_disc) or {}).get("effort_enabled"):
            continue
        prev_entries = by_slug.get(slug, [])
        match = None
        for p_date, p_km, p_pace in reversed(prev_entries):
            if p_date >= cur_d:
                continue
            km_ratio = abs(float(km) - float(p_km)) / max(float(km), float(p_km))
            if km_ratio <= max_km_delta:
                match = (p_date, p_pace)
                break
        if match:
            p_date, p_pace = match
            r["series_prev_date"] = p_date.isoformat()
            r["series_delta_pct"] = round(((eff_pace - p_pace) / p_pace) * 100.0, 2)
        by_slug.setdefault(slug, []).append((cur_d, float(km), eff_pace))

def NormalizeRacesHistories(check_only=False, effort_model=None, completeness_rules=None, disc_profiles=None):
    athletes_root = os.path.join("public", "data", "athletes")
    if not os.path.isdir(athletes_root):
        return
    for name in sorted(os.listdir(athletes_root)):
        fp = os.path.join(athletes_root, name, "races-history.json")
        if not os.path.isfile(fp):
            continue
        with open(fp, "r", encoding="utf-8-sig") as f:
            raw = f.read()
        data = json.loads(raw)
        races = data.get("races", [])
        parsed_dates = [date.fromisoformat(r["date"]) for r in races]
        for idx, r in enumerate(races):
            cur_d = parsed_dates[idx]
            prev_dates = [d for j, d in enumerate(parsed_dates) if j < idx and d <= cur_d]
            days_prev = (cur_d - prev_dates[-1]).days if prev_dates else None
            r["rolling_load"] = {
                "days_since_prev_race": days_prev,
                "races_last_14d": sum(1 for d in prev_dates if 0 <= (cur_d - d).days <= 14),
                "races_last_30d": sum(1 for d in prev_dates if 0 <= (cur_d - d).days <= 30),
            }
            dur = ParseDurationSec(r.get("best_time_str"))
            km = r.get("actual_km")
            r_disc = r.get("discipline") or (effort_model or {}).get("default_discipline", "run")
            if dur and isinstance(km, (int, float)) and km > 0:
                p_mode = ((disc_profiles or {}).get(r_disc) or {}).get("pace_mode", "none")
                if p_mode == "per_km":
                    r["avg_pace"] = FormatPace(dur / float(km))
                elif p_mode == "per_100m":
                    r["avg_pace"] = FormatPace(dur / (float(km) * 10.0))
                else:
                    r["avg_pace"] = None
            if r.get("effort_type") == "non_competitive":
                r["event_format"] = "non_competitive"
                r["effort_type"] = "training_controlled"
            elif "event_format" not in r:
                r["event_format"] = "competitive"
            if not r.get("discipline"):
                r["discipline"] = (effort_model or {}).get("default_discipline", "run")
            effort = r.get("effort_type") or ""
            ev_fmt = r.get("event_format") or "competitive"
            missing = []
            core_missing = False
            cr = completeness_rules or {}
            exempt = set(cr.get("exempt_efforts", ("pacer_duty",)))
            exempt_fin = set(cr.get("exempt_finish_statuses", ("dnf", "dns")))
            fin_st = r.get("finish_status") or "finished"
            d_prof = (disc_profiles or {}).get(r_disc) or {}
            auto_na = []
            if not d_prof.get("uses_terrain", True):
                auto_na.append("terrain_grade")
            if d_prof.get("dplus_mode") == "none":
                auto_na.append("elevation_d_plus_m")
            if d_prof.get("pace_mode") == "none":
                auto_na.append("avg_pace")
            if auto_na:
                cur_na = list(r.get("not_applicable_fields") or ())
                for k_na in auto_na:
                    if k_na not in cur_na:
                        cur_na.append(k_na)
                r["not_applicable_fields"] = cur_na
            unavail = set(r.get("unavailable_fields") or ()) | set(r.get("not_applicable_fields") or ())
            if r.get("podium_prize"):
                unavail.update((cr.get("skip_secondary_by_prize_scope") or {}).get(r.get("prize_scope") or "", ()))
            if effort not in exempt and fin_st not in exempt_fin and ev_fmt != "non_competitive":
                for k in cr.get("core_fields", ("actual_km", "best_time_str", "avg_pace", "pos_overall")):
                    if k not in unavail and r.get(k) in (None, ""):
                        missing.append(k)
                        core_missing = True
                for k in cr.get("secondary_fields", ("pos_category", "elevation_d_plus_m", "avg_hr_bpm")):
                    if k not in unavail and r.get(k) in (None, ""):
                        missing.append(k)
            elif ev_fmt == "non_competitive" and effort not in exempt and fin_st not in exempt_fin:
                for k in cr.get("partial_fields", ("actual_km", "best_time_str", "elevation_d_plus_m", "avg_hr_bpm")):
                    if k not in unavail and r.get(k) in (None, ""):
                        missing.append(k)
            r["missing_fields"] = missing
            r["incomplete_core_data"] = core_missing
            r["incomplete_secondary_data"] = (not core_missing) and bool(missing)
        if effort_model:
            ApplyEffortTrend(races, parsed_dates, effort_model, disc_profiles)
            ApplySeriesComparison(races, parsed_dates, effort_model, disc_profiles)
        data["total_races"] = len(races)
        data["prized_races"] = sum(1 for r in races if r.get("podium_prize"))
        out = json.dumps(data, ensure_ascii=False, indent=4) + "\n"
        if check_only:
            if raw.replace("\r\n", "\n") != out:
                raise SystemExit(f"races-history non normalizzato: {fp}")
        elif raw.replace("\r\n", "\n") != out:
            with open(fp, "w", encoding="utf-8", newline="\n") as f:
                f.write(out)

def CheckRuntimeAbstraction():
    athletes_dir = os.path.join("public", "data", "athletes")
    idx_path = os.path.join(athletes_dir, "index.json")
    forbidden = []
    if os.path.isfile(idx_path):
        with open(idx_path, "r", encoding="utf-8-sig") as f:
            idx_data = json.load(f)
        for item in idx_data.get("athletes", []):
            aid = item.get("id")
            if not aid:
                continue
            forbidden.append(aid)
            prof_path = os.path.join(athletes_dir, aid, "profile.json")
            if os.path.isfile(prof_path):
                prof = json.load(open(prof_path, "r", encoding="utf-8-sig"))
                for pl in prof.get("plans", []):
                    if pl.get("plan_id"):
                        forbidden.append(pl["plan_id"])
                for fuel in (prof.get("race_fuel_inventory") or []):
                    for fk in ("id", "product"):
                        fv = re.split(r"\s*\(", str(fuel.get(fk) or ""), maxsplit=1)[0].strip()
                        if len(fv) >= 5:
                            forbidden.append(fv)
                for gear in (prof.get("gear_rotation") or []):
                    gm = str(gear.get("model") or "").strip()
                    if len(gm) >= 5:
                        forbidden.append(gm)
                for grp_vals in (prof.get("supplements") or {}).values():
                    for entry in (grp_vals or []):
                        head = re.split(r"\s*[\(,:]", str(entry), maxsplit=1)[0].strip()
                        if len(head) >= 5:
                            forbidden.append(head)
    cat_p = os.path.join("public", "data", "exercise-catalog.json")
    if os.path.isfile(cat_p):
        cat_d = json.load(open(cat_p, "r", encoding="utf-8-sig"))
        for eid, ev in (cat_d.get("exercises") or {}).items():
            if len(eid) >= 5: forbidden.append(eid)
            nm = str((ev or {}).get("name") or "").strip()
            if len(nm) >= 5: forbidden.append(nm)
    forbidden = sorted(set(forbidden))
    targets = [os.path.join("public", "index.html"), os.path.join("public", "plan.html"), os.path.join("public", "trip.html"), os.path.join("public", "report.html")]
    for sub in ("js", "css"):
        folder = os.path.join("public", "assets", sub)
        for name in sorted(os.listdir(folder)):
            if name != "ui-config.js" and name.endswith((".js", ".css")):
                targets.append(os.path.join(folder, name))
    for fp in targets:
        if not os.path.isfile(fp):
            continue
        txt = open(fp, "r", encoding="utf-8-sig").read()
        if fp.endswith(".js") and shutil.which("node"):
            subprocess.run(["node", "--check", fp], check=True)
        for token in forbidden:
            if re.search(rf'["\'][^"\']*\b{re.escape(token)}\b[^"\']*["\']', txt, flags=re.I):
                raise SystemExit(f"Violazione astrazione: token '{token}' in {fp}")

def CheckDocsIntegrity():
    required = ("trip.html", "trip-loader.js", "<race-slug>-trip.json", "<race-slug>-trip.local.json")
    doc_p = os.path.join("docs", "architecture-and-rules.md")
    txt = open(doc_p, "r", encoding="utf-8-sig").read()
    for tok in required:
        if tok not in txt:
            raise SystemExit(f"DOCS_DRIFT: '{tok}' mancante in {doc_p}")
    assets_dir = os.path.join("public", "assets")
    if os.path.isdir(assets_dir):
        for entry in sorted(os.listdir(assets_dir)):
            if os.path.isdir(os.path.join(assets_dir, entry)) and f"|-- {entry}/" not in txt:
                raise SystemExit(f"DOCS_DRIFT: cartella 'public/assets/{entry}/' mancante in {doc_p}")
    js_dir = os.path.join("public", "assets", "js")
    if os.path.isdir(js_dir):
        for name in sorted(os.listdir(js_dir)):
            if name.endswith(".js") and name not in txt:
                raise SystemExit(f"DOCS_DRIFT: 'public/assets/js/{name}' mancante in {doc_p}")
    if "Esporta delta" in txt:
        raise SystemExit(f"DOCS_DRIFT: riferimento obsoleto 'Esporta delta' in {doc_p}")
    tpl_dir = os.path.join("docs", "templates")
    if os.path.isdir(tpl_dir):
        for name in sorted(os.listdir(tpl_dir)):
            if name.endswith(".json") and f"|-- {name}" not in txt:
                raise SystemExit(f"DOCS_DRIFT: template {name} mancante in {doc_p}")
    scripts_dir = "scripts"
    if os.path.isdir(scripts_dir):
        for name in sorted(os.listdir(scripts_dir)):
            if name.endswith(".py") and f"|-- {name}" not in txt:
                raise SystemExit(f"DOCS_DRIFT: 'scripts/{name}' mancante nell'albero di {doc_p}")

def CheckDataContracts():
    dict_p = os.path.join("public", "data", "race-strategy-dictionary.v1.json")
    dict_data = json.load(open(dict_p, "r", encoding="utf-8-sig")) if os.path.isfile(dict_p) else {}
    dc = dict_data.get("display_constraints") or {}
    max_lbl = int(dc.get("garmin_label_max_chars") or 12)
    max_note = int(dc.get("garmin_note_max_chars") or 180)
    ascii_rx = re.compile(r"^[A-Z0-9 +/_:\-]+$")
    ath_root = os.path.join("public", "data", "athletes")
    for cur, _, files in os.walk(ath_root):
        for name in sorted(files):
            if not name.endswith(".json") or name.endswith(".local.json"):
                continue
            fp = os.path.join(cur, name)
            data = json.load(open(fp, "r", encoding="utf-8-sig"))
            if name == "profile.json":
                active_plans = [p for p in (data.get("plans") or []) if p.get("status") == "active"]
                if len(active_plans) > 1:
                    raise SystemExit(f"MULTIPLE_ACTIVE_PLANS: {len(active_plans)} piani active in {fp}")
            if name.endswith("-trip.json"):
                slots = set((data.get("public_slots") or {}).keys())
                for tok in sorted(set(re.findall(r"\{\{slot:([a-z0-9_-]+)\}\}", json.dumps({k: v for k, v in data.items() if k != "public_slots"})))):
                    if tok not in slots:
                        raise SystemExit(f"TRIP_SLOT_MISSING: '{{{{slot:{tok}}}}}' in {fp}")
            cat_fp = os.path.join("public", "data", "exercise-catalog.json")
            cat_ids = set((json.load(open(cat_fp, "r", encoding="utf-8-sig")).get("exercises") or {}).keys()) if os.path.isfile(cat_fp) else set()
            for rt in ((data.get("strength") or {}).get("routines") or ()):
                for ex in (rt.get("exercises") or ()):
                    eid = ex.get("exercise_id")
                    if eid and eid not in cat_ids:
                        raise SystemExit(f"EXERCISE_ID_MISSING: {eid} in {fp}")
            rns = data.get("race_nutrition_strategy")
            if isinstance(rns, dict):
                for cp in (rns.get("checkpoints") or []):
                    lbl = str(cp.get("garmin_label") or "")
                    note = str(cp.get("garmin_note") or "")
                    if len(lbl) > max_lbl or (lbl and not ascii_rx.match(lbl)):
                        raise SystemExit(f"GARMIN_LABEL_INVALID: '{lbl}' in {fp}")
                    if len(note) > max_note or (note and not ascii_rx.match(note)):
                        raise SystemExit(f"GARMIN_NOTE_INVALID: '{cp.get('code')}' in {fp}")

def PlaceholderFor(val):
    if isinstance(val, bool):
        return False
    if isinstance(val, int):
        return 0
    if isinstance(val, float):
        return 0.0
    if isinstance(val, str):
        return ""
    if isinstance(val, list):
        return [PlaceholderFor(val[0])] if val else []
    if isinstance(val, dict):
        return {k: PlaceholderFor(v) for k, v in val.items()}
    return None

def CollectSchemaUnion(nodes):
    dicts = [n for n in nodes if isinstance(n, dict)]
    if dicts:
        keys = []
        for d in dicts:
            for k in d.keys():
                if k not in keys:
                    keys.append(k)
        return {k: CollectSchemaUnion([d[k] for d in dicts if k in d]) for k in keys}
    lists = [n for n in nodes if isinstance(n, list)]
    if lists:
        items = [it for lst in lists for it in lst]
        return [CollectSchemaUnion(items)] if items else []
    for n in nodes:
        if n is not None:
            return PlaceholderFor(n)
    return None

def ApplySchemaExact(existing_tpl, target_schema):
    if isinstance(target_schema, dict):
        base = existing_tpl if isinstance(existing_tpl, dict) else {}
        return {k: ApplySchemaExact(base.get(k), v) for k, v in target_schema.items()}
    if isinstance(target_schema, list):
        if not target_schema:
            return []
        base_item = existing_tpl[0] if isinstance(existing_tpl, list) and existing_tpl else None
        return [ApplySchemaExact(base_item, target_schema[0])]
    if existing_tpl is not None and type(existing_tpl) is type(target_schema):
        return existing_tpl
    return target_schema

def SyncTemplatesFromData(check_only=False):
    ath_root = os.path.join("public", "data", "athletes")
    tpl_dir = os.path.join("docs", "templates")
    if not os.path.isdir(tpl_dir):
        return
    mapping = {
        "profile-template.json": [],
        "races-history-template.json": [],
        "workouts-history-template.json": [],
        "wellness-history-template.json": [],
        "trip-template.json": [],
        "plan-template.json": [],
        "athletes-index-template.json": [os.path.join("public", "data", "athletes", "index.json")],
    }
    data_root = os.path.join("public", "data")
    if os.path.isdir(data_root):
        for name in sorted(os.listdir(data_root)):
            if not name.endswith(".json") or name.endswith(".local.json") or name == "coach-bootstrap.json":
                continue
            stem = re.sub(r"\.v\d+$", "", name[:-5])
            mapping.setdefault(f"{stem}-template.json", []).append(os.path.join(data_root, name))
    if os.path.isdir(ath_root):
        for cur, dirs, files in os.walk(ath_root):
            dirs.sort()
            for name in sorted(files):
                if not name.endswith(".json") or name.endswith(".local.json"):
                    continue
                fp = os.path.join(cur, name)
                if os.path.relpath(fp, ath_root).replace("\\", "/") == "index.json":
                    continue
                if name == "profile.json":
                    mapping["profile-template.json"].append(fp)
                elif name == "races-history.json":
                    mapping["races-history-template.json"].append(fp)
                elif name == "workouts-history.json":
                    mapping["workouts-history-template.json"].append(fp)
                elif name == "wellness-history.json":
                    mapping["wellness-history-template.json"].append(fp)
                elif name.endswith("-trip.json"):
                    mapping["trip-template.json"].append(fp)
                else:
                    mapping["plan-template.json"].append(fp)
    for tpl_name, src_files in mapping.items():
        valid_srcs = [sf for sf in src_files if os.path.isfile(sf)]
        if not valid_srcs:
            continue
        tpl_path = os.path.join(tpl_dir, tpl_name)
        raw_tpl = open(tpl_path, "r", encoding="utf-8-sig").read() if os.path.isfile(tpl_path) else ""
        existing = json.loads(raw_tpl) if raw_tpl.strip() else None
        target_schema = CollectSchemaUnion([json.load(open(sf, "r", encoding="utf-8-sig")) for sf in valid_srcs])
        out = json.dumps(ApplySchemaExact(existing, target_schema), ensure_ascii=False, indent=4) + "\n"
        if raw_tpl.replace("\r\n", "\n") != out:
            if check_only:
                raise SystemExit(f"Template disallineato rispetto ai dati reali: {tpl_path}")
            with open(tpl_path, "w", encoding="utf-8", newline="\n") as f:
                f.write(out)

def main():
    check_only = "--check" in sys.argv
    report_only = "--report-only" in sys.argv
    check_staged = "--check-staged" in sys.argv
    if check_staged:
        staged_errs = CheckStagedDocsSync()
        if staged_errs:
            for line in staged_errs:
                print(line)
            if not report_only:
                raise SystemExit(1)
    if Path(".git").exists():
        hp = subprocess.run(["git", "config", "--local", "--get", "core.hooksPath"], capture_output=True, text=True, check=False)
        if hp.stdout.strip() != ".githooks":
            print("HOOKS_PATH_NOT_CONFIGURED: esegui git config core.hooksPath .githooks")
            if not report_only:
                raise SystemExit(1)
    ValidateAllJson()
    style_errs = CheckCodeStyleAndNaming(report_only=report_only)
    if report_only:
        print(f"REPORT_ONLY_TOTAL={len(style_errs)}")
        return
    CheckRuntimeAbstraction()
    CheckDocsIntegrity()
    CheckDataContracts()
    with open(CFG_PATH, "r", encoding="utf-8-sig") as f:
        cfg = json.load(f)
    NormalizeRacesHistories(check_only=check_only, effort_model=cfg.get("effort_model"), completeness_rules=cfg.get("completeness_rules"), disc_profiles=cfg.get("discipline_profiles"))
    SyncTemplatesFromData(check_only=check_only)
    ver = cfg["version"]
    expected_js = BuildUiJs(cfg)
    cur_js = open(UI_JS_PATH, "r", encoding="utf-8-sig").read() if os.path.isfile(UI_JS_PATH) else ""
    if check_only:
        if cur_js != expected_js:
            raise SystemExit("ui-config.js disallineato rispetto a project-config.json")
        for hp in HTML_PATHS:
            txt = open(hp, "r", encoding="utf-8-sig").read()
            if re.search(rf"\?v=(?!{re.escape(ver)}\b)", txt):
                raise SystemExit(f"Query string ?v= disallineata in {hp}")
        print("CHECK OK")
        return
    with open(UI_JS_PATH, "w", encoding="utf-8", newline="\n") as f:
        f.write(expected_js)
    for hp in HTML_PATHS:
        txt = open(hp, "r", encoding="utf-8-sig").read()
        txt = re.sub(r"\?v=[^\"']+", f"?v={ver}", txt)
        with open(hp, "w", encoding="utf-8", newline="\n") as f:
            f.write(txt)
    if os.path.isfile(os.path.join("scripts", "pack-dev-context.py")):
        subprocess.run([sys.executable, os.path.join("scripts", "pack-dev-context.py")], check=True)
    print("SYNC OK")

if __name__ == "__main__":
    main()