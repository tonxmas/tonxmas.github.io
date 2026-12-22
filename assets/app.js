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
const local = !document.documentElement.hasAttribute('data-server'), cloud = window.XmasCloud;
async function api(a, body, extra = '') {
    if (local) { const code = new URLSearchParams(extra).get('code'), r = cloud && cloud.call(a, body, code); if (r) return r; if (code === 'public') throw new Error('สวนกลางยังไม่เปิด'); return window.XmasLocal(a, body, code); }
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
/* ขนาดพิกเซลศิลป์: จอคมชัดสูงใช้ครึ่งขั้นได้ ต้นจะได้ไม่เล็กเกินไปบนจอเตี้ย */
const pixStep = v => Math.max(1, dpr >= 2 ? Math.floor(v * 2) / 2 : Math.floor(v));
/* ระดับซูมของสวน: จอแนวนอนเตี้ย, โทรศัพท์, คอม (เปิดสวนมาที่ช่องแรก เห็นทั้งหมู่บ้าน) */
const zooms = () => innerHeight < 500 ? [.5, .67, 1, 1.5] : innerWidth < 700 ? [.67, 1, 1.5, 2] : [1, 2, 3, 4];
function resize() {
    const r = $('stage').getBoundingClientRect(); if (!r.width || !r.height) return;
    dpr = Math.max(1, devicePixelRatio || 1); cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    if (view === 'grove') S = pixStep(zooms()[gv.zoom] * dpr); else if (view === 'pick') S = pixStep(Math.min(cv.width / 214, ($('pickBox').getBoundingClientRect().top - r.top - (innerWidth <= 860 ? 92 : 104)) * dpr / 256)); else if (view === 'home') S = pixStep(Math.min(cv.width / 230, cv.height < cv.width ? cv.height / 380 : (r.bottom - document.querySelector('.home .acts').getBoundingClientRect().bottom) * dpr / 262)); else {
        const top = view === 'gift' ? (innerWidth <= 1080 ? 60 : 130) : innerWidth <= 860 ? 50 : 30;
        S = pixStep(Math.min(cv.width / 214, (cv.height - top * dpr) / viewH(curDesign())));
    }
    W = Math.ceil(cv.width / S); H = Math.ceil(cv.height / S); nat.width = W; nat.height = H; nx.imageSmoothingEnabled = false;
    if (view === 'grove') { bgKey = ''; layoutGrove(); } else if (view === 'pick') { bgKey = ''; layoutPick(); } else if (view === 'home') { bgKey = ''; layoutHome(); } else { baseY = H - 40 - Math.max(0, Math.round((H - 300) * .3));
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
    if (view === 'home') { drawHome(t); dirty = false; return; }
    if (view === 'pick') { dirty = false; if (drawPick(dt)) dirty = true; return; }
    if (view === 'load' || !bg) return;
    if (dirty || !sprite) { const d = curDesign(); sprite = A.renderTree(drag && drag.it ? { ...d, items: d.items.filter(i => i !== drag.it) } : d); dirty = false; }
    paintScene(nx, t);
    if (view === 'edit') paintCursor(t);
    if (bg.snow) snow(t);
    cx.imageSmoothingEnabled = false; cx.drawImage(nat, 0, 0, W * S, H * S);
}
function paintScene(x, t, d = curDesign()) {
    const ox = (W >> 1) - A.BX, oy = baseY - A.BY, g = view === 'gift' && gift;
    x.drawImage(bg.c, 0, 0); if (bg.fire) A.drawFire(x, bg.fire, t); A.drawLights(x, bg.lights, 0, 0, t);
    const k = g ? g.k(t) : { tree: 1 };
    A.treeShadow(x, W >> 1, baseY + 4, k.tree > .5 ? [84, 62, 98][d.shape] : 56);
    if (k.tree > 0) {
        const h = Math.round(A.BY * k.tree / 6) * 6;     // โตเป็นขั้น ๆ ให้เข้ากับพิกเซล
        if (k.tree >= 1) { x.drawImage(sprite.c, ox, oy); A.drawLights(x, sprite.lights, ox, oy, t); }
        else if (h > 0) x.drawImage(sprite.c, 0, 0, A.TW, A.BY + 6, ox + ((A.TW - A.TW * k.tree) >> 1), baseY - h, Math.round(A.TW * k.tree), h + 6);
    }
    // ของที่มุมและขอบฉาก: จอแคบกว่าตอนแต่งจะขยับเข้ามาอยู่ริมจอ
    const out = k.tree > .6 ? d.items.filter(i => A.far(i) && !(drag && drag.it === i)) : [];
    if (out.length) { const lights = []; x.globalAlpha = Math.min(1, (k.tree - .6) / .4); for (const it of out) A.putItem(x, show(it), W >> 1, baseY, lights); x.globalAlpha = 1; if (k.tree >= 1) A.drawLights(x, lights, 0, 0, t); }
    if (g && k.box > 0) {
        const b = A.bigGift(), X = (W >> 1) - 50 + k.shake, Y = baseY - 64; x.globalAlpha = k.box > .66 ? 1 : k.box > .33 ? .66 : .33;
        x.drawImage(b.body, X, Y); x.globalAlpha = k.lidA; if (k.lidA > 0) x.drawImage(b.lid, X - 10 + k.lidX, Y - 44 - k.lidY); x.globalAlpha = 1;
    }
    if (g && g.bits) for (const b of g.bits) { const q = t - g.t0 - .35; if (q < 0 || q > 3.4) continue; x.fillStyle = b.c; x.fillRect((W / 2 + b.vx * q) | 0, (baseY - 60 + b.vy * q + 62 * q * q) | 0, b.s, b.s); }
}

/* ================= หน้าต้อนรับ ================= */
const DEMO = [
    { v: 1, shape: 0, color: 0, snow: 1, scene: 0, top: 0, topColor: 1, topSize: 2, items: [['lights', 0, [-34, -128, -14, -118, 10, -118, 36, -130]], ['lights', 0, [-58, -82, -26, -68, 20, -68, 58, -82]], ['lights', 0, [-82, -40, -34, -24, 30, -24, 82, -40]], ['ball', 0, -20, -98, 2], ['ball', 1, 22, -92, 2], ['heart', 5, 0, -140, 1], ['ginger', 0, -38, -52, 2], ['sock', 0, 40, -48, 2], ['ball', 3, 0, -48, 2], ['bell', 1, 4, -88, 1], ['cane', 0, -60, -22, 2], ['ball', 4, 62, -20, 2]] },
    { v: 1, shape: 2, color: 3, snow: 2, scene: 0, top: 4, topColor: 0, topSize: 1, items: [['beads', 1, [-40, -98, -14, -84, 16, -84, 42, -98]], ['beads', 1, [-72, -54, -28, -38, 28, -38, 72, -54]], ['bow', 0, 0, -112, 2], ['ball', 6, -26, -66, 2], ['ball', 0, 28, -62, 2], ['star', 1, 0, -56, 2], ['lolly', 5, -52, -30, 2], ['ball', 4, 54, -28, 2], ['angel', 6, 2, -20, 2]] }];
const hm = { trees: [], pets: [], hz: 0 };
function layoutHome() {
    const slim = hm.slim = W < H; hm.hz = Math.round(H * (slim ? .74 : .68)); bg = A.scene(3, W, H, hm.hz); makeFlakes(W * H / 4000);
    const mine = A.framed(design), own = mine.items.length ? mine : DEMO[0], tree = (d, x, y) => ({ art: A.renderTree(d), x, y });
    hm.trees = slim ? [tree(own, W >> 1, H - 26)] : [tree(own, Math.round(W * .17), H - 34), tree(DEMO[1], Math.round(W * .83), H - 30)];
    hm.pets = slim ? [] : [['snowman', 0, W >> 1, H - 34, 4]];
}
/* คนเดินเล่นในหมู่บ้าน อยู่หลังต้นไม้ เดินไปหยุดโบกมือไป — who = ตัวละคร [ลำดับ, ระยะห่างจากหัวแถว], lane = ความลึก 0 ไกล 1 ใกล้ */
const WALKERS = [
    { who: [[0, 0]], lane: .5, v: 15, dir: 1, at: .3 }, { who: [[2, 0], [3, 23]], lane: .95, v: 11, dir: -1, at: .75, love: true }, { who: [[1, 0]], lane: .1, v: 17, dir: -1, at: .2 },
    { who: [[4, 0], [5, 21]], lane: .72, v: 12, dir: 1, at: .82 }, { who: [[7, 0]], lane: .3, v: 8, dir: 1, at: .55 }, { who: [[6, 0]], lane: 1, v: 21, dir: 1, at: .05, sled: true }
];
const HELLO = ['สวัสดี!', 'สุขสันต์วันคริสต์มาส', 'หิมะตกแล้ว!', 'ไปแต่งต้นไม้กัน', 'หนาวจัง', 'วันนี้น่ารักจัง', 'ขอโกโก้ร้อนหน่อย'];
/* วางตำแหน่งคนเดินในช่วงความลึก far–near แล้วเรียงจากไกลมาใกล้ cam = กล้องของสวน */
function placeWalkers(list, now, far, near, cam) {
    const len = Math.max(W + 130, 420); hm.say = [];
    return list.map((g, i) => {
        const c = now + i * 3.7, T = 11, w = Math.floor(c / T) * 8 + Math.min(c % T, 8), stop = still.matches || c % T > 8, u = ((g.at * len + g.v * w - g.dir * cam) % len + len) % len - 65;
        g.x = g.dir > 0 ? u : W - u; g.y = Math.round(far + (near - far) * g.lane); g.stop = stop; return g;
    }).sort((a, b) => a.y - b.y);
}
function drawWalker(g, now, t) {
    const since = t - (g.up || -9), hop = Math.round(Math.sin(clamp(since / .6, 0, 1) * Math.PI) * 16), stop = g.stop, hi = stop || since < 2.2;
    if (g.sled) { A.treeShadow(nx, g.x - g.dir * 38, g.y, 16); nx.fillStyle = '#6a4a30'; for (let k = 0; k < 24; k++) nx.fillRect(Math.round(g.x - g.dir * (8 + k)), g.y - 14 + Math.round(k * .3), 1, 1); nx.save(); nx.translate(Math.round(g.x - g.dir * 40), g.y); nx.scale(-g.dir, 1); A.drawItem(nx, ['sled', 0, 0, 0, 1], 0, -12); nx.restore(); }
    for (const [who, back] of g.who) { const x = g.x - g.dir * back; if (x < -60 || x > W + 60) continue; A.treeShadow(nx, Math.round(x), g.y, 14); A.drawFolk(nx, who, x, g.y - hop, hi && !(back && g.love) ? 4 + (Math.floor(t * 4) & 1) : hi ? 1 : Math.floor(now * (g.v / 3.2) + back) & 3, g.love && !back && stop ? -g.dir : g.dir, t); }
    if (g.love && stop) { const b = (t * .7) % 1; nx.globalAlpha = 1 - b * .7; A.drawItem(nx, ['heart', 0, 0, 0, 0], Math.round(g.x - g.dir * 12), Math.round(g.y - 62 - b * 16)); nx.globalAlpha = 1; }
    if (since < 2.2) hm.say.push([g.x, g.y - 66 - hop, g.word]);
}
const walkerAt = (x, y) => WALKERS.filter(g => g.y && g.on && g.who.some(q => Math.abs(g.x - g.dir * q[1] - x) < 18) && y > g.y - 64 && y < g.y + 8).sort((a, b) => b.y - a.y)[0];
const greet = g => { g.up = performance.now() / 1000; g.word = HELLO[Math.random() * HELLO.length | 0]; };
/* รถไฟวิ่งผ่านหลังหมู่คน แล้วเว้นช่วงให้ฉากโล่งก่อนขบวนถัดไป */
const TRAIN = { x: -999, y: 0, up: -9 };
function drawRail(now, t, y) {
    const v = 36, run = (W + A.TRAIN_W + 40) / v, c = (now + run * .45) % (run + 10); A.drawRails(nx, W, y); TRAIN.y = y;
    TRAIN.x = still.matches ? Math.round(W * .5 - A.TRAIN_W * .2) : c < run ? c * v - A.TRAIN_W - 20 : -999; if (TRAIN.x > -900) A.drawTrain(nx, TRAIN.x, y, still.matches ? 0 : now);
}
const trainAt = (x, y) => x > TRAIN.x && x < TRAIN.x + A.TRAIN_W && y > TRAIN.y - 56 && y < TRAIN.y + 6;
const toot = () => { TRAIN.up = performance.now() / 1000; }, sayToot = t => { if (t - TRAIN.up < 2 && TRAIN.x > -900) hm.say.push([TRAIN.x + A.TRAIN_W - 24, TRAIN.y - 58, 'ปู๊น ปู๊น!']); };
/* คำทักทายตอนแตะ */
function drawHello() {
    if (!hm.say || !hm.say.length) return; cx.font = labelFont(); cx.textAlign = 'left'; cx.textBaseline = 'middle';
    for (const [x0, y0, s] of hm.say) { const tw = cx.measureText(s).width, w = tw + 22 * dpr, h = 27 * dpr, x = clamp(x0 * S - w / 2, 6 * dpr, cv.width - w - 6 * dpr), y = y0 * S - h, tx = clamp(x0 * S, x + 14 * dpr, x + w - 14 * dpr); cx.fillStyle = '#fff'; cx.beginPath(); if (cx.roundRect) cx.roundRect(x, y, w, h, h / 2); else cx.rect(x, y, w, h); cx.moveTo(tx - 6 * dpr, y + h - 2); cx.lineTo(tx + 6 * dpr, y + h - 2); cx.lineTo(tx, y + h + 7 * dpr); cx.fill(); cx.fillStyle = '#18204a'; cx.fillText(s, x + (w - tw) / 2, y + h / 2 + dpr); }
}
/* ต้นไม้อยู่นิ่ง แตะแล้วสั่นนิดเดียวแล้วหยุด */
function drawSway(h, t) {
    const X = h.x - A.BX, Y = h.y - A.BY, kick = Math.max(0, 1 - (t - (h.up || -9)) / 1.4), amp = still.matches ? 0 : kick * 6, a = Math.sin(t * 13), off = y => Math.round(a * amp * Math.pow(Math.max(0, (A.BY - y) / 260), 1.6));
    A.treeShadow(nx, h.x, h.y + 4, 84); for (let y = 0; y < A.TH; y += 4) nx.drawImage(h.art.c, 0, y, A.TW, 4, X + off(y), Y + y, A.TW, 4);
    A.drawLights(nx, h.art.lights.map(l => ({ ...l, x: l.x + off(l.y) })), X, Y, t);
}
/* แตะฉากหน้าปก: ดาวกระจาย ตัวที่แตะโดนกระโดด */
cv.addEventListener('pointerdown', ev => {
    if (view !== 'home' || still.matches) return; const r = cv.getBoundingClientRect(), x = (ev.clientX - r.left) * dpr / S, y = (ev.clientY - r.top) * dpr / S, t = performance.now() / 1000;
    if (party.shots.length < 12) burst(x, y, t, { r: 26, n: 16 }); const cone = hm.trees.find(h => y < h.y && y > h.y - 250 && Math.abs(h.x - x) < (y - h.y + 250) * .34), p = !cone && walkerAt(x, y), h = hm.trees.find(h => Math.abs(h.x - x) < 90 && y > h.y - 250); const big = hm.pets.find(p => Math.abs(p[2] - x) < 44 && y > p[3] - 90 && y < p[3] + 20); if (p) greet(p); else if (!cone && trainAt(x, y)) toot(); else if (big) big.up = t; else if (h) h.up = t;
});
$('fun').addEventListener('click', ev => { const i = ev.target.closest('i'); if (!i) return; i.classList.remove('pop'); void i.offsetWidth; i.classList.add('pop'); });
$('fun').addEventListener('animationend', ev => { if (ev.animationName === 'pop') ev.target.classList.remove('pop'); });
/* ข้อความใต้ชื่อ สลับไปเรื่อย ๆ */
let sayN = 0; const SAYS = ['แต่งเอง ปลูกรวมกับเพื่อน หรือส่งเป็นของขวัญ', 'ไม่ต้องสมัคร แต่งได้เลย', 'ส่งต้นไม้เซอร์ไพรส์คนพิเศษ', 'ชวนเพื่อนมาปลูกด้วยกันทั้งแก๊ง', 'แตะซานต้าในสวน แล้วรอรับของขวัญ'];
setInterval(() => { if (view !== 'home' || document.hidden || still.matches) return; const p = $('homeSay'), d = clock(), n = d.getMonth() === 11 ? 25 - d.getDate() : -1, all = n > 0 ? [...SAYS, `อีก ${n} วันก็คริสต์มาสแล้ว`] : SAYS; p.textContent = all[++sayN % all.length]; p.classList.remove('in'); void p.offsetWidth; p.classList.add('in'); }, 3600);
const SKY = 17, away = () => W + A.SLEIGH_W + 60;
const sleighAt = t => { const u = still.matches ? .55 : (t / SKY + .42) % 1; return [Math.round(u * away() - A.SLEIGH_W), !hm.slim && innerHeight < 500 ? -200 : Math.round(Math.max(H * (hm.slim ? .085 : .07), hm.slim ? 58 * dpr / S : 0) + Math.sin(u * 7) * H * .022)]; };
function drawHome(t) {
    if (!bg) return; const now = still.matches ? 0 : t - (hm.t0 = hm.t0 || t);
    nx.drawImage(bg.c, 0, 0);
    for (let i = 0; i < 3; i++) { const w = W + 140; nx.globalAlpha = .92; nx.drawImage(A.cloud(i), Math.round(((i * .23 + .06) * w + now * (2 + i % 3)) % w) - 125, Math.round(H * [.2, .04, .34, .13, .42][i])); } nx.globalAlpha = 1;
    // ละอองดาวตามหลังเลื่อน
    const [sx, sy] = sleighAt(now), rs = A.rng(4), cs = ['#fff6be', '#ffffff', '#fbd860', '#ffaec6'];
    for (let i = 0; i < 40; i++) { const a = rs(), b = rs(), k = rs(), life = (a + now * .55) % 1, s = life < .3 ? 2 : 1, x = sx + 6 - life * 110, y = sy + 48 + (b - .5) * 26 * (.3 + life) + life * 12; if (life > .9 || Math.sin(now * 9 + i) < -.5) continue; nx.fillStyle = cs[k * 4 | 0]; nx.fillRect(x | 0, y | 0, s, s); if (s > 1 && i % 3 === 0) { nx.fillRect((x | 0) - 2, y | 0, 6, 1); nx.fillRect(x | 0, (y | 0) - 2, 1, 6); } }
    A.drawSleigh(nx, sx, sy, now);
    drawRail(now, t, hm.hz + 36); WALKERS.forEach(g => { g.on = true; }); for (const g of placeWalkers(WALKERS, now, hm.hz + 50, H - 44, 0)) drawWalker(g, now, t); sayToot(t); for (const h of hm.trees) drawSway(h, t);
    hm.pets.forEach((p, i) => { const hop = still.matches ? 0 : Math.round(Math.sin(clamp((t - (p.up || -9)) / .7, 0, 1) * Math.PI) * 40); A.treeShadow(nx, p[2], p[3] + 12, Math.round(13 * A.SIZES[p[4]])); A.drawItem(nx, [p[0], p[1], 0, -hop, p[4]], p[2], p[3]); });
    drawShots(t); snow(t); cx.imageSmoothingEnabled = false; cx.drawImage(nat, 0, 0, W * S, H * S); drawHello();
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
    if (view === 'grove') return groveDown(ev); if (view === 'pick') return pickDown(ev);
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
    if (view === 'grove') return groveMove(ev); if (view === 'pick') return pickMove(ev);
    if (view !== 'edit' || (drag && !keyCur && !ev.buttons)) return; const p = ptr = at(ev);
    if (drag && drag.pts) { const a = drag.pts, n = a.length, x = strX(p.x), y = strY(p.y); if (n < 158 && Math.hypot(x - a[n - 2], y - a[n - 1]) >= 6) a.push(x, y); }
    if (drag && drag.rs) { const it = drag.it, s = show(it); it[4] = nearest((ground.has(it[0]) ? Math.abs(p.x - s[2]) : Math.hypot(p.x - s[2], p.y - s[3])) / drag.rs); showSize(); }
    else if (drag && drag.it) { const o = show(JSON.parse(drag.orig)), dx = p.x - drag.from.x, dy = p.y - drag.from.y; if (isStr(o)) drag.it[2] = o[2].map((v, i) => i % 2 ? strY(v + dy) : strX(v + dx)); else if (dx || dy) { drag.it[2] = inX(o[2] + dx); drag.it[3] = inY(o[3] + dy); } }
    if (tool === 'hand' && !drag) cv.style.cursor = corner(p) ? 'nwse-resize' : hit(p) ? 'grab' : 'default';
});
function up(ev, cancel) {
    if (view === 'grove') return groveUp(ev, cancel); if (view === 'pick') return pickUp(ev, cancel);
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
    if (view === 'grove') { if (m) { ev.preventDefault(); gv.x += m[0] * 40; clampCam(); dirty = true; } else if (ev.key === 'Enter' && gv.sl) { ev.preventDefault(); dropGift(gv.sl[0] + 40, gv.sl[1] + 70); } return; }
    if (view === 'gift') { if (ev.key === 'Enter') openGift(); return; } if (view !== 'edit') return;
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
/* จอโทรศัพท์: คำแนะนำขึ้นแล้วจางไป ไม่บังของใต้ต้น เริ่มนับใหม่เมื่อข้อความเปลี่ยน */
let hintWas = ''; new MutationObserver(() => { const h = $('hint'); if (h.textContent === hintWas) return; hintWas = h.textContent; h.style.animation = 'none'; void h.offsetWidth; h.style.animation = ''; }).observe($('hint'), { childList: true });
const TABS = [['tree', 'ต้นไม้'], ['hang', 'ของแขวน'], ['str', 'สายพาด'], ['ground', 'ใต้ต้น'], ['top', 'ยอด'], ['scene', 'ฉาก']];
const FORMS = ['คลาสสิก', 'สูงเพรียว', 'ฟูเตี้ย'], LEAF = ['เขียวสน', 'เขียวอมฟ้า', 'ขาว', 'ชมพู'];
const crop = (src, x, y, w, h, z) => { const c = el('canvas', { width: w, height: h }); c.getContext('2d').drawImage(src, -x, -y); c.style.width = w * z + 'px'; c.style.height = h * z + 'px'; return c; };
const bare = (o) => { const c = el('canvas', { width: A.TW, height: A.TH }); c.getContext('2d').drawImage(A.bareTree(o.shape, o.color, o.snow).c, 0, 0); return crop(c, A.BX - 113, A.BY - 242, 226, 250, .32); };
let thumbs = {};
/* ================= เลือกต้น: เรียงต้นไว้ในฉากหิมะ ปัดซ้ายขวาวนได้ไม่รู้จบ ต้นตรงกลางคือต้นที่เลือกอยู่ ================= */
const pk = { x: 0, to: 0, list: [], pan: null, wheel: 0 }, GAP = 196;
FORMS.forEach((f, shape) => LEAF.forEach((n, color) => pk.list.push({ shape, color, name: `${f} สี${n}`, art: null })));
const pkAt = k => pk.list[((k % pk.list.length) + pk.list.length) % pk.list.length];
function pkShow() { const p = pkAt(pk.to); $('pickName').textContent = p.name; $('pickNum').textContent = `ต้นที่ ${pk.list.indexOf(p) + 1} จาก ${pk.list.length}`; dirty = true; }
function pkGo(k) { pk.to = k; $('hint').textContent = ''; if (still.matches) pk.x = k; pkShow(); }
function pkTake() { const { shape, color } = pkAt(pk.to); useTree(null); saveChain.then(() => { design = { ...blank(), shape, color }; tab = 'hang'; tool = 'ball'; go('edit'); }); }
function layoutPick() {
    const foot = Math.ceil(($('stage').getBoundingClientRect().bottom - $('pickBox').getBoundingClientRect().top) * dpr / S); pk.y = H - foot - 22; makeLand(Math.round(Math.max(pk.y * .5, Math.min(pk.y - 60, 130))));
}
function drawPick(dt) {
    if (!gv.sky) return; if (!pk.pan) { const d = pk.to - pk.x; pk.x = Math.abs(d) < .004 ? pk.to : pk.x + d * Math.min(1, dt * 11); }
    const cam = Math.round(pk.x * GAP - W / 2), n = Math.ceil(W / GAP / 2) + 1, mid = Math.round(pk.x), order = []; drawLand(cam);
    for (let k = mid - n; k <= mid + n; k++) order.push(k); order.sort((a, b) => Math.abs(b - pk.x) - Math.abs(a - pk.x));
    for (const k of order) {
        const p = pkAt(k), x = k * GAP - cam, y = pk.y - Math.round(Math.min(1, Math.abs(k - pk.x)) * 20); if (x < -130 || x > W + 130) continue;
        p.art = p.art || A.bareTree(p.shape, p.color, 0).c; A.treeShadow(nx, x, y + 4, [84, 62, 98][p.shape]); nx.drawImage(p.art, x - A.BX, y - A.BY);
    }
    snow(performance.now() / 1000); cx.imageSmoothingEnabled = false; cx.drawImage(nat, 0, 0, W * S, H * S); return pk.pan || pk.x !== pk.to;
}
function pickDown(ev) { cv.setPointerCapture(ev.pointerId); pk.pan = { x: ev.clientX, from: pk.x, moved: false }; }
function pickMove(ev) { const p = pk.pan; if (!p) return; const d = ev.clientX - p.x; if (Math.abs(d) > 6) p.moved = true; if (p.moved) { pk.x = p.from - d * dpr / S / GAP; const k = Math.round(pk.x); if (k !== pk.to) pkGo(k); dirty = true; } }
function pickUp(ev, cancel) {
    const p = pk.pan; pk.pan = null; if (!p) return; dirty = true; if (cancel) return pkGo(Math.round(pk.x));
    const d = ev.clientX - p.x, was = Math.round(p.from);
    if (p.moved) return pkGo(Math.round(pk.x) === was && Math.abs(d) > 24 ? was - Math.sign(d) : Math.round(pk.x));   // ปัดสั้น ๆ ก็ไปต้นถัดไป
    const r = cv.getBoundingClientRect(), k = Math.round(pk.x + ((ev.clientX - r.left) * dpr / S - W / 2) / GAP); if (k === pk.to) pkTake(); else pkGo(k);
}
$('pickPrev').onclick = () => pkGo(pk.to - 1); $('pickNext').onclick = () => pkGo(pk.to + 1); $('pickOk').onclick = pkTake;
cv.addEventListener('keydown', e => { if (view !== 'pick') return; const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); pkGo(pk.to + d); } else if (e.key === 'Enter') { e.preventDefault(); pkTake(); } });
cv.addEventListener('wheel', e => { if (view !== 'pick') return; e.preventDefault(); if (e.timeStamp - (pk.last || 0) > 250) pk.wheel = 0; pk.last = e.timeStamp; pk.wheel += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (Math.abs(pk.wheel) > 60) { pkGo(pk.to + Math.sign(pk.wheel)); pk.wheel = 0; } }, { passive: false });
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
    const cs = $('colors'); cs.textContent = ''; const target = sel ? sel[1] : tab === 'top' ? design.topColor : colorOf[tool];
    const showCol = sel || tab === 'top' || A.DEFCOL[tool] !== undefined;
    if (showCol) {
        const names = ['แดง', 'ทอง', 'เขียว', 'ฟ้า', 'ม่วง', 'ชมพู', 'ขาว'], light = (sel ? sel[0] : tool) === 'lights' && tab !== 'top', list = A.SW;
        list.forEach((c, i) => {
            const b = el('button', { type: 'button', title: light ? ['หลากสี', 'วอร์มไวท์', 'ฟ้าน้ำแข็ง', 'แดงเขียว', 'ม่วงชมพู', 'ชมพู', 'ขาว'][i] : names[i], onclick: () => {
                if (sel) { snap(); const s = sel; sel = [...s]; sel[1] = i; design.items = design.items.map(x => x === s ? sel : x); touch(); ui(); } else if (tab === 'top') edit('topColor', i); else { colorOf[tool] = i; ui(); }
            } });
            b.setAttribute('aria-label', b.title); b.setAttribute('aria-pressed', i === target);
            const L = A.LIGHTS[i]; b.style.setProperty('--c', light ? (L.length > 1 ? `linear-gradient(90deg, ${L.map((h, j) => `#${h} ${j * 100 / L.length}% ${(j + 1) * 100 / L.length}%`).join(',')})` : '#' + L[0]) : c); cs.append(b);
        });
    } else cs.textContent = tab === 'scene' ? 'เลือกฉากหลังของต้นไม้' : tab === 'tree' ? 'เปลี่ยนต้นได้ตลอด ของที่แต่งไว้ยังอยู่' : 'แตะของบนต้นไม้ แล้วเลือกสีใหม่ได้ที่นี่';
    // ช่องของ
    const box = $('cells'), y = box.scrollTop; box.textContent = '';
    if (tab === 'hang') A.KINDS.forEach(([k, n]) => box.append(cell(n, crop(A.sprite(k, colorOf[k]), 15, 15, 27, 27, 2), tool === k, () => setTool(k))));
    if (tab === 'ground') A.GROUND.forEach(([k, n]) => box.append(cell(n, crop(A.sprite(k, colorOf[k]), 10, 0, 37, 42, 1.5), tool === k, () => setTool(k))));
    if (tab === 'str') Object.entries(STR).forEach(([k, n]) => { const p = new A.Pix(37, 30), a = []; for (let i = -14; i <= 14; i += 4) a.push(i, Math.round(6 - i * i * .05)); A.drawString(p, k, colorOf[k], a, 18, 12); box.append(cell(n, crop(p.done(), 0, 0, 37, 30, 2), tool === k, () => setTool(k))); });
    if (tab === 'top') A.TOPS.forEach((n, i) => box.append(cell(n, crop(A.topper(i, design.topColor), 10, 10, 44, 44, 1.5), design.top === i, () => edit('top', i))));
    if (tab === 'tree') {
        box.append(el('h3', { textContent: 'ทรงต้น' })); FORMS.forEach((n, i) => box.append(cell(n, bare({ ...design, shape: i }), design.shape === i, () => edit('shape', i))));
        box.append(el('h3', { textContent: 'สีต้น' })); LEAF.forEach((n, i) => box.append(cell(n, bare({ ...design, color: i }), design.color === i, () => edit('color', i))));
        box.append(el('h3', { textContent: 'หิมะบนกิ่ง' })); ['ไม่มี', 'บาง ๆ', 'ปานกลาง', 'หนามาก'].forEach((n, i) => { const c = bare({ ...design, snow: i }); c.className = 'frost'; box.append(cell(n, c, design.snow === i, () => edit('snow', i))); });
    }
    if (tab === 'scene') ['หมู่บ้านคืนหิมะ', 'แสงเหนือ', 'ริมเตาผิง'].forEach((n, i) => { const b = cell(n, sceneThumb(i), design.scene === i, () => edit('scene', i)); b.style.gridColumn = 'span 2'; b.firstChild.className = 'wide'; box.append(b); });
    box.scrollTop = y;
}
document.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => setTool(b.dataset.tool)); $('undo').onclick = undo;

