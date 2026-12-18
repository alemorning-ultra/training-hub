import json
import os
from datetime import datetime

ROOT_DIR = os.getcwd()
SCAN_DIRS = ["docs", "public", "scripts", os.path.join(".github", "workflows")]
ROOT_FILES = ["README.md", ".editorconfig", ".gitignore", os.path.join("scripts", "hooks", "pre-commit")]
ALLOWED_EXT = {".html", ".css", ".js", ".json", ".md", ".py", ".svg", ".yml", ".yaml"}
SKIP_DIRS = {"__pycache__", ".git", "node_modules", ".venv", "venv"}
MANIFEST_REL = os.path.join("docs", "dev-context-manifest.json")
MAX_PART_BYTES = 180000
BUNDLE_PREFIX = "training-hub-dev-bundle"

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
                if rel != MANIFEST_REL.replace("\\", "/") and not name.lower().endswith(".local.json"):
                    found.append(rel)
    return sorted(set(found))

def clean_old_bundles():
    for name in os.listdir(ROOT_DIR):
        is_old_txt = name.startswith(BUNDLE_PREFIX + "-") and name.endswith(".txt")
        is_old_zip = name.startswith("training-hub-dev-sources-") and name.endswith(".zip")
        if is_old_txt or is_old_zip:
            os.remove(os.path.join(ROOT_DIR, name))

def main():
    sources = collect_sources()
    stamp = datetime.now().strftime("%d-%m-%Y")
    manifest = {
        "schema_version": "training-hub-dev-manifest-v2",
        "bundle_format": "utf8-txt-chunked",
        "max_part_bytes": MAX_PART_BYTES,
        "updated_at": datetime.now().isoformat(timespec="seconds"),
        "file_count": len(sources),
        "sources": sources,
    }
    manifest_full = os.path.join(ROOT_DIR, MANIFEST_REL)
    os.makedirs(os.path.dirname(manifest_full), exist_ok=True)
    with open(manifest_full, "w", encoding="utf-8", newline="\n") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=4)
        f.write("\n")

    all_rel = [MANIFEST_REL.replace("\\", "/")] + sources
    parts = []
    cur_chunks = []
    cur_size = 0

    for rel in all_rel:
        full = os.path.join(ROOT_DIR, rel)
        with open(full, "r", encoding="utf-8-sig") as f:
            content = f.read().replace("\r\n", "\n")
        block = f"=== FILE: {rel} ===\n{content.rstrip()}\n=== END FILE: {rel} ===\n\n"
        block_size = len(block.encode("utf-8"))
        if cur_chunks and cur_size + block_size > MAX_PART_BYTES:
            parts.append("".join(cur_chunks))
            cur_chunks = [block]
            cur_size = block_size
        else:
            cur_chunks.append(block)
            cur_size += block_size

    if cur_chunks:
        parts.append("".join(cur_chunks))

    clean_old_bundles()
    written = []
    total = len(parts)
    for idx, body in enumerate(parts, 1):
        out_name = f"{BUNDLE_PREFIX}-{stamp}-part{idx}of{total}.txt"
        out_path = os.path.join(ROOT_DIR, out_name)
        header = (
            f"# TRAINING HUB DEV BUNDLE ({stamp}) - PARTE {idx}/{total}\n"
            f"# File totali nel manifest: {len(all_rel)}\n\n"
        )
        with open(out_path, "w", encoding="utf-8", newline="\n") as f:
            f.write(header + body)
        written.append(out_name)

    print("OK:", ", ".join(written))

if __name__ == "__main__":
    main()
