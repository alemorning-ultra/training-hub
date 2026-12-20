import os
from pathlib import Path

sha = os.environ["GITHUB_SHA"][:7]
for path in Path("public").rglob("*.html"):
    txt = path.read_text(encoding="utf-8")
    out = []
    for line in txt.splitlines(keepends=True):
        if ("href=" in line or "src=" in line) and (".css" in line or ".js" in line):
            for ext in (".css", ".js"):
                marker = ext + "?v="
                if marker in line:
                    head, tail = line.split(marker, 1)
                    quote_idx = tail.find('"')
                    if quote_idx != -1:
                        line = head + marker + sha + tail[quote_idx:]
        out.append(line)
    path.write_text("".join(out), encoding="utf-8")