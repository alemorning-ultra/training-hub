import fnmatch
import json
import os
import re
from datetime import datetime

ROOT_DIR = os.getcwd()
SCAN_DIRS = ["docs", "public", "scripts", os.path.join(".github", "workflows")]
ROOT_FILES = ["README.md", ".editorconfig", ".gitignore", os.path.join("scripts", "hooks", "pre-commit")]
ALLOWED_EXT = {".html", ".css", ".js", ".json", ".md", ".py", ".svg", ".yml", ".yaml"}
SKIP_DIRS = {"__pycache__", ".git", "node_modules", ".venv", "venv"}
MANIFEST_REL = "docs/dev-context-manifest.json"
SINGLE_BUNDLE_REL = "public/data/training-hub-dev-context.txt"
COACH_BOOT_REL = "public/data/coach-bootstrap.json"
CFG_REL = "public/data/project-config.json"
ATHLETE_DATA_RX = re.compile(r"^public/data/athletes/[^/]+/.+\.json$")

def ResolveRole(rel_path, rules):
    for rule in rules:
        if fnmatch.fnmatch(rel_path, rule.get("pattern", "")):
            return rule.get("role", "")
    return "File sorgente del repository"

def CollectSources():
    found = []
    for rel in ROOT_FILES:
        full = os.path.join(ROOT_DIR, rel)
        if os.path.isfile(full):
            found.append(rel.replace("\\", "/"))
    for base in SCAN_DIRS:
        base_full = os.path.join(ROOT_DIR, base)
        if not os.path.isdir(base_full):
            continue
        for cur, dirs, files in os.walk(base_full):
            dirs[:] = sorted(d for d in dirs if d not in SKIP_DIRS)
            for name in sorted(files):
                ext = os.path.splitext(name)[1].lower()
                if ext not in ALLOWED_EXT:
                    continue
                full = os.path.join(cur, name)
                rel = os.path.relpath(full, ROOT_DIR).replace("\\", "/")
                if rel in (MANIFEST_REL, SINGLE_BUNDLE_REL, COACH_BOOT_REL) or name.lower().endswith(".local.json"):
                    continue
                found.append(rel)
    return sorted(set(found))

def CleanOldBundles():
    for name in os.listdir(ROOT_DIR):
        is_old_txt = name.startswith("training-hub-dev-bundle-") and name.endswith(".txt")
        is_old_zip = name.startswith("training-hub-dev-sources-") and name.endswith(".zip")
        if is_old_txt or is_old_zip:
            os.remove(os.path.join(ROOT_DIR, name))

def main():
    cfg = json.load(open(os.path.join(ROOT_DIR, CFG_REL), "r", encoding="utf-8-sig"))
    role_rules = cfg.get("repo_tree_roles") or []
    sources = CollectSources()
    tree_index = [
        {
            "path": rel,
            "bundled_in_dev": not bool(ATHLETE_DATA_RX.match(rel)),
            "role": ResolveRole(rel, role_rules),
        }
        for rel in sources
    ]
    manifest = {
        "schema_version": "training-hub-dev-manifest-v3",
        "bundle_format": "utf8-txt-single-minified-json",
        "updated_at": (
            json.load(open(MANIFEST_REL, "r", encoding="utf-8-sig")).get("updated_at")
            if os.path.isfile(MANIFEST_REL)
            and json.load(open(MANIFEST_REL, "r", encoding="utf-8-sig")).get("repo_tree_index") == tree_index
            else datetime.now().isoformat(timespec="seconds")
        ),
        "file_count": len(sources),
        "sources": sources,
        "repo_tree_index": tree_index,
    }
    manifest_full = os.path.join(ROOT_DIR, MANIFEST_REL)
    os.makedirs(os.path.dirname(manifest_full), exist_ok=True)
    with open(manifest_full, "w", encoding="utf-8", newline="\n") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=4)
        f.write("\n")

    chunks = [
        "# TRAINING HUB SINGLE DEV BUNDLE\n"
        f"# updated_at: {manifest['updated_at']} | total_repo_files: {len(sources)}\n\n"
        "=== REPO_TREE_INDEX ===\n"
        + json.dumps(tree_index, ensure_ascii=False, separators=(",", ":"))
        + "\n=== END REPO_TREE_INDEX ===\n\n"
    ]
    for item in tree_index:
        if not item["bundled_in_dev"]:
            continue
        rel = item["path"]
        raw = open(os.path.join(ROOT_DIR, rel), "r", encoding="utf-8-sig").read().replace("\r\n", "\n")
        if rel.endswith(".json"):
            body = json.dumps(json.loads(raw), ensure_ascii=False, separators=(",", ":"))
        else:
            body = raw.rstrip()
        chunks.append(f"=== FILE: {rel} ===\n{body}\n=== END FILE: {rel} ===\n\n")

    CleanOldBundles()
    out_full = os.path.join(ROOT_DIR, SINGLE_BUNDLE_REL)
    os.makedirs(os.path.dirname(out_full), exist_ok=True)
    payload = "".join(chunks)
    with open(out_full, "w", encoding="utf-8", newline="\n") as f:
        f.write(payload)
    rules_md = open(os.path.join(ROOT_DIR, "docs", "architecture-and-rules.md"), "r", encoding="utf-8-sig").read().replace("\r\n", "\n")
    m_inv = re.search(r"<INVARIANT_DIRECTIVES>[\s\S]*?</INVARIANT_DIRECTIVES>", rules_md)
    m_s3 = re.search(r"8\. \*\*Standard Esecuzione Esercizi Unilaterali[\s\S]*?(?=\n11\. \*\*Guide Trasferta Condivisibili|\n## 4\.)", rules_md)
    m_s4 = re.search(r"## 4\. Direttive AI Tassative[\s\S]*?(?=\n## 5\.|$)", rules_md)
    coach_rules = "\n\n".join(x.group(0).strip() for x in (m_inv, m_s3, m_s4) if x)
    with open(os.path.join(ROOT_DIR, COACH_BOOT_REL), "w", encoding="utf-8", newline="\n") as f:
        json.dump({"directives_and_rules": coach_rules, "daily_check_labels": cfg.get("daily_check_labels") or {}, "repo_tree_index": tree_index}, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")
    print(f"OK: {SINGLE_BUNDLE_REL} ({len(payload.encode('utf-8')) / 1024:.1f} KB)")

if __name__ == "__main__":
    main()