/* ================= หน้าต่างย่อย ================= */
const dlg = $('dlg'), form = $('dlgForm');
function openDlg(title, ...kids) {
    form.textContent = ''; const x = el('button', { type: 'button', className: 'x', textContent: '×', onclick: () => dlg.close() }); x.setAttribute('aria-label', 'ปิด');
    form.append(el('h2', { textContent: title }), ...kids, x); form.onsubmit = e => e.preventDefault(); if (!dlg.open) dlg.showModal();
}
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); }); dlg.addEventListener('close', () => { if (gv.data && gv.data.online) rerank(); });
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
    let font = 0, pic = '', job = 0;
    const fonts = el('div', { className: 'fonts' }, ...FONTS.map(([n], i) => { const b = el('button', { type: 'button', textContent: n, onclick: () => { font = i; paint(); } }); b.style.fontFamily = cardFont(i); return b; })), paint = () => { [...fonts.children].forEach((b, i) => b.setAttribute('aria-pressed', i === font)); msg.style.fontFamily = cardFont(font); };
    fonts.setAttribute('role', 'group'); fonts.setAttribute('aria-label', 'ฟอนต์ในการ์ด'); paint();
    const file = el('input', { type: 'file', accept: 'image/*', hidden: true }), view1 = el('img', { alt: 'รูปที่จะแนบ', hidden: true }), add = el('button', { type: 'button', className: 'big plain', textContent: 'แนบรูป', onclick: () => file.click() }), drop = el('button', { type: 'button', className: 'big plain', textContent: 'เอารูปออก', hidden: true, onclick: () => { job++; pic = ''; show1(); } });
    const show1 = () => { view1.hidden = drop.hidden = !pic; if (pic) view1.src = pic; add.textContent = pic ? 'เปลี่ยนรูป' : 'แนบรูป'; };
    file.onchange = async () => { const f = file.files[0], j = ++job; file.value = ''; if (!f) return; err.textContent = ''; ok.disabled = true; try { const s = await shrink(f); if (j === job) { pic = s; show1(); } } catch (e) { if (j === job) err.textContent = e.message; } ok.disabled = false; };
    openDlg('ส่งต้นนี้ให้คนพิเศษ', field('ถึง', to), field('ข้อความในการ์ด (ไม่ใส่ก็ได้)', msg), fonts, el('div', { className: 'pic' }, view1, add, drop, file), P('รูปจะถูกย่อให้เล็กเพื่อไปกับลิงก์ ภาพจึงไม่คมเท่าต้นฉบับ', 'dim'), field('จาก', from), P('ผู้รับจะได้ต้นไม้แบบที่เห็นตอนนี้ แก้ต้นทีหลังไม่กระทบของขวัญที่ส่งไปแล้ว', 'dim'), err, ok);
    submit(ok, err, async () => {
        await flush(true); const r = await api('gift', { id: treeId, to: to.value, from: from.value, message: msg.value, font, pic }); store.set('xmas_name', from.value.trim());
        const u = link(urlOf('gift', r.code)); openDlg('ห่อเสร็จแล้ว', P(`ส่งลิงก์นี้ให้${to.value.trim()} เปิดแล้วจะเจอกล่องของขวัญรอให้แกะ`), ...shareRow(u, 'มีของขวัญส่งถึง' + to.value.trim()), el('div', { className: 'links' }, el('a', { href: u, target: '_blank', textContent: 'ลองเปิดดูแบบที่ผู้รับเห็น' })), P('ข้อความและรูปเห็นได้เฉพาะคนที่มีลิงก์ เก็บลิงก์ไว้ด้วย เพราะหน้านี้จะไม่แสดงซ้ำ', 'dim'));
    });
};
/* ย่อรูปให้เล็กพอจะอยู่ในลิงก์ (วาดใหม่ทั้งรูป ข้อมูลแฝงอย่างพิกัดที่ถ่ายจึงไม่ติดไปด้วย) */
const PIC_MAX = 3000;
async function shrink(file) {
    const u = URL.createObjectURL(file), im = new Image(); im.src = u;
    try { await im.decode(); } catch { throw new Error('เปิดรูปนี้ไม่ได้ ลองใช้รูป JPG หรือ PNG'); } finally { URL.revokeObjectURL(u); }
    for (const side of [260, 220, 180, 150, 120, 90, 64]) for (const q of [.6, .45, .32]) {
        const k = Math.min(1, side / Math.max(im.naturalWidth, im.naturalHeight)), c = el('canvas', { width: Math.max(1, Math.round(im.naturalWidth * k)), height: Math.max(1, Math.round(im.naturalHeight * k)) }), x = c.getContext('2d');
        x.fillStyle = '#fffaf0'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height);
        let s = c.toDataURL('image/webp', q); if (!s.startsWith('data:image/webp')) s = c.toDataURL('image/jpeg', q);   // Safari สร้าง WebP ไม่ได้
        if ((s.length - s.indexOf(',') - 1) * .75 <= PIC_MAX) return s;
    }
    throw new Error('ย่อรูปนี้ให้เล็กพอไม่ได้ ลองรูปอื่น');
}
/* ลำดับนี้อยู่ในลิงก์ที่ส่งไปแล้ว: เพิ่มต่อท้ายได้ (ไม่เกิน 16) ห้ามสลับ */
const FONTS = [['ทันสมัย', 'Prompt'], ['กลมมน', 'Mitr'], ['น่ารัก', 'Mali'], ['ลายมือ', 'Sriracha'], ['อ่อนช้อย', 'Charm'], ['คลาสสิก', 'Noto Serif Thai']];
const cardFont = i => `'${(FONTS[i] || FONTS[0])[1]}', system-ui, sans-serif`;
function plantDlg(code, name) {
    const label = el('input', { maxLength: 24, required: true, value: store.get('xmas_name') }), err = P('', 'err'), ok = el('button', { className: 'big green', textContent: 'ปลูกเลย' });
    const where = el('select'); if (!code) { where.append(...(local && !cloud ? [] : [el('option', { value: 'public', textContent: 'สวนกลาง (ทุกคนเห็น)' })]), ...myGroves.map(g => el('option', { value: g.code, textContent: g.name })), el('option', { value: '+', textContent: 'สร้างสวนกลุ่มใหม่' })); }
    const nm = el('input', { maxLength: 40, placeholder: 'เช่น แก๊งเพื่อนซี้ หรือ บ้านแสนสุข' }), nf = field('ชื่อสวนใหม่', nm); nf.hidden = true; where.onchange = () => { nf.hidden = where.value !== '+'; nm.required = !nf.hidden; }; if (!code) where.onchange();
    openDlg(name ? 'ปลูกใน ' + name : 'ปลูกในสวน', ...(code ? [] : [field('สวน', where), nf]), field('ชื่อบนป้ายหน้าต้นไม้', label), P('แต่งต้นนี้เพิ่มเมื่อไร ต้นในสวนจะเปลี่ยนตาม' + (A.framed(design).items.length < design.items.length ? ' ในสวนจะเห็นเฉพาะของที่อยู่ในกรอบต้นไม้ ของรอบนอกจะไม่ตามไป' : ''), 'dim'), ...(cloud || !local ? [P('คนที่เข้ามาดูสวนจะเห็นชื่อบนป้าย ไม่ควรใส่ชื่อจริงเต็ม ๆ หรือเบอร์โทร', 'dim')] : []), err, ok);
    submit(ok, err, async () => {
        await flush(true); let c = code || where.value; if (c === '+') c = (await api('grove', { name: nm.value })).code;
        const r = await api('plant', { id: treeId, code: c, label: label.value }); store.set('xmas_name', label.value.trim()); dlg.close(); gv.fresh = r.id; await go('grove', c); if (gv.data && gv.data.pack) toast('ปลูกแล้ว กด "ชวนเพื่อน" เพื่อส่งสวนที่มีต้นนี้ให้เพื่อน');
    });
}
$('btnPlant').onclick = () => refreshMe().then(() => plantDlg());
$('gvPlant').onclick = () => { if (!design.items.length) { toast('แต่งต้นไม้ก่อน แล้วค่อยกลับมาปลูก'); go(treeId ? 'edit' : 'pick'); return; } if (gv.data.code === 'demo') refreshMe().then(() => plantDlg()); else plantDlg(gv.data.code, gv.data.name); };
$('gvShare').onclick = () => openDlg('ชวนเพื่อนมาปลูกด้วยกัน', P(gv.data.pack ? 'ลิงก์นี้มีทุกต้นที่อยู่ในสวนตอนนี้ เพื่อนปลูกเพิ่มแล้วให้ส่งลิงก์ใหม่กลับมา พอเปิด ต้นของทุกคนจะมารวมกันเอง' : 'ใครมีลิงก์นี้ก็เข้ามาดูและปลูกต้นของตัวเองได้'), ...shareRow(link(urlOf('grove', gv.data.pack || gv.data.code)), 'มาปลูกต้นคริสต์มาสด้วยกันที่ ' + gv.data.name));
async function refreshMe() { try { const d = await api('me'); trees = d.trees; myGroves = d.groves; const t = trees.find(t => t.id === treeId); if (t && !unsaved) t.design = design; } catch (e) { toast(e.message); } }
$('btnGroves').onclick = async () => {
    await refreshMe(); const nm = el('input', { maxLength: 40, required: true, placeholder: 'เช่น แก๊งเพื่อนซี้ หรือ บ้านแสนสุข' }), err = P('', 'err'), ok = el('button', { className: 'big green', textContent: 'สร้างสวน' });
    const list = el('div', { className: 'links' }, ...myGroves.map(g => el('a', { href: urlOf('grove', g.code), onclick: e => { e.preventDefault(); dlg.close(); go('grove', g.code); } }, g.name, el('span', { textContent: g.n + ' ต้น' }))));
    openDlg('สวนกลุ่ม', myGroves.length ? list : P('ยังไม่มีสวนกลุ่ม สร้างสวนแล้วส่งลิงก์ให้เพื่อนเข้ามาปลูกต้นของแต่ละคนรวมกัน'), field('ชื่อสวนใหม่', nm), err, ok, el('button', { type: 'button', className: 'big plain', textContent: 'ดูสวนตัวอย่าง', onclick: () => { dlg.close(); go('grove', 'demo'); } }));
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
    openDlg('ต้นไม้ของฉัน', trees.length ? grid : P('ยังไม่มีต้นที่บันทึกไว้'), P('ต้นไม้ผูกกับเบราว์เซอร์เครื่องนี้ ถ้าล้างข้อมูลเบราว์เซอร์จะแก้ต้นเดิมไม่ได้', 'dim'), el('div', { className: 'acts' }, el('button', { type: 'button', className: 'big plain', textContent: 'ส่งต้นนี้เป็นภาพ', onclick: openPic }), el('button', { type: 'button', className: 'big green', textContent: 'เลือกต้นใหม่', onclick: () => { dlg.close(); go('pick'); } })));
};
/* ภาพสำหรับส่งต่อ: [ชื่อ, กว้าง, สูง (พิกเซลศิลป์), เท่าของภาพจริง] */
const PICS = [['จัตุรัส', 360, 360, 3], ['แนวตั้ง (สตอรี่)', 270, 480, 4]];
async function drawPic(kind, words, font) {
    const [, w, h, z] = PICS[kind], src = curDesign(), tall = kind === 1, fam = (FONTS[font] || FONTS[0])[1]; words = words.trim();
    if (words) await document.fonts.load(`600 60px "${fam}"`, words).catch(() => {});
    const keep = [W, H, baseY, bg, sprite], c = el('canvas', { width: w, height: h }), x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    W = w; H = h; baseY = tall ? (words ? 356 : 384) : Math.min(h - (words ? 76 : 46), Math.max(h - (words ? 94 : 52), viewH(src) - 30)); const by = baseY;
    // ขยับของริมฉากเข้ามาให้พ้นกรอบภาพ
    const d = { ...src, items: src.items.map(i => { if (isStr(i)) return i; const r = Math.round((ground.has(i[0]) ? 19 : 13) * A.SIZES[sz(i)]), m = w / 2 - 8 - r; return [i[0], i[1], clamp(i[2], -m, m), clamp(i[3], 8 + r - by, h - 9 - by - (ground.has(i[0]) ? 14 : r)), i[4]]; }) };
    try { bg = A.scene(d.scene, w, h, baseY - 36); sprite = A.renderTree(d); paintScene(x, performance.now() / 1000, d); if (bg.snow) { const r = A.rng(5); x.fillStyle = '#fff'; for (let i = 0; i < w * h / 1500; i++) { const s = r() < .16 ? 2 : 1; x.globalAlpha = s > 1 ? .95 : .7; x.fillRect(r() * w | 0, r() * h | 0, s, s); } x.globalAlpha = 1; } }
    finally { [W, H, baseY, bg, sprite] = keep; }
    const o = el('canvas', { width: w * z, height: h * z }), y = o.getContext('2d'); y.imageSmoothingEnabled = false; y.drawImage(c, 0, 0, w * z, h * z);
    if (words) {
        let px = tall ? 88 : 68; const f = () => { y.font = `600 ${px}px '${fam}', system-ui, sans-serif`; }; f(); while (px > 24 && y.measureText(words).width > w * z - 110) { px -= 2; f(); }
        const ty = tall ? (by + 32 + h - 10) / 2 * z : (by + 24 + h - 8) / 2 * z; y.textAlign = 'left'; const lx = (w * z - y.measureText(words).width) / 2; y.textBaseline = 'middle';
        const top = (by + 4) * z, shade = y.createLinearGradient(0, top, 0, h * z); shade.addColorStop(0, 'rgba(12, 20, 58, 0)'); shade.addColorStop(.55, 'rgba(12, 20, 58, .55)'); shade.addColorStop(1, 'rgba(12, 20, 58, .8)'); y.fillStyle = shade; y.fillRect(0, top, w * z, h * z - top);
        y.shadowColor = 'rgba(12, 20, 58, .6)'; y.shadowBlur = px * .35; y.fillStyle = '#fff'; y.fillText(words, lx, ty);
    }
    return new Promise((ok, no) => o.toBlob(b => b ? ok(b) : no(new Error('ทำภาพไม่สำเร็จ ลองใหม่อีกครั้ง')), 'image/png'));
}
/* ปุ่มเลือกแบบกดได้ทีละอัน */
function choices(label, names, cls, now, pick) { const row = el('div', { className: 'fonts ' + cls }, ...names.map((n, i) => el('button', { type: 'button', textContent: n, onclick: () => { set(i); pick(i); } }))), set = i => [...row.children].forEach((b, k) => b.setAttribute('aria-pressed', k === i)); row.setAttribute('role', 'group'); row.setAttribute('aria-label', label); set(now); return row; }
function openPic() {
    let kind = 0, font = view === 'gift' && gift ? gift.font || 0 : 0, file = null, job = 0, timer = 0, url = '';
    const img = el('img', { className: 'shot', alt: 'ภาพต้นคริสต์มาสที่จะส่ง' }), words = el('input', { maxLength: 40, value: 'สุขสันต์วันคริสต์มาส' }), err = P('', 'err');
    const save = el('button', { type: 'button', className: 'big plain', textContent: 'บันทึกรูป', onclick: () => { if (url) el('a', { href: url, download: 'christmas-tree.png' }).click(); } });
    const send = el('button', { type: 'button', className: 'big red', textContent: 'ส่งให้เพื่อน', onclick: () => navigator.share({ files: [file] }).catch(e => { if (e.name !== 'AbortError') err.textContent = 'ส่งจากตรงนี้ไม่ได้ กด "บันทึกรูป" แล้วส่งจากแอปแชตแทน'; }) });
    let can = false; try { can = !!navigator.canShare && navigator.canShare({ files: [new File([''], 'a.png', { type: 'image/png' })] }); } catch { /* ไม่รองรับ */ } send.hidden = !can; if (!can) save.className = 'big red';
    const paint = async () => { const j = ++job; save.disabled = send.disabled = true; try { const b = await drawPic(kind, words.value, font); if (j !== job || !img.isConnected) return; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(b); img.src = url; file = new File([b], 'christmas-tree.png', { type: 'image/png' }); save.disabled = send.disabled = false; } catch (e) { if (j === job) err.textContent = e.message; } };
    words.oninput = () => { clearTimeout(timer); timer = setTimeout(paint, 250); };
    const fonts = choices('ฟอนต์บนภาพ', FONTS.map(f => f[0]), '', font, i => { font = i; paint(); }); [...fonts.children].forEach((b, i) => { b.style.fontFamily = cardFont(i); });
    openDlg('ส่งเป็นภาพ', img, choices('ขนาดภาพ', PICS.map(p => p[0]), 'two', 0, i => { kind = i; paint(); }), field('ข้อความบนภาพ (ลบออกได้)', words), fonts, err, el('div', { className: 'acts' }, save, send), P('บนมือถือ แตะค้างที่ภาพเพื่อบันทึกหรือส่งต่อได้ด้วย', 'dim'));
    dlg.addEventListener('close', () => { job++; clearTimeout(timer); if (url) setTimeout(URL.revokeObjectURL, 5000, url); }, { once: true }); paint();
}
$('btnPic').onclick = openPic; $('giftPng').onclick = openPic;

