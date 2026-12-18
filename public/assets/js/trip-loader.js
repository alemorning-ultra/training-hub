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
    const c = Mk("div", "card");
    if (sec.type === "steps" || sec.type === "bullets") {
        const l = Mk(sec.type === "steps" ? "ol" : "ul");
        (sec.items || []).forEach(function (v) { const li = Mk("li"); Linkify(li, ResolveTripSlots(v, slots)); l.appendChild(li); });
        c.appendChild(l);
    } else if (sec.type === "template_box") {
        c.appendChild(Mk("div", "card-title", ResolveTripSlots(sec.box_title || "", slots)));
        c.appendChild(Mk("p", "", ResolveTripSlots(sec.body || "", slots)));
    } else if (sec.type === "checklist") {
        (sec.items || []).forEach(function (it) {
            const b = it.scope === "personal" ? draft.personal : draft.team;
            const sv = b[it.id] || { checked: Boolean(it.checked), note: ResolveTripSlots(it.value || "", slots) };
            const r = Mk("div", "rules-supp-item"), cb = Mk("input"), inp = Mk("input");
            cb.type = "checkbox"; cb.checked = Boolean(sv.checked);
            inp.type = "text"; inp.value = String(sv.note || ""); inp.placeholder = ResolveTripSlots(it.placeholder || "", slots);
            cb.onchange = function () { b[it.id] = { checked: cb.checked, note: inp.value }; SaveDraftState(key, draft); };
            inp.onchange = cb.onchange;
            r.appendChild(cb); r.appendChild(Mk("strong", "", " " + ResolveTripSlots(it.label, slots) + " ")); r.appendChild(inp); c.appendChild(r);
        });
    } else { return; }
    root.appendChild(c);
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
        (sec.items || []).forEach(function (it) { const tr = Mk("tr"), td1 = Mk("td"), td2 = Mk("td"); Linkify(td1, ResolveTripSlots(it.label, slots)); Linkify(td2, ResolveTripSlots(it.value, slots)); tr.appendChild(td1); tr.appendChild(td2); tb.appendChild(tr); });
        tbl.appendChild(tb); root.appendChild(tbl);
    } else if (sec.type === "table") {
        const cols = sec.columns || [], tbl = Mk("table"), th = Mk("thead"), thr = Mk("tr"), tb = Mk("tbody");
        cols.forEach(function (c) { thr.appendChild(Mk("th", "", c)); }); th.appendChild(thr);
        (sec.rows || []).forEach(function (r) { const tr = Mk("tr"); r.forEach(function (v, ci) { const td = Mk("td"); Linkify(td, ResolveTripSlots(v, slots)); if (ci > 0 && cols[ci]) td.setAttribute("data-col-label", cols[ci]); tr.appendChild(td); }); tb.appendChild(tr); });
        tbl.appendChild(th); tbl.appendChild(tb); root.appendChild(tbl);
    }
}
function RenderTripSections(data, slots, draft, key) {
    const root = document.getElementById("trip-sections");
    root.innerHTML = "";
    (data.sections || []).forEach(function (sec) {
        const st = ResolveTripSlots(sec.title || "", slots).trim();
        if (st) root.appendChild(Mk("h2", "", st));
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
function RenderTripExpenses(ctx, d, slots, draft, key) {
    const root = document.getElementById("trip-expenses");
    if (!root) return;
    root.innerHTML = "";
    root.appendChild(Mk("h2", "", "Spese & Rendicontazione"));
    const fx = (d.meta && d.meta.fx_rates) || {}, parts = d.participants || [];
    const list = (d.shared_expenses || []).concat(draft.extra_expenses || []);
    const paid = {}, owed = {};
    parts.forEach(function (x) { paid[x.id] = 0; owed[x.id] = 0; });
    let cand = 0;
    list.forEach(function (ex) {
        const eur = ConvertToEur(ex.amount, ex.currency, fx);
        if (ex.reimbursement_status === "candidate" || ex.reimbursement_status === "submitted") cand += eur;
        if (ex.funding_source === "club_direct") return;
        const sp = (ex.split_between && ex.split_between.length) ? ex.split_between : parts.map(function (x) { return x.id; });
        if (paid[ex.paid_by] !== undefined) paid[ex.paid_by] += eur;
        sp.forEach(function (pid) { if (owed[pid] !== undefined) owed[pid] += eur / sp.length; });
    });
    const cap = Number((d.meta && d.meta.sponsor_grant_eur_per_athlete) || 0) * parts.length;
    const card = Mk("div", "card");
    card.appendChild(Mk("p", "", parts.map(function (x) { const n = (paid[x.id] || 0) - (owed[x.id] || 0); return x.label + ": " + (n >= 0 ? "+" : "") + n.toFixed(2) + " EUR"; }).join(" | ")));
    card.appendChild(Mk("p", "", "Rimborso candidabile: " + cand.toFixed(2) + " / " + cap.toFixed(2) + " EUR"));
    const f = Mk("form", "trip-expense-form"), ti = Mk("input"), am = Mk("input"), cu = Mk("select"), pb = Mk("select"), rm = Mk("select"), fs = Mk("select"), rc = Mk("input"), bt = Mk("button", "ui-btn", "Aggiungi spesa");
    ti.required = true; ti.placeholder = "Descrizione spesa / gita"; am.type = "number"; am.step = "0.01"; am.required = true; am.placeholder = "Importo"; bt.type = "submit"; rc.placeholder = "Rif. ricevuta (Drive)";
    ["EUR"].concat(Object.keys(fx)).forEach(function (k) { const o = Mk("option", "", k); o.value = k; cu.appendChild(o); });
    parts.forEach(function (x) { const o = Mk("option", "", x.label); o.value = x.id; pb.appendChild(o); });
    const r_map = { not_eligible: "Non rimborsabile", candidate: "Candidabile", submitted: "Inviata", approved: "Approvata" };
    Object.entries(r_map).forEach(function (v) { const o = Mk("option", "", v[1]); o.value = v[0]; rm.appendChild(o); });
    [["athlete_advance", "Anticipo atleta"], ["club_direct", "Pagata da societa"]].forEach(function (v) { const o = Mk("option", "", v[1]); o.value = v[0]; fs.appendChild(o); });
    [ti, am, cu, pb, rm, fs, rc, bt].forEach(function (el) { f.appendChild(el); });
    f.onsubmit = function (ev) { ev.preventDefault(); draft.extra_expenses.push({ id: "exp_" + Date.now(), date: window.TrainingHubUI ? window.TrainingHubUI.GetLocalIsoDate() : "", category: "other", title: ti.value.trim(), amount: Number(am.value) || 0, currency: cu.value, paid_by: pb.value, split_between: parts.map(function (x) { return x.id; }), reimbursement_status: rm.value, funding_source: fs.value, receipt_ref: rc.value.trim() || null, visibility: "team" }); SaveDraftState(key, draft); RenderTripExpenses(ctx, d, slots, draft, key); };
    card.appendChild(f); root.appendChild(card);
    if (list.length) { RenderExtraSec(root, { type: "table", columns: ["Voce", "Pagato da", "Importo", "Rimborso", "Ricevuta"], rows: list.map(function (ex) { const p_obj = parts.find(function (p) { return p.id === ex.paid_by; }); const eur = ConvertToEur(ex.amount, ex.currency, fx); const amt = Number(ex.amount).toFixed(2) + " " + ex.currency + (ex.currency !== "EUR" ? " (~" + eur.toFixed(2) + " EUR)" : ""); return [ex.title, p_obj ? p_obj.label : (ex.paid_by || "-"), amt, r_map[ex.reimbursement_status] || ex.reimbursement_status, ex.receipt_ref || "-"]; }) }, slots); }
    document.getElementById("trip-export-delta-btn").onclick = function () {
        const b = new Blob([JSON.stringify(BuildAiUpdatePayload(ctx, draft), null, 4) + "\n"], { type: "application/json" });
        const a = Mk("a"); a.href = URL.createObjectURL(b); a.download = ctx.race + "-trip-update.json";
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
    };
    document.getElementById("trip-share-summary-btn").onclick = async function () {
        const txt = JSON.stringify(BuildAiUpdatePayload(ctx, draft), null, 2);
        if (navigator.share) { try { await navigator.share({ title: d.meta.title, text: txt }); return; } catch (e) {} }
        if (navigator.clipboard) await navigator.clipboard.writeText(txt);
    };
    document.getElementById("trip-reset-local-btn").onclick = function () {
        try { localStorage.removeItem(key); } catch (e) {}
        const fresh = LoadDraftState(key); RenderTripSections(d, slots, fresh, key); RenderTripExpenses(ctx, d, slots, fresh, key);
    };
}
function BuildTripSectionNav() {
    const toc = document.getElementById("trip-toc");
    const headings = Array.from(document.querySelectorAll("#trip-sections h2, #trip-expenses h2"));
    let sel = null;
    if (toc) {
        toc.innerHTML = "";
        toc.style.display = headings.length ? "" : "none";
        sel = Mk("select", "watch-preview-select trip-toc-select");
        sel.id = "trip-toc-select";
        sel.setAttribute("aria-label", "Vai alla sezione");
        const ph = Mk("option", "", "Vai alla sezione...");
        ph.value = "";
        sel.appendChild(ph);
    }
    headings.forEach(function (h2, idx) {
        const clean = String(h2.textContent || "").replace(/^\s*\d+\.\s*/, "").trim();
        const num = idx + 1;
        const sec_id = "trip-sec-" + num;
        h2.id = sec_id;
        h2.textContent = num + ". " + clean;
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
        const dash_lnk = document.getElementById("trip-dashboard-link"); if (dash_lnk) dash_lnk.style.display = "";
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
    if (window.TrainingHubUI && window.TrainingHubUI.RenderEventHeaderIdentity) {
        window.TrainingHubUI.RenderEventHeaderIdentity(document.getElementById("trip-title"), ResolveTripSlots(raw_title, s), resolved_media);
    }
    const sub = document.getElementById("trip-subtitle"); if (sub) { sub.innerHTML = ""; ResolveTripSlots(d.meta.subtitle || "", s).split("|").forEach(function (v) { if (v.trim()) sub.appendChild(Mk("span", "sub-line", v.trim())); }); }
    RenderTripSections(d, s, draft, k);
    RenderTripExpenses(ctx, d, s, draft, k);
    BuildTripSectionNav();
});
