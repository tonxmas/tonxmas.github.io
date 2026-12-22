/* ที่เก็บข้อมูลแบบไม่ใช้เซิร์ฟเวอร์: ต้นไม้อยู่ใน localStorage ส่วนของขวัญและสวนกลุ่มอยู่ในตัวลิงก์
   เรียกแบบเดียวกับ server/api.php  XmasLocal(คำสั่ง, ข้อมูล, รหัส) */
window.XmasLocal = (function () {
'use strict';
/* ลำดับในรายการนี้ถูกใช้ในลิงก์ที่ส่งไปแล้ว: ของใหม่ให้ต่อท้ายเท่านั้น ห้ามสลับหรือลบ */
const KINDS = ['lights', 'beads', 'tinsel', 'ball', 'stripe', 'tiny', 'drop', 'bell', 'cane', 'star', 'heart', 'flake', 'bow', 'ginger', 'sock',
    'icicle', 'candle', 'cone', 'mitten', 'gift', 'tall', 'teddy', 'snowman', 'cat', 'train', 'lantern',
    'santa', 'deer', 'angel', 'bird', 'wreath', 'holly', 'globe', 'lolly', 'shroom', 'moon', 'letter', 'disco',
    'penguin', 'dog', 'elephant', 'nut', 'sled', 'tuktuk', 'cake', 'cocoa', 'poin', 'stripesock', 'giftsock', 'socks'];
const MAX_ITEMS = 160, MAX_TREES = 20, MAX_PLANTS = 60, MAX_MINE = 5;
const BAD = 'เปิดลิงก์นี้ไม่ได้ ลิงก์อาจถูกตัดระหว่างส่ง ลองขอลิงก์จากผู้ส่งอีกครั้ง';

/* ---------- ตรวจและจำกัดค่า ---------- */
const int = (v, lo, hi, def = 0) => Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : def;
const X = v => int(v, -118, 118), Y = v => int(v, -246, 38);           // สายพาด
const FX = v => int(v, -500, 500), FY = v => int(v, -500, 200);          // ของชิ้น วางได้ทั่วฉาก
const text = (v, max, lines) => [...String(v || '').replace(lines ? /[\x00-\x09\x0b-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g : /[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g, '').trim()].slice(0, max).join('');
function clean(d) {
    d = d || {}; const items = [];
    for (const it of (d.items || []).slice(0, MAX_ITEMS)) {
        const k = KINDS.indexOf(it[0]); if (k < 0) continue;
        if (k > 2) { items.push([it[0], int(it[1], 0, 6), FX(it[2]), FY(it[3]), int(it[4], 0, 6, 1)]); continue; }
        const p = (it[2] || []).slice(0, 160).map((v, i) => i % 2 ? Y(v) : X(v)); if (p.length % 2) p.pop(); if (p.length >= 4) items.push([it[0], int(it[1], 0, 6), p]);
    }
    return { v: 1, shape: int(d.shape, 0, 2), color: int(d.color, 0, 3), snow: int(d.snow, 0, 3), scene: int(d.scene, 0, 2), top: int(d.top, 0, 5), topColor: int(d.topColor, 0, 6, 1), topSize: int(d.topSize, 0, 4, 1), items };
}

/* ---------- ย่อข้อมูลลงลิงก์ทีละบิต ---------- */
class Out {
    constructor() { this.b = []; this.n = 0; }
    put(v, bits) { for (let i = bits - 1; i >= 0; i--) { if (this.n % 8 === 0) this.b.push(0); if (Math.floor(v / 2 ** i) % 2) this.b[this.b.length - 1] |= 128 >> this.n % 8; this.n++; } }
    text(s) { // อักษรไทยใช้ตัวละ 1 ไบต์
        const a = []; for (const ch of s) { const c = ch.codePointAt(0); if (c < 128) a.push(c); else if (c >= 0xe00 && c < 0xe60) a.push(c - 0xe00 + 128); else a.push(255, c >> 16, c >> 8 & 255, c & 255); }
        this.put(a.length, 11); a.forEach(c => this.put(c, 8));
    }
    design(d) {
        [[d.shape, 2], [d.color, 2], [d.snow, 2], [d.scene, 2], [d.top, 3], [d.topColor, 3], [d.topSize, 3], [d.items.length, 8]].forEach(a => this.put(...a));
        for (const it of d.items) {
            const k = KINDS.indexOf(it[0]); this.put(k, 8); this.put(it[1], 3);
            if (k > 2) { this.put(it[2] + 512, 10); this.put(it[3] + 512, 10); this.put(it[4], 3); continue; }
            const p = it[2], step = p.slice(2).map((v, i) => v - p[i]), w = Math.max(...step.map(v => Math.abs(v))).toString(2).length + 1;
            this.put(p.length / 2, 7); this.put(p[0] + 128, 8); this.put(p[1] + 256, 9); this.put(w, 4); step.forEach(v => this.put(v + 2 ** (w - 1), w));
        }
    }
    done() { const s = sum(this.b), a = [s >> 8, s & 255, ...this.b]; return btoa(a.map(c => String.fromCharCode(c)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '') + 'x'; }
}
class In {
    constructor(s) {
        let a; try { a = [...atob(s.replace(/x$/, '').replace(/-/g, '+').replace(/_/g, '/'))].map(c => c.charCodeAt(0)); } catch { throw new Error(BAD); }
        this.b = a.slice(2); this.n = 0; if (!s.endsWith('x') || a.length < 4 || sum(this.b) !== a[0] * 256 + a[1]) throw new Error(BAD);
    }
    get(bits) { let v = 0; while (bits--) { if (this.n >= this.b.length * 8) throw new Error(BAD); v = v * 2 + (this.b[this.n >> 3] >> 7 - this.n % 8 & 1); this.n++; } return v; }
    text() { let s = '', n = this.get(11); while (n-- > 0) { const c = this.get(8); if (c < 128) s += String.fromCharCode(c); else if (c < 255) s += String.fromCharCode(c - 128 + 0xe00); else { n -= 3; s += String.fromCodePoint(Math.min(0x10ffff, this.get(24))); } } return s; }
    design(wide) {
        const g = n => this.get(n), d = { shape: g(2), color: g(2), snow: g(2), scene: g(2), top: g(3), topColor: g(3), topSize: g(3), items: [] };
        for (let n = g(8); n > 0; n--) {
            const k = g(8), c = g(3); if (k > 2) { d.items.push([KINDS[k], c, wide ? g(10) - 512 : g(8) - 128, wide ? g(10) - 512 : g(9) - 256, g(3)]); continue; }
            const len = g(7), p = [g(8) - 128, g(9) - 256], w = g(4); while (p.length < len * 2) p.push(p[p.length - 2] + g(w) - 2 ** (w - 1)); d.items.push([KINDS[k], c, p]);
        }
        return clean(d);
    }
}
function sum(b) { let a = 1, c = 0; for (const v of b) { a = (a + v) % 251; c = (c + a) % 251; } return a * 256 + c; }
/* 1, 2 = ลิงก์รุ่นแรก (พิกัดแคบ) ยังเปิดได้ */
const GROVE = 4, GIFT = 5;   // 3 = ของขวัญก่อนมีฟอนต์และรูป
const PIC_MAX = 6000;
/* รูปในการ์ด: รับเฉพาะ WebP และ JPEG โดยดูจากไบต์จริง */
const picType = a => a[0] === 255 && a[1] === 216 && a[2] === 255 ? 'jpeg' : String.fromCharCode(...a.slice(0, 4)) === 'RIFF' && String.fromCharCode(...a.slice(8, 12)) === 'WEBP' ? 'webp' : '';
function picBytes(s) { const m = /^data:image\/(?:webp|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(s || ''); if (!m) return []; const a = [...atob(m[1])].map(c => c.charCodeAt(0)); return a.length <= PIC_MAX && picType(a) ? a : []; }
const picUrl = a => picType(a) ? `data:image/${picType(a)};base64,` + btoa(a.map(c => String.fromCharCode(c)).join('')) : '';
function packGift(to, from, message, design, font, pic) { const o = new Out(); o.put(GIFT, 8); o.text(to); o.text(from); o.text(message); o.put(int(font, 0, 15), 4); const a = picBytes(pic); o.put(a.length, 13); a.forEach(c => o.put(c, 8)); o.design(design); return o.done(); }
function openGift(s) { const i = new In(s), v = i.get(8); if (![1, 3, GIFT].includes(v)) throw new Error(BAD); const g = { to: text(i.text(), 40), from: text(i.text(), 40), message: text(i.text(), 400, true), font: 0, pic: '' }; if (v === GIFT) { g.font = i.get(4); g.pic = picUrl(Array.from({ length: i.get(13) }, () => i.get(8))); } g.design = i.design(v !== 1); return g; }
function packGrove(g) { const o = new Out(); o.put(GROVE, 8); o.text(g.code); o.text(g.name); o.put(g.plants.length, 8); for (const p of g.plants) { o.put(p.id, 31); o.put(p.at, 32); o.put(p.rev, 32); o.text(p.label); o.design(p.design); } return o.done(); }
function openGrove(s) {
    const i = new In(s), v = i.get(8); if (v !== GROVE && v !== 2) throw new Error(BAD);
    const g = { code: text(i.text(), 20), name: text(i.text(), 40), plants: [] };
    for (let n = i.get(8); n > 0; n--) g.plants.push({ id: i.get(31), at: i.get(32), rev: i.get(32), label: text(i.text(), 24), design: i.design(v === GROVE) });
    return g;
}

/* ---------- เก็บในเบราว์เซอร์ ---------- */
const KEY = 'xmas_data', now = () => Math.floor(Date.now() / 1000), rid = () => crypto.getRandomValues(new Uint32Array(1))[0] % 0x7ffffffe + 1;
function load() { let d = null; try { d = JSON.parse(localStorage.getItem(KEY)); } catch { /* ยังไม่มี หรือเบราว์เซอร์ปิดไว้ */ } return d && Array.isArray(d.trees) && Array.isArray(d.groves) ? d : { trees: [], groves: [] }; }
function keep(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { throw new Error('เบราว์เซอร์นี้ไม่ยอมให้เก็บข้อมูล ลองปิดโหมดส่วนตัวหรือใช้เบราว์เซอร์อื่น'); } }
const treeOf = (db, id) => { const t = db.trees.find(t => t.id === id); if (!t) throw new Error('ไม่พบต้นไม้ของคุณ'); return t; };
/* ต้นของเราในสวนใช้แบบล่าสุดเสมอ */
function fresh(db, g) { for (const p of g.plants) { const t = p.tree && db.trees.find(t => t.id === p.tree); if (t) { p.design = t.design; p.rev = Math.max(p.rev, t.at); } } return g; }
/* รวมต้นจากลิงก์เข้ากับสวนเดียวกันในเครื่อง: ต้นเดียวกันใช้แบบที่ใหม่กว่า ต้นที่เราถอนแล้วไม่กลับมา */
function merge(db, inc) {
    let g = db.groves.find(g => g.code === inc.code); if (!g) db.groves.unshift(g = { code: inc.code, name: inc.name, keeper: false, plants: [], gone: [] });
    for (const p of inc.plants) { if (g.gone.includes(p.id)) continue; const i = g.plants.findIndex(o => o.id === p.id); if (i < 0) { if (g.plants.length < MAX_PLANTS) g.plants.push(p); } else if (!g.plants[i].tree && p.rev > g.plants[i].rev) g.plants[i] = p; }
    return g;
}
const date = s => new Date(s * 1000).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });

const run = {
    me() { const db = load(); return { trees: [...db.trees].sort((a, b) => b.at - a.at).map(t => ({ id: t.id, design: t.design })), groves: db.groves.map(g => ({ code: g.code, name: g.name, n: g.plants.length })) }; },
    save({ id, design }) {
        const db = load(), d = clean(design); let t;
        if (id) t = treeOf(db, id); else { if (db.trees.length >= MAX_TREES) throw new Error(`มีต้นไม้ครบ ${MAX_TREES} ต้นแล้ว ลบต้นเก่าก่อนจึงจะเริ่มต้นใหม่ได้`); db.trees.push(t = { id: rid() }); }
        t.design = d; t.at = now(); keep(db); return { id: t.id };
    },
    delete({ id }) { const db = load(); treeOf(db, id); db.trees = db.trees.filter(t => t.id !== id); for (const g of db.groves) { g.plants.filter(p => p.tree === id).forEach(p => g.gone.push(p.id)); g.plants = g.plants.filter(p => p.tree !== id); } keep(db); return { ok: true }; },
    newGrove({ name }) { name = text(name, 40); if (!name) throw new Error('ตั้งชื่อสวนก่อน'); const db = load(), code = rid().toString(36) + rid().toString(36); db.groves.unshift({ code, name, keeper: true, plants: [], gone: [] }); keep(db); return { code }; },
    grove(code) {
        const db = load(); let g = db.groves.find(g => g.code === code);
        if (!g) { g = merge(db, openGrove(code)); try { keep(db); } catch { /* ดูได้แม้เก็บไม่ได้ */ } }
        fresh(db, g);
        return { code: g.code, name: g.name, total: g.plants.length, keeper: g.keeper, pack: packGrove(g), plants: g.plants.map(p => ({ id: p.id, label: p.label, date: date(p.at), mine: !!p.tree, design: p.design })) };
    },
    plant({ id, code, label }) {
        const db = load(), t = treeOf(db, id), g = db.groves.find(g => g.code === code); if (!g) throw new Error('ไม่พบสวนนี้'); label = text(label, 24); if (!label) throw new Error('ใส่ชื่อบนป้ายก่อน');
        let p = g.plants.find(p => p.tree === id);
        if (!p) {
            if (g.plants.filter(p => p.tree).length >= MAX_MINE) throw new Error(`ปลูกในสวนเดียวกันได้คนละ ${MAX_MINE} ต้น ถอนต้นเก่าก่อนจึงจะปลูกเพิ่มได้`);
            if (g.plants.length >= MAX_PLANTS) throw new Error(`สวนนี้เต็มแล้ว (${MAX_PLANTS} ต้น) สร้างสวนใหม่เพื่อปลูกเพิ่ม`);
            g.plants.push(p = { id: rid(), at: now(), tree: id });
        }
        p.label = label; p.rev = now(); p.design = t.design; keep(db); return { id: p.id };
    },
    unplant({ id }) { const db = load(); for (const g of db.groves) if (g.plants.some(p => p.id === id)) { g.gone.push(id); g.plants = g.plants.filter(p => p.id !== id); } keep(db); return { ok: true }; },
    newGift({ id, to, from, message, font, pic }) { const t = treeOf(load(), id); to = text(to, 40); from = text(from, 40); if (!to || !from) throw new Error('ใส่ชื่อผู้รับและชื่อผู้ส่งก่อน'); return { code: packGift(to, from, text(message, 400, true), t.design, font, pic) }; },
    gift: openGift,
};
const call = (a, body, code) => body ? run[{ grove: 'newGrove', gift: 'newGift' }[a] || a](body) : run[a](code);
call.pack = d => { const o = new Out(); o.design(clean(d)); return o.done(); }; call.open = s => new In(s).design(true);   // แบบต้นไม้อย่างเดียว ใช้ในสวนออนไลน์
return call;
})();