/* ================= เพลง ================= */
const M = window.XmasMusic; let musicList = null;
{ const i = M.SONGS.findIndex(s => s[0] === store.get('xmas_song')); if (i >= 0) M.pick(i); M.setSound(clamp(+store.get('xmas_sound') || 0, 0, 3)); const v = store.get('xmas_volume'); if (v) M.setVolume(clamp(+v || 0, 0, 1)); }
M.onchange = () => {
    const s = M.state; $('btnMusic').setAttribute('aria-pressed', s.on); $('btnMute').setAttribute('aria-label', s.on ? 'ปิดเพลง' : 'เปิดเพลง'); $('btnMute').title = s.on ? 'ปิดเพลง' : 'เปิดเพลง'; $('btnMute').classList.toggle('off', !s.on); $('btnMusic').title = s.on ? 'กำลังเล่น ' + M.SONGS[s.song][0] : ''; store.set('xmas_song', M.SONGS[s.song][0]); store.set('xmas_sound', s.sound);
    if (musicList && musicList.root.isConnected) musicList.paint();
};
/* กดหยุดแล้วครั้งหน้าจะไม่เล่นเอง จนกว่าจะกดเล่นอีก */
function music(play, i) { store.set('xmas_music', play ? 'on' : 'off'); M.cancelAuto(); if (play) M.play(i); else M.stop(); }
/* จำสถานะตอนเริ่มกด เพราะการแตะครั้งแรกอาจทำให้เพลงเริ่มเองก่อนถึงคำสั่งคลิก */
{ const b = $('btnMute'); let was = null; b.classList.add('off'); b.addEventListener('pointerdown', () => { was = M.state.on; }); b.addEventListener('keydown', () => { was = M.state.on; });
    b.onclick = () => { const play = !(was === null ? M.state.on : was); was = null; if (play && M.state.on) { store.set('xmas_music', 'on'); return; } music(play, M.state.song); }; }
