(function () {
'use strict';
const A = window.XmasArt, $ = id => document.getElementById(id);
if (!$('app')) return;
const app = $('app'), cv = $('cv'), cx = cv.getContext('2d'), nat = document.createElement('canvas'), nx = nat.getContext('2d');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const store = { get(k) { try { return localStorage.getItem(k) || ''; } catch { return ''; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* โหมดส่วนตัว */ } } };

let bgKey = '', view = 'load', W = 0, H = 0, S = 3, dpr = 1, baseY = 0, bg = null, dirty = true;
const blank = () => ({ v: 1, shape: 0, color: 0, snow: 0, scene: 0, top: 5, topColor: 1, topSize: 1, items: [] });
let design = blank(), treeId = null, trees = [], myGroves = [];

/* ================= เก็บข้อมูล: ในเบราว์เซอร์ (index.html) หรือเซิร์ฟเวอร์ (server/index.php) ================= */
const local = !document.documentElement.hasAttribute('data-server');
async function api(a, body, extra = '') {
    if (local) return window.XmasLocal(a, body, new URLSearchParams(extra).get('code'));
    let r;
    try {
        r = await fetch('api.php?a=' + a + extra, body ? { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Xmas': '1' }, body: JSON.stringify(body) } : {});
    } catch { throw new Error('เชื่อมต่อไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่'); }
    const d = await r.json().catch(() => ({ error: 'ระบบขัดข้องชั่วคราว ลองใหม่อีกครั้ง' }));
    if (!r.ok) throw new Error(d.error || 'ลองใหม่อีกครั้ง');
    return d;
}
let saveTimer = 0, saveChain = Promise.resolve(), unsaved = false;
function touch() { dirty = true; unsaved = true; $('saved').textContent = ''; clearTimeout(saveTimer); saveTimer = setTimeout(() => flush().catch(e => { $('saved').textContent = 'ยังไม่ได้บันทึก: ' + e.message; }), 900); }
/* บันทึกทีละคำขอตามลำดับ เพื่อไม่ให้ต้นใหม่ถูกสร้างซ้ำสองต้น */
function flush(force) {
    clearTimeout(saveTimer);
    return saveChain = saveChain.catch(() => {}).then(async () => {
        if (!(unsaved || (force && !treeId)) || (!treeId && !design.items.length && !force)) return;
        unsaved = false; const d = design;
        try {
            const r = await api('save', treeId ? { id: treeId, design: d } : { design: d });
            if (d !== design) return;
            treeId = r.id;
            const t = trees.find(t => t.id === r.id); if (t) t.design = d; else trees.unshift({ id: r.id, design: d });
            if (!unsaved) $('saved').textContent = 'บันทึกแล้ว';
        } catch (e) { unsaved = true; throw e; }
    });
}
addEventListener('visibilitychange', () => {
    if (document.hidden && unsaved && treeId) { if (local) { flush().catch(() => {}); return; } fetch('api.php?a=save', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', 'X-Xmas': '1' }, body: JSON.stringify({ id: treeId, design }) }).then(r => { if (r.ok) unsaved = false; }).catch(() => {}); }
});
let toastTimer; function toast(t) { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').hidden = true; }, 3800); }

/* ================= ผืนวาด ================= */
function resize() {
    const r = $('stage').getBoundingClientRect(); if (!r.width || !r.height) return;
    dpr = Math.max(1, devicePixelRatio || 1); cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    if (view === 'grove') S = Math.max(1, Math.round(gv.zoom * dpr)); else {
        const top = view === 'gift' ? (innerWidth <= 1080 ? 60 : 130) : innerWidth <= 860 ? 44 : 30;
        S = Math.max(1, Math.floor(Math.min(cv.width / 214, (cv.height - top * dpr) / viewH(curDesign()))));
    }
    W = Math.ceil(cv.width / S); H = Math.ceil(cv.height / S); nat.width = W; nat.height = H; nx.imageSmoothingEnabled = false;
    if (view === 'grove') { bgKey = ''; layoutGrove(); } else { baseY = H - 40 - Math.max(0, Math.round((H - 300) * .3));
        // หน้าของขวัญ: จอแคบยกต้นขึ้นไปใต้เมนูให้การ์ดอยู่ข้างล่าง จอกว้างเว้นที่ให้ปุ่มเปิดกล่อง
        if (view === 'gift') baseY = Math.min(baseY, innerWidth <= 1080 ? Math.max(viewH(curDesign()) - 44 + Math.ceil(56 * dpr / S), Math.round(H * .46)) : H - Math.ceil(195 * dpr / S)); const key = [curDesign().scene, W, H, baseY].join(); if (key !== bgKey) { bgKey = key; bg = A.scene(curDesign().scene, W, H, baseY - 36); makeFlakes(W * H / 1500); } }
    dirty = true;
}
/* ความสูงที่ต้องเห็น: เผื่อของบนยอดชิ้นใหญ่ */
const viewH = d => Math.max(282, d.top < 5 ? A.SHAPES[d.shape].h + 50 + 18 * A.SIZES[d.topSize === undefined ? 1 : d.topSize] : 0);
let flakes = [];
function makeFlakes(n) { const r = A.rng(7); flakes = Array.from({ length: Math.min(260, n | 0) }, () => ({ x: r() * W, y: r() * H, v: 7 + r() * 16, s: r() < .16 ? 2 : 1, p: r() * 6.3 })); }
function snow(t) { nx.fillStyle = '#fff'; for (const f of flakes) { const y = (f.y + (still.matches ? 0 : t * f.v)) % H, x = (f.x + Math.sin(t * .6 + f.p) * 7 + W) % W; nx.globalAlpha = f.s > 1 ? .95 : .7; nx.fillRect(x | 0, y | 0, f.s, f.s); } nx.globalAlpha = 1; }
const curDesign = () => view === 'gift' && gift ? gift.design : design;

let sprite = null, last = 0;
function frame(ms) {
    requestAnimationFrame(frame);
    if (!W || (!dirty && ms - last < (still.matches ? 1000 : 70))) return;
    const t = still.matches ? 1 : ms / 1000, dt = Math.min(.2, (ms - last) / 1000); last = ms;
    if (view === 'grove') { drawGrove(t, dt); dirty = false; return; }
    if (view === 'load' || !bg) return;
    if (dirty || !sprite) { const d = curDesign(); sprite = A.renderTree(drag && drag.it ? { ...d, items: d.items.filter(i => i !== drag.it) } : d); dirty = false; }
    paintScene(nx, t);
    if (view === 'edit') paintCursor(t);
    if (bg.snow) snow(t);
    cx.imageSmoothingEnabled = false; cx.drawImage(nat, 0, 0, W * S, H * S);
}
function paintScene(x, t) {
    const ox = (W >> 1) - A.BX, oy = baseY - A.BY, g = view === 'gift' && gift;
    x.drawImage(bg.c, 0, 0); if (bg.fire) A.drawFire(x, bg.fire, t); A.drawLights(x, bg.lights, 0, 0, t);
    const k = g ? g.k(t) : { tree: 1 };
    A.treeShadow(x, W >> 1, baseY + 4, k.tree > .5 ? [84, 62, 98][curDesign().shape] : 56);
    if (k.tree > 0) {
        const h = Math.round(A.BY * k.tree / 6) * 6;     // โตเป็นขั้น ๆ ให้เข้ากับพิกเซล
        if (k.tree >= 1) { x.drawImage(sprite.c, ox, oy); A.drawLights(x, sprite.lights, ox, oy, t); }
        else if (h > 0) x.drawImage(sprite.c, 0, 0, A.TW, A.BY + 6, ox + ((A.TW - A.TW * k.tree) >> 1), baseY - h, Math.round(A.TW * k.tree), h + 6);
    }
    // ของที่มุมและขอบฉาก: จอแคบกว่าตอนแต่งจะขยับเข้ามาอยู่ริมจอ
    const out = k.tree > .6 ? curDesign().items.filter(i => A.far(i) && !(drag && drag.it === i)) : [];
    if (out.length) { const lights = []; x.globalAlpha = Math.min(1, (k.tree - .6) / .4); for (const it of out) A.putItem(x, show(it), W >> 1, baseY, lights); x.globalAlpha = 1; if (k.tree >= 1) A.drawLights(x, lights, 0, 0, t); }
    if (g && k.box > 0) {
        const b = A.bigGift(), X = (W >> 1) - 50 + k.shake, Y = baseY - 64; x.globalAlpha = k.box > .66 ? 1 : k.box > .33 ? .66 : .33;
        x.drawImage(b.body, X, Y); x.globalAlpha = k.lidA; if (k.lidA > 0) x.drawImage(b.lid, X - 10 + k.lidX, Y - 44 - k.lidY); x.globalAlpha = 1;
    }
    if (g && g.bits) for (const b of g.bits) { const q = t - g.t0 - .35; if (q < 0 || q > 3.4) continue; x.fillStyle = b.c; x.fillRect((W / 2 + b.vx * q) | 0, (baseY - 60 + b.vy * q + 62 * q * q) | 0, b.s, b.s); }
}

/* ================= แต่งต้น ================= */
let tool = 'ball', drag = null, sel = null, ptr = null, tab = 'hang', undoStack = [], keyCur = false;
const colorOf = { ...A.DEFCOL }, sizeOf = {}, szOf = k => sizeOf[k] === undefined ? 1 : sizeOf[k], sz = it => it[4] === undefined ? 1 : it[4];
const isStr = it => Array.isArray(it[2]), STR = { lights: 'ไฟกะพริบ', beads: 'ลูกปัด', tinsel: 'สายรุ้ง' };
const ground = new Set(A.GROUND.map(g => g[0]));
function snap() { undoStack.push(JSON.stringify(design)); if (undoStack.length > 60) undoStack.shift(); $('undo').disabled = false; }
function undo() { const s = undoStack.pop(); if (!s) return; design = JSON.parse(s); sel = null; resize(); touch(); ui(); }
const at = ev => { const r = cv.getBoundingClientRect(); return { x: Math.round((ev.clientX - r.left) * dpr / S - W / 2), y: Math.round((ev.clientY - r.top) * dpr / S - baseY) }; };
/* วางของได้ทั่วฉากที่เห็นบนจอ ส่วนสายพาดอยู่ได้เฉพาะรอบต้น */
const inX = v => { const m = Math.max(20, Math.min(500, (W >> 1) - 8)); return clamp(Math.round(v), -m, m); }, inY = v => clamp(Math.round(v), Math.max(-500, 10 - baseY), Math.min(200, H - baseY - 6));
const strX = v => clamp(Math.round(v), -118, 118), strY = v => clamp(Math.round(v), -246, 32);
const show = it => isStr(it) || !A.far(it) ? it : [it[0], it[1], inX(it[2]), inY(it[3]), it[4]];
function hit(p) {
    for (let i = design.items.length - 1; i >= 0; i--) {
        const it = design.items[i];
        if (isStr(it)) for (const a of A.fitString(it[2], design)) { for (let j = 0; j + 3 < a.length; j += 2) { const dx = a[j + 2] - a[j], dy = a[j + 3] - a[j + 1], q = clamp(((p.x - a[j]) * dx + (p.y - a[j + 1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); if (Math.hypot(p.x - a[j] - dx * q, p.y - a[j + 1] - dy * q) < 5) return it; } }
        else { const g = ground.has(it[0]), k = A.SIZES[sz(it)], s = show(it), dx = p.x - s[2], dy = p.y - s[3] - (g ? 12 - 14 * k : 0); if (Math.abs(dx) < Math.max(6, (g ? 14 : it[0] === 'tiny' ? 5 : 9) * k) && Math.abs(dy) < Math.max(6, (g ? 15 : it[0] === 'tiny' ? 5 : 11) * k)) return it; }
    }
    return null;
}
function boxOf(it) {
    if (isStr(it)) { const f = A.fitString(it[2], design).flat(), a = f.length ? f : it[2], xs = a.filter((_, i) => !(i % 2)), ys = a.filter((_, i) => i % 2); return [Math.min(...xs) - 5, Math.min(...ys) - 5, Math.max(...xs) + 5, Math.max(...ys) + 9]; }
    it = show(it); const k = A.SIZES[sz(it)], g = ground.has(it[0]), w = Math.round((g ? 18 : 12) * k), cy = g ? 12 - 16 * k : 0; return [it[2] - w, Math.round(it[3] + cy - w), it[2] + w, Math.round(it[3] + cy + w)];
}
const corner = p => { if (!sel || isStr(sel)) return false; const b = boxOf(sel); return [b[0], b[2]].some(x => Math.abs(p.x - x) < 5) && [b[1], b[3]].some(y => Math.abs(p.y - y) < 5); };
const nearest = k => A.SIZES.reduce((a, v, i) => Math.abs(v - k) < Math.abs(A.SIZES[a] - k) ? i : a, 0);
function full() { if (design.items.length < 160) return false; toast('ต้นนี้ใส่ครบ 160 ชิ้นแล้ว ลบบางชิ้นก่อนจึงจะใส่เพิ่มได้'); return true; }
function place(p) { if (full()) return; snap(); design.items.push([tool, colorOf[tool], inX(p.x), inY(p.y), szOf(tool)]); touch(); ui(); }
function erase(it) { snap(); design.items = design.items.filter(i => i !== it); sel = null; touch(); ui(); }

cv.addEventListener('pointerdown', ev => {
    if (ev.button) return; keyCur = false;
    if (view === 'grove') return groveDown(ev);
    if (view === 'gift') return openGift();
    if (view !== 'edit') return;
    cv.setPointerCapture(ev.pointerId); const p = ptr = at(ev);
    if (tool === 'erase') { const it = hit(p); if (it) erase(it); return; }
    if (tool === 'hand' && corner(p)) { const g = ground.has(sel[0]), s = show(sel); drag = { it: sel, rs: Math.max(2, g ? Math.abs(p.x - s[2]) : Math.hypot(p.x - s[2], p.y - s[3])) / A.SIZES[sz(sel)], orig: JSON.stringify(sel), before: JSON.stringify(design) }; dirty = true; return; }
    if (tool === 'hand') { const it = sel = hit(p); if (it) drag = { it, from: p, orig: JSON.stringify(it), before: JSON.stringify(design) }; ui(); dirty = true; return; }
    if (STR[tool]) { if (!full()) drag = { pts: [strX(p.x), strY(p.y)] }; return; }
    drag = { stamp: true };
});
cv.addEventListener('pointermove', ev => {
    if (view === 'grove') return groveMove(ev);
    if (view !== 'edit' || (drag && !keyCur && !ev.buttons)) return; const p = ptr = at(ev);
    if (drag && drag.pts) { const a = drag.pts, n = a.length, x = strX(p.x), y = strY(p.y); if (n < 158 && Math.hypot(x - a[n - 2], y - a[n - 1]) >= 6) a.push(x, y); }
    if (drag && drag.rs) { const it = drag.it, s = show(it); it[4] = nearest((ground.has(it[0]) ? Math.abs(p.x - s[2]) : Math.hypot(p.x - s[2], p.y - s[3])) / drag.rs); showSize(); }
    else if (drag && drag.it) { const o = show(JSON.parse(drag.orig)), dx = p.x - drag.from.x, dy = p.y - drag.from.y; if (isStr(o)) drag.it[2] = o[2].map((v, i) => i % 2 ? strY(v + dy) : strX(v + dx)); else if (dx || dy) { drag.it[2] = inX(o[2] + dx); drag.it[3] = inY(o[3] + dy); } }
    if (tool === 'hand' && !drag) cv.style.cursor = corner(p) ? 'nwse-resize' : hit(p) ? 'grab' : 'default';
});
function up(ev, cancel) {
    if (view === 'grove') return groveUp(ev, cancel);
    const d = drag; drag = null; if (!d) return; dirty = true;
    if (d.it) { if (JSON.stringify(d.it) !== d.orig) { undoStack.push(d.before); $('undo').disabled = false; touch(); } }
    else if (!cancel && d.pts) { if (d.pts.length >= 6 && A.fitString(d.pts, design).length) { snap(); design.items.push([tool, colorOf[tool], d.pts]); touch(); ui(); } else toast('ลากเป็นเส้นพาดไปบนต้นไม้'); }
    else if (!cancel && d.stamp) place(at(ev));
    if (ev.pointerType === 'touch') ptr = null;
}
cv.addEventListener('pointerup', ev => up(ev)); cv.addEventListener('pointercancel', ev => up(ev, true));
cv.addEventListener('pointerleave', () => { if (!drag && !keyCur) ptr = null; });

/* คีย์บอร์ด: ลูกศรเลื่อนตำแหน่ง Enter วาง */
cv.addEventListener('keydown', ev => {
    const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key];
    if (view === 'grove') { if (m) { ev.preventDefault(); gv.x += m[0] * 40; clampCam(); dirty = true; } return; }
    if (view === 'gift') { if (ev.key === 'Enter') openGift(); return; }
    if (m) { ev.preventDefault(); keyCur = true; const n = ev.shiftKey ? 12 : 4; ptr = ptr || { x: 0, y: -90 }; ptr = { x: inX(ptr.x + m[0] * n), y: inY(ptr.y + m[1] * n) }; if (drag && drag.pts) drag.pts.push(strX(ptr.x), strY(ptr.y)); }
    if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault(); if (!ptr) { ptr = { x: 0, y: -90 }; keyCur = true; return; }
        if (tool === 'hand') { sel = hit(ptr); dirty = true; ui(); } else if (tool === 'erase') { const it = hit(ptr); if (it) erase(it); }
        else if (STR[tool]) { if (drag) up(ev); else if (!full()) drag = { pts: [strX(ptr.x), strY(ptr.y)] }; } else place(ptr);
    }
});
addEventListener('keydown', ev => {
    if (view !== 'edit' || /INPUT|TEXTAREA|SELECT/.test(ev.target.tagName) || $('dlg').open) return;
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z') { ev.preventDefault(); undo(); }
    if ((ev.key === 'Delete' || ev.key === 'Backspace') && sel) { ev.preventDefault(); erase(sel); }
    if ((ev.key === '+' || ev.key === '=' || ev.key === '-') && !ev.ctrlKey && !ev.metaKey && sizeMode()) { const m = sizeMode(); setSize((m === 'sel' ? sz(sel) : m === 'top' ? (design.topSize === undefined ? 1 : design.topSize) : szOf(tool)) + (ev.key === '-' ? -1 : 1)); }
    if (ev.key === 'Escape') { drag = null; setTool('hand'); }
});
function paintCursor(t) {
    const X = W >> 1;
    const one = (it) => { if (isStr(it)) { const p = new A.Pix(A.TW, A.TH); for (const a of A.fitString(it[2], design)) A.drawString(p, it[0], it[1], a, A.BX, A.BY); nx.drawImage(p.done(), X - A.BX, baseY - A.BY); } else A.drawItem(nx, it, X, baseY); };
    if (drag && drag.it) one(show(drag.it));
    if (drag && drag.pts && drag.pts.length > 3) one([tool, colorOf[tool], drag.pts]);
    if (sel && design.items.includes(sel)) {
        const b = boxOf(sel);
        nx.fillStyle = (t * 2 | 0) % 2 ? '#fbd860' : '#fff'; const [x0, y0, x1, y1] = [b[0] + X, b[1] + baseY, b[2] + X, b[3] + baseY];
        for (const [x, y, u, v] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) { nx.fillRect(x, y, u * 6, v * 2); nx.fillRect(x, y, u * 2, v * 6); }
    }
    if (!ptr) return;
    if (A.DEFCOL[tool] !== undefined && !STR[tool]) { nx.globalAlpha = .78; A.drawItem(nx, [tool, colorOf[tool], inX(ptr.x), inY(ptr.y), szOf(tool)], X, baseY); nx.globalAlpha = 1; }
    else if (keyCur || STR[tool] || tool === 'erase') { nx.fillStyle = tool === 'erase' ? '#ff6a5a' : '#fff'; const x = X + ptr.x, y = baseY + ptr.y; nx.fillRect(x - 5, y, 4, 1); nx.fillRect(x + 2, y, 4, 1); nx.fillRect(x, y - 5, 1, 4); nx.fillRect(x, y + 2, 1, 4); }
}

/* ---------- กล่องของตกแต่ง ---------- */
const TABS = [['hang', 'ของแขวน'], ['str', 'สายพาด'], ['ground', 'ใต้ต้น'], ['top', 'ยอด'], ['tree', 'ต้นไม้'], ['scene', 'ฉาก']];
const crop = (src, x, y, w, h, z) => { const c = el('canvas', { width: w, height: h }); c.getContext('2d').drawImage(src, -x, -y); c.style.width = w * z + 'px'; c.style.height = h * z + 'px'; return c; };
const bare = (o) => { const c = el('canvas', { width: A.TW, height: A.TH }); c.getContext('2d').drawImage(A.bareTree(o.shape, o.color, o.snow).c, 0, 0); return crop(c, A.BX - 113, A.BY - 242, 226, 250, .32); };
let thumbs = {};
function sceneThumb(i) { return thumbs[i] = thumbs[i] || crop(A.scene(i, 330, 230, 166).c, 0, 0, 330, 230, .33); }
function setTool(k) { tool = k; drag = null; if (k !== 'hand') sel = null; cv.style.cursor = k === 'hand' ? 'default' : 'crosshair'; dirty = true; ui(); }
function cell(label, art, on, fn) { const b = el('button', { type: 'button', onclick: fn }, art, el('span', { textContent: label })); b.setAttribute('aria-pressed', on); return b; }
function edit(k, v) { if (design[k] === v) return; snap(); design = { ...design, [k]: v }; if (k !== 'topColor' && k !== 'color' && k !== 'snow') resize(); touch(); ui(); }
/* ---------- ขนาด: ปรับชิ้นที่เลือกอยู่ หรือชิ้นถัดไปที่จะวาง ---------- */
const sizeMode = () => sel ? (isStr(sel) ? '' : 'sel') : tab === 'top' ? (design.top < 5 ? 'top' : '') : A.DEFCOL[tool] !== undefined && !STR[tool] ? 'tool' : '';
function showSize() {
    const m = sizeMode(), v = m === 'sel' ? sz(sel) : m === 'top' ? (design.topSize === undefined ? 1 : design.topSize) : szOf(tool);
    $('sizeRow').hidden = !m; $('size').max = m === 'top' ? 4 : 6; $('size').value = v; $('sizeOut').textContent = Math.round(A.SIZES[v] * 100) + '%';
}
let sizing = false;
function setSize(v) {
    const m = sizeMode(); if (!m) return; v = clamp(v, 0, m === 'top' ? 4 : 6);
    if (m === 'tool') { sizeOf[tool] = v; dirty = true; showSize(); return; }
    if (v === (m === 'sel' ? sz(sel) : design.topSize)) return;
    if (!sizing) snap(); if (m === 'sel') sel[4] = v; else { design.topSize = v; resize(); } touch(); showSize();
}
$('size').addEventListener('input', e => { setSize(+e.target.value); sizing = sizeMode() !== 'tool'; }); $('size').addEventListener('change', () => { sizing = false; });
cv.addEventListener('wheel', e => { if (view !== 'edit' || !sizeMode() || sizeMode() === 'top') return; e.preventDefault(); wheel += e.deltaY; if (Math.abs(wheel) > 50) { const v = sizeMode() === 'sel' ? sz(sel) : szOf(tool); setSize(v - Math.sign(wheel)); wheel = 0; } }, { passive: false });
let wheel = 0;
function ui() {
    document.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === tool)); $('undo').disabled = !undoStack.length;
    $('hint').textContent = view !== 'edit' ? $('hint').textContent : tool === 'hand' ? (sel ? (isStr(sel) ? 'ลากเพื่อย้าย หรือแตะสีเพื่อเปลี่ยนสี' : 'ลากเพื่อย้าย ดึงมุมเพื่อย่อขยาย') : 'แตะของบนต้นเพื่อย้าย ย่อขยาย หรือเปลี่ยนสี') : tool === 'erase' ? 'แตะของที่อยากเอาออก' : STR[tool] ? 'ลากเส้นพาดไปบนต้นไม้' : 'แตะตรงไหนก็ได้เพื่อวาง' + (A.KINDS.concat(A.GROUND).find(k => k[0] === tool) || [])[1];
    if ($('tabs').children.length === 0) TABS.forEach(([k, n]) => { const b = el('button', { type: 'button', textContent: n, onclick: () => { tab = k; sel = null; const f = { hang: 'ball', str: 'lights', ground: 'gift' }[k]; $('cells').scrollTop = 0; setTool(f || 'hand'); } }); b.setAttribute('role', 'tab'); b.dataset.tab = k; $('tabs').append(b); });
    [...$('tabs').children].forEach(b => b.setAttribute('aria-selected', b.dataset.tab === tab));
    showSize();
    // สี
    const cs = $('colors'); cs.textContent = ''; const target = sel ? sel[1] : tab === 'top' ? design.topColor : tab === 'tree' ? design.color : colorOf[tool];
    const showCol = sel || tab === 'top' || tab === 'tree' || A.DEFCOL[tool] !== undefined;
    if (showCol) {
        const names = ['แดง', 'ทอง', 'เขียว', 'ฟ้า', 'ม่วง', 'ชมพู', 'ขาว'], light = (sel ? sel[0] : tool) === 'lights' && tab !== 'tree' && tab !== 'top', list = !sel && tab === 'tree' ? A.LEAFSW : A.SW;
        list.forEach((c, i) => {
            const b = el('button', { type: 'button', title: list === A.LEAFSW ? ['เขียวสน', 'เขียวอมฟ้า', 'ขาว', 'ชมพู'][i] : light ? ['หลากสี', 'วอร์มไวท์', 'ฟ้าน้ำแข็ง', 'แดงเขียว', 'ม่วงชมพู', 'ชมพู', 'ขาว'][i] : names[i], onclick: () => {
                if (sel) { snap(); const s = sel; sel = [...s]; sel[1] = i; design.items = design.items.map(x => x === s ? sel : x); touch(); ui(); } else if (tab === 'top') edit('topColor', i); else if (tab === 'tree') edit('color', i); else { colorOf[tool] = i; ui(); }
            } });
            b.setAttribute('aria-label', b.title); b.setAttribute('aria-pressed', i === target);
            const L = A.LIGHTS[i]; b.style.setProperty('--c', light ? (L.length > 1 ? `linear-gradient(90deg, ${L.map((h, j) => `#${h} ${j * 100 / L.length}% ${(j + 1) * 100 / L.length}%`).join(',')})` : '#' + L[0]) : c); cs.append(b);
        });
    } else cs.textContent = tab === 'scene' ? 'เลือกฉากหลังของต้นไม้' : 'แตะของบนต้นไม้ แล้วเลือกสีใหม่ได้ที่นี่';
    // ช่องของ
    const box = $('cells'), y = box.scrollTop; box.textContent = '';
    if (tab === 'hang') A.KINDS.forEach(([k, n]) => box.append(cell(n, crop(A.sprite(k, colorOf[k]), 15, 15, 27, 27, 2), tool === k, () => setTool(k))));
    if (tab === 'ground') A.GROUND.forEach(([k, n]) => box.append(cell(n, crop(A.sprite(k, colorOf[k]), 10, 0, 37, 42, 1.5), tool === k, () => setTool(k))));
    if (tab === 'str') Object.entries(STR).forEach(([k, n]) => { const p = new A.Pix(37, 30), a = []; for (let i = -14; i <= 14; i += 4) a.push(i, Math.round(6 - i * i * .05)); A.drawString(p, k, colorOf[k], a, 18, 12); box.append(cell(n, crop(p.done(), 0, 0, 37, 30, 2), tool === k, () => setTool(k))); });
    if (tab === 'top') A.TOPS.forEach((n, i) => box.append(cell(n, crop(A.topper(i, design.topColor), 10, 10, 44, 44, 1.5), design.top === i, () => edit('top', i))));
    if (tab === 'tree') {
        box.append(el('h3', { textContent: 'ทรงต้น' })); ['ทรงคลาสสิก', 'ทรงสูงเพรียว', 'ทรงฟูเตี้ย'].forEach((n, i) => box.append(cell(n, bare({ ...design, shape: i }), design.shape === i, () => edit('shape', i))));
        box.append(el('h3', { textContent: 'หิมะบนกิ่ง' })); ['ไม่มี', 'บาง ๆ', 'ปานกลาง', 'หนามาก'].forEach((n, i) => box.append(cell(n, bare({ ...design, snow: i }), design.snow === i, () => edit('snow', i))));
    }
    if (tab === 'scene') ['หมู่บ้านคืนหิมะ', 'แสงเหนือ', 'ริมเตาผิง'].forEach((n, i) => { const b = cell(n, sceneThumb(i), design.scene === i, () => edit('scene', i)); b.style.gridColumn = 'span ' + (innerWidth > 860 ? 2 : 2); box.append(b); });
    box.scrollTop = y;
}
document.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => setTool(b.dataset.tool)); $('undo').onclick = undo;

/* ================= หน้าต่างย่อย ================= */
const dlg = $('dlg'), form = $('dlgForm');
function openDlg(title, ...kids) {
    form.textContent = ''; const x = el('button', { type: 'button', className: 'x', textContent: '×', onclick: () => dlg.close() }); x.setAttribute('aria-label', 'ปิด');
    form.append(el('h2', { textContent: title }), ...kids, x); form.onsubmit = e => e.preventDefault(); if (!dlg.open) dlg.showModal();
}
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
const field = (label, input) => el('label', {}, label, input), P = (t, c = '') => el('p', { textContent: t, className: c });
function submit(btn, err, fn) { form.onsubmit = async e => { e.preventDefault(); if (btn.disabled) return; btn.disabled = true; err.textContent = ''; try { await fn(); } catch (x) { err.textContent = x.message; } btn.disabled = false; }; }
const urlOf = (v, code) => (local ? '#' : '?') + v + '=' + code, link = q => location.origin + location.pathname + q;
function shareRow(url, text) {
    const inp = el('input', { value: url, readOnly: true, onfocus() { this.select(); } }); inp.setAttribute('aria-label', 'ลิงก์');
    const copy = el('button', { type: 'button', className: 'big green', textContent: 'คัดลอกลิงก์', onclick: async () => { try { await navigator.clipboard.writeText(url); } catch { inp.select(); document.execCommand('copy'); } copy.textContent = 'คัดลอกแล้ว'; } });
    const row = el('div', { className: 'acts' }, copy, el('a', { className: 'big plain', textContent: 'ส่งทาง LINE', target: '_blank', rel: 'noopener', href: local ? 'https://line.me/R/share?text=' + encodeURIComponent(text + '\n' + url) : 'https://social-plugins.line.me/lineit/share?url=' + encodeURIComponent(url) }));
    if (navigator.share) row.append(el('button', { type: 'button', className: 'big plain', textContent: 'แอปอื่น', onclick: () => navigator.share({ title: text, text, url }).catch(() => {}) }));
    return url.length > 6000 ? [inp, row, P('ลิงก์นี้ยาวมาก บางแอปอาจตัดท้ายลิงก์ ลองเปิดดูหลังส่งอีกครั้ง', 'dim')] : [inp, row];
}
$('btnGift').onclick = () => {
    const to = el('input', { maxLength: 40, required: true, autocomplete: 'off' }), from = el('input', { maxLength: 40, required: true, value: store.get('xmas_name') }), msg = el('textarea', { maxLength: 400 }), err = P('', 'err'), ok = el('button', { className: 'big red', textContent: 'ห่อของขวัญ' });
    openDlg('ส่งต้นนี้ให้คนพิเศษ', field('ถึง', to), field('ข้อความในการ์ด (ไม่ใส่ก็ได้)', msg), field('จาก', from), P('ผู้รับจะได้ต้นไม้แบบที่เห็นตอนนี้ แก้ต้นทีหลังไม่กระทบของขวัญที่ส่งไปแล้ว', 'dim'), err, ok);
    submit(ok, err, async () => {
        await flush(true); const r = await api('gift', { id: treeId, to: to.value, from: from.value, message: msg.value }); store.set('xmas_name', from.value.trim());
        const u = link(urlOf('gift', r.code)); openDlg('ห่อเสร็จแล้ว', P(`ส่งลิงก์นี้ให้${to.value.trim()} เปิดแล้วจะเจอกล่องของขวัญรอให้แกะ`), ...shareRow(u, 'มีของขวัญส่งถึง' + to.value.trim()), el('div', { className: 'links' }, el('a', { href: u, target: '_blank', textContent: 'ลองเปิดดูแบบที่ผู้รับเห็น' })), P('ข้อความเห็นได้เฉพาะคนที่มีลิงก์ เก็บลิงก์ไว้ด้วย เพราะหน้านี้จะไม่แสดงซ้ำ', 'dim'));
    });
};
function plantDlg(code, name) {
    const label = el('input', { maxLength: 24, required: true, value: store.get('xmas_name') }), err = P('', 'err'), ok = el('button', { className: 'big green', textContent: 'ปลูกเลย' });
    const where = el('select'); if (!code) { where.append(...(local ? [] : [el('option', { value: 'public', textContent: 'สวนกลาง (ทุกคนเห็น)' })]), ...myGroves.map(g => el('option', { value: g.code, textContent: g.name })), el('option', { value: '+', textContent: 'สร้างสวนกลุ่มใหม่' })); }
    const nm = el('input', { maxLength: 40, placeholder: 'เช่น บ้านเรา หรือ ม.5/2' }), nf = field('ชื่อสวนใหม่', nm); nf.hidden = true; where.onchange = () => { nf.hidden = where.value !== '+'; nm.required = !nf.hidden; }; if (!code) where.onchange();
    openDlg(name ? 'ปลูกใน ' + name : 'ปลูกในสวน', ...(code ? [] : [field('สวน', where), nf]), field('ชื่อบนป้ายหน้าต้นไม้', label), P('แต่งต้นนี้เพิ่มเมื่อไร ต้นในสวนจะเปลี่ยนตาม' + (design.items.some(A.far) ? ' ของที่ติดไว้ตามมุมฉากจะไม่ตามไปในสวน' : ''), 'dim'), err, ok);
    submit(ok, err, async () => {
        await flush(true); let c = code || where.value; if (c === '+') c = (await api('grove', { name: nm.value })).code;
        const r = await api('plant', { id: treeId, code: c, label: label.value }); store.set('xmas_name', label.value.trim()); dlg.close(); gv.fresh = r.id; await go('grove', c); if (local) toast('ปลูกแล้ว กด "ชวนเพื่อน" เพื่อส่งสวนที่มีต้นนี้ให้เพื่อน');
    });
}
$('btnPlant').onclick = () => refreshMe().then(() => plantDlg());
$('gvPlant').onclick = () => { if (!design.items.length) { toast('แต่งต้นไม้ก่อน แล้วค่อยกลับมาปลูก'); go('edit'); return; } plantDlg(gv.data.code, gv.data.name); };
$('gvShare').onclick = () => openDlg('ชวนเพื่อนมาปลูกด้วยกัน', P(local ? 'ลิงก์นี้มีทุกต้นที่อยู่ในสวนตอนนี้ เพื่อนปลูกเพิ่มแล้วให้ส่งลิงก์ใหม่กลับมา พอเปิด ต้นของทุกคนจะมารวมกันเอง' : 'ใครมีลิงก์นี้ก็เข้ามาดูและปลูกต้นของตัวเองได้'), ...shareRow(link(urlOf('grove', gv.data.pack || gv.data.code)), 'มาปลูกต้นคริสต์มาสด้วยกันที่ ' + gv.data.name));
async function refreshMe() { try { const d = await api('me'); trees = d.trees; myGroves = d.groves; const t = trees.find(t => t.id === treeId); if (t && !unsaved) t.design = design; } catch (e) { toast(e.message); } }
$('btnGroves').onclick = async () => {
    await refreshMe(); const nm = el('input', { maxLength: 40, required: true, placeholder: 'เช่น บ้านเรา หรือ ม.5/2' }), err = P('', 'err'), ok = el('button', { className: 'big green', textContent: 'สร้างสวน' });
    const list = el('div', { className: 'links' }, ...myGroves.map(g => el('a', { href: urlOf('grove', g.code), onclick: e => { e.preventDefault(); dlg.close(); go('grove', g.code); } }, g.name, el('span', { textContent: g.n + ' ต้น' }))));
    openDlg('สวนกลุ่ม', myGroves.length ? list : P('ยังไม่มีสวนกลุ่ม สร้างสวนแล้วส่งลิงก์ให้เพื่อนเข้ามาปลูกต้นของแต่ละคนรวมกัน'), field('ชื่อสวนใหม่', nm), err, ok);
    submit(ok, err, async () => { const r = await api('grove', { name: nm.value }); dlg.close(); await go('grove', r.code); $('gvShare').click(); });
};
function useTree(t) { flush().catch(() => {}); saveChain = saveChain.catch(() => {}).then(() => { design = t ? t.design : blank(); treeId = t ? t.id : null; unsaved = false; undoStack = []; sel = null; $('saved').textContent = ''; resize(); ui(); }); dlg.close(); }
$('more').onclick = async () => {
    try { await flush(); } catch (e) { toast(e.message); return; } await refreshMe();
    const grid = el('div', { className: 'trees' }, ...trees.map(t => {
        const v = A.renderTree(t.design).c, pick = el('button', { type: 'button', className: 'pick', onclick: () => useTree(t) }, v, t.id === treeId ? 'กำลังแต่งต้นนี้' : 'แต่งต้นนี้');
        const del = el('button', { type: 'button', textContent: 'ลบต้นนี้', onclick: async () => { if (del.dataset.sure !== '1') { del.dataset.sure = '1'; del.textContent = 'กดอีกครั้งเพื่อลบถาวร'; return; } try { await api('delete', { id: t.id }); if (t.id === treeId) { treeId = null; unsaved = false; design = blank(); undoStack = []; resize(); ui(); } $('more').click(); } catch (e) { toast(e.message); } } });
        return el('div', {}, pick, del);
    }));
    openDlg('ต้นไม้ของฉัน', trees.length ? grid : P('ยังไม่มีต้นที่บันทึกไว้'), P('ต้นไม้ผูกกับเบราว์เซอร์เครื่องนี้ ถ้าล้างข้อมูลเบราว์เซอร์จะแก้ต้นเดิมไม่ได้', 'dim'), el('div', { className: 'acts' }, el('button', { type: 'button', className: 'big plain', textContent: 'เก็บต้นนี้เป็นรูป', onclick: png }), el('button', { type: 'button', className: 'big green', textContent: 'เริ่มต้นใหม่', onclick: () => useTree(null) })));
};
function png() {
    const w = curDesign().items.some(A.far) ? 480 : 360, h = 320, k = [W, H, baseY, bg], z = 3; W = w; H = h; baseY = h - 42; bg = A.scene(curDesign().scene, w, h, baseY - 36);
    const c = el('canvas', { width: w, height: h }), x = c.getContext('2d'), sp = sprite; sprite = A.renderTree(curDesign()); paintScene(x, performance.now() / 1000); sprite = sp; [W, H, baseY, bg] = k;
    const o = el('canvas', { width: w * z, height: h * z }), ox = o.getContext('2d'); ox.imageSmoothingEnabled = false; ox.drawImage(c, 0, 0, w * z, h * z);
    o.toBlob(b => { const a = el('a', { href: URL.createObjectURL(b), download: 'christmas-tree.png' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); });
}
$('giftPng').onclick = png;

/* ================= ของขวัญ ================= */
let gift = null;
async function loadGift(code) {
    const d = await api('gift', null, '&code=' + encodeURIComponent(code)); sprite = null;
    gift = { ...d, phase: 'closed', t0: 0, k(t) {
        const shut = { tree: 0, box: 1, lidA: 1, lidX: 0, lidY: 0, shake: 0 };
        if (this.phase === 'closed') { const b = t % 2.6; if (!still.matches && b < .5) { shut.shake = Math.round(Math.sin(b * 50) * 1.6); shut.lidY = b < .3 ? 2 : 0; } return shut; }
        if (this.phase === 'done') return { tree: 1, box: 0 };
        const q = t - this.t0; if (q > 2.2) this.phase = 'done';
        return { tree: clamp((q - .5) / 1.3, 0, 1), box: clamp(1.7 - q, 0, 1), lidA: clamp(1.3 - q * 1.2, 0, 1), lidX: Math.round(q * 46), lidY: Math.round(Math.sin(Math.min(1.6, q * 1.6)) * 90), shake: 0 };
    } };
    $('gTo1').textContent = `ถึง ${d.to} มีของขวัญจาก ${d.from}`; $('gTo2').textContent = 'ถึง ' + d.to; $('gMsg').textContent = d.message; $('gFrom').textContent = 'จาก ' + d.from; $('giftClosed').hidden = false; $('card').hidden = $('reread').hidden = true;
}
/* การ์ดเด้งจากกล่อง: คำนวณระยะจากตำแหน่งการ์ดถึงกล่องบนจอ */
function popCard() {
    const c = $('card'); c.hidden = false; $('reread').hidden = true; c.classList.remove('pop', 'fold');
    const r = c.getBoundingClientRect(), b = cv.getBoundingClientRect();
    c.style.setProperty('--dx', Math.round(b.left + b.width / 2 - r.left - r.width / 2) + 'px'); c.style.setProperty('--dy', Math.round(b.top + (baseY - 40) * S / dpr - r.top - r.height / 2) + 'px');
    c.classList.add('pop'); c.focus({ preventScroll: true });
}
function foldCard() {
    const c = $('card'); if (c.hidden || c.classList.contains('fold')) return; c.classList.remove('pop'); c.classList.add('fold');
    setTimeout(() => { if (!c.classList.contains('fold')) return; c.hidden = true; $('reread').hidden = false; $('reread').focus({ preventScroll: true }); }, still.matches ? 0 : 280);
}
function openGift() {
    if (!gift) return; if (gift.phase !== 'closed') { if (gift.phase === 'done' && $('card').hidden) popCard(); return; }
    $('giftClosed').hidden = true; $('hint').textContent = '';
    if (still.matches) { gift.phase = 'done'; popCard(); return; }
    gift.phase = 'open'; gift.t0 = performance.now() / 1000; const r = A.rng(Date.now()), g = gift;
    gift.bits = Array.from({ length: 90 }, () => ({ vx: (r() - .5) * 190, vy: -70 - r() * 130, s: r() < .4 ? 3 : 2, c: A.SW[r() * 7 | 0] }));
    setTimeout(() => { if (view === 'gift' && gift === g) popCard(); }, 480);
}
$('reread').onclick = popCard; $('closeCard').onclick = foldCard; $('seal').append(crop(A.sprite('bow', 0), 13, 15, 30, 26, 2));
$('giftBox').addEventListener('keydown', e => { if (e.key === 'Escape') foldCard(); });
$('openGift').onclick = openGift;

/* ================= สวน ================= */
const gv = { x: 0, zoom: innerWidth < 700 ? 1 : 2, data: null, slots: [], hz: 0, sky: null, ground: null, fresh: 0, born: 0 };
async function loadGrove(code) {
    const d = await api('grove', null, '&code=' + encodeURIComponent(code)); gv.data = d; d.plants.forEach(p => { p.art = null; });
    $('gvName').textContent = d.name; $('gvCount').textContent = d.total ? `${d.total.toLocaleString('th-TH')} ต้นในสวน` + (d.total > d.plants.length ? ` แสดง ${d.plants.length} ต้นล่าสุด` : '') + (d.plants.length > 4 ? ' ลากเพื่อเดินดู แตะต้นไม้เพื่อดูเจ้าของ' : ' แตะต้นไม้เพื่อดูเจ้าของ') : 'ยังไม่มีใครปลูก';
    $('hint').textContent = d.plants.length ? '' : 'สวนยังว่าง ปลูกต้นแรกแล้วชวนเพื่อนมาปลูกข้าง ๆ กัน'; gv.x = 0;
}
function layoutGrove() {
    const foot = Math.ceil($('groveBar').offsetHeight * dpr / S), bottom = H - foot; gv.hz = Math.round(Math.max(bottom * .44, Math.min(150, bottom * .6)));
    const lastB = bottom - 36, first = Math.min(lastB, Math.max(gv.hz + 32, 252)), rowsN = clamp(Math.floor((lastB - first) / 70) + 1, 1, 6), step = rowsN > 1 ? Math.min(92, (lastB - first) / (rowsN - 1)) : 0;
    const mid = Math.floor((rowsN - 1) / 2), ord = Array.from({ length: rowsN }, (_, i) => mid + (i % 2 ? 1 : -1) * Math.ceil(i / 2)).map(r => (r + rowsN) % rowsN);
    gv.slots = gv.data.plants.map((p, i) => { const r = ord[i % rowsN], n = Math.floor(i / rowsN), c = (n % 2 ? 1 : -1) * Math.ceil(n / 2), j = A.rng(p.id * 97)(); return { p, r, x: Math.round(c * 176 + (r % 2 ? 88 : 0) * (rowsN > 1 ? 1 : 0) + (j - .5) * 22), y: Math.round(lastB - (rowsN - 1 - r) * step) }; }).sort((a, b) => a.y - b.y || a.x - b.x);
    const full = A.scene(1, W, H, gv.hz); gv.sky = full; const gw = Math.max(420, Math.ceil(W * .75)); gv.gw = gw; gv.ground = A.fadeTop(A.outdoors(gw, H, gv.hz, { aurora: true }).c, gv.hz + 34, 26); makeFlakes(W * H / 2200);
    if (gv.fresh) { const s = gv.slots.find(s => s.p.id === gv.fresh); if (s) { gv.x = s.x; gv.born = performance.now() / 1000; } gv.freshId = gv.fresh; gv.fresh = 0; }
    clampCam(); $('zoomOut').disabled = gv.zoom <= 1; $('zoomIn').disabled = gv.zoom >= 3;
}
function clampCam() { const xs = gv.slots.map(s => s.x), a = Math.min(0, ...xs), b = Math.max(0, ...xs), m = Math.max(0, (b - a + 220 - W) / 2), c = (a + b) / 2; gv.x = gv.slots.length ? clamp(gv.x, c - m, c + m) : 0; $('tag').hidden = true; }
function drawGrove(t) {
    if (!gv.sky) return; const cam = Math.round(gv.x - W / 2), cut = gv.hz + 34, half = gv.gw >> 1;
    nx.drawImage(gv.sky.c, 0, 0); // พื้นหิมะเลื่อนตามกล้อง ต่อกันด้วยภาพกลับด้านให้ไร้รอยต่อ
    for (let k = Math.floor((cam + half) / gv.gw); k * gv.gw - half < cam + W; k++) { const x = k * gv.gw - half - cam, odd = k & 1; nx.save(); if (odd) { nx.translate(x + gv.gw, 0); nx.scale(-1, 1); } else nx.translate(x, 0); nx.drawImage(gv.ground, 0, cut, gv.gw, H - cut, 0, cut, gv.gw, H - cut); nx.restore(); }
    let budget = 3; const labels = [];
    for (const s of gv.slots) {
        const x = s.x - cam; if (x < -130 || x > W + 130) continue;
        if (!s.p.art) { if (!budget) { continue; } budget--; s.p.art = A.renderTree(s.p.design); }
        const ox = x - A.BX, oy = s.y - A.BY, g = s.p.id === gv.freshId && !still.matches ? clamp((t - gv.born) / 1.1, 0, 1) : 1; A.treeShadow(nx, x, s.y + 4, 80);
        if (g >= 1) { nx.drawImage(s.p.art.c, ox, oy); A.drawLights(nx, s.p.art.lights, ox, oy, t); } else { const h = Math.round(A.BY * g / 6) * 6; if (h) nx.drawImage(s.p.art.c, 0, 0, A.TW, A.BY + 6, x - Math.round(A.BX * g), s.y - h, Math.round(A.TW * g), h + 6); }
        nx.fillStyle = '#331a10'; const w = plateW(s.p); nx.fillRect(x - (w >> 1) - 1, s.y + 9, w + 2, plateH() + 2); nx.fillStyle = s.p.mine ? '#fbd860' : '#ecc792'; nx.fillRect(x - (w >> 1), s.y + 10, w, plateH());
        labels.push(s);
    }
    snow(t); cx.imageSmoothingEnabled = false; cx.drawImage(nat, 0, 0, W * S, H * S);
    cx.font = labelFont(); cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillStyle = '#2f1a0e';
    labels.forEach((s, i) => { const x = s.x - cam, y = s.y + 10 + plateH() / 2; if (labels.slice(i + 1).some(o => Math.abs(o.x - s.x) < 74 * (1 - (o.y - y) / 230) + plateW(s.p) / 2 && o.y > y && o.y - 214 < y)) return; cx.fillText(s.p.label, x * S, y * S + dpr); });
}
const labelFont = () => `600 ${13.5 * dpr}px Anuphan, system-ui, sans-serif`, plateH = () => Math.ceil(20 * dpr / S);
function plateW(p) { const k = S + '|' + dpr; if (p.wk !== k) { cx.font = labelFont(); p.w = Math.ceil((cx.measureText(p.label).width + 14 * dpr) / S); p.wk = k; } return p.w; }
let pan = null;
function groveDown(ev) { cv.setPointerCapture(ev.pointerId); pan = { x: ev.clientX, y: ev.clientY, cam: gv.x, moved: false }; $('tag').hidden = true; }
function groveMove(ev) { if (!pan) return; const d = ev.clientX - pan.x; if (Math.abs(d) > 5) pan.moved = true; if (pan.moved) { $('hint').textContent = ''; gv.x = pan.cam - d * dpr / S; clampCam(); dirty = true; } }
function groveUp(ev, cancel) { const p = pan; pan = null; if (!p || p.moved || cancel) return; const r = cv.getBoundingClientRect(), x = (ev.clientX - r.left) * dpr / S + Math.round(gv.x - W / 2), y = (ev.clientY - r.top) * dpr / S;
    for (let i = gv.slots.length - 1; i >= 0; i--) { const s = gv.slots[i], h = s.y - y; if (h > -10 - plateH() && h < 236 && Math.abs(x - s.x) < (h < 14 ? 60 : 96 * (1 - h / 250) + 6)) return showTag(s.p, ev); } }
function showTag(p, ev) {
    const t = $('tag'); t.textContent = ''; t.append(el('strong', { textContent: p.label }), el('span', { textContent: (p.mine ? 'ต้นของคุณ ปลูกเมื่อ ' : 'ปลูกเมื่อ ') + p.date }));
    if (p.mine || gv.data.keeper) { const b = el('button', { type: 'button', textContent: 'ถอนออกจากสวน', onclick: async () => { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'กดอีกครั้งเพื่อถอน'; return; } try { await api('unplant', { id: p.id }); const x = gv.x; await loadGrove(gv.data.code); if (local) history.replaceState(null, '', urlOf('grove', gv.data.pack)); gv.x = x; layoutGrove(); dirty = true; } catch (e) { toast(e.message); } } }); t.append(b); }
    t.hidden = false; const r = t.getBoundingClientRect(); t.style.left = clamp(ev.clientX - r.width / 2, 8, innerWidth - r.width - 8) + 'px'; t.style.top = clamp(ev.clientY - r.height - 14, 60, innerHeight - r.height - 8) + 'px';
}
function zoom(d) { gv.zoom = clamp(gv.zoom + d, 1, 3); resize(); } $('zoomIn').onclick = () => zoom(1); $('zoomOut').onclick = () => zoom(-1);

/* ================= เปลี่ยนหน้า ================= */
let navN = 0;
async function go(v, code, push = true) {
    const n = ++navN; $('tag').hidden = true; drag = null; ptr = null;
    if (v === 'grove') { $('gvName').textContent = ''; try { await flush(); } catch { /* จะลองบันทึกใหม่ภายหลัง */ } }
    try { if (v === 'grove') await loadGrove(code); if (v === 'gift') await loadGift(code); } catch (e) { toast(e.message); v = 'edit'; code = ''; push = true; }
    if (n !== navN) return; view = v; app.dataset.view = v; sprite = null; if (v !== 'grove') $('hint').textContent = '';
    if (v === 'grove' && gv.data.pack) { code = gv.data.pack; if (!push) history.replaceState(null, '', urlOf(v, code)); }
    if (push) history.pushState(null, '', v === 'edit' ? location.pathname : urlOf(v, code));
    document.title = v === 'grove' ? gv.data.name + ' · สวนต้นคริสต์มาส' : v === 'gift' ? 'มีของขวัญส่งถึง ' + gift.to : 'แต่งต้นคริสต์มาส';
    document.querySelectorAll('.top nav > *').forEach(b => { const on = b.dataset.go === v && (v !== 'grove' || code === 'public') || (b.id === 'btnGroves' && v === 'grove' && code !== 'public'); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    cv.setAttribute('aria-label', v === 'edit' ? 'ต้นไม้ของคุณ ใช้ลูกศรเลื่อนตำแหน่ง กด Enter เพื่อวาง' : v === 'grove' ? 'สวนต้นคริสต์มาส ใช้ลูกศรซ้ายขวาเพื่อเดินดู' : 'กล่องของขวัญ'); cv.style.cursor = v === 'edit' ? 'crosshair' : 'pointer';
    if (v === 'edit') ui(); resize();
}
document.addEventListener('click', e => { const a = e.target.closest('[data-go]'); if (!a || e.metaKey || e.ctrlKey) return; e.preventDefault();
    if (a.dataset.go === 'new') { useTree(null); saveChain.then(() => { tab = 'hang'; tool = 'ball'; go('edit'); }); return; }   // มาจากหน้าของขวัญ: เริ่มจากต้นเปล่า
    go(a.dataset.go, 'public'); });
function route(push) { const q = new URLSearchParams(local ? location.hash.slice(1) : location.search); return q.get('gift') ? go('gift', q.get('gift'), push) : q.get('grove') ? go('grove', q.get('grove'), push) : go('edit', '', push); }
addEventListener('popstate', () => route(false)); new ResizeObserver(resize).observe($('stage'));
document.fonts.ready.then(() => { if (gv.data) gv.data.plants.forEach(p => { p.wk = ''; }); });
refreshMe().then(() => { if (trees[0]) { design = trees[0].design; treeId = trees[0].id; } return route(false); }).then(() => requestAnimationFrame(frame));
})();
