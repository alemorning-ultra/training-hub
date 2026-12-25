(function InitRulesModalAndRenumber() {

    function NormalizeLists(root) {
        let rule_idx = 1;
        root.querySelectorAll("ul").forEach(function (ul) {
            const rows = Array.from(ul.children)
                .filter(function (li) { return li.tagName === "LI"; })
                .map(function (li) {
                    const raw = li.innerHTML.trim();
                    const m = raw.match(/^<strong>([^<]+?):?<\/strong>\s*:?\s*([\s\S]+)$/i);
                    return m
                        ? "<tr><td>" + m[1].replace(/:$/, "").replace(/^Regola\s+\d+/i, function () { return "Regola " + (rule_idx++); }) + "</td><td>" + m[2] + "</td></tr>"
                        : '<tr><td colspan="2">' + raw + "</td></tr>";
                });
            if (!rows.length) return;
            const tbl = document.createElement("table");
            tbl.innerHTML = "<tbody>" + rows.join("") + "</tbody>";
            ul.replaceWith(tbl);
        });
    }

    function CollectRulesNodes() {
        const cfg = (window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.rules_modal) || {};
        const pats = cfg.include_patterns || [];
        const keep_re = new RegExp(pats.join("|"), "i");
        const strip_list = cfg.strip_intro_patterns || [];
        const overrides = cfg.title_overrides || {};
        const frag = document.createDocumentFragment();
        document.querySelectorAll("#section-clinical .card, #section-clinical .alert-box, #section-protocol .card, #section-protocol .alert-box").forEach(function (el) {
            const explicit = el.getAttribute("data-modal") === "rules";
            if (!explicit && (!pats.length || !keep_re.test(el.textContent || ""))) return;
            const cloned = el.cloneNode(true);
            cloned.className = "card";
            const head = cloned.querySelector(".card-title, .alert-title, strong.title");
            if (head) {
                head.className = "card-title";
                const up = (head.textContent || "").toUpperCase();
                Object.keys(overrides).forEach(function (k) {
                    if (up.indexOf(k.toUpperCase()) !== -1) head.textContent = overrides[k];
                });
                if (strip_list.some(function (k) { return up.indexOf(k.toUpperCase()) !== -1; })) {
                    const intro = cloned.querySelector("p");
                    if (intro) intro.remove();
                }
            }
            NormalizeLists(cloned);
            frag.appendChild(cloned);
        });
        return frag;
    }

    function Setup() {
        document.querySelectorAll(".coach-hidden-section").forEach(function (s) { s.classList.add("is-hidden"); });
        let idx = 1;
        document.querySelectorAll("h2").forEach(function (h2) {
            if (h2.closest(".coach-hidden-section") || h2.offsetParent === null) return;
            h2.textContent = idx + ". " + (h2.textContent || "").replace(/^\s*\d+\.\s*/, "").trim();
            idx++;
        });
        const btn = document.getElementById("open-rules-modal-btn");
        if (!btn || document.getElementById("rules-modal")) return;
        const cfg = (window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.rules_modal) || {};
        const dlg = document.createElement("dialog");
        dlg.id = "rules-modal";
        dlg.className = "rules-modal";
        dlg.innerHTML =
            '<div class="rules-modal-head"><strong>' + (cfg.title || "Regole") + "</strong>" +
            '<button type="button" class="ui-btn" id="close-rules-modal-btn">Chiudi</button></div>' +
            '<div class="rules-modal-body" id="rules-modal-body"></div>';
        document.body.appendChild(dlg);
        dlg.querySelector("#close-rules-modal-btn").addEventListener("click", function () { dlg.close(); });
        async function BuildSupplementsCard() {
            const sup_cfg = cfg.supplements_sections;
            if (!sup_cfg || !Array.isArray(sup_cfg.groups)) return null;
            const params = new URLSearchParams(window.location.search);
            let ath = params.get("athlete") || "";
            if (!ath) {
                const idx_res = await fetch("data/athletes/index.json", { cache: "no-store" });
                const idx_data = idx_res.ok ? await idx_res.json() : null;
                ath = (idx_data && (idx_data.default_athlete_id || (idx_data.athletes && idx_data.athletes[0] && idx_data.athletes[0].id))) || "";
            }
            if (!ath) return null;
            try {
                const res = await fetch("data/athletes/" + encodeURIComponent(ath) + "/profile.json", { cache: "no-store" });
                if (!res.ok) return null;
                const prof = await res.json();
                const sup = prof && prof.supplements;
                if (!sup) return null;
                const rows = [];
                sup_cfg.groups.forEach(function (g) {
                    const key_list = Array.isArray(g.keys) ? g.keys : [g.key];
                    const list = [];
                    key_list.forEach(function (k) {
                        if (Array.isArray(sup[k])) list.push.apply(list, sup[k]);
                    });
                    if (list.length) {
                        const cell_html = g.structured !== false
                            ? list.map(function (item) {
                                const m = String(item).match(/^([^(]+?)\s*\((.+)\)$/);
                                return m
                                    ? '<div class="rules-supp-item"><strong>' + m[1].trim() + "</strong><br>" + m[2].trim() + "</div>"
                                    : '<div class="rules-supp-item">' + item + "</div>";
                            }).join("")
                            : list.join(" &bull; ");
                        rows.push("<tr><td>" + g.label + "</td><td>" + cell_html + "</td></tr>");
                    }
                });
                if (!rows.length) return null;
                return rows.join("");
            } catch (err) {
                return null;
            }
        }
        btn.addEventListener("click", async function () {
            const body = dlg.querySelector("#rules-modal-body");
            body.innerHTML = "";
            body.appendChild(CollectRulesNodes());
            const sup_rows_html = await BuildSupplementsCard();
            if (sup_rows_html) {
                const sup_cfg = cfg.supplements_sections || {};
                const target_title = String(sup_cfg.target_card_title || "").toUpperCase();
                const target_card = Array.from(body.querySelectorAll(".card")).find(function (c) {
                    const t = c.querySelector(".card-title");
                    return t && target_title && (t.textContent || "").toUpperCase().indexOf(target_title) !== -1;
                });
                const target_body = target_card ? target_card.querySelector("tbody") : null;
                if (target_body) {
                    target_body.insertAdjacentHTML("beforeend", sup_rows_html);
                } else {
                    const card = document.createElement("div");
                    card.className = "card";
                    card.innerHTML = '<div class="card-title">' + (sup_cfg.title || "Integrazione") + "</div><table><tbody>" + sup_rows_html + "</tbody></table>";
                    body.appendChild(card);
                }
            }
            dlg.showModal();
        });
    }

    window.__th_setup_plan_ui = Setup;
})();