if (store.get('xmas_music') !== 'off') M.auto();
$('btnMusic').onclick = () => {
    const songs = [], root = el('div', { className: 'songs' });
    M.GROUPS.forEach((g, k) => { root.append(el('h3', { textContent: g })); M.SONGS.forEach((s, i) => { if (s[1] !== k) return; const b = el('button', { type: 'button', textContent: s[0], onclick: () => { if (M.state.on && M.state.song === i) music(false); else music(true, i); } }); songs[i] = b; root.append(b); }); });
    const sounds = el('div', { className: 'fonts four' }, ...M.SOUNDS.map((n, i) => el('button', { type: 'button', textContent: n, onclick: () => M.setSound(i) }))); sounds.setAttribute('role', 'group'); sounds.setAttribute('aria-label', 'เสียงเครื่องดนตรี');
    const vol = el('input', { type: 'range', min: 0, max: 1, step: .05, value: M.state.volume, oninput: () => { M.setVolume(+vol.value); store.set('xmas_volume', vol.value); } }), main = el('button', { type: 'button', className: 'big red', onclick: () => music(!M.state.on, M.state.song) });
    musicList = { root, paint() { const s = M.state; songs.forEach((b, i) => b.setAttribute('aria-pressed', s.on && s.song === i)); [...sounds.children].forEach((b, i) => b.setAttribute('aria-pressed', s.sound === i)); main.textContent = s.on ? 'หยุดเพลง' : 'เล่น ' + M.SONGS[s.song][0]; } };
    openDlg('เลือกเพลง', root, sounds, field('ความดัง', vol), main); musicList.paint();
};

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
    $('gTo1').textContent = `ถึง ${d.to} มีของขวัญจาก ${d.from}`; $('gTo2').textContent = 'ถึง ' + d.to; $('gMsg').textContent = d.message; $('gFrom').textContent = 'จาก ' + d.from; $('card').style.setProperty('--card', cardFont(d.font || 0)); $('gPic').hidden = !d.pic; if (d.pic) $('gPic').src = d.pic; else $('gPic').removeAttribute('src'); $('giftClosed').hidden = false; $('card').hidden = $('reread').hidden = true;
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
const gv = { x: 0, zoom: 0, data: null, slots: [], hz: 0, sky: null, ground: null, fresh: 0, born: 0 };
/* สวนตัวอย่าง: [ป้าย, ทรง, สีต้น, หิมะ, ยอด, สียอด, สายพาด, สีสาย, ของแขวน, สีของ] */
const SHOW = [['คลาสสิก', 0, 0, 1, 0, 1, 'lights', 0, ['ball', 'bell', 'cane', 'sock'], [0, 1]], ['ชมพูหวาน', 2, 3, 2, 4, 5, 'beads', 6, ['heart', 'bow', 'lolly', 'ball'], [5, 0, 6]], ['ราชินีหิมะ', 1, 2, 3, 3, 6, 'lights', 2, ['flake', 'icicle', 'drop', 'ball'], [3, 6]],
    ['ขนมหวาน', 0, 0, 0, 2, 0, 'tinsel', 0, ['ginger', 'cane', 'lolly', 'stripe'], [0, 5]], ['ฟ้าใส', 0, 1, 2, 1, 6, 'beads', 6, ['ball', 'flake', 'star', 'drop'], [3, 6]], ['ทองระยับ', 1, 0, 0, 0, 1, 'lights', 1, ['ball', 'star', 'bell', 'disco'], [1]],
    ['ถุงเท้าซานต้า', 2, 0, 2, 2, 1, 'beads', 1, ['sock', 'stripesock', 'giftsock', 'santa'], [0, 2]], ['เพื่อนสัตว์', 0, 0, 1, 0, 1, 'lights', 3, ['deer', 'bird', 'cone', 'holly'], [0, 1]], ['ลูกกวาดม่วง', 0, 2, 1, 4, 4, 'tinsel', 4, ['ball', 'lolly', 'bow', 'star'], [4, 5]],
    ['ซากุระ', 1, 3, 0, 3, 6, 'lights', 5, ['ball', 'heart', 'angel', 'drop'], [5, 6]], ['ป่าสน', 2, 0, 3, 0, 1, 'lights', 1, ['cone', 'holly', 'bird', 'candle'], [0, 1]], ['คืนพระจันทร์', 1, 1, 1, 1, 1, 'lights', 1, ['moon', 'star', 'globe', 'ball'], [1, 3]]];
