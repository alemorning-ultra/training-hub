function ComputeMinTransfers(parts, group_net) {
    const debtors = [], creditors = [];
    parts.forEach(function (p) {
        const v = Math.round((group_net[p.id] || 0) * 100) / 100;
        if (v < -0.005) debtors.push({ label: p.label, amt: -v });
        else if (v > 0.005) creditors.push({ label: p.label, amt: v });
    });
    debtors.sort(function (a, b) { return b.amt - a.amt; });
    creditors.sort(function (a, b) { return b.amt - a.amt; });
    const out = [];
    let i = 0, j = 0;
    while (i < debtors.length && j < creditors.length) {
        const pay = Math.min(debtors[i].amt, creditors[j].amt);
        if (pay > 0.005) out.push([debtors[i].label + " -> " + creditors[j].label, FmtItNum(pay) + " EUR"]);
        debtors[i].amt = Math.round((debtors[i].amt - pay) * 100) / 100;
        creditors[j].amt = Math.round((creditors[j].amt - pay) * 100) / 100;
        if (!(debtors[i].amt > 0.005)) i++;
        if (!(creditors[j].amt > 0.005)) j++;
    }
    return out;
}
function OpenTripEntityModal(title, items, fx, b_labels, slots, parts, club_lbl, page_num) {
    const PAGE_SIZE = window.TrainingHubUI ? window.TrainingHubUI.GetPageSize(10, 20) : 10;
    let dlg = document.getElementById("trip-entity-modal");
    if (!dlg) {
        dlg = Mk("dialog", "app-modal");
        dlg.id = "trip-entity-modal";
        const head = Mk("div", "app-modal-head");
        const st = Mk("strong", "", "");
        st.id = "trip-entity-title";
        const close_btn = Mk("button", "ui-btn", "Chiudi");
        close_btn.type = "button";
        close_btn.id = "close-trip-entity-btn";
        close_btn.addEventListener("click", function () { dlg.close(); });
        const body_wrap = Mk("div", "app-modal-body");
        body_wrap.id = "trip-entity-body";
        head.appendChild(st);
        head.appendChild(close_btn);
        dlg.appendChild(head);
        dlg.appendChild(body_wrap);
        document.body.appendChild(dlg);
    }
    dlg.querySelector("#trip-entity-title").textContent = title;
    const body = dlg.querySelector("#trip-entity-body");
    body.innerHTML = "";
    if (!items.length) {
        body.appendChild(Mk("p", "pending-strategy-note", "Nessuna spesa registrata."));
    } else {
        const total_pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
        const cur_page = Math.min(total_pages, Math.max(1, Number(page_num) || 1));
        const start = (cur_page - 1) * PAGE_SIZE;
        const page_items = items.slice(start, start + PAGE_SIZE);
        const tot = items.reduce(function (acc, ex) { return acc + ConvertToEur(ex.amount, ex.currency, fx); }, 0);
        const list_el = Mk("div", "trip-entity-list");
        page_items.forEach(function (ex) {
            const eur = ConvertToEur(ex.amount, ex.currency, fx);
            const b_key = ex.paid_by === "club" ? "club" : (ex.borne_by || "group");
            const b_txt = b_labels[b_key] ? ResolveTripSlots(b_labels[b_key], slots) : b_key;
            const row = Mk("div", "trip-entity-row");
            const left = Mk("div", "trip-entity-main");
            left.appendChild(Mk("div", "trip-entity-desc", ex.title || "-"));
            const meta_txt = "A carico di: " + b_txt + (ex.receipt_ref ? " · Rif. " + ex.receipt_ref : "");
            left.appendChild(Mk("div", "trip-entity-meta", meta_txt));
            row.appendChild(left);
            row.appendChild(Mk("div", "trip-entity-amt", FmtItNum(eur) + " EUR"));
            list_el.appendChild(row);
        });
        const tot_row = Mk("div", "trip-entity-row trip-entity-total");
        tot_row.appendChild(Mk("div", "trip-entity-desc", "Totale"));
        tot_row.appendChild(Mk("div", "trip-entity-amt", FmtItNum(tot) + " EUR"));
        list_el.appendChild(tot_row);
        body.appendChild(list_el);
        if (total_pages > 1 && window.TrainingHubUI) body.appendChild(window.TrainingHubUI.BuildPaginationBar({ current_page: cur_page, total_pages: total_pages, total_items: items.length, scroll_anchor: body, on_page_change: function (p) { OpenTripEntityModal(title, items, fx, b_labels, slots, parts, club_lbl, p); } }));
    }
    if (!dlg.open) dlg.showModal();
}

