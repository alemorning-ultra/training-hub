import json
import os
import zipfile
from datetime import datetime

ROOT_DIR = os.getcwd()
SCAN_DIRS = ["docs", "public", "scripts", os.path.join(".github", "workflows")]
ROOT_FILES = ["README.md", ".editorconfig", ".gitignore"]
ALLOWED_EXT = {".html", ".css", ".js", ".json", ".md", ".py", ".yml", ".yaml"}
SKIP_DIRS = {"__pycache__", ".git", "node_modules", ".venv", "venv"}
MANIFEST_REL = os.path.join("docs", "dev-context-manifest.json")

def collect_sources():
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
                if rel != MANIFEST_REL.replace("\\", "/"):
                    found.append(rel)
    return sorted(set(found))

def main():
    sources = collect_sources()
    stamp = datetime.now().strftime("%d-%m-%Y")
    manifest = {
        "schema_version": "training-hub-dev-manifest-v1",
        "updated_at": datetime.now().isoformat(timespec="seconds"),
        "file_count": len(sources),
        "sources": sources,
    }
    manifest_full = os.path.join(ROOT_DIR, MANIFEST_REL)
    os.makedirs(os.path.dirname(manifest_full), exist_ok=True)
    with open(manifest_full, "w", encoding="utf-8", newline="\n") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=4)
        f.write("\n")

    zip_name = f"training-hub-dev-sources-{stamp}.zip"
    zip_path = os.path.join(ROOT_DIR, zip_name)
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.write(manifest_full, MANIFEST_REL.replace("\\", "/"))
        for rel in sources:
            zf.write(os.path.join(ROOT_DIR, rel), rel)

    print(f"OK: {zip_name} ({len(sources) + 1} file inclusi)")

if __name__ == "__main__":
    main()