function demoGrove() {
    const plants = SHOW.map(([label, shape, color, snow, top, topColor, str, sc, kinds, cols], n) => {
        const { h, w } = A.SHAPES[shape], half = y => w * (1 + y / h) * .8, r = A.rng(n + 11), items = [];
        for (const f of [.3, .52, .74]) { const y = Math.round(-h * f) - 8, u = half(y); items.push([str, sc, [-u, y, -u * .4, y + 13, u * .4, y + 13, u, y].map(Math.round)]); }
        let i = 0; [[.72, 1], [.56, 2], [.4, 3], [.22, 4]].forEach(([f, c]) => { for (let k = 0; k < c; k++, i++) { const y = -h * f + (r() - .5) * 8, u = half(y) * .8; items.push([kinds[(i + n) % kinds.length], cols[i % cols.length], Math.round(c < 2 ? 0 : (k / (c - 1) * 2 - 1) * u), Math.round(y), f > .5 ? 1 : 2]); } });
        items.push([['gift', 'tall', 'teddy', 'snowman'][n % 4], cols[0], -44, 14, 1], [['tall', 'cat', 'gift', 'penguin'][n % 4], cols[cols.length - 1], 42, 16, 1]);
        return { id: n + 1, label, mine: false, design: { v: 1, shape, color, snow, scene: 0, top, topColor, topSize: 1, items } };
    });
    return { code: 'demo', name: 'สวนตัวอย่าง', total: plants.length, keeper: false, plants };
}
async function loadGrove(code) {
    const demo = code === 'demo', d = demo ? demoGrove() : await api('grove', null, '&code=' + encodeURIComponent(code)); $('gvShare').hidden = demo; $('gvPlant').textContent = demo ? 'ปลูกสวนของฉัน' : 'ปลูกต้นของฉันที่นี่'; gv.data = d; d.plants.forEach(p => { p.art = null; });
    countGrove(); gv.x = 0;
}
function countGrove() {
    const d = gv.data, demo = d.code === 'demo';
    $('gvName').textContent = d.name; $('gvCount').textContent = d.total ? `${d.total.toLocaleString('th-TH')} ต้น` + (d.total > d.plants.length ? ` แสดง ${d.plants.length} ต้นล่าสุด` : '') : 'ยังไม่มีใครปลูก';
    $('hint').classList.toggle('tip', !!d.plants.length); $('hint').textContent = d.plants.length ? (demo ? '' : d.online ? 'แตะต้นไม้เพื่อให้คะแนน ต้นที่ได้เยอะสุดจะใหญ่สุด' : 'แตะต้นไม้ดูเจ้าของ ') + (d.online ? '' : 'แตะซานต้ารับของขวัญ') : 'สวนยังว่าง ปลูกต้นแรกแล้วชวนเพื่อนมาปลูกข้าง ๆ กัน';
}
let scoreN = 0;
/* สวนออนไลน์: ถามหาต้นใหม่เป็นระยะระหว่างเปิดดู ต้นเดิมอยู่ที่เดิม */
setInterval(async () => {
    const d = gv.data; if (!cloud || view !== 'grove' || !d || !d.online || document.hidden || $('dlg').open || pan) return;
    try {
        if (++scoreN % 4 === 0) { const l = await cloud.scores(d.code); if (gv.data !== d || view !== 'grove') return; d.likes = l; d.plants.forEach(p => { p.wk = ''; }); rerank(); }   // คะแนนใหม่ทุกนาที
        const got = await cloud.news(d.code, Math.max(0, ...d.plants.map(p => p.rev))); if (!got.length || gv.data !== d || view !== 'grove') return;
        for (const p of got) { const i = d.plants.findIndex(o => o.id === p.id); if (i < 0) { d.plants.push(p); d.total++; } else d.plants[i] = p; }
        const x = gv.x; countGrove(); layoutGrove(); gv.x = x; clampCam(); dirty = true;
    } catch { /* รอบหน้าลองใหม่ */ }
}, 15000);
/* เวลาที่สวนใช้ ใส่ ?at=2026-12-24T23:59:50 ในลิงก์เพื่อลองดูวันอื่น */
const shift = (Date.parse(new URLSearchParams(location.search).get('at')) || Date.now()) - Date.now(), clock = () => new Date(Date.now() + shift);
/* ป้ายนับถอยหลัง: ขึ้นเฉพาะ 1–25 ธันวาคม */
function tick() {
    const d = clock(), day = d.getMonth() === 11 ? d.getDate() : 0, p = $('count'), n = v => String(v).padStart(2, '0');
    const t = !day || day > 25 ? '' : day === 25 ? 'สุขสันต์วันคริสต์มาส' : day === 24 ? `อีก ${n(23 - d.getHours())}:${n(59 - d.getMinutes())}:${n(59 - d.getSeconds())} ถึงคริสต์มาส` : `อีก ${25 - day} วันถึงคริสต์มาส`;
    if (p.textContent !== t) p.textContent = t; p.hidden = !t || view !== 'grove'; p.classList.toggle('xmas', day === 25);
}
setInterval(tick, 1000);