function RenderTripExpenses(ctx, d, slots, draft, key) {
    const root = document.getElementById("trip-expenses");
    if (!root) return;
    root.innerHTML = "";
    const fx = (d.meta && d.meta.fx_rates) || {}, parts = (d.participants || []).map(function (p) { return Object.assign({}, p, { label: ResolveTripSlots(p.label, slots) }); });
    const e_cfg = (d.meta && d.meta.expenses_config) || {};
    const f_lbls = e_cfg.field_labels || {}, b_labels = e_cfg.borne_labels || {};
    const club_lbl = (slots && slots.club_label) || e_cfg.club_fallback_label || "Club";
    const exp_h = Mk("h2", "", e_cfg.section_title || "Spese & Rendicontazione"); root.appendChild(exp_h);
    if (d.meta && d.meta.expenses_info_help) AttachSectionInfo(exp_h, ResolveTripSlots(d.meta.expenses_info_help, slots));
    const list = (d.shared_expenses || []).concat(draft.extra_expenses || []);
    const cap = Number((d.meta && d.meta.sponsor_grant_eur_per_athlete) || 0) * parts.length;
    const show_club = cap > 0 || list.some(function (ex) { return ex.paid_by === "club" || ex.borne_by === "club" || ex.funding_source === "club_direct"; });
    const is_multi = parts.length > 1;
    const group_net = {}, club_refund = {}, self_spent = {};
    parts.forEach(function (x) { group_net[x.id] = 0; club_refund[x.id] = 0; self_spent[x.id] = 0; });
    let club_used = 0;
    list.forEach(function (ex) {
        const eur = ConvertToEur(ex.amount, ex.currency, fx), payer = ex.paid_by || "";
        const borne = payer === "club" ? "club" : (ex.borne_by || (ex.funding_source === "club_direct" ? "club" : (is_multi ? "group" : "self")));
        if (borne === "self") { if (self_spent[payer] !== undefined) self_spent[payer] += eur; return; }
        if (borne === "club") { club_used += eur; if (payer !== "club" && club_refund[payer] !== undefined) club_refund[payer] += eur; return; }
        const sp = (ex.split_between && ex.split_between.length) ? ex.split_between : parts.map(function (x) { return x.id; });
        if (group_net[payer] !== undefined) group_net[payer] += eur;
        sp.forEach(function (pid) { if (group_net[pid] !== undefined) group_net[pid] -= eur / sp.length; });
    });
    const bal_items = parts.map(function (x) {
        const segs = [], g = group_net[x.id] || 0, r = club_refund[x.id] || 0, sf = self_spent[x.id] || 0;
        if (is_multi) segs.push((e_cfg.group_prefix || "Gruppo: ") + (g >= 0 ? "+" : "") + FmtItNum(g) + " EUR");
        if (sf > 0.005) segs.push((e_cfg.self_prefix || "Personali: ") + FmtItNum(sf) + " EUR");
        if (r > 0.005) segs.push((e_cfg.club_refund_prefix || "Società: +") + FmtItNum(r) + " EUR");
        return { label: x.label, value: segs.length ? segs.join(" | ") : "0,00 EUR", on_click: function () { OpenTripEntityModal(x.label, list.filter(function (ex) { return ex.paid_by === x.id; }), fx, b_labels, slots, parts, club_lbl); } };
    });
    if (show_club) {
        const diff = cap - club_used, base_club = FmtItNum(club_used) + " / " + FmtItNum(cap) + " EUR";
        const club_html = diff >= -0.005 ? (base_club + '<span class="trip-club-sub">' + (e_cfg.residual_prefix || "Residuo ") + FmtItNum(Math.max(0, diff)) + " EUR</span>") : (base_club + '<span class="trip-over-cap">' + (e_cfg.over_cap_prefix || "Extra +") + FmtItNum(Math.abs(diff)) + " EUR</span>");
        bal_items.push({ label: club_lbl, value_html: club_html, on_click: function () { OpenTripEntityModal(club_lbl, list.filter(function (ex) { return ex.paid_by === "club"; }), fx, b_labels, slots, parts, club_lbl); } });
    }
    RenderExtraSec(root, { type: "summary_grid", items: bal_items }, slots);
    const debt_items = is_multi ? ComputeMinTransfers(parts, group_net).map(function (pair) { return { label: pair[0], value: pair[1] }; }) : [];
    parts.forEach(function (p) { const ra = Math.round((club_refund[p.id] || 0) * 100) / 100; if (ra > 0.005) debt_items.push({ label: club_lbl + " -> " + p.label, value: FmtItNum(ra) + " EUR" }); });
    if (debt_items.length) { root.appendChild(Mk("h3", "", e_cfg.debts_title || "Debiti e rimborsi")); RenderExtraSec(root, { type: "summary_grid", items: debt_items }, slots); }
    const card = Mk("div", "card"), f = Mk("div", "trip-expense-form"), ti = Mk("input"), am = Mk("input"), cu = Mk("select"), pb = Mk("select"), bb = Mk("select"), rc = Mk("input"), bt = Mk("button", "ui-btn", e_cfg.submit_label || "Aggiungi spesa");
    const err_box = Mk("div", "trip-form-error"); err_box.setAttribute("role", "alert");
    ti.placeholder = e_cfg.title_placeholder || "Descrizione spesa"; am.type = "text"; am.inputMode = "decimal"; am.autocomplete = "off"; am.placeholder = e_cfg.amount_placeholder || "Importo"; bt.type = "button"; rc.placeholder = e_cfg.receipt_placeholder || "Opzionale";
    ["EUR"].concat(Object.keys(fx)).forEach(function (k) { const o = Mk("option", "", k); o.value = k; cu.appendChild(o); });
    parts.forEach(function (x) { const o = Mk("option", "", x.label); o.value = x.id; pb.appendChild(o); });
    if (show_club) { const oc = Mk("option", "", club_lbl); oc.value = "club"; pb.appendChild(oc); }
    Object.keys(b_labels).forEach(function (k) { if ((k === "group" && !is_multi) || (k === "club" && !show_club)) return; const o = Mk("option", "", ResolveTripSlots(b_labels[k], slots)); o.value = k; bb.appendChild(o); });
    const sync_borne = function () { const is_c = pb.value === "club"; if (is_c) bb.value = "club"; bb.disabled = is_c; };
    pb.onchange = sync_borne; sync_borne();
    const wrap_field = function (lbl_txt, ctrl, full) { const g = Mk("label", full ? "trip-field-group trip-field-full" : "trip-field-group"); g.appendChild(Mk("span", "trip-field-label", lbl_txt)); g.appendChild(ctrl); return g; };
    [wrap_field(f_lbls.description || "Descrizione *", ti, true), wrap_field(f_lbls.amount || "Importo *", am, false), wrap_field(f_lbls.currency || "Valuta *", cu, false), wrap_field(f_lbls.payer || "Chi paga *", pb, false), wrap_field(f_lbls.borne_by || "A carico di *", bb, false), wrap_field(f_lbls.receipt || "Ricevuta (opzionale)", rc, true), err_box, bt].forEach(function (el) { f.appendChild(el); });
    const submit_expense = function (ev) {
        if (ev) { ev.preventDefault(); ev.stopPropagation(); }
        const desc = ti.value.trim();
        const raw_amt = am.value.trim();
        const norm_amt = raw_amt.replace(",", ".");
        const amt_fmt_ok = /^\d+(?:\.\d{1,2})?$/.test(norm_amt);
        const amt = amt_fmt_ok ? Number(norm_amt) : NaN;
        const payer = pb.value;
        const borne = payer === "club" ? "club" : bb.value;
        const errs = [];
        if (!desc) errs.push("Descrizione obbligatoria");
        if (!raw_amt) errs.push("Importo obbligatorio");
        else if (!amt_fmt_ok || !(amt > 0)) errs.push("Importo non valido (solo numeri > 0, max 2 decimali)");
        if (!cu.value) errs.push("Valuta obbligatoria");
        if (!payer) errs.push("Chi paga obbligatorio");
        if (!borne) errs.push("A carico di obbligatorio");
        if (errs.length) {
            err_box.textContent = errs.join(" · ");
            err_box.classList.add("is-visible");
            return;
        }
        err_box.classList.remove("is-visible");
        err_box.textContent = "";
        const split_ids = borne === "group" ? parts.map(function (x) { return x.id; }) : (borne === "self" ? [payer] : []);
        draft.extra_expenses.push({
            id: "exp_" + Date.now(),
            date: window.TrainingHubUI ? window.TrainingHubUI.GetLocalIsoDate() : "",
            category: "other",
            title: desc,
            amount: amt,
            currency: cu.value,
            paid_by: payer,
            borne_by: borne,
            split_between: split_ids,
            receipt_ref: rc.value.trim() || null,
            visibility: borne === "self" ? "local" : "team"
        });
        SaveDraftState(key, draft);
        RenderTripExpenses(ctx, d, slots, draft, key);
        BuildTripSectionNav();
    };
    bt.onclick = submit_expense;
    f.addEventListener("keydown", function (ev) { if (ev.key === "Enter") submit_expense(ev); });
    card.appendChild(f); root.appendChild(card);
    document.getElementById("trip-share-summary-btn").onclick = async function () {
        const payload = BuildAiUpdatePayload(ctx, draft);
        const txt = JSON.stringify(payload, null, 2);
        if (navigator.share) {
            try { await navigator.share({ title: (d.meta && d.meta.title) || "Aggiornamento trasferta", text: txt }); return; } catch (e) {}
        }
        if (navigator.clipboard) {
            await navigator.clipboard.writeText(txt);
            const btn = document.getElementById("trip-share-summary-btn");
            if (btn) { btn.textContent = "Copiato!"; setTimeout(function () { btn.textContent = "Invia aggiornamento"; }, 2200); }
        }
    };
    document.getElementById("trip-reset-local-btn").onclick = function () {
        try { localStorage.removeItem(key); } catch (e) {}
        const fresh = LoadDraftState(key); RenderTripSections(d, slots, fresh, key); RenderTripExpenses(ctx, d, slots, fresh, key); BuildTripSectionNav();
    };
}
