import os
import re

def main():
    sha = os.environ["GITHUB_SHA"][:7]
    pat = re.compile(r"\.(css|js)(\?v=[a-zA-Z0-9_-]+)?" + chr(34))
    for root, _, files in os.walk("."):
        if ".git" in root:
            continue
        for name in files:
            if name.endswith(".html"):
                path = os.path.join(root, name)
                txt = open(path, encoding="utf-8").read()
                txt = pat.sub(lambda m: f".{m.group(1)}?v={sha}" + chr(34), txt)
                with open(path, "w", encoding="utf-8", newline="\n") as f:
                    f.write(txt)

if __name__ == "__main__":
    main()