/* ---------- พลุ และของขวัญจากซานต้า ---------- */
const FIRE = ['#ff6b6b', '#ffd95e', '#6be39a', '#6bc6ff', '#ff9be0', '#ffffff'], party = { shots: [], drops: [], next: 0, wish: [] };
const burst = (x, y, t, o = {}) => party.shots.push({ x, y, t, from: y, r: 30 + Math.random() * 26, n: 26, a: FIRE[Math.random() * 6 | 0], b: FIRE[Math.random() * 6 | 0], ...o });
/* พลุถี่ช่วงสิบนาทีแรกหลังเที่ยงคืนวันที่ 25 แล้วขึ้นเป็นระยะทั้งวัน */
function fireworks(t) {
    const d = clock(); if (still.matches || d.getMonth() !== 11 || d.getDate() !== 25 || t < party.next) return;
    const big = d.getHours() === 0 && d.getMinutes() < 10; party.next = t + (big ? .25 + Math.random() * .4 : 1.6 + Math.random() * 1.8); if (party.shots.length > 14) return;
    burst(W * (.08 + Math.random() * .84), Math.max(70 * dpr / S, gv.hz * (.14 + Math.random() * .4)), t + .8, { from: gv.hz * .85, r: Math.min(W * .26, (52 + Math.random() * 44) * dpr / S), n: 32 });
}
function drawShots(t) {
    party.shots = party.shots.filter(s => t < s.t + 1.7); const px = Math.max(2, Math.round(2.4 * dpr / S));
    for (const s of party.shots) {
        const q = t - s.t; if (q < 0) { if (s.from === s.y) continue; const k = 1 + q / .8, e = 1 - (1 - k) ** 2; nx.fillStyle = '#ffe9a8'; for (let i = 0; i < 4; i++) { nx.globalAlpha = 1 - i * .24; nx.fillRect(Math.round(s.x), Math.round(s.from + (s.y - s.from) * e + i * px * 1.5), px, px * 1.5 | 0); } nx.globalAlpha = 1; continue; }
        if (q < .7 && s.from !== s.y) A.drawLights(nx, [{ x: s.x | 0, y: s.y | 0, c: s.a.slice(1), p: 0, s: 2, k: Math.max(1, Math.round(s.r / 24)) }], 0, 0, t);
        const e = 1 - Math.pow(1 - Math.min(1, q / 1.1), 3); nx.globalAlpha = q < .9 ? 1 : Math.max(0, Math.ceil((1.7 - q) / .8 * 4) / 4);
        for (const [m, c] of [[1, s.a], [.66, s.b], [.34, '#ffffff']]) { nx.fillStyle = c; const n = Math.round(s.n * m); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + m; for (let k = 0; k < 3; k++) { const R = s.r * m * e * (1 - k * .13), z = k ? Math.max(1, px - k) : px; nx.fillRect(Math.round(s.x + Math.cos(a) * R), Math.round(s.y + Math.sin(a) * R + q * q * 9 * dpr / S), z, z); } } }
        nx.globalAlpha = 1;
    }
}
const WISHES = ['ปีหน้าจะมีเรื่องดี ๆ เข้ามาแบบไม่ทันตั้งตัว', 'ขอให้หัวใจอบอุ่นแม้ในวันที่อากาศหนาว', 'คนที่คุณคิดถึงก็กำลังคิดถึงคุณอยู่', 'ขอให้กินอะไรก็อร่อย และไม่อ้วน', 'สิ่งที่พยายามมาทั้งปีกำลังจะเห็นผล', 'ขอให้นอนหลับสบาย ตื่นมาสดใสทุกวัน', 'วันนี้คุณเก่งมากแล้ว พักได้นะ', 'จะได้เที่ยวที่ที่อยากไปมานาน', 'ขอให้เงินเข้ามากกว่าออก', 'มีใครบางคนดีใจที่มีคุณอยู่', 'ขอให้เจอแต่คนใจดี', 'ความรักดี ๆ อยู่ใกล้กว่าที่คิด', 'ขอให้สุขภาพแข็งแรงทั้งบ้าน', 'ข่าวดีกำลังเดินทางมาหา', 'ขอให้ยิ้มได้บ่อยกว่าปีที่แล้ว', 'เรื่องที่กังวลอยู่จะคลี่คลายในทางที่ดี', 'ขอให้มีเวลาอยู่กับคนที่รักมากขึ้น', 'ซานต้าบอกว่าปีนี้คุณเป็นเด็กดี', 'ขอให้ทุกเช้ามีเรื่องให้ตื่นเต้น', 'โชคดีเล็ก ๆ จะตามคุณไปทั้งสัปดาห์'];
function dropGift(sx, sy) {
    if (!gv.sky || party.drops.filter(d => !d.open).length > 2) return; const t = performance.now() / 1000, x = clamp(sx, 34, W - 34);
    if (still.matches) { showWish(x, gv.floor - 20); return; }
    party.drops.push({ x, y: sy, t, end: gv.floor, long: clamp((gv.floor - sy) / 130, 1.6, 3.4), c: Math.random() * 4 | 0, p: Math.random() * 6 });
}
function drawDrops(t) {
    party.drops = party.drops.filter(d => !d.open || t < d.open + 1.1);
    for (const d of party.drops) {
        const q = (t - d.t) / d.long;
        if (q < 1) { const sway = Math.sin(t * 2.4 + d.p) * 7 * Math.min(1, q * 5) * Math.min(1, (1 - q) * 5); A.drawDrop(nx, d.x + sway, d.y + (d.end - d.y) * q, d.c, true, 0); continue; }
        const w = t - d.t - d.long; if (w < .75) { A.drawDrop(nx, d.x, d.end - Math.abs(Math.sin(w * 8)) * 7 * (1 - w / .75), d.c, false, w > .3 ? Math.round(Math.sin(w * 40) * 1.5) : 0); continue; }
        if (!d.open) { d.open = t; burst(d.x, d.end - 16, t, { r: 34, n: 20 }); if (view === 'grove' && !$('dlg').open && !pan) showWish(d.x, d.end - 40); }
    }
}
function showWish(x, y) {
    if (!party.wish.length) party.wish = WISHES.slice().sort(() => Math.random() - .5);
    const r = cv.getBoundingClientRect(), t = $('tag'); t.textContent = ''; t.append(el('strong', { textContent: 'ของขวัญจากซานต้า' }), el('span', { textContent: party.wish.pop() })); placeTag(r.left + x * S / dpr, r.top + y * S / dpr);
}

