import json
import os
import re
import subprocess
import sys

CFG_PATH = os.path.join("public", "data", "project-config.json")
UI_JS_PATH = os.path.join("public", "assets", "js", "ui-config.js")
HTML_PATHS = [os.path.join("public", "index.html"), os.path.join("public", "plan.html")]

def validate_all_json():
    for cur, dirs, files in os.walk("public"):
        dirs[:] = [d for d in dirs if d != "__pycache__"]
        for name in files:
            if name.endswith(".json"):
                with open(os.path.join(cur, name), "r", encoding="utf-8-sig") as f:
                    json.load(f)

def build_ui_js(cfg):
    runtime = {
        k: cfg[k]
        for k in ("version", "races_page_size", "pb_fields", "coach_only_block_titles", "export_labels", "button_selector", "rules_modal")
    }
    helpers = (
        "window.TrainingHubUI = {\n"
        "    IsCoachOnlyBlock: function (block) {\n"
        "        if (!block) return false;\n"
        "        if (block.audience === \"coach\") return true;\n"
        "        if (block.audience === \"athlete\") return false;\n"
        "        const up = String(block.title || \"\").toUpperCase();\n"
        "        return window.TRAINING_HUB_UI.coach_only_block_titles.some(function (t) {\n"
        "            return up.indexOf(t) !== -1;\n"
        "        });\n"
        "    },\n"
        "    FormatRoadPbs: function (pbs) {\n"
        "        if (!pbs) return \"\";\n"
        "        const items = [];\n"
        "        window.TRAINING_HUB_UI.pb_fields.forEach(function (f) {\n"
        "            const raw = pbs[f.key] || (f.alt ? pbs[f.alt] : \"\");\n"
        "            if (raw) items.push(f.label + \": \" + String(raw).split(\" \")[0]);\n"
        "        });\n"
        "        return items.join(\" &bull; \");\n"
        "    },\n"
        "    BindButtonHover: function () {\n"
        "        if (window.__th_hover_bound) return;\n"
        "        window.__th_hover_bound = true;\n"
        "        const sel = window.TRAINING_HUB_UI.button_selector;\n"
        "        let activeEl = null;\n"
        "        document.addEventListener(\"pointermove\", function (e) {\n"
        "            if (e.pointerType !== \"mouse\") return;\n"
        "            const hit = e.target.closest(sel);\n"
        "            if (hit === activeEl) return;\n"
        "            if (activeEl) activeEl.classList.remove(\"btn-hover-on\");\n"
        "            activeEl = (hit && !hit.disabled) ? hit : null;\n"
        "            if (activeEl) activeEl.classList.add(\"btn-hover-on\");\n"
        "        }, true);\n"
        "        document.addEventListener(\"mouseleave\", function () {\n"
        "            if (activeEl) { activeEl.classList.remove(\"btn-hover-on\"); activeEl = null; }\n"
        "        });\n"
        "    }\n"
        "};\n"
        "window.TrainingHubUI.BindButtonHover();\n"
    )
    return "window.TRAINING_HUB_UI = " + json.dumps(runtime, ensure_ascii=False, indent=4) + ";\n\n" + helpers

def main():
    check_only = "--check" in sys.argv
    validate_all_json()
    with open(CFG_PATH, "r", encoding="utf-8-sig") as f:
        cfg = json.load(f)
    ver = cfg["version"]
    expected_js = build_ui_js(cfg)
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