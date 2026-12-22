/* Motore binario Garmin FIT (Fenix 8) + ZIP Store client-side (zero dipendenze) */
const FIT_EPOCH_OFFSET_SEC = 631065600;

function ComputeFitCrc16(byte_arr, start_idx, end_idx) {
    const crc_table = [
        0x0000, 0xCC01, 0xD801, 0x1400, 0xF001, 0x3C00, 0x2800, 0xE401,
        0xA001, 0x6C00, 0x7800, 0xB401, 0x5000, 0x9C01, 0x8801, 0x4400
    ];
    let crc = 0;
    for (let i = start_idx; i < end_idx; i++) {
        const b = byte_arr[i];
        let tmp = crc_table[crc & 0xF];
        crc = (crc >> 4) & 0x0FFF;
        crc = crc ^ tmp ^ crc_table[b & 0xF];
        tmp = crc_table[crc & 0xF];
        crc = (crc >> 4) & 0x0FFF;
        crc = crc ^ tmp ^ crc_table[(b >> 4) & 0xF];
    }
    return crc & 0xFFFF;
}

function ParsePaceToSeconds(pace_str) {
    if (!pace_str) return null;
    const clean = String(pace_str).replace(/["']/g, "").trim();
    const parts = clean.split(":");
    if (parts.length !== 2) return null;
    const mins = parseInt(parts[0], 10);
    const secs = parseInt(parts[1], 10);
    if (isNaN(mins) || isNaN(secs)) return null;
    return mins * 60 + secs;
}

function ExpandWorkoutSteps(steps) {
    const flat = [];
    for (let i = 0; i < steps.length; i++) {
        const st = steps[i];
        if (st.type === "repeat" && Array.isArray(st.steps)) {
            const start_idx = flat.length;
            for (let j = 0; j < st.steps.length; j++) {
                flat.push(st.steps[j]);
            }
            flat.push({
                type: "repeat_marker",
                repeat_from_idx: start_idx,
                repeat_count: st.repeat_count || 1
            });
        } else {
            flat.push(st);
        }
    }
    return flat;
}

function EncodeUtf8Bytes(str_val, max_len, allow_full_len) {
    const cap = allow_full_len ? max_len : Math.max(0, max_len - 1);
    const enc = new TextEncoder().encode(String(str_val || "").slice(0, cap));
    const out = new Uint8Array(max_len);
    out.set(enc);
    return out;
}

function BuildFitWorkoutBytes(workout_spec, iso_date, min_pace_sec) {
    const flat_steps = ExpandWorkoutSteps(workout_spec.steps || []);
    const wkt_name_bytes = EncodeUtf8Bytes(workout_spec.title || "Workout", 32);
    const sub_sport_id = workout_spec.sub_sport === "trail" ? 3 : 0;
    const fit_time = Math.max(1, Math.floor(Date.now() / 1000) - FIT_EPOCH_OFFSET_SEC);
    const serial_num = Math.abs((iso_date + workout_spec.title).split("").reduce(function (a, c) {
        return ((a << 5) - a + c.charCodeAt(0)) | 0;
    }, 1)) >>> 0;

    const chunks = [];
    function PushBytes(arr) { chunks.push(new Uint8Array(arr)); }

    // Definition & Data Msg 0: file_id (type=5 workout, manufacturer=1 garmin, product=65534, serial, time_created)
    PushBytes([0x40, 0x00, 0x00, 0x00, 0x00, 0x05, 0x00, 0x01, 0x00, 0x01, 0x02, 0x84, 0x02, 0x02, 0x84, 0x03, 0x04, 0x8C, 0x04, 0x04, 0x86]);
    const m0 = new ArrayBuffer(14);
    const v0 = new DataView(m0);
    v0.setUint8(0, 0x00); v0.setUint8(1, 5); v0.setUint16(2, 1, true); v0.setUint16(4, 65534, true);
    v0.setUint32(6, serial_num || 12345, true); v0.setUint32(10, fit_time, true);
    PushBytes(m0);

    // Definition & Data Msg 26: workout (sport=1 running, capabilities=32, num_valid_steps, wkt_name[32], sub_sport)
    PushBytes([0x41, 0x00, 0x00, 0x1A, 0x00, 0x05, 0x04, 0x01, 0x00, 0x05, 0x04, 0x8C, 0x06, 0x02, 0x84, 0x08, 0x20, 0x07, 0x0B, 0x01, 0x00]);
    const m26 = new ArrayBuffer(41);
    const v26 = new DataView(m26);
    v26.setUint8(0, 0x01); v26.setUint8(1, 1); v26.setUint32(2, 32, true); v26.setUint16(6, flat_steps.length, true);
    new Uint8Array(m26, 8, 32).set(wkt_name_bytes); v26.setUint8(40, sub_sport_id);
    PushBytes(m26);

    // Definition Msg 27: workout_step (msg_idx, name[24], dur_type, dur_val, tgt_type, tgt_val, low, high, intensity)
    PushBytes([0x42, 0x00, 0x00, 0x1B, 0x00, 0x09, 0xFE, 0x02, 0x84, 0x00, 0x18, 0x07, 0x01, 0x01, 0x00, 0x02, 0x04, 0x86, 0x03, 0x01, 0x00, 0x04, 0x04, 0x86, 0x05, 0x04, 0x86, 0x06, 0x04, 0x86, 0x07, 0x01, 0x00]);
    const int_map = { active: 0, rest: 1, warmup: 2, cooldown: 3 };
    for (let s = 0; s < flat_steps.length; s++) {
        const st = flat_steps[s];
        const m27 = new ArrayBuffer(46);
        const v27 = new DataView(m27);
        v27.setUint8(0, 0x02); v27.setUint16(1, s, true);
        new Uint8Array(m27, 3, 24).set(EncodeUtf8Bytes(st.name || st.type || "Step", 24));
        if (st.type === "repeat_marker") {
            v27.setUint8(27, 6); v27.setUint32(28, st.repeat_from_idx, true);
            v27.setUint8(32, 2); v27.setUint32(33, st.repeat_count, true);
            v27.setUint32(37, 0, true); v27.setUint32(41, 0, true); v27.setUint8(45, 0);
        } else {
            let dur_type = 5; let dur_val = 0;
            if (st.duration_type === "time" && st.duration_sec) { dur_type = 0; dur_val = Math.round(st.duration_sec * 1000); }
            else if (st.duration_type === "distance" && st.duration_m) { dur_type = 1; dur_val = Math.round(st.duration_m * 100); }
            let tgt_type = 2; let low_spd = 0; let high_spd = 0;
            if (st.target_type === "pace" && st.pace_min_km && st.pace_max_km) {
                const parsed_fast = ParsePaceToSeconds(st.pace_min_km);
                const fast_sec = min_pace_sec ? Math.max(min_pace_sec, parsed_fast) : parsed_fast;
                const slow_sec = Math.max(fast_sec, ParsePaceToSeconds(st.pace_max_km));
                tgt_type = 0; low_spd = Math.round(1000000 / slow_sec); high_spd = Math.round(1000000 / fast_sec);
            }
            v27.setUint8(27, dur_type); v27.setUint32(28, dur_val, true);
            v27.setUint8(32, tgt_type); v27.setUint32(33, 0, true);
            v27.setUint32(37, low_spd, true); v27.setUint32(41, high_spd, true);
            v27.setUint8(45, int_map[st.type] !== undefined ? int_map[st.type] : 0);
        }
        PushBytes(m27);
    }

    let data_len = 0;
    for (let c = 0; c < chunks.length; c++) data_len += chunks[c].length;
    const total = new Uint8Array(14 + data_len + 2);
    const hv = new DataView(total.buffer);
    hv.setUint8(0, 14); hv.setUint8(1, 0x20); hv.setUint16(2, 2132, true); hv.setUint32(4, data_len, true);
    total.set([0x2E, 0x46, 0x49, 0x54], 8);
    hv.setUint16(12, ComputeFitCrc16(total, 0, 12), true);
    let offset = 14;
    for (let c = 0; c < chunks.length; c++) { total.set(chunks[c], offset); offset += chunks[c].length; }
    hv.setUint16(offset, ComputeFitCrc16(total, 0, offset), true);
    return total;
}

function BuildZipStoreBytes(file_entries) {
    const crc_tbl = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
        let c = i;
        for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        crc_tbl[i] = c >>> 0;
    }
    function Crc32(buf) {
        let c = 0xFFFFFFFF;
        for (let i = 0; i < buf.length; i++) c = crc_tbl[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
        return (c ^ 0xFFFFFFFF) >>> 0;
    }
    const local_parts = []; const central_parts = []; let offset = 0;
    for (let f = 0; f < file_entries.length; f++) {
        const name_bytes = new TextEncoder().encode(file_entries[f].name);
        const data = file_entries[f].bytes; const crc = Crc32(data);
        const lh = new ArrayBuffer(30 + name_bytes.length); const lv = new DataView(lh);
        lv.setUint32(0, 0x04034B50, true); lv.setUint16(4, 20, true); lv.setUint32(14, crc, true);
        lv.setUint32(18, data.length, true); lv.setUint32(22, data.length, true); lv.setUint16(26, name_bytes.length, true);
        new Uint8Array(lh, 30).set(name_bytes);
        local_parts.push(new Uint8Array(lh), data);
        const cd = new ArrayBuffer(46 + name_bytes.length); const cv = new DataView(cd);
        cv.setUint32(0, 0x02014B50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
        cv.setUint32(16, crc, true); cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true);
        cv.setUint16(28, name_bytes.length, true); cv.setUint32(42, offset, true);
        new Uint8Array(cd, 46).set(name_bytes);
        central_parts.push(new Uint8Array(cd));
        offset += 30 + name_bytes.length + data.length;
    }
    let cd_size = 0; for (let i = 0; i < central_parts.length; i++) cd_size += central_parts[i].length;
    const eocd = new ArrayBuffer(22); const ev = new DataView(eocd);
    ev.setUint32(0, 0x06054B50, true); ev.setUint16(8, file_entries.length, true); ev.setUint16(10, file_entries.length, true);
    ev.setUint32(12, cd_size, true); ev.setUint32(16, offset, true);
    const out = new Uint8Array(offset + cd_size + 22); let pos = 0;
    for (let i = 0; i < local_parts.length; i++) { out.set(local_parts[i], pos); pos += local_parts[i].length; }
    for (let i = 0; i < central_parts.length; i++) { out.set(central_parts[i], pos); pos += central_parts[i].length; }
    out.set(new Uint8Array(eocd), pos);
    return out;
}

function TriggerBinaryDownload(bytes, filename, mime_type) {
    const blob = new Blob([bytes], { type: mime_type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
}
function ValidateRaceStrategyForExport(strategy_data, dictionary_data) {
    const errs = [];
    const dc = (dictionary_data && dictionary_data.display_constraints) || {};
    const max_lbl = dc.garmin_label_max_chars || 12;
    const max_note = (strategy_data.export_profile && strategy_data.export_profile.note_hard_max_chars) || dc.garmin_note_max_chars || 180;
    const ascii_rx = /^[A-Z0-9 +\/_:\-]+$/;
    const valid_states = new Set((dictionary_data && dictionary_data.slot_states) || []);
    const cp_types = (dictionary_data && dictionary_data.checkpoint_types) || {};
    const known_slots = new Set((strategy_data.loadout_slots || []).map(function (sl) { return sl.code; }));
    (strategy_data.checkpoints || []).forEach(function (c) { (c.actions || []).forEach(function (a) { if (a.slot) known_slots.add(a.slot); }); });
    (strategy_data.checkpoints || []).forEach(function (cp) {
        const lbl = String(cp.garmin_label || "");
        const note = String(cp.garmin_note || "");
        if (lbl.length > max_lbl || !ascii_rx.test(lbl)) errs.push(cp.code + ": garmin_label non valida");
        if (note.length > max_note || !ascii_rx.test(note)) errs.push(cp.code + ": garmin_note non valida");
        (cp.actions || []).forEach(function (act) {
            if (act.action === "EAT_FOOD" && (!cp_types[cp.type] || !cp_types[cp.type].allows_real_food)) errs.push(cp.code + ": EAT_FOOD non ammesso");
        });
        Object.entries(cp.slot_states_on_exit || {}).forEach(function (pair) {
            if (known_slots.size && !known_slots.has(pair[0])) errs.push(cp.code + ": slot non dichiarato " + pair[0]);
            if (valid_states.size && !valid_states.has(pair[1])) errs.push(cp.code + ": stato slot non valido " + pair[1]);
        });
    });
    return errs;
}
function ParseGpxTrackPoints(gpx_text) {
    const doc = new DOMParser().parseFromString(String(gpx_text || ""), "application/xml");
    const nodes = Array.from(doc.querySelectorAll("trkpt, rtept"));
    const pts = []; let cum_m = 0;
    nodes.forEach(function (nd) {
        const lat = parseFloat(nd.getAttribute("lat")), lon = parseFloat(nd.getAttribute("lon"));
        if (isNaN(lat) || isNaN(lon)) return;
        if (pts.length) {
            const p = pts[pts.length - 1], r = Math.PI / 180, dlat = (lat - p.lat) * r, dlon = (lon - p.lon) * r;
            const a = Math.sin(dlat / 2) ** 2 + Math.cos(p.lat * r) * Math.cos(lat * r) * Math.sin(dlon / 2) ** 2;
            cum_m += 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        }
        pts.push({ lat: lat, lon: lon, dist_m: cum_m });
    });
    const wpts = Array.from(doc.querySelectorAll("wpt")).map(function (nd) {
        const lat = parseFloat(nd.getAttribute("lat")), lon = parseFloat(nd.getAttribute("lon"));
        const name_el = nd.querySelector("name");
        return { lat: lat, lon: lon, name: name_el ? String(name_el.textContent || "").trim().toUpperCase() : "" };
    }).filter(function (w) { return !isNaN(w.lat) && !isNaN(w.lon); });
    pts.waypoints = wpts;
    return pts;
}
function BuildFitCourseBytes(gpx_text, strategy_data, dictionary_data) {
    const errs = ValidateRaceStrategyForExport(strategy_data, dictionary_data);
    if (errs.length) throw new Error(errs.join(" | "));
    const pts = ParseGpxTrackPoints(gpx_text);
    if (pts.length < 2) throw new Error("Traccia GPX priva di punti validi.");
    const exp = strategy_data.export_profile || {}, total_m = pts[pts.length - 1].dist_m || 1;
    const base_ts = Math.max(1, Math.floor(new Date((strategy_data.race_ref && strategy_data.race_ref.start_local) || Date.now()).getTime() / 1000) - FIT_EPOCH_OFFSET_SEC);
    const semi = function (deg) { return Math.round(deg * 2147483648 / 180) | 0; };
    const chunks = [], push = function (arr) { chunks.push(new Uint8Array(arr)); };
    push(Array.of(0x40, 0, 0, 0, 0, 5, 0, 1, 0, 1, 2, 0x84, 2, 2, 0x84, 3, 4, 0x8C, 4, 4, 0x86));
    const fid = new ArrayBuffer(14), fv = new DataView(fid); fv.setUint8(0, 0); fv.setUint8(1, 6); fv.setUint16(2, 1, true); fv.setUint16(4, 65534, true); fv.setUint32(6, 1, true); fv.setUint32(10, base_ts, true); push(fid);
    push(Array.of(0x41, 0, 0, 0x1F, 0, 2, 4, 1, 0, 5, 0x20, 7));
    const crs = new ArrayBuffer(34), cv = new DataView(crs); cv.setUint8(0, 1); cv.setUint8(1, 1); new Uint8Array(crs, 2, 32).set(EncodeUtf8Bytes(exp.track_name || "Course", 32)); push(crs);
    push(Array.of(0x42, 0, 0, 0x14, 0, 4, 0xFD, 4, 0x86, 0, 4, 0x85, 1, 4, 0x85, 5, 4, 0x86));
    let last_rec_ts = base_ts - 1;
    pts.forEach(function (pt) {
        const b = new ArrayBuffer(17), v = new DataView(b); v.setUint8(0, 2); v.setUint32(1, (last_rec_ts = Math.max(last_rec_ts + 1, base_ts + Math.round(pt.dist_m))), true);
        v.setInt32(5, semi(pt.lat), true); v.setInt32(9, semi(pt.lon), true); v.setUint32(13, Math.round(pt.dist_m * 100), true); push(b);
    });
    push(Array.of(0x43, 0, 0, 0x20, 0, 7, 0xFE, 2, 0x84, 1, 4, 0x86, 2, 4, 0x85, 3, 4, 0x85, 4, 4, 0x86, 5, 1, 0, 6, 12, 7));
    const enc_cfg = (dictionary_data && dictionary_data.fit_course_encoding) || {};
    const mg_num = Number(enc_cfg.memo_glob_mesg_num) || 145;
    const parent_num = Number(enc_cfg.parent_mesg_num) || 32;
    const parent_field = Number(enc_cfg.parent_field_num) || 6;
    const memo_max = Number(exp.note_hard_max_chars || enc_cfg.memo_max_bytes) || 180;
    const lbl_max = Number((dictionary_data && dictionary_data.display_constraints && dictionary_data.display_constraints.garmin_label_max_chars) || 12);
    push(Array.of(0x44, 0, 0, mg_num & 0xFF, (mg_num >> 8) & 0xFF, 5, 0xFA, 4, 0x86, 1, 2, 0x84, 2, 2, 0x84, 3, 1, 0x02, 4, memo_max, 0x0A));
    const cps = strategy_data.checkpoints || [], unit_map = (dictionary_data && dictionary_data.distance_unit_meters) || { km: 1000 };
    const unit_key = exp.distance_unit || "km", scale = Number(unit_map[unit_key]) || 1000;
    const max_m = cps.reduce(function (mx, c) { return Math.max(mx, Number(c[unit_key] !== undefined ? c[unit_key] : c.km) || 0); }, 0) * scale || 1;
    const fit_ratio = max_m > total_m ? (total_m / max_m) : 1;
    const wpts = Array.isArray(pts.waypoints) ? pts.waypoints.map(function (w) { return Object.assign({}, w, { used: false }); }) : [];
    const wpt_rad_m = Number(enc_cfg.waypoint_match_radius_m) || 150;
    const rad_rad = Math.PI / 180;
    const dist_m = function (a, b) {
        const dlat = (b.lat - a.lat) * rad_rad, dlon = (b.lon - a.lon) * rad_rad;
        const hv = Math.sin(dlat / 2) ** 2 + Math.cos(a.lat * rad_rad) * Math.cos(b.lat * rad_rad) * Math.sin(dlon / 2) ** 2;
        return 6371000 * 2 * Math.atan2(Math.sqrt(hv), Math.sqrt(1 - hv));
    };
    const exact_hits = cps.map(function (cp) {
        const code_up = String(cp.code || "").toUpperCase();
        const lbl_up = String(cp.garmin_label || "").toUpperCase();
        const hit = wpts.find(function (w) { return !w.used && w.name && (w.name === code_up || w.name === lbl_up); }) || null;
        if (hit) hit.used = true;
        return hit;
    });
    let last_cp_ts = last_rec_ts;
    cps.forEach(function (cp, idx) {
        const raw_val = Number(cp[unit_key] !== undefined ? cp[unit_key] : cp.km) || 0;
        const tm = Math.min(total_m, raw_val * scale * fit_ratio);
        const proj_pt = pts.find(function (p) { return p.dist_m >= tm; }) || pts[pts.length - 1];
        const near_hit = exact_hits.at(idx) ? null :
            wpts.filter(function (w) { return !w.used && dist_m(proj_pt, w) <= wpt_rad_m; })
                .sort(function (a, b) { return dist_m(proj_pt, a) - dist_m(proj_pt, b); }).at(0) || null;
        if (near_hit) near_hit.used = true;
        const mp = exact_hits.at(idx) || near_hit || proj_pt;
        const cb = new ArrayBuffer(20 + lbl_max), cpv = new DataView(cb); cpv.setUint8(0, 3); cpv.setUint16(1, idx, true); cpv.setUint32(3, (last_cp_ts = Math.max(last_cp_ts + 1, base_ts + Math.round(tm))), true);
        cpv.setInt32(7, semi(mp.lat), true); cpv.setInt32(11, semi(mp.lon), true); cpv.setUint32(15, Math.round(tm * 100), true); const tp_meta = ((dictionary_data && dictionary_data.checkpoint_types) || {})[cp.type] || {}; cpv.setUint8(19, Number(tp_meta.fit_point_type) || 0);
        new Uint8Array(cb, 20, lbl_max).set(EncodeUtf8Bytes(cp.garmin_label || cp.code, lbl_max, true)); push(cb);
        const mb = new ArrayBuffer(10 + memo_max), mv = new DataView(mb); mv.setUint8(0, 4); mv.setUint32(1, idx, true);
        mv.setUint16(5, parent_num, true); mv.setUint16(7, idx, true); mv.setUint8(9, parent_field);
        new Uint8Array(mb, 10, memo_max).set(EncodeUtf8Bytes(cp.garmin_note || "", memo_max, true)); push(mb);
    });
    let dlen = 0; chunks.forEach(function (c) { dlen += c.length; });
    const out = new Uint8Array(14 + dlen + 2), hv = new DataView(out.buffer);
    hv.setUint8(0, 14); hv.setUint8(1, 0x20); hv.setUint16(2, 2132, true); hv.setUint32(4, dlen, true); out.set(Array.of(0x2E, 0x46, 0x49, 0x54), 8);
    hv.setUint16(12, ComputeFitCrc16(out, 0, 12), true);
    let off = 14; chunks.forEach(function (c) { out.set(c, off); off += c.length; });
    hv.setUint16(off, ComputeFitCrc16(out, 0, off), true);
    return out;
}