/* ท้องฟ้าในสวนตามเวลาเครื่องของคนดู ปัดเป็นช่วงละ 5 นาที ใส่ ?sky=18 ในลิงก์เพื่อลองดูเวลาอื่น */
function skyHour() { const q = parseFloat(new URLSearchParams(location.search).get('sky')); if (q >= 0 && q < 24) return q; const d = clock(); return d.getHours() + Math.floor(d.getMinutes() / 5) / 12; }
setInterval(() => { if (view === 'grove' && gv.sky && !document.hidden && gv.hour !== skyHour()) makeLand(gv.hz); }, 20000);
function makeLand(hz) { gv.hour = skyHour(); const town = view === 'grove'; gv.hz = hz; gv.sky = town ? A.village(W, H, hz, skyHour()) : A.scene(1, W, H, hz); gv.gw = Math.max(420, Math.ceil(W * .75)); gv.ground = A.fadeTop(town ? A.field(gv.gw, H, hz, skyHour()) : A.outdoors(gv.gw, H, hz, { aurora: true }).c, hz + 34, 26); makeFlakes(W * H / 2200); }
/* สามอันดับแรกตอนนี้ ใช้ดูว่าต้องจัดสวนใหม่หรือยัง */
const rankKey = () => { const l = (gv.data && gv.data.likes) || {}, at = p => l[p.id].score; return gv.data.plants.filter(p => l[p.id] && at(p)).sort((a, b) => at(b) - at(a) || a.at - b.at).slice(0, 3).map(p => p.id).join(); };
function rerank() { if (view !== 'grove' || !gv.sky || gv.rank === rankKey()) return; const x = gv.x; layoutGrove(); gv.x = x; clampCam(); dirty = true; }
function layoutGrove() {
    const foot = Math.ceil(($('stage').getBoundingClientRect().bottom - $('groveBar').getBoundingClientRect().top) * dpr / S), bottom = H - foot;
    // ต้นน้อยเรียงแถวเดียวให้เห็นเต็มต้น ต้นเยอะค่อยเพิ่มแถวหลัง สลับช่องกันไม่ให้บังพอดี
    const n = gv.data.plants.length, lastB = bottom - 20 - Math.ceil(27 * dpr / S), first = Math.min(lastB, 360), rowsN = clamp(Math.min(Math.floor((lastB - first) / 84) + 1, Math.ceil(n * 186 / (W * 3))), 1, 6), step = rowsN > 1 ? Math.min(92, (lastB - first) / (rowsN - 1)) : 0, wide = rowsN > 1 ? 186 : 156;
    gv.floor = bottom - 6; party.drops = []; party.shots = [];
    gv.hz = Math.round(clamp(lastB - (rowsN - 1) * step - 160, Math.min(120, bottom * .5), bottom * .74));
    const mid = Math.floor((rowsN - 1) / 2), ord = Array.from({ length: rowsN }, (_, i) => mid + (i % 2 ? 1 : -1) * Math.ceil(i / 2)).map(r => (r + rowsN) % rowsN);
    // คะแนนมากสุดสามอันดับแรกต้นใหญ่กว่าเพื่อน อันดับหนึ่งอยู่กลางสวน
    const pts = p => ((gv.data.likes || {})[p.id] || {}).score || 0, best = gv.data.plants.filter(p => pts(p) > 0).sort((a, b) => pts(b) - pts(a) || a.at - b.at).slice(0, 3), room = Math.max(1, (lastB - 104 * dpr / S) / 262); gv.rank = rankKey();
    gv.data.plants.forEach(p => { const i = best.indexOf(p); p.first = i === 0; p.wk = ''; p.k = i < 0 ? 1 : Math.min(room, [1.5, 1.25, 1.12][i]); });
    const line = best[0] ? [best[0], ...gv.data.plants.filter(p => p !== best[0])] : gv.data.plants;
    gv.slots = line.map((p, i) => { const r = ord[i % rowsN], k = Math.floor(i / rowsN), c = (k % 2 ? 1 : -1) * Math.ceil(k / 2), j = A.rng((p.seed || p.id) * 97)() - .5; return { p, r, k: p.k, x: Math.round(c * wide + (r % 2 && rowsN > 1 ? wide / 2 : 0) + j * 14), y: Math.round(lastB - (rowsN - 1 - r) * step - (rowsN < 2 && k % 2 ? 16 : 0)) }; }).sort((a, b) => a.y - b.y || a.x - b.x);
    if (rowsN < 2 && n % 2 === 0) gv.slots.forEach(o => o.x -= wide / 2);   // จำนวนคู่ ขยับให้ทั้งแถวอยู่กลางจอ
    for (const b of gv.slots.filter(s => s.k > 1)) { const x = b.x; for (const o of gv.slots) if (o !== b && o.r === b.r) o.x += Math.sign(o.x - x) * Math.round(wide * (b.k - 1) * .5); }   // เว้นที่ให้ต้นใหญ่
    makeLand(gv.hz);
    if (gv.fresh) { const s = gv.slots.find(s => s.p.id === gv.fresh); if (s) { gv.x = s.x; gv.born = performance.now() / 1000; } gv.freshId = gv.fresh; gv.fresh = 0; }
    clampCam(); $('zoomOut').disabled = !gv.zoom || pixStep(zooms()[gv.zoom - 1] * dpr) === S; $('zoomIn').disabled = gv.zoom > 2;
}
function clampCam() { const xs = gv.slots.map(s => s.x), a = Math.min(0, ...xs), b = Math.max(0, ...xs), m = Math.max(0, (b - a + 170 - W) / 2), c = (a + b) / 2; gv.x = gv.slots.length ? clamp(gv.x, c - m, c + m) : 0; $('tag').hidden = true; }
function drawLand(cam) {
    const cut = gv.hz + 34, half = gv.gw >> 1;
    nx.drawImage(gv.sky.c, 0, 0); // พื้นหิมะเลื่อนตามกล้อง ต่อกันด้วยภาพกลับด้านให้ไร้รอยต่อ
    for (let k = Math.floor((cam + half) / gv.gw); k * gv.gw - half < cam + W; k++) { const x = k * gv.gw - half - cam, odd = k & 1; nx.save(); if (odd) { nx.translate(x + gv.gw, 0); nx.scale(-1, 1); } else nx.translate(x, 0); nx.drawImage(gv.ground, 0, cut, gv.gw, H - cut, 0, cut, gv.gw, H - cut); nx.restore(); }
}
function drawGrove(t) {
    if (!gv.sky) return; const cam = Math.round(gv.x - W / 2); drawLand(cam);
    // ซานต้าสองคน: นั่งเลื่อนกวางผ่านฟ้า กับปีนปล่องไฟบ้านหลังกลาง
    const now = still.matches ? 3 : t, u = (now / 19 + .3) % 1; A.drawLights(nx, gv.sky.lights, 0, 0, t); A.drawClimber(nx, gv.sky.chim, now);
    fireworks(t); drawShots(t);
    const low = innerWidth < 1180 && innerHeight >= 500 ? 104 : 56; gv.sl = [Math.round(u * (W + A.SLEIGH_W + 60) - A.SLEIGH_W), Math.round(Math.max(low * dpr / S, gv.hz * .15) + Math.sin(u * 7) * 6)];
    A.drawSleigh(nx, gv.sl[0], gv.sl[1], now);
    // รถไฟผ่านหน้าบ้าน และคนเดินเล่นระหว่างต้นไม้ อยู่หลังต้นแถวหน้าเสมอ
    drawRail(now, t, gv.hz + 42); const front = Math.max(gv.hz + 70, ...gv.slots.map(s => s.y)) - 18, crowd = W < 330 ? [0, 1, 3] : [0, 1, 3, 5]; WALKERS.forEach((g, i) => { g.on = crowd.includes(i); });
    const folk = placeWalkers(WALKERS.filter(g => g.on), now, Math.min(gv.hz + 56, front), Math.min(gv.hz + 92, front), cam); sayToot(t);
    let budget = 3; const labels = [], near = gv.slots.filter(s => Math.abs(s.x - gv.x) < W / 2 + 130 * s.k);
    const hid = s => near.some(o => o.y > s.y && Math.abs(o.x - s.x) < 74 * o.k * (1 - (o.y - s.y - 10) / (230 * o.k)) + plateW(s.p) / 2 && o.y - 224 * o.k < s.y);   // ป้ายที่ต้นข้างหน้าบังไม่ต้องวาด
    for (const s of gv.slots) {
        while (folk[0] && folk[0].y <= s.y) drawWalker(folk.shift(), now, t);
        const x = s.x - cam; if (x < -130 * s.k || x > W + 130 * s.k) continue;
        if (!s.p.art) { if (!budget) { continue; } budget--; s.p.art = A.renderTree(A.framed(s.p.design)); }
        const ox = x - A.BX, oy = s.y - A.BY, g = s.p.id === gv.freshId && !still.matches ? clamp((t - gv.born) / 1.1, 0, 1) : 1; A.treeShadow(nx, x, s.y + 4, 80 * s.k | 0);
        if (g >= 1 && s.k > 1) { const k = s.k, X = Math.round(x - A.BX * k), Y = Math.round(s.y - A.BY * k); nx.imageSmoothingEnabled = false; nx.drawImage(s.p.art.c, X, Y, Math.round(A.TW * k), Math.round(A.TH * k)); A.drawLights(nx, s.p.art.lights.map(l => ({ ...l, x: Math.round(l.x * k), y: Math.round(l.y * k) })), X, Y, t); } else
        if (g >= 1) { nx.drawImage(s.p.art.c, ox, oy); A.drawLights(nx, s.p.art.lights, ox, oy, t); } else { const h = Math.round(A.BY * g / 6) * 6; if (h) nx.drawImage(s.p.art.c, 0, 0, A.TW, A.BY + 6, x - Math.round(A.BX * g), s.y - h, Math.round(A.TW * g), h + 6); }
        if (hid(s)) continue;
        labels.push(s);
    }
    for (const g of folk) drawWalker(g, now, t);
    drawDrops(t); snow(t); cx.imageSmoothingEnabled = false; cx.drawImage(nat, 0, 0, W * S, H * S);
    // ป้ายชื่อ: คำนวณจุดเริ่มเอง เพราะบางเบราว์เซอร์บนมือถือไม่จัดกลางข้อความให้
    cx.font = labelFont(); cx.textAlign = 'left'; cx.textBaseline = 'middle';
    const put = []; labels.sort((a, b) => Math.abs(a.x - gv.x) - Math.abs(b.x - gv.x));   // วาดจากกลางจอออกไป ป้ายที่จะทับกันขยับขึ้นเหนือป้ายเดิม ถ้ายังทับให้ข้าม
    for (const s of labels) {
        const tw = cx.measureText(plateText(s.p)).width, h = 25 * dpr, w = tw + 22 * dpr, mid = (s.x - cam) * S, x = Math.round(mid > 0 && mid < cv.width ? clamp(mid - w / 2, 6 * dpr, cv.width - w - 6 * dpr) : mid - w / 2); let y = Math.round((s.y + 16) * S);
        const hit = () => put.find(o => x < o[0] + o[2] && o[0] < x + w && y < o[1] + h && o[1] < y + h); for (let k = 0, o; k < 3 && (o = hit()); k++) y = o[1] - h - 3 * dpr; if (hit()) continue; put.push([x, y, w]);
        cx.beginPath(); if (cx.roundRect) cx.roundRect(x, y, w, h, h / 2); else cx.rect(x, y, w, h); cx.fillStyle = s.p.mine ? '#ffd95e' : '#ffffff'; cx.fill(); cx.fillStyle = '#18204a'; cx.fillText(plateText(s.p), x + (w - tw) / 2, y + h / 2 + dpr);
    }
    drawHello();
}
const labelFont = () => `600 ${13.5 * dpr}px Prompt, system-ui, sans-serif`, plateH = () => Math.ceil(20 * dpr / S);
const plateText = p => { const l = gv.data && gv.data.likes && gv.data.likes[p.id]; return l && l.n ? `${p.first ? 'ที่ 1  ' : ''}${p.label}  \u2665\uFE0E ${l.n}` : (p.first ? 'ที่ 1  ' : '') + p.label; };
function plateW(p) { const k = S + '|' + dpr; if (p.wk !== k) { cx.font = labelFont(); p.w = Math.ceil((cx.measureText(plateText(p)).width + 14 * dpr) / S); p.wk = k; } return p.w; }
let pan = null;
function groveDown(ev) { cv.setPointerCapture(ev.pointerId); pan = { x: ev.clientX, y: ev.clientY, cam: gv.x, moved: false }; $('tag').hidden = true; }
function groveMove(ev) { if (!pan) return; const d = ev.clientX - pan.x; if (Math.abs(d) > 5) pan.moved = true; if (pan.moved) { $('hint').textContent = ''; gv.x = pan.cam - d * dpr / S; clampCam(); dirty = true; } }
function groveUp(ev, cancel) { const p = pan; pan = null; if (!p || p.moved || cancel) return; const r = cv.getBoundingClientRect(), x = (ev.clientX - r.left) * dpr / S + Math.round(gv.x - W / 2), y = (ev.clientY - r.top) * dpr / S;
    // แตะเลื่อน (เผื่อขอบให้นิ้ว) หรือซานต้าบนปล่องไฟ: ได้ของขวัญ
    const sx = x - Math.round(gv.x - W / 2), pad = 14 * dpr / S, c = gv.sky.chim; if (sx > gv.sl[0] - pad && sx < gv.sl[0] + A.SLEIGH_W + pad && y > gv.sl[1] - pad && y < gv.sl[1] + 66 + pad) return dropGift(sx, gv.sl[1] + 70);
    const w = still.matches ? null : walkerAt(sx, y);
    for (let i = gv.slots.length - 1; i >= 0; i--) { const s = gv.slots[i], h = s.y - y; if (w && w.y > s.y) break; if (h > -10 - plateH() && h < 236 * s.k && Math.abs(x - s.x) < (h < 14 ? 60 : 96 * s.k * (1 - h / (250 * s.k)) + 6)) return showTag(s.p, ev); }
    if (w) return greet(w); if (!still.matches && trainAt(sx, y)) return toot();
    if (Math.abs(sx - c.x) < 26 + pad && y > c.top - 46 - pad && y < c.roof) dropGift(c.x, c.top - 10); }
