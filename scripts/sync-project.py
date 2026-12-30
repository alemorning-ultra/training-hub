from pathlib import Path
import json
import os
import re
import shutil
import subprocess
import sys

CFG_PATH = os.path.join("public", "data", "project-config.json")
UI_JS_PATH = os.path.join("public", "assets", "js", "ui-config.js")
HTML_PATHS = [os.path.join("public", "index.html"), os.path.join("public", "plan.html"), os.path.join("public", "trip.html"), os.path.join("public", "report.html")]

import importlib.util

def LoadScriptModule(mod_name, file_name):
    mod_path = os.path.join(os.path.dirname(__file__), file_name)
    spec = importlib.util.spec_from_file_location(mod_name, mod_path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod

STYLE_MOD = LoadScriptModule("code_style_checker", "code-style-checker.py")
NORM_MOD = LoadScriptModule("race_history_normalizer", "race-history-normalizer.py")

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
    },
    RegisterServiceWorker: function () {
        if (!("serviceWorker" in navigator)) return;
        const h = String(window.location.hostname || "").toLowerCase();
        const ok_proto = window.location.protocol === "https:" || h === "localhost" || h === "127.0.0.1";
        if (!ok_proto) return;
        window.addEventListener("load", function () {
            navigator.serviceWorker.register("./service-worker.js").catch(function () {});
        });
    }
};
window.TrainingHubUI.BindButtonHover();
window.TrainingHubUI.AttachInputClearButtons();
window.TrainingHubUI.BindModalGuard();
window.TrainingHubUI.BindBackToTopVisibility();
window.TrainingHubUI.RegisterServiceWorker();
"""
    return "window.TRAINING_HUB_UI = " + json.dumps(runtime, ensure_ascii=False, indent=4) + ";\n\n" + helpers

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
    cfg_tok = (json.load(open(CFG_PATH, "r", encoding="utf-8-sig")).get("schedule_tokens") or {})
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
            if isinstance(data.get("schedule"), dict) and isinstance(data.get("daily_logs"), list):
                prof_fp = os.path.join(ath_root, os.path.relpath(cur, ath_root).replace("\\", "/").split("/")[0], "profile.json")
                prof_d = json.load(open(prof_fp, "r", encoding="utf-8-sig")) if os.path.isfile(prof_fp) else {}
                lu = (prof_d.get("current_status") or {}).get("last_updated")
                active_id = next((pl.get("plan_id") for pl in (prof_d.get("plans") or []) if pl.get("status") == "active"), None)
                is_active = active_id and name == f"{active_id}.json"
                rest_prefs = tuple(cfg_tok.get("rest_prefixes") or ())
                non_run_marks = tuple(m.lower() for m in (cfg_tok.get("stop_markers") or ()) + (cfg_tok.get("non_run_markers") or ()))
                opt_mark = str(cfg_tok.get("optional_alt_marker") or "")
                opt_non_run = tuple(t.lower() for t in (cfg_tok.get("optional_non_run_terms") or ()))
                run_on = (prof_d.get("clinical_gate") or {}).get("run_unlocked") is True
                log_dates = {x.get("date") for x in data["daily_logs"] if isinstance(x, dict)}
                for wk in (data["schedule"].get("weeks") or []):
                    for dy in (wk.get("days") or []):
                        r_txt = str(dy.get("run") or "").strip()
                        r_low = r_txt.lower()
                        iso = dy.get("iso_date")
                        has_opt = bool(opt_mark) and opt_mark in r_txt
                        opt_tail = r_txt.split(opt_mark, 1)[1].lower() if has_opt else ""
                        opt_run = has_opt and not any(t in opt_tail for t in opt_non_run)
                        is_rest = bool(rest_prefs) and r_txt.startswith(rest_prefs) and not opt_run
                        no_run = is_rest or any(m in r_low for m in non_run_marks) or (is_active and iso == lu and not run_on)
                        ws_cur = dy.get("workout_spec")
                        if no_run and ws_cur:
                            raise SystemExit(f"STALE_WORKOUT_SPEC: {iso} in {fp}")
                        if no_run and str(dy.get("shoe") or "").strip():
                            raise SystemExit(f"STALE_SHOE: {iso} in {fp}")
                        if is_active and iso == lu and not no_run and (not run_on or not isinstance(ws_cur, dict) or not (ws_cur.get("steps") or [])):
                            raise SystemExit(f"CLINICAL_GATE_RUN_MISMATCH: {lu} in {prof_fp}")
                if is_active and lu and lu not in log_dates:
                    raise SystemExit(f"DAILY_LOG_MISSING: {lu} in {fp}")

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
        staged_errs = STYLE_MOD.CheckStagedDocsSync()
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
    style_errs = STYLE_MOD.CheckCodeStyleAndNaming(report_only=report_only)
    if report_only:
        print(f"REPORT_ONLY_TOTAL={len(style_errs)}")
        return
    CheckRuntimeAbstraction()
    CheckDocsIntegrity()
    CheckDataContracts()
    with open(CFG_PATH, "r", encoding="utf-8-sig") as f:
        cfg = json.load(f)
    NORM_MOD.NormalizeRacesHistories(check_only=check_only, effort_model=cfg.get("effort_model"), completeness_rules=cfg.get("completeness_rules"), disc_profiles=cfg.get("discipline_profiles"))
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