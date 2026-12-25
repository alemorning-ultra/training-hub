function ResolveTripSlotsDeep(val, slots) {
    if (typeof val === "string") return ResolveTripSlots(val, slots);
    if (Array.isArray(val)) return val.map(function (it) { return ResolveTripSlotsDeep(it, slots); });
    if (!val || typeof val !== "object") return val;
    const out = {};
    Object.keys(val).forEach(function (k) { out[k] = ResolveTripSlotsDeep(val[k], slots); });
    return out;
}
function IsLocalHostEnv() {
    const h = String(window.location.hostname || "").toLowerCase();
    return h === "localhost" || h === "127.0.0.1" || h === "[::1]";
}
function ResolveTripSlots(raw, slots) {
    const rx = new RegExp("\\{\\{slot:([a-z0-9_-]+)\\}\\}", "gi");
    return String(raw || "").replace(rx, function (_, k) {
        return Object.prototype.hasOwnProperty.call(slots, k) ? slots[k] : "";
    });
}
function LoadDraftState(key) {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : { personal: {}, team: {}, extra_expenses: [] };
    } catch (e) {
        return { personal: {}, team: {}, extra_expenses: [] };
    }
}
function SaveDraftState(key, st) {
    try { localStorage.setItem(key, JSON.stringify(st)); } catch (e) {}
}
function ConvertToEur(amount, currency, fx) {
    const v = Number(amount) || 0, c = String(currency || "EUR").toUpperCase();
    const r = c === "EUR" ? 1 : (Number((fx || {})[c]) || 0);
    return r > 0 ? (v / r) : v;
}
function StripPrivacyKeys(val, blocked) {
    if (Array.isArray(val)) return val.map(function (it) { return StripPrivacyKeys(it, blocked); });
    if (!val || typeof val !== "object") return val;
    const out = {};
    Object.keys(val).forEach(function (k) {
        if (!blocked.has(k.toLowerCase())) out[k] = StripPrivacyKeys(val[k], blocked);
    });
    return out;
}
function BuildAiUpdatePayload(ctx, draft) {
    const b = "public/data/athletes/" + ctx.athlete + "/" + ctx.year + "/" + ctx.race;
    const raw_strip = window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.trip_privacy_strip_fields;
    if (!Array.isArray(raw_strip) || !raw_strip.length) throw new Error("Configurazione trip_privacy_strip_fields mancante.");
    const strip_fields = raw_strip;
    const blocked = new Set(strip_fields);
    const expenses = (draft.extra_expenses || []).filter(function (x) { return x && x.visibility !== "local"; });
    return {
        schema_version: "training-hub-trip-update-v1",
        athlete_id: ctx.athlete, season_year: ctx.year, race_slug: ctx.race,
        ai_merge_contract: { target_public_json: b + "-trip.json", target_local_json: b + "-trip.local.json", privacy_strip_fields: strip_fields, merge_strategy: "upsert_by_id_without_touching_training_or_clinical_gate" },
        team_checklist: StripPrivacyKeys(draft.team || {}, blocked),
        shared_expenses_delta: StripPrivacyKeys(expenses, blocked)
    };
}
function Mk(tag, cls, txt) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (txt !== undefined) el.textContent = String(txt || "");
    return el;
}
function RenderCardSec(root, sec, slots, draft, key) {
    if (sec.type === "steps" || sec.type === "bullets") {
        const tbl = Mk("table", "prose-kv-table"), tb = Mk("tbody");
        (sec.items || []).forEach(function (v, idx) {
            const raw = ResolveTripSlots(v, slots), sep = raw.indexOf(":");
            const tr = Mk("tr"), td1 = Mk("td"), td2 = Mk("td");
            const pref = sec.type === "steps" ? (idx + 1) + ". " : "";
            if (sep > 0) {
                Linkify(td1, pref + raw.slice(0, sep).trim());
                Linkify(td2, raw.slice(sep + 1).trim());
            } else {
                td1.textContent = sec.type === "steps" ? String(idx + 1) : "•";
                Linkify(td2, raw);
            }
            tr.appendChild(td1); tr.appendChild(td2); tb.appendChild(tr);
        });
        tbl.appendChild(tb); root.appendChild(tbl); return;
    }
    if (sec.type === "checklist") {
        const tbl = Mk("table", "prose-kv-table trip-checklist-table"), tb = Mk("tbody");
        (sec.items || []).forEach(function (it) {
            const b = it.scope === "personal" ? draft.personal : draft.team;
            const sv = b[it.id] || { checked: Boolean(it.checked), note: ResolveTripSlots(it.value || "", slots) };
            const tr = Mk("tr"), td1 = Mk("td"), td2 = Mk("td");
            const lbl = Mk("label", "trip-check-label"), cb = Mk("input"), inp = Mk("input", "trip-field-input");
            cb.type = "checkbox"; cb.checked = Boolean(sv.checked);
            inp.type = "text"; inp.value = String(sv.note || ""); inp.placeholder = ResolveTripSlots(it.placeholder || "", slots);
            cb.onchange = function () { b[it.id] = { checked: cb.checked, note: inp.value }; SaveDraftState(key, draft); };
            inp.onchange = cb.onchange;
            lbl.appendChild(cb); lbl.appendChild(Mk("span", "", ResolveTripSlots(it.label, slots)));
            td1.appendChild(lbl); td2.appendChild(inp); tr.appendChild(td1); tr.appendChild(td2); tb.appendChild(tr);
        });
        tbl.appendChild(tb); root.appendChild(tbl); return;
    }
    if (sec.type === "template_box") {
        const c = Mk("div", "card");
        c.appendChild(Mk("div", "card-title", ResolveTripSlots(sec.box_title || "", slots)));
        c.appendChild(Mk("p", "", ResolveTripSlots(sec.body || "", slots)));
        root.appendChild(c);
    }
}
function Linkify(el, s) {
    String(s || "").split(/(https?:\/\/[^\s),;]+|[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g).forEach(function (part, i) {
        if (!part) return;
        if (i % 2 === 0) { el.appendChild(document.createTextNode(part)); return; }
        const a = document.createElement("a");
        a.href = part.indexOf("@") !== -1 && part.indexOf("://") === -1 ? "mailto:" + part : part;
        a.textContent = part; a.target = "_blank"; a.rel = "noopener noreferrer"; a.className = "trip-inline-link";
        el.appendChild(a);
    });
}
function RenderExtraSec(root, sec, slots) {
    if (sec.type === "summary_grid") {
        const tbl = Mk("table", "prose-kv-table"), tb = Mk("tbody");
        (sec.items || []).forEach(function (it) { const tr = Mk("tr"), td1 = Mk("td"), td2 = Mk("td"); Linkify(td1, ResolveTripSlots(it.label, slots)); if (it.value_html) { td2.innerHTML = it.value_html; } else { Linkify(td2, ResolveTripSlots(it.value, slots)); } if (typeof it.on_click === "function") { tr.className = "trip-clickable-row"; tr.onclick = it.on_click; } tr.appendChild(td1); tr.appendChild(td2); tb.appendChild(tr); });
        tbl.appendChild(tb); root.appendChild(tbl);
    } else if (sec.type === "table") {
        const cols = sec.columns || [], tbl = Mk("table"), th = Mk("thead"), thr = Mk("tr"), tb = Mk("tbody");
        cols.forEach(function (c) { thr.appendChild(Mk("th", "", c)); }); th.appendChild(thr);
        (sec.rows || []).forEach(function (r) { const tr = Mk("tr"); r.forEach(function (v, ci) { const td = Mk("td"); Linkify(td, ResolveTripSlots(v, slots)); if (ci > 0 && cols[ci]) td.setAttribute("data-col-label", cols[ci]); tr.appendChild(td); }); tb.appendChild(tr); });
        tbl.appendChild(th); tbl.appendChild(tb); root.appendChild(tbl);
    }
}
function FmtItNum(n) {
    return Number(n).toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}
function ParseCurrencyRange(cell, prefix) {
    const esc = String(prefix || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const m = String(cell || "").match(new RegExp(esc + "([\\d.]+)\\s*-\\s*" + esc + "([\\d.]+)", "i"));
    return m ? [parseFloat(m[1].replace(/\./g, "")), parseFloat(m[2].replace(/\./g, ""))] : null;
}
function ApplyTripTableSums(d) {
    const fx_map = (d.meta && d.meta.fx_rates) || {};
    const n_part = (Array.isArray(d.participants) && d.participants.length) || 1;
    const sums = {};
    (d.sections || []).forEach(function (sec) {
        if (sec.type !== "table" || !sec.sum_key || !Array.isArray(sec.rows) || sec.rows.length < 2) return;
        const cur_code = sec.currency || Object.keys(fx_map)[0] || "";
        const fx = Number(fx_map[cur_code]) || 0;
        if (!fx) return;
        const cp = sec.currency_prefix !== undefined ? String(sec.currency_prefix) : (cur_code ? cur_code + " " : "");
        let z0 = 0, z1 = 0, cnt = 0;
        const rc = Array.isArray(sec.row_counts) ? sec.row_counts : [];
        for (let i = 0; i < sec.rows.length - 1; i++) {
            cnt += Number(rc[i]) || 0;
            const rg = ParseCurrencyRange(sec.rows[i][1], cp);
            if (rg) { z0 += rg[0]; z1 += rg[1]; }
        }
        const e0 = z0 / fx, e1 = z1 / fx;
        const fmt_c = function (v) { return cp + Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, "."); };
        const cl = String(sec.count_label || "").trim();
        const grp = ((cnt > 0 && cl) ? (cnt + " " + cl + ": ") : "") + fmt_c(z0) + "-" + fmt_c(z1) + " (" + FmtItNum(e0) + "-" + FmtItNum(e1) + " EUR) tot.";
        const pp = FmtItNum(e0 / n_part) + "-" + FmtItNum(e1 / n_part) + " EUR / persona";
        const last = sec.rows[sec.rows.length - 1];
        if (last.length >= 3) { last[1] = grp; last[2] = pp; }
        sums[sec.sum_key] = { group: grp, per_person: pp };
    });
    (d.sections || []).forEach(function (sec) {
        (sec.bindings || []).forEach(function (b) {
            const src = sums[b.sum_key];
            if (src && sec.rows && sec.rows[b.row] && b.col < sec.rows[b.row].length) {
                sec.rows[b.row][b.col] = b.mode === "per_person" ? src.per_person : src.group;
            }
        });
    });
}
function AttachSectionInfo(host, text) {
    const msg = String(text || "").trim();
    if (!host || !msg) return;
    const btn = Mk("button", "no-print trip-info-btn", "i");
    btn.type = "button";
    btn.title = "Informazioni sezione";
    btn.setAttribute("aria-label", "Informazioni sezione");
    btn.setAttribute("aria-expanded", "false");
    const panel = Mk("div", "no-print trip-info-panel", msg);
    panel.hidden = true;
    btn.onclick = function (ev) {
        ev.stopPropagation();
        const open = panel.hidden;
        panel.hidden = !open;
        btn.setAttribute("aria-expanded", open ? "true" : "false");
    };
    host.appendChild(btn);
    host.parentNode.insertBefore(panel, host.nextSibling);
}
function RenderTripSections(data, slots, draft, key) {
    const root = document.getElementById("trip-sections");
    root.innerHTML = "";
    (data.sections || []).forEach(function (sec) {
        const st = ResolveTripSlots(sec.title || "", slots).trim();
        if (st) {
            const h = Mk("h2", "", st);
            root.appendChild(h);
            if (sec.info_help) AttachSectionInfo(h, ResolveTripSlots(sec.info_help, slots));
        }
        if (sec.type === "media_strip") {
            const valid = (sec.items || []).filter(function (it) { return it && it.src; });
            if (!valid.length) return;
            const box = Mk("div", "trip-media-strip");
            valid.forEach(function (it) {
                const im = Mk("img", "trip-media-strip-img");
                im.onerror = function () { im.remove(); }; im.src = it.src; im.alt = ResolveTripSlots(it.alt || "", slots);
                box.appendChild(im);
            });
            const hdr = document.querySelector(".header"); (hdr && root.childNodes.length === 0 ? hdr : root).appendChild(box);
        } else { RenderExtraSec(root, sec, slots); RenderCardSec(root, sec, slots, draft, key); }
    });
}
function BuildTripSectionNav() {
    const toc = document.getElementById("trip-toc");
    const headings = Array.from(document.querySelectorAll("#trip-sections h2, #trip-expenses h2"));
    let sel = null;
    if (toc) {
        toc.innerHTML = "";
        toc.classList.toggle("is-hidden", !headings.length);
        sel = Mk("select", "watch-preview-select trip-toc-select");
        sel.id = "trip-toc-select";
        sel.setAttribute("aria-label", "Vai alla sezione");
        const ph = Mk("option", "", "Vai alla sezione...");
        ph.value = "";
        sel.appendChild(ph);
    }
    headings.forEach(function (h2, idx) {
        const info_btns = Array.from(h2.querySelectorAll(".trip-info-btn"));
        info_btns.forEach(function (b) { b.remove(); });
        const clean = String(h2.textContent || "").replace(/^\s*\d+\.\s*/, "").trim();
        const num = idx + 1;
        const sec_id = "trip-sec-" + num;
        h2.id = sec_id;
        h2.textContent = num + ". " + clean;
        info_btns.forEach(function (b) { h2.appendChild(b); });
        if (sel) {
            const opt = Mk("option", "", num + ". " + clean);
            opt.value = sec_id;
            sel.appendChild(opt);
        }
    });
    if (toc && sel && headings.length) {
        sel.onchange = function () {
            if (!sel.value) return;
            const target = document.getElementById(sel.value);
            if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
            sel.value = "";
        };
        const lbl = Mk("label", "trip-toc-label", "Indice");
        lbl.setAttribute("for", "trip-toc-select");
        toc.appendChild(lbl);
        toc.appendChild(sel);
    }
}
window.addEventListener("DOMContentLoaded", async function () {
    const q = new URLSearchParams(window.location.search);
    const ctx = { athlete: q.get("athlete") || "", year: q.get("year") || "", race: q.get("race") || "" };
    const b = "data/athletes/" + encodeURIComponent(ctx.athlete) + "/" + encodeURIComponent(ctx.year) + "/" + encodeURIComponent(ctx.race);
    let d = null;
    try {
        const r = await fetch(b + "-trip.json", { cache: "no-store" });
        if (!r.ok) { document.getElementById("trip-title").textContent = "Guida trasferta non trovata"; return; }
        d = await r.json();
    } catch (e) { document.getElementById("trip-title").textContent = "Errore caricamento guida trasferta"; return; }
    const s = Object.assign({}, d.public_slots || {});
    if (IsLocalHostEnv()) {
        const dash_lnk = document.getElementById("trip-dashboard-link"); if (dash_lnk) { if (ctx.athlete && ctx.year && ctx.race) { dash_lnk.href = "plan.html?athlete=" + encodeURIComponent(ctx.athlete) + "&year=" + encodeURIComponent(ctx.year) + "&race=" + encodeURIComponent(ctx.race); dash_lnk.textContent = "\u2190 Master Plan"; } dash_lnk.classList.remove("is-hidden"); }
        try { const lr = await fetch(b + "-trip.local.json", { cache: "no-store" }); if (lr.ok) Object.assign(s, (await lr.json()).overrides || {}); } catch (e) {}
    }
    const k = "trip:" + ctx.athlete + ":" + ctx.year + ":" + ctx.race, draft = LoadDraftState(k);
    let prof_id = {};
    try { const pfr = await fetch("data/athletes/" + encodeURIComponent(ctx.athlete) + "/profile.json", { cache: "no-store" }); if (pfr.ok) { const pfd = await pfr.json(); const mp = (pfd.plans || []).find(function (p) { return p.plan_id === ctx.race && (!ctx.year || String(p.season_year) === String(ctx.year)); }); prof_id = (mp && mp.header_identity) || {}; } } catch (e) {}
    let parent_id = {};
    try { const pr = await fetch(b + ".json", { cache: "no-store" }); if (pr.ok) { const pd = await pr.json(); parent_id = (pd.meta && pd.meta.header_identity) || {}; } } catch (e) {}
    const child_id = (d.meta && d.meta.header_identity) || {};
    const raw_title = child_id.title || parent_id.title || prof_id.title || (d.meta && d.meta.title) || "";
    const eff_media = Array.isArray(child_id.media) ? child_id.media : (Array.isArray(parent_id.media) ? parent_id.media : (Array.isArray(prof_id.media) ? prof_id.media : []));
    const resolved_media = eff_media.map(function (it) { return { src: ResolveTripSlots(it.src || "", s), alt: ResolveTripSlots(it.alt || "", s) }; });
    if (window.TrainingHubUI) window.TrainingHubUI.SetPageTitle(ResolveTripSlots(raw_title, s));
    if (window.TrainingHubUI && window.TrainingHubUI.RenderEventHeaderIdentity) {
        window.TrainingHubUI.RenderEventHeaderIdentity(document.getElementById("trip-title"), ResolveTripSlots(raw_title, s), resolved_media);
    }
    const sub = document.getElementById("trip-subtitle"); if (sub) { sub.innerHTML = ""; ResolveTripSlots(d.meta.subtitle || "", s).split("|").forEach(function (v) { if (v.trim()) sub.appendChild(Mk("span", "sub-line", v.trim())); }); }
    d = ResolveTripSlotsDeep(d, s);
    ApplyTripTableSums(d);
    RenderTripSections(d, s, draft, k);
    RenderTripExpenses(ctx, d, s, draft, k);
    BuildTripSectionNav();
});