function uprootBtn(p) { const b = el('button', { type: 'button', textContent: 'ถอนออกจากสวน', onclick: async () => { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'กดอีกครั้งเพื่อถอน'; return; } try { await api('unplant', { id: p.id, code: gv.data.code }); if ($('dlg').open) $('dlg').close(); const x = gv.x; await loadGrove(gv.data.code); if (gv.data.pack) history.replaceState(null, '', urlOf('grove', gv.data.pack)); gv.x = x; layoutGrove(); dirty = true; } catch (e) { toast(e.message); } } }); return b; }
/* ไอคอนพิกเซลจากแถวตัวอักษร */
function pixIcon(rows) { const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), d = document.createElementNS(NS, 'path'); s.setAttribute('viewBox', `0 0 ${rows[0].length} ${rows.length}`); s.setAttribute('shape-rendering', 'crispEdges'); s.setAttribute('aria-hidden', 'true'); d.setAttribute('fill', 'currentColor'); d.setAttribute('d', rows.map((r, y) => [...r].map((c, x) => c === 'X' ? `M${x} ${y}h1v1h-1z` : '').join('')).join('')); s.append(d); return s; }
const HEART = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'], STAR = ['.....X.....', '.....X.....', '....XXX....', '....XXX....', 'XXXXXXXXXXX', '.XXXXXXXXX.', '..XXXXXXX..', '...XXXXX...', '..XXXXXXX..', '..XXX.XXX..', '.XX.....XX.'];
/* การ์ดของต้นไม้ในสวนออนไลน์: ถูกใจ ให้ดาว คอมเมนต์ */
function openTree(p) {
    const g = gv.data, code = g.code, err = P('', 'err'), pic = el('canvas', { width: 240, height: 290, className: 'treepic' }); pic.getContext('2d').drawImage((p.art || A.renderTree(A.framed(p.design))).c, 120 - A.BX, 258 - A.BY);
    const heart = el('button', { type: 'button', className: 'heart' }, pixIcon(HEART), el('span')), rate = el('div', { className: 'rate' }), avg = el('span', { className: 'avg' }), list = el('div', { className: 'says' }, P('กำลังโหลด…', 'dim'));
    const stars = [1, 2, 3, 4, 5].map(n => el('button', { type: 'button', onclick: () => act(() => cloud.star(code, p.id, d.star === n ? 0 : n)) }, pixIcon(STAR))); stars.forEach((b, i) => b.setAttribute('aria-label', `ให้ ${i + 1} ดาว`)); rate.append(...stars, avg);
    const name = el('input', { maxLength: 24, value: store.get('xmas_name') || '', placeholder: 'ชื่อเล่น' }), text = el('input', { maxLength: 120, placeholder: 'เขียนอะไรถึงต้นนี้หน่อย', autocomplete: 'off' }), ok = el('button', { className: 'big green', textContent: 'ส่ง' }); name.setAttribute('aria-label', 'ชื่อของคุณ'); text.setAttribute('aria-label', 'คอมเมนต์');
    let d = null, busy = false;
    const paint = () => {
        heart.classList.toggle('on', d.me); heart.setAttribute('aria-pressed', d.me); heart.setAttribute('aria-label', `ถูกใจ ${d.n} คน`); heart.lastChild.textContent = d.n || (p.mine ? '0' : 'ถูกใจ'); heart.disabled = p.mine;
        stars.forEach((b, i) => { b.classList.toggle('on', i < (d.star || Math.round(d.avg))); b.classList.toggle('me', i < d.star); b.disabled = p.mine; }); avg.textContent = d.stars ? `${d.avg.toFixed(1)} จาก ${d.stars} คน` : p.mine ? 'ยังไม่มีใครให้ดาว' : 'ให้ดาวต้นนี้';
        list.textContent = ''; if (!d.says.length) list.append(P(p.mine ? 'ยังไม่มีคอมเมนต์ ส่งลิงก์สวนให้เพื่อนมาดูสิ' : 'ยังไม่มีคอมเมนต์ มาเป็นคนแรกกัน', 'dim'));
        for (const c of d.says) { const row = el('div', { className: 'say' }, el('div', {}, el('strong', { textContent: c.name }), el('small', { textContent: c.date })), el('p', { textContent: c.text })); if (c.mine || p.mine || g.keeper) { const x = el('button', { type: 'button', textContent: 'ลบ', onclick: () => { if (x.dataset.sure !== '1') { x.dataset.sure = '1'; x.textContent = 'ลบเลย?'; return; } act(() => cloud.unsay(code, p.id, c.id)); } }); row.firstChild.append(x); } list.append(row); }
        (g.likes = g.likes || {})[p.id] = d; p.wk = ''; dirty = true;
    };
    const pull = async () => { d = await cloud.talk(code, p.id); paint(); };
    const act = async fn => { if (busy || !d) return; busy = true; err.textContent = ''; try { await fn(); await pull(); } catch (e) { err.textContent = e.message; } busy = false; };
    heart.onclick = () => { if (d && !d.me) { heart.classList.remove('pop'); void heart.offsetWidth; heart.classList.add('pop'); } act(() => cloud.like(code, p.id, !d.me)); }; heart.disabled = true;
    openDlg(p.label, el('div', { className: 'treetop' }, pic, el('div', {}, P((p.mine ? 'ต้นของคุณ ปลูกเมื่อ ' : 'ปลูกเมื่อ ') + p.date, 'dim'), heart, rate)), list, el('div', { className: 'sayform' }, name, text, ok), err, P('ทุกคนที่เข้าสวนเห็นคอมเมนต์ ไม่ควรใส่เบอร์โทรหรือที่อยู่', 'dim'), ...(p.mine || g.keeper ? [el('div', { className: 'links uproot' }, uprootBtn(p))] : []));
    submit(ok, err, async () => { await cloud.say(code, p.id, name.value, text.value); store.set('xmas_name', name.value.trim()); text.value = ''; await pull(); });
    pull().catch(() => { list.textContent = ''; list.append(P('โหลดคอมเมนต์ไม่ได้ ลองปิดแล้วแตะต้นไม้อีกครั้ง', 'dim')); });
}
function showTag(p, ev) {
    if (cloud && gv.data.online) return openTree(p);
    const t = $('tag'); t.textContent = ''; t.append(el('strong', { textContent: p.label }), el('span', { textContent: !p.date ? 'ต้นตัวอย่าง' : (p.mine ? 'ต้นของคุณ ปลูกเมื่อ ' : 'ปลูกเมื่อ ') + p.date }));
    if (p.mine || gv.data.keeper) t.append(uprootBtn(p));
    placeTag(ev.clientX, ev.clientY);
}
function placeTag(x, y) { const t = $('tag'); t.hidden = false; const r = t.getBoundingClientRect(); t.style.left = clamp(x - r.width / 2, 8, innerWidth - r.width - 8) + 'px'; t.style.top = clamp(y - r.height - 14, 60, innerHeight - r.height - 8) + 'px'; }
function zoom(d) { gv.zoom = clamp(gv.zoom + d, 0, 3); resize(); } $('zoomIn').onclick = () => zoom(1); $('zoomOut').onclick = () => zoom(-1);

/* ================= เปลี่ยนหน้า ================= */
let navN = 0;
async function go(v, code, push = true) {
    const n = ++navN; $('tag').hidden = true; drag = null; ptr = null;
    if (v === 'edit' && !treeId && !trees.length && view !== 'pick') v = 'pick';   // ยังไม่เคยมีต้น: ให้เลือกต้นก่อน
    if (v === 'grove' || v === 'home' || v === 'pick') { $('gvName').textContent = ''; try { await flush(); } catch { /* จะลองบันทึกใหม่ภายหลัง */ } }
    try { if (v === 'grove') { await loadGrove(code); gv.zoom = 0; } if (v === 'gift') await loadGift(code); } catch (e) { toast(e.message); v = 'home'; code = ''; push = true; }
    if (n !== navN) return; view = v; app.dataset.view = v; sprite = null; $('homeOld').hidden = !trees.length; if (v !== 'grove') $('hint').textContent = '';
    if (v === 'grove' && gv.data.pack) { code = gv.data.pack; if (!push) history.replaceState(null, '', urlOf(v, code)); }
    if (push) history.pushState(null, '', v === 'home' ? location.pathname : v === 'edit' || v === 'pick' ? location.pathname + (local ? '#' : '?') + v : urlOf(v, code));
    document.title = v === 'grove' ? gv.data.name + ' · สวนต้นคริสต์มาส' : v === 'gift' ? 'มีของขวัญส่งถึง ' + gift.to : 'Merry Christmas · แต่งต้นคริสต์มาส';
    document.querySelectorAll('.top nav > *').forEach(b => { const on = b.dataset.go === v && (v !== 'grove' || code === 'public') || (b.id === 'btnGroves' && v === 'grove' && code !== 'public'); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    cv.setAttribute('aria-label', v === 'edit' ? 'ต้นไม้ของคุณ ใช้ลูกศรเลื่อนตำแหน่ง กด Enter เพื่อวาง' : v === 'grove' ? 'สวนต้นคริสต์มาส ใช้ลูกศรซ้ายขวาเพื่อเดินดู กด Enter เพื่อรับของขวัญจากซานต้า' : v === 'home' ? 'หมู่บ้านคริสต์มาส ซานต้านั่งรถเลื่อนลอยอยู่บนฟ้า' : 'กล่องของขวัญ'); cv.style.cursor = v === 'edit' ? 'crosshair' : v === 'home' ? 'default' : 'pointer'; cv.tabIndex = v === 'home' ? -1 : 0;
    if (v === 'edit') ui(); if (v === 'pick') { pk.pan = null; pkShow(); $('hint').textContent = 'ปัดซ้ายขวาเพื่อดูต้นไม้'; cv.setAttribute('aria-label', 'เลือกต้นไม้ ใช้ลูกศรซ้ายขวาเพื่อเปลี่ยนต้น กด Enter เพื่อเลือก'); cv.style.cursor = 'grab'; } tick(); resize();
}
document.addEventListener('click', e => { const a = e.target.closest('[data-go]'); if (!a || e.metaKey || e.ctrlKey) return; e.preventDefault();
    go(a.dataset.go, a.dataset.code || 'public'); });
function route(push) { const q = new URLSearchParams(local ? location.hash.slice(1) : location.search); return q.get('gift') ? go('gift', q.get('gift'), push) : q.get('grove') ? go('grove', q.get('grove'), push) : q.has('edit') ? go('edit', '', push) : q.has('pick') ? go('pick', '', push) : go('home', '', push); }
addEventListener('popstate', () => route(false)); new ResizeObserver(resize).observe($('stage'));
document.fonts.ready.then(() => { if (gv.data) gv.data.plants.forEach(p => { p.wk = ''; }); });
refreshMe().then(() => { if (trees[0]) { design = trees[0].design; treeId = trees[0].id; } return route(false); }).then(() => requestAnimationFrame(frame));
})();
