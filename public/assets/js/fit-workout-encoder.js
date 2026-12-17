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

function EncodeUtf8Bytes(str_val, max_len) {
    const enc = new TextEncoder().encode(String(str_val || "").slice(0, max_len - 1));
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
