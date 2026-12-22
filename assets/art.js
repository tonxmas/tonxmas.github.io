/* ตัววาดพิกเซลอาร์ตสำหรับหน้าแต่งต้นคริสต์มาส — วาดทุกอย่างด้วยโค้ด ไม่ใช้ไฟล์ภาพ
   พิกัดของตกแต่งนับจากโคนต้นไม้ (0,0) โดย y ติดลบคือสูงขึ้นไป */
window.XmasArt = (function () {
'use strict';
const TW = 330, TH = 396, BX = 165, BY = 316;   // เผื่อขอบให้ของชิ้นใหญ่

/* ---------- พื้นฐาน ---------- */
const hex = h => { const n = parseInt(h.slice(1), 16); return (0xff000000 | (n & 255) << 16 | (n & 0xff00) | n >> 16) >>> 0; };
const R = s => s.split(' ').map(h => hex('#' + h));
const BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22,
    3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
const bay = (x, y) => (BAYER[(y & 7) * 8 + (x & 7)] + .5) / 64;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function pick(ramp, v, x, y, soft = 1) {
    const f = clamp(v, 0, .9999) * (ramp.length - 1), i = Math.floor(f);
    return ramp[i + ((f - i - .5) * (1 / soft) + .5 > bay(x, y) ? 1 : 0)];
}
function rng(seed) {
    let a = seed >>> 0;
    return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
class Pix {
    constructor(w, h) {
        this.w = w; this.h = h;
        this.c = document.createElement('canvas'); this.c.width = w; this.c.height = h;
        this.x = this.c.getContext('2d');
        this.i = this.x.createImageData(w, h);
        this.d = new Uint32Array(this.i.data.buffer);
    }
    set(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; }
    get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y * this.w + x] : 0; }
    rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, typeof c === 'function' ? c(i, j, x + i, y + j) : c); }
    line(x0, y0, x1, y1, c, t = 1) {
        const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
        for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; for (let a = 0; a < t; a++) for (let b = 0; b < t; b++) this.set(x + a, y + b, c); }
    }
    /* ทรงกลมแรเงา แสงมาจากซ้ายบน */
    disc(cx, cy, rx, ramp, ry = rx, bias = 0) {
        for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
            const a = (x - cx) / (rx + .3), b = (y - cy) / (ry + .3), d = a * a + b * b;
            if (d > 1) continue;
            const v = .16 + bias + Math.max(0, -a * .5 - b * .6 + Math.sqrt(1 - d) * .62) * .84 + (d > .72 && a + b > .5 ? .16 : 0);
            this.set(x, y, pick(ramp, v, x, y, .6));
        }
    }
    /* ทรงหมุนรอบแกนตั้ง: w(t) คือครึ่งความกว้างที่ความสูง t (0..1) */
    rev(cx, y0, y1, w, ramp, mod) {
        for (let y = y0; y <= y1; y++) {
            const t = (y - y0) / Math.max(1, y1 - y0), hw = w(t);
            for (let x = Math.ceil(cx - hw); x <= cx + hw; x++) {
                const a = (x - cx) / (hw + .5);
                let v = .82 - Math.abs(a + .35) * .62 - t * .1;
                if (mod) v += mod(a, t, x, y);
                this.set(x, y, pick(ramp, v, x, y, .5));
            }
        }
    }
    poly(p, fn) {
        let y0 = 1e9, y1 = -1e9; for (const q of p) { y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
        for (let y = Math.floor(y0); y <= y1; y++) {
            const xs = [];
            for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; if ((a[1] <= y) !== (b[1] <= y)) xs.push(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1])); }
            xs.sort((a, b) => a - b);
            for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x <= xs[i + 1]; x++) this.set(x, y, typeof fn === 'function' ? fn(x, y) : fn);
        }
    }
    outline(c) {
        const s = this.d.slice(), w = this.w, h = this.h;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            if (s[y * w + x]) continue;
            if ((x && s[y * w + x - 1]) || (x < w - 1 && s[y * w + x + 1]) || (y && s[(y - 1) * w + x]) || (y < h - 1 && s[(y + 1) * w + x])) this.d[y * w + x] = c;
        }
    }
    done() { this.x.putImageData(this.i, 0, 0); return this.c; }
}

/* ---------- สี ---------- */
const COL = [
    R('4a0a1c 7d1226 b01c2e d93a3c f2705a ffc0a0'),
    R('5a2c0c 8f5212 c4821a ebb02e fbd860 fff6be'),
    R('0a3524 125638 1f7f48 3fa958 7fd070 d2f5b0'),
    R('10205a 1c3c8c 2a62bc 4490dc 7ec2f2 d8f3ff'),
    R('2e1452 4d2280 7438ac 9e5cd0 c892ec f0d8ff'),
    R('6e1846 a02a64 d24a86 f07aa6 ffaec6 ffe6ec'),
    R('46506e 6d7a9a 98a8c2 c2d0e0 e4edf5 ffffff')];
const SW = ['#d93a3c', '#ebb02e', '#3fa958', '#4490dc', '#9e5cd0', '#f07aa6', '#e4edf5'];
const RED = COL[0], GOLD = COL[1], GREEN = COL[2], WHITE = COL[6];
const BROWN = R('331a10 552e18 7e4824 a86a38 cc9254 ecc48c');
const SNOW = R('6d86b8 94aed4 b8cee8 d8e6f5 f0f7fd ffffff');
const INK = hex('#1c1226');
const SKIN = R('a86848 d0906c f0b890 ffdcc0 fff0e0');
const LEAF = [
    R('061618 0a2624 0f3a30 175238 23703f 3f924a 74b85c b8dc80'),
    R('0a1830 10284a 193e66 285a82 40799a 659cb2 98c2cc d2e8e8'),
    R('34406a 50618e 7086ae 94aaca b6cade d0dfec e6f0f7 ffffff'),
    R('3c1038 5e1c50 86306c ae4c86 d070a0 e898b8 f8c0d0 ffe6ea')];
const LEAFSW = ['#23703f', '#40799a', '#d0dfec', '#d070a0'];
const BARK = R('1c0f10 34201a 523426 74503a 96704e');
const LIGHTS = [['ff5a4a', 'ffd04a', '62e07a', '5ab4ff', 'ff8ad0'], ['ffd98a'], ['7ad8ff', 'e8faff'], ['ff5a4a', '62e07a'], ['c88aff', 'ff8ad0'], ['ff8ad0', 'fff0f4'], ['f4f8ff']];

/* ---------- ต้นไม้ ---------- */
const SHAPES = [{ h: 214, w: 88, k: 13, p: .95 }, { h: 232, w: 62, k: 15, p: .9 }, { h: 178, w: 104, k: 10, p: .82 }];
const treeCache = new Map();
function bareTree(shape, color, snow) {
    const key = shape + '|' + color + '|' + snow;
    if (treeCache.has(key)) return treeCache.get(key);
    const S = SHAPES[shape], rnd = rng(77 + shape * 31), W = TW;
    const b = new Int8Array(TW * TH).fill(-1);           // 0-7 ใบ, 10-14 เปลือก, 20-25 หิมะ
    const put = (x, y, v) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < W && y < TH) b[y * W + x] = v; };
    const at = (x, y) => x >= 0 && y >= 0 && x < W && y < TH ? b[y * W + x] : -1;
    // ลำต้น
    for (let y = BY - 34; y <= BY + 5; y++) for (let x = -8; x <= 8; x++) {
        const fl = y > BY - 4 ? (y - BY + 4) * .6 : 0; if (Math.abs(x) > 6.5 + fl) continue;
        let v = 2.2 - x * .22 + Math.sin(x * 2.3 + Math.sin(y * .22) * 1.4) * 1.1; if (y < BY - 14) v -= 1.6;
        put(BX + x, y, 10 + clamp(Math.round(v), 0, 4));
    }
    const span = S.h - 36;
    for (let k = 0; k < S.k; k++) {
        const f = k / (S.k - 1), y0 = BY - 26 - Math.pow(f, .94) * span, r = S.w * Math.pow(1 - f, S.p) + 7, sag = 6 + r * .2;
        // เงาของชั้นบนทาบชั้นล่าง
        if (k) for (let x = -Math.round(r); x <= r; x++) {
            const e = y0 + sag * Math.sqrt(Math.max(0, 1 - x * x / (r * r)));
            for (let j = -4; j < 13; j++) {
                const px = BX + x, py = Math.round(e + j), v = at(px, py); if (v < 0) continue;
                const s = j < 6 ? 2 : (bay(px, py) > (j - 5) / 8 ? 1 : 0);
                if (v < 8) put(px, py, Math.max(0, v - s)); else if (v >= 20) put(px, py, Math.max(20, v - s));
            }
        }
        for (let layer = 0; layer < 3; layer++) {
            const len = [.72, .9, 1][layer], n = Math.max(5, Math.round(r / [3.6, 3.8, 4.6][layer])), bs = [];
            for (let i = 0; i < n; i++) bs.push(clamp((i + .5 + (rnd() - .5) * .9) / n * 2 - 1, -1, 1));
            bs.sort((p, q) => Math.abs(q) - Math.abs(p));
            for (const a of bs) {
                const an = a * Math.PI / 2, L = len * (.9 + rnd() * .16);
                const tx = Math.sin(an) * r * L, ty = y0 + Math.cos(an) * sag * L + rnd() * 3, sx = tx * .2, sy = y0 - 12 - r * .1;
                const light = -a * 1.15 + (layer - 1.6) * 1.1, steps = Math.max(5, Math.round(Math.hypot(tx - sx, ty - sy) / 1.7));
                const bd = Math.atan2(ty - sy, tx - sx), snowy = layer > 0 && rnd() < [0, .42, .72, 1][snow];
                for (let s = 0; s <= steps; s++) {
                    const t = s / steps, px = BX + sx + (tx - sx) * t, py = sy + (ty - sy) * t + Math.sin(t * Math.PI) * 2.4;
                    const base = 1.5 + t * 2.7 + light;
                    for (const side of [-1, 1]) {
                        const q = bd + side * (.55 + rnd() * .5), nl = (2.6 + rnd() * 3.4) * (1.1 - t * .35);
                        for (let m = 0; m <= nl; m++) {
                            const v = base + (m > nl - 1.3 ? 1 : 0) + (rnd() - .5) * 1.1 - (side * Math.cos(bd) > 0 ? .7 : 0);
                            put(px + Math.cos(q) * m, py + Math.sin(q) * m + m * m * .035, clamp(Math.round(v), 0, 7));
                        }
                    }
                    put(px, py, clamp(Math.round(base - 1), 0, 7));
                    if (snowy && t > (snow === 3 ? .45 : snow === 2 ? .66 : .74) && Math.sin(s * 1.3 + tx) > (snow === 3 ? -.75 : -.35)) {
                        const th = snow === 3 ? 3 : 2, w = rnd() < .5 ? 2 : 1;
                        for (let h = 0; h < th; h++) for (let i = -w; i <= w; i++) if (rnd() > .16) put(px + i, py - 1 - h, 20 + clamp(Math.round(2 + h * 1.3 - a * 1.1 + rnd() * .8), 0, 5));
                    }
                }
            }
        }
    }
    const topY = BY - S.h + 4;
    // ยอดต้น: ใบสนสั้น ๆ ชี้เฉียงขึ้น เติมเฉพาะที่ว่าง จะได้กลืนกับกิ่งด้านล่าง ไม่เป็นแท่ง
    for (let y = topY + 26; y >= topY - 5; y--) {
        const t = (y - topY + 5) / 31, len = t * t * 6 + t * 3.4;
        for (const side of [-1, 1]) for (let n = 0; n < 2; n++) {
            const L = len * (.7 + rnd() * .5), v = 2.6 - side * .9 + (rnd() - .5) * 1.6;
            for (let m = 0; m <= L; m++) { const x = BX + side * m, py = Math.round(y + m * .55 - (m > L - 1.5 ? 1 : 0)); if (at(x, py) < 0) put(x, py, clamp(Math.round(v + (m > L - 1.5 ? 1.2 : 0) - (m < 1 ? 1 : 0)), 0, 6)); }
        }
    }
    const p = new Pix(TW, TH), leaf = LEAF[color];
    for (let i = 0; i < b.length; i++) { const v = b[i]; if (v >= 0) p.d[i] = v < 8 ? leaf[v] : v < 20 ? BARK[v - 10] : SNOW[v - 20]; }
    // ขอบซ้ายขวาของต้นในแต่ละความสูง ใช้ตัดเส้นประดับไม่ให้ลอยออกนอกต้น
    const raw = [], edge = [];
    for (let y = 0; y < TH; y++) { let lo = 1e3, hi = -1e3; for (let x = 0; x < TW; x++) { const v = b[y * TW + x]; if (v >= 0 && (v < 10 || v >= 20)) { lo = Math.min(lo, x - BX); hi = Math.max(hi, x - BX); } } raw.push([lo, hi]); }
    for (let y = 0; y < TH; y++) { let lo = 0, hi = 0, n = 0; for (let j = -5; j <= 5; j++) { const q = raw[y + j]; if (q && q[1] >= q[0]) { lo += q[0]; hi += q[1]; n++; } } edge.push(n > 5 ? [lo / n, hi / n] : null); }
    const res = { c: p.done(), top: topY, span: edge };
    treeCache.set(key, res);
    return res;
}

/* ---------- ของตกแต่ง ---------- */
function starShape(p, cx, cy, Ro, Ri, n, ramp) {
    for (let y = Math.floor(cy - Ro); y <= cy + Ro; y++) for (let x = Math.floor(cx - Ro); x <= cx + Ro; x++) {
        const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy), seg = Math.PI / n;
        let a = Math.atan2(dx, -dy); if (a < 0) a += Math.PI * 2;
        const s = Math.floor(a / seg), u = a - s * seg, q = s % 2 ? seg - u : u;
        const lim = Ro * Ri * Math.sin(seg) / (Ro * Math.sin(q) + Ri * Math.sin(seg - q));
        if (d > lim + .3) continue;
        const na = (s + .5) * seg, li = Math.cos(na - 5.5) * .22;
        p.set(x, y, pick(ramp, .55 + (s % 2 ? -.17 : .2) + li + (d < Ro * .2 ? .15 : 0), x, y, .3));
    }
}
function bow(p, cx, cy, s, ramp) {
    for (const k of [-1, 1]) {
        p.poly([[cx, cy], [cx + k * s * .35, cy + s * .9], [cx + k * s * .62, cy + s * 1.35], [cx + k * s * .85, cy + s * .95], [cx + k * s * 1.05, cy + s * 1.1], [cx + k * s * .5, cy]], (x, y) => pick(ramp, .42 - (y - cy) / s * .15 - k * .06, x, y, .5));
        p.poly([[cx, cy], [cx + k * s * .55, cy - s * .75], [cx + k * s * 1.15, cy - s * .62], [cx + k * s * 1.25, cy + s * .1], [cx + k * s * 1.05, cy + s * .5], [cx + k * s * .5, cy + s * .35]], (x, y) => {
            const u = Math.abs(x - cx) / s; return pick(ramp, .78 - Math.abs(u - .7) * .7 - (y - cy) / s * .35 - k * .08, x, y, .5);
        });
        p.line(cx + k * s * .3, cy, cx + k * s * .75, cy - 1, ramp[1]);
    }
    p.disc(cx, cy, Math.max(1.6, s * .28), ramp, Math.max(1.8, s * .32), .1);
}
function sockShape(p, dx, dy, r, alt) {
    const q = [[24, 22], [33, 22], [33, 32], [32, 37], [28, 39], [21, 39], [18, 36], [20, 33], [24, 31]].map(([x, y]) => [x + dx, y + dy]);
    p.poly(q, (x, y) => pick(alt && ((y - dy) + ((x - dx) < 24 ? 24 - x + dx : 0)) % 6 < 3 ? alt : r, .74 - (x - dx - 20) * .025 - (y - dy - 22) * .012, x, y, .5));
    p.disc(20.5 + dx, 36.5 + dy, 2.6, alt ? r : WHITE, 2.4); p.rect(22 + dx, 18 + dy, 13, 5, (i, j, x, y) => pick(WHITE, .92 - i * .04 - (j > 3 ? .25 : 0) - ((i + j) % 3 === 0 ? .15 : 0), x, y, .5));
}
function cap(p, x, y) { p.rect(x - 1, y - 2, 3, 2, (i, j) => GOLD[4 - i - j]); p.set(x, y - 3, GOLD[3]); }
function heartShape(p, cx, cy, s, ramp) {
    for (let y = -Math.ceil(s * 1.3); y <= s * 1.3; y++) for (let x = -Math.ceil(s * 1.3); x <= s * 1.3; x++) {
        const a = x / s, b = -y / s + .1, q = a * a + b * b - 1; if (q * q * q - a * a * b * b * b > 0) continue;
        p.set(cx + x, cy + y, pick(ramp, .5 - a * .22 + b * .28 + (q > -.35 ? -.12 : .06), cx + x, cy + y, .5));
    }
    p.rect(cx - Math.round(s * .55), cy - Math.round(s * .55), 2, Math.max(1, s * .3 | 0), ramp[5]);
}
function flakeShape(p, cx, cy, s, ramp) {
    for (let k = 0; k < 6; k++) {
        const a = k * Math.PI / 3 + Math.PI / 6, c = Math.cos(a), n = Math.sin(a);
        p.line(cx, cy, cx + c * s, cy + n * s, ramp[k < 3 ? 4 : 5]);
        for (const q of [.5, .8]) for (const d of [-1, 1]) { const e = a + d * .95; p.line(cx + c * s * q, cy + n * s * q, cx + c * s * q + Math.cos(e) * s * .3, cy + n * s * q + Math.sin(e) * s * .3, ramp[3]); }
    }
    p.rect(cx - 1, cy - 1, 3, 3, ramp[5]);
}
function giftBox(p, x, y, w, h, ramp, rib) {           // x,y = มุมซ้ายบนของฝา
    const lid = Math.max(4, Math.round(h * .22)), rw = Math.max(3, Math.round(w * .15)), rx = Math.round((w - rw) / 2);
    p.rect(x + 1, y + lid, w - 2, h - lid, (i, j, X, Y) => i >= rx - 1 && i < rx - 1 + rw ? pick(rib, .66 - i / w * .3 - (j < 2 ? .3 : 0), X, Y, .4)
        : ((i + j * 2) % 9 === 0 && (j % 4 === 1) ? ramp[4] : pick(ramp, .62 - i / w * .4 - (j < 2 ? .28 : 0) - j / h * .1, X, Y, .5)));
    p.rect(x, y, w, lid, (i, j, X, Y) => i >= rx && i < rx + rw ? pick(rib, .85 - i / w * .3 - j * .05, X, Y, .4) : pick(ramp, (j === 0 ? .95 : .74) - i / w * .35, X, Y, .5));
}
const ribbonFor = c => c === 1 || c === 6 ? RED : GOLD;

/* แต่ละชิ้น: วาดลงผืน 56x56 โดยจุดกึ่งกลางคือ (28,28) — ของวางพื้นให้ฐานอยู่ที่ y=40 */
const DRAW = {
    ball(p, r) { p.disc(28, 29, 7, r); cap(p, 28, 22); p.rect(24, 25, 2, 2, r[5]); p.set(26, 24, r[5]); },
    stripe(p, r, c) {
        p.disc(28, 29, 7, r); const w = c === 6 ? RED : WHITE;
        for (let x = 21; x <= 35; x++) for (let y = 22; y <= 36; y++) {
            const a = (x - 28) / 7.3, b = (y - 29) / 7.3, d = a * a + b * b; if (d > 1) continue;
            const z = Math.abs(((x + 1) % 4) - 2), m = y - 29 - (1 - a * a) * 1.6;
            const v = .22 + Math.max(0, -a * .5 - b * .6 + Math.sqrt(1 - d) * .62) * .8;
            if (Math.abs(m + 4) < .8 || Math.abs(m - 3) < .8 || Math.round(m + 1.6) === z) p.set(x, y, pick(w, v, x, y, .5));
        }
        cap(p, 28, 22);
    },
    tiny(p, r) { p.disc(28, 28, 4, r); p.set(28, 23, GOLD[3]); p.set(26, 26, r[5]); },
    drop(p, r) {
        p.rev(28, 20, 40, t => t < .42 ? 1.5 + Math.sin(t / .42 * Math.PI / 2) * 4.6 : 6 * Math.pow(1 - (t - .42) / .58, 1.25) + .3, r, (a, t) => Math.abs(t - .38) < .035 || Math.abs(t - .5) < .03 ? .3 : 0);
        cap(p, 28, 20); p.rect(25, 25, 1, 3, r[5]);
    },
    bell(p, r) {
        p.disc(28, 36, 2, GOLD); p.rev(28, 21, 35, t => 2.4 + Math.pow(t, .5) * 3.4 + (t > .8 ? (t - .8) * 14 : 0), r, (a, t) => Math.abs(t - .76) < .05 ? -.25 : 0);
        p.rect(25, 25, 1, 5, r[5]); bow(p, 28, 21, 4.4, r === RED ? GREEN : RED);
    },
    cane(p, r, c) {
        const w = c === 6 ? RED : WHITE, pts = [];
        for (let y = 38; y > 24; y -= .5) pts.push([31, y]);
        for (let a = 0; a <= Math.PI * 1.08; a += .08) pts.push([27 + Math.cos(a) * 4, 24 - Math.sin(a) * 5]);
        pts.forEach(([x, y], i) => { for (let k = 0; k < 4; k++) for (let j = 0; j < (y < 24 ? 3 : 1); j++) { const s = ((i * .5 + k * 1.1) % 6) < 3; p.set(x + k - 1, y + j, (s ? r : w)[k === 0 ? 5 : k === 1 ? 4 : k === 2 ? 3 : 2]); } });
        bow(p, 32, 29, 3.4, GREEN);
    },
    star(p, r) { starShape(p, 28, 28, 9, 4, 5, r); },
    heart(p, r) { heartShape(p, 28, 28, 6.4, r); p.set(28, 23, GOLD[3]); },
    flake(p, r) { flakeShape(p, 28, 28, 9, r); },
    bow(p, r) { bow(p, 28, 27, 8, r); },
    ginger(p, r) {
        const g = BROWN.slice(1);
        p.disc(28, 22, 5, g, 5, .1); p.rect(23, 27, 11, 3, (i, j, x, y) => pick(g, .7 - i * .03, x, y, .5)); p.disc(22, 28, 2, g, 2, .1); p.disc(34, 28, 2, g, 2, 0);
        p.rect(25, 28, 7, 7, (i, j, x, y) => pick(g, .68 - i * .04, x, y, .5)); p.disc(24.5, 37, 2.6, g, 3, .1); p.disc(31.5, 37, 2.6, g, 3, 0);
        const w = WHITE[5]; p.set(26, 21, INK); p.set(30, 21, INK); p.set(26, 24, w); p.set(27, 25, w); p.set(28, 25, w); p.set(29, 25, w); p.set(30, 24, w);
        for (const [x, y] of [[21, 27], [21, 29], [35, 27], [35, 29], [23, 37], [24, 38], [25, 37], [31, 37], [32, 38], [33, 37]]) p.set(x, y, w);
        p.rect(28, 30, 1, 1, r[4]); p.rect(28, 33, 1, 1, r[4]); p.rect(25, 27, 7, 1, r[3]); p.set(30, 28, r[2]);
    },
    sock(p, r) {
        p.poly([[24, 22], [33, 22], [33, 32], [32, 37], [28, 39], [21, 39], [18, 36], [20, 33], [24, 31]], (x, y) => pick(r, .7 - (x - 20) * .025 - (y - 22) * .012, x, y, .5));
        p.disc(20.5, 36.5, 2.6, WHITE, 2.4); p.rect(31, 32, 2, 4, WHITE[2]);
        p.rect(22, 18, 13, 5, (i, j, x, y) => pick(WHITE, .92 - i * .04 - (j > 3 ? .25 : 0) - ((i + j) % 3 === 0 ? .15 : 0), x, y, .5)); p.line(34, 15, 34, 18, GOLD[3]);
        flakeShape(p, 28, 28, 2, WHITE);
    },
    stripesock(p, r, c) { sockShape(p, 0, 0, r, c === 6 ? RED : WHITE); },
    giftsock(p, r, c) {
        const g = c === 2 ? RED : GREEN; p.rect(20, 11, 8, 11, (i, j, x, y) => i === 3 || i === 4 ? GOLD[4 - (j > 4)] : pick(g, .8 - i * .05 - j * .02, x, y, .5)); bow(p, 24, 10, 3.6, GOLD);
        for (let y = 21; y > 11; y--) for (let k = 0; k < 2; k++) p.set(32 + k, y, ((y + k) % 4 < 2 ? RED : WHITE)[4 - k]);
        for (const [x, y] of [[33, 10], [34, 9], [35, 8], [36, 8], [37, 9], [38, 10], [38, 11]]) { p.set(x, y, (x % 4 < 2 ? RED : WHITE)[4]); p.set(x, y + 1, (x % 4 < 2 ? RED : WHITE)[3]); }
        sockShape(p, 0, 4, r);
    },
    socks(p, r, c) { sockShape(p, 7, -2, c === 2 ? RED : GREEN, WHITE); sockShape(p, -6, 2, r); p.line(22, 15, 22, 20, GOLD[2]); p.line(36, 13, 36, 16, GOLD[2]); p.line(20, 15, 42, 12, GOLD[3]); p.line(20, 14, 42, 11, GOLD[4]); },
    icicle(p, r) { p.rev(28, 19, 41, t => 3.2 * (1 - t) + .4 + Math.sin(t * 16) * .5 * (1 - t), r.slice(1), (a, t) => Math.sin(t * 16) * .14); cap(p, 28, 19); },
    candle(p, r) {
        p.disc(28, 38, 5, GOLD, 2); p.rev(28, 27, 37, () => 2.2, r, (a, t, x, y) => (y + x) % 5 === 0 ? .2 : 0); p.rect(26, 27, 2, 3, r[5]); p.set(28, 26, INK);
        p.disc(28, 22, 2, R('e0601c ff9a2c ffd050 fff2a0 ffffff'), 3.6, .3); p.set(28, 18, hex('#ff9a2c'));
    },
    cone(p, r) {
        p.rev(28, 20, 38, t => 1.4 + Math.sin(Math.pow(t, .75) * Math.PI * .93) * 5, BROWN, (a, t, x, y) => ((x + ((y >> 1) & 1) * 2) % 4 === 0 ? -.35 : (y & 1 ? .12 : -.08)));
        for (let i = 0; i < 9; i++) p.set(23 + (i * 7) % 11, 23 + (i * 5) % 13, WHITE[5]); bow(p, 28, 20, 4.4, r);
    },
    mitten(p, r) {
        p.disc(22, 31, 2.8, r, 3.4, -.05); p.rect(24, 24, 9, 8, (i, j, x, y) => pick(r, .72 - i * .05, x, y, .5)); p.disc(28.5, 33, 4.6, r, 5, .02);
        p.rect(23, 20, 11, 5, (i, j, x, y) => pick(WHITE, .92 - i * .05 - (i % 2) * .14, x, y, .5)); heartShape(p, 29, 31, 2.2, r === RED ? WHITE : RED); p.line(32, 17, 32, 20, GOLD[3]);
    },
    gift(p, r, c) { giftBox(p, 15, 21, 27, 20, r, ribbonFor(c)); bow(p, 28, 18, 7, ribbonFor(c)); },
    tall(p, r, c) { giftBox(p, 19, 13, 18, 28, r, ribbonFor(c)); bow(p, 28, 10, 6, ribbonFor(c)); },
    teddy(p, r) {
        const b = BROWN.slice(1);
        p.disc(20, 13, 3.4, b); p.disc(36, 13, 3.4, b); p.disc(20, 13, 1.5, BROWN); p.disc(36, 13, 1.5, BROWN);
        p.disc(28, 31, 8.6, b, 9); p.disc(28, 32, 5, R('a86a38 cc9254 ecc48c f8dcb0'), 6); p.disc(28, 18, 9, b, 8, .06);
        p.disc(19, 29, 3, b, 5); p.disc(37, 29, 3, b, 5, -.08); p.disc(20.5, 38, 4.6, b, 3.6, .06); p.disc(35.5, 38, 4.6, b, 3.6, -.05); p.disc(20, 38, 2, R('cc9254 ecc48c f8dcb0')); p.disc(36, 38, 2, R('cc9254 ecc48c f8dcb0'));
        p.disc(28, 21, 4, R('cc9254 ecc48c f8dcb0'), 3); p.rect(27, 19, 3, 2, INK); p.set(28, 22, INK); p.rect(23, 16, 2, 2, INK); p.rect(32, 16, 2, 2, INK); p.set(23, 16, WHITE[5]); p.set(32, 16, WHITE[5]);
        bow(p, 28, 27, 5, r);
    },
    snowman(p, r) {
        p.disc(28, 34, 9, SNOW, 7.4); p.disc(28, 23, 6.6, SNOW, 6.2); p.disc(28, 14, 5, SNOW);
        p.line(20, 23, 13, 18, BROWN[2]); p.line(15, 20, 12, 21, BROWN[2]); p.line(36, 23, 43, 18, BROWN[2]); p.line(41, 20, 44, 21, BROWN[2]);
        p.rect(21, 9, 15, 2, INK); p.rect(24, 2, 9, 7, (i) => i < 2 ? hex('#4a4460') : hex('#2a2238')); p.rect(24, 7, 9, 2, r[3]);
        p.set(26, 13, INK); p.set(30, 13, INK); p.line(28, 15, 32, 16, hex('#f28a2c')); p.set(28, 14, hex('#ffb050')); p.set(26, 17, INK); p.set(28, 18, INK); p.set(30, 17, INK);
        p.rect(23, 18, 11, 3, (i, j, x, y) => (i % 4 < 2 ? r[4] : r[3 - (j > 1 ? 1 : 0)])); p.rect(31, 20, 3, 8, (i, j) => (j % 4 < 2 ? r[4] : r[2])); p.set(28, 24, INK); p.set(28, 32, INK); p.set(28, 36, INK);
    },
    cat(p, r) {
        const o = r === WHITE ? WHITE : r;
        p.disc(29, 33, 12, o, 7.4); for (const x of [30, 34, 38]) p.line(x, 26 + Math.abs(x - 30) * .3, x + 1, 31, o[1]);
        p.poly([[14, 28], [14, 19], [19, 24]], o[3]); p.poly([[28, 28], [28, 19], [22, 24]], o[2]); p.set(15, 22, COL[5][4]); p.set(27, 22, COL[5][3]);
        p.disc(21, 29, 7.4, o, 6.2, .08); p.line(17, 29, 19, 30, INK); p.line(19, 30, 20, 29, INK); p.line(23, 29, 24, 30, INK); p.line(24, 30, 26, 29, INK);
        p.set(21, 31, COL[5][3]); p.set(20, 32, INK); p.set(22, 32, INK); p.line(12, 31, 15, 31, WHITE[4]); p.line(27, 32, 30, 32, WHITE[4]);
        for (let a = 0; a < 2.5; a += .08) p.rect(29 + Math.cos(a) * 11, 34 + Math.sin(a) * 5, 3, 3, (i, j) => o[j ? 2 : 4]); p.disc(20, 39, 2.6, WHITE, 1.6);
        p.line(20, 24, 20, 26, o[1]); p.line(22, 24, 22, 26, o[1]);
    },
    train(p, r) {
        const g = GOLD; p.rect(12, 18, 12, 16, (i, j, x, y) => j < 2 ? r[1] : i > 2 && i < 9 && j > 3 && j < 9 ? hex(j < 6 ? '#ffe9a0' : '#ffc860') : pick(r, .7 - j * .03, x, y, .4));
        p.rect(10, 16, 16, 3, (i, j) => r[4 - j]); p.rect(24, 25, 17, 9, (i, j, x, y) => pick(r, .85 - j * .08, x, y, .4)); p.rect(28, 25, 2, 9, g[3]); p.rect(35, 25, 2, 9, g[3]);
        p.rev(35, 17, 24, t => 3.4 - t * 1.6, R('241c30 3a3048 5c5070 8a809c')); p.disc(29, 23, 2, g, 2); p.rect(41, 27, 2, 4, g[4]); p.poly([[40, 34], [46, 39], [40, 39]], g[2]); p.rect(11, 33, 31, 2, INK);
        for (const [x, s] of [[17, 4.4], [28, 3.2], [36, 3.2]]) { p.disc(x, 40 - s, s, R('241c30 3a3048 5c5070')); p.disc(x, 40 - s, s - 1.7, g); p.set(x, 40 - s, INK); }
    },
    lantern(p, r) {
        const d = r; p.line(24, 13, 28, 9, d[2]); p.line(32, 13, 28, 9, d[2]); p.poly([[20, 19], [28, 12], [36, 19]], (x, y) => pick(d, .8 - (x - 20) * .035, x, y, .5));
        p.rect(20, 19, 17, 2, d[3]); p.rect(21, 21, 15, 16, (i, j, x, y) => { const q = Math.hypot(i - 7, (j - 9) * .8) / 11; return pick(R('c4601c f09030 ffc050 ffe48a fffad8'), 1 - q, x, y); });
        for (const x of [21, 28, 35]) if (x !== 28) p.rect(x, 21, 1, 16, d[2]); p.rect(26, 31, 5, 6, (i) => WHITE[5 - (i >> 1)]); p.rect(28, 26, 1, 5, hex('#ffffff')); p.rect(19, 37, 19, 3, (i, j) => d[4 - j]);
    },
    /* ---- ของแขวนชุดสอง ---- */
    santa(p, r) {
        p.disc(28, 32, 7, WHITE, 7, .1); p.disc(28, 28, 5.4, SKIN, 4.6, .12);
        p.poly([[21, 25], [23, 19], [29, 15], [35, 17], [38, 23], [36, 24], [34, 21], [35, 25]], (x, y) => pick(r, .8 - (x - 21) * .03, x, y, .5));
        p.rect(20, 24, 17, 3, (i, j, x, y) => pick(WHITE, .95 - i * .03 - (i + j) % 3 * .08, x, y, .5)); p.disc(37, 25, 2, WHITE);
        p.rect(25, 28, 1, 2, INK); p.rect(31, 28, 1, 2, INK); p.disc(28, 30, 1.3, COL[5]); p.line(24, 32, 27, 32, WHITE[5]); p.line(29, 32, 32, 32, WHITE[5]); p.rect(27, 34, 3, 1, RED[1]); p.set(24, 30, COL[5][4]); p.set(32, 30, COL[5][4]);
    },
    deer(p, r) {
        const b = BROWN.slice(1);
        for (const k of [-1, 1]) { p.line(28 + k * 3, 22, 28 + k * 7, 16, BROWN[4]); p.line(28 + k * 5, 19, 28 + k * 9, 20, BROWN[4]); p.line(28 + k * 6, 17, 28 + k * 4, 15, BROWN[4]); p.disc(28 + k * 7, 25, 2.4, b, 1.6, k < 0 ? .08 : -.08); }
        p.disc(28, 26, 5.2, b, 5, .06); p.disc(28, 32, 4, R('a86a38 cc9254 ecc48c f8dcb0'), 4.2, .05); p.disc(28, 31, 2, RED, 1.8, .15); p.set(27, 30, WHITE[5]);
        p.rect(25, 25, 1, 2, INK); p.rect(31, 25, 1, 2, INK); p.set(25, 25, WHITE[5]); p.set(31, 25, WHITE[5]); bow(p, 28, 37, 3.8, r);
    },
    angel(p, r) {
        for (const k of [-1, 1]) for (let j = 0; j < 4; j++) p.line(28 + k * 2, 27 + j, 28 + k * (10 - j * 1.6), 22 + j * 2.6, WHITE[5 - (j >> 1)], 2);
        p.rev(28, 26, 39, t => 2 + t * 5 + (t > .9 ? 1 : 0), r, (a, t) => (t > .86 ? .3 : Math.sin(a * 7) * .1)); p.disc(28, 23, 3.6, SKIN, 3.6, .1);
        p.disc(28, 21, 3.8, GOLD, 2.4); p.rect(24, 21, 1, 4, GOLD[3]); p.rect(32, 21, 1, 4, GOLD[2]); p.set(27, 24, INK); p.set(30, 24, INK);
        for (let a = 0; a < 6.3; a += .2) p.set(28 + Math.cos(a) * 4, 16.5 + Math.sin(a) * 1.4, GOLD[a > 3.1 ? 5 : 3]); p.rect(27, 30, 3, 2, SKIN[3]);
    },
    holly(p, r) {
        const leaf = (cx, cy, a, m) => { for (let u = -7; u <= 7; u += .5) { const w = (3.6 - Math.abs(u) * .42) + (Math.abs(Math.round(u)) % 3 === 0 ? 1 : 0); for (let v = -w; v <= w; v += .5) { const x = cx + Math.cos(a) * u - Math.sin(a) * v, y = cy + Math.sin(a) * u + Math.cos(a) * v; p.set(x, y, Math.abs(v) < .4 ? GREEN[4] : pick(GREEN, .5 + m - v * .07, Math.round(x), Math.round(y), .6)); } } };
        leaf(22, 26, .45, .05); leaf(34, 26, Math.PI - .45, -.05); leaf(28, 21, 1.57, .1);
        p.disc(26, 32, 2.8, r); p.disc(31, 32, 2.8, r, 2.8, -.04); p.disc(28.5, 28.5, 2.8, r, 2.8, .05); p.set(25, 31, r[5]); p.set(28, 27, r[5]); p.set(30, 31, r[5]);
    },
    wreath(p, r) {
        const rnd = rng(12); for (let i = 0; i < 520; i++) { const a = rnd() * 6.283, q = 7.4 + (rnd() - .5) * 5, x = 28 + Math.cos(a) * q, y = 27 + Math.sin(a) * q; p.line(x, y, x + (rnd() - .5) * 4, y + (rnd() - .5) * 4, LEAF[0][clamp(Math.round(4 - Math.cos(a) * 1 - Math.sin(a) * 1.2 + (rnd() - .5) * 3 - Math.abs(q - 7.4) * .3), 1, 7)]); }
        for (let i = 0; i < 9; i++) { const a = i * .7 + .3; if (a > 1 && a < 2.1) continue; p.disc(Math.round(28 + Math.cos(a) * 7.4), Math.round(27 + Math.sin(a) * 7.4), 1.3, i % 2 ? GOLD : RED, 1.3, .1); } bow(p, 28, 34, 5.4, r);
    },
    globe(p, r) {
        for (let y = 17; y <= 34; y++) for (let x = 19; x <= 37; x++) { const d = Math.hypot(x - 28, y - 25.5) / 8.8; if (d <= 1) p.set(x, y, y > 30 + Math.sin(x) * .5 ? SNOW[4] : pick(R('1c3c7a 2f5fa4 5a90cc a0ccec e0f4ff'), .3 + d * d * .45 + (x + y < 46 ? .12 : 0), x, y, .6)); }
        p.poly([[28, 19], [32, 26], [30, 26], [33, 31], [23, 31], [26, 26], [24, 26]], (x) => GREEN[x < 28 ? 4 : 2]); p.set(28, 18, GOLD[4]); p.set(26, 28, RED[4]); p.set(29, 25, GOLD[4]); p.set(30, 29, RED[4]);
        for (const [x, y] of [[22, 23], [34, 22], [23, 28], [33, 27], [31, 20], [25, 20]]) p.set(x, y, 0xffffffff); p.line(22, 21, 24, 19, 0xffffffff);
        p.poly([[22, 33], [35, 33], [38, 39], [19, 39]], (x, y) => pick(r, .85 - (x - 19) * .035 - (y > 37 ? .2 : 0), x, y, .5)); p.rect(26, 35, 5, 2, GOLD[4]);
    },
    lolly(p, r, c) {
        const w = c === 6 ? RED : WHITE; p.rect(27, 33, 2, 9, (i) => WHITE[4 - i]);
        for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) { const d = Math.hypot(x, y); if (d > 8.4) continue; const s = ((Math.atan2(y, x) / 6.283 * 3 + d * .17) % 1 + 1) % 1; p.set(28 + x, 25 + y, pick(s < .5 ? r : w, .72 - x * .03 - y * .035, x + 28, y + 25, .5)); }
        p.line(23, 20, 25, 19, 0xffffffff); bow(p, 28, 35, 3.6, GREEN);
    },
    shroom(p, r) {
        p.rev(28, 28, 39, t => 3 + t * t * 1.8, R('a88c70 d0b898 ecdcc0 fff8e8'), 0); p.rect(24, 29, 9, 2, R('c8b090')[0]);
        for (let y = 17; y <= 29; y++) { const t = (29 - y) / 12, w = 9.5 * Math.sqrt(Math.max(0, 1 - t * t * .98)); for (let x = Math.ceil(28 - w); x <= 28 + w; x++) p.set(x, y, pick(r, .78 - (x - 28) * .035 - (y - 17) * .03, x, y, .6)); }
        for (const [x, y, q] of [[25, 21, 1.8], [32, 23, 1.6], [22, 26, 1.4], [28, 26, 1.7], [35, 27, 1.1], [30, 18, 1]]) p.disc(x, y, q, WHITE, q * .85, .2);
    },
    bird(p, r) {
        p.poly([[33, 28], [41, 34], [39, 37], [31, 33]], (x, y) => r[x > 37 ? 1 : 2]); p.disc(28, 29, 6.4, r, 5.8, .04); p.disc(24, 23, 4.4, r, 4.2, .08); p.poly([[24, 20], [28, 15], [28, 22]], r[3]);
        p.disc(26, 31, 3.6, WHITE, 3); p.disc(31, 29, 4, r, 2.8, -.16); p.poly([[20, 22], [16, 24], [20, 25]], GOLD[3]); p.rect(20, 21, 2, 4, INK); p.set(24, 22, INK); p.set(24, 21, WHITE[5]); p.line(26, 35, 26, 38, GOLD[2]); p.line(29, 35, 29, 38, GOLD[2]);
    },
    moon(p, r) {
        for (let y = -10; y <= 10; y++) for (let x = -10; x <= 10; x++) { const d = Math.hypot(x, y), e = Math.hypot(x - 5, y + 2.4); if (d > 9.6 || e < 7.6) continue; p.set(28 + x, 28 + y, pick(r, .8 - (x + 9) * .035 - y * .02 - (d > 8.4 ? .15 : 0), 28 + x, 28 + y, .6)); }
        p.line(21, 27, 23, 28, INK); p.set(24, 27, INK); p.set(22, 31, COL[5][3]); starShape(p, 34, 25, 4.4, 2, 5, r === GOLD ? WHITE : GOLD); p.line(34, 17, 34, 20, WHITE[3]);
    },
    letter(p, r) {
        p.rect(18, 21, 21, 14, (i, j, x, y) => pick(R('b89c78 dcc8a4 f4e8cc fffaf0'), .9 - i * .012 - j * .025, x, y, .4)); p.line(18, 34, 26, 28, hex('#c4a880')); p.line(38, 34, 30, 28, hex('#b09468'));
        p.line(18, 21, 28, 29, hex('#b09468')); p.line(38, 21, 28, 29, hex('#b09468')); p.line(19, 21, 28, 28, hex('#fffdf6')); heartShape(p, 28, 29, 3, r); p.rect(34, 22, 3, 3, GREEN[3]);
    },
    disco(p, r) {
        for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) { const d = Math.hypot(x, y); if (d > 8.3) continue; const h = Math.asin(clamp(y / 8.4, -1, 1)), w = Math.sqrt(1 - (y / 8.6) ** 2) * 8.6, u = Math.asin(clamp(x / w, -1, 1)), a = Math.floor(u * 3.2 + 20), b = Math.floor(h * 3.6 + 20), q = ((a * 37 + b * 61) % 11) / 11; const seam = Math.abs(u * 3.2 + 20 - a) < .16 || Math.abs(h * 3.6 + 20 - b) < .16; p.set(28 + x, 29 + y, seam ? r[1] : r[clamp(Math.round(3.4 - x * .16 - y * .18 + (q - .5) * 3), 1, 5)]); }
        cap(p, 28, 21); p.line(23, 23, 23, 27, 0xffffffff); p.line(21, 25, 25, 25, 0xffffffff);
    },
    /* ---- ของใต้ต้นชุดสอง ---- */
    penguin(p, r) {
        const k = R('12142a 20264a 343e6a 5a6896'); p.disc(18, 29, 3, k, 6); p.disc(38, 29, 3, k, 6, -.06); p.disc(28, 28, 10, k, 12); p.disc(28, 31, 7, WHITE, 8.4, .08); p.disc(28, 16, 8, k, 7.4, .05); p.disc(25, 18, 3.6, WHITE, 4, .1); p.disc(31, 18, 3.6, WHITE, 4, .1);
        p.rect(24, 16, 2, 3, INK); p.rect(31, 16, 2, 3, INK); p.set(24, 16, WHITE[5]); p.set(31, 16, WHITE[5]); p.poly([[25, 20], [32, 20], [28, 24]], GOLD[3]); p.disc(23, 39, 3.6, GOLD, 1.6); p.disc(33, 39, 3.6, GOLD, 1.6);
        p.rect(20, 23, 17, 3, (i, j) => r[i % 5 < 2 ? 4 : 3 - (j >> 1)]); p.rect(33, 25, 4, 8, (i, j) => r[j % 4 < 2 ? 4 : 2]); p.poly([[21, 10], [28, 2], [35, 10]], (x, y) => pick(r, .75 - (x - 21) * .03, x, y, .5)); p.rect(20, 9, 17, 3, (i, j, x, y) => pick(WHITE, .95 - i * .03, x, y, .5)); p.disc(28, 2, 2, WHITE);
    },
    nut(p, r) {
        p.rect(23, 1, 11, 9, (i, j) => j > 6 ? GOLD[4 - (i >> 2)] : hex(i < 3 ? '#4a4460' : '#241c34')); p.rect(27, 3, 3, 3, GOLD[4]); p.rect(23, 10, 11, 9, (i, j, x, y) => pick(SKIN, .85 - i * .04, x, y, .5));
        p.rect(25, 12, 2, 2, INK); p.rect(30, 12, 2, 2, INK); p.rect(24, 15, 9, 1, BROWN[1]); p.rect(26, 16, 5, 2, WHITE[5]); p.rect(26, 18, 5, 3, WHITE[4]); p.set(24, 14, COL[5][3]); p.set(32, 14, COL[5][3]); p.rect(22, 11, 1, 6, WHITE[4]); p.rect(34, 11, 1, 6, WHITE[3]);
        p.rect(22, 20, 13, 11, (i, j, x, y) => pick(r, .75 - i * .04, x, y, .5)); for (const y of [22, 25, 28]) p.line(25, y, 31, y, GOLD[4]); p.rect(28, 20, 1, 10, GOLD[3]); p.rect(22, 29, 13, 2, INK); p.rect(27, 29, 3, 2, GOLD[4]);
        p.rect(18, 20, 4, 11, (i, j) => j < 2 ? GOLD[4] : j > 8 ? SKIN[3] : r[3 - (i >> 1)]); p.rect(35, 20, 4, 11, (i, j) => j < 2 ? GOLD[3] : j > 8 ? SKIN[2] : r[2 - (i >> 1)]);
        p.rect(23, 31, 5, 7, (i) => WHITE[4 - (i >> 1)]); p.rect(29, 31, 5, 7, (i) => WHITE[3 - (i >> 1)]); p.rect(22, 36, 6, 5, (i) => hex(i < 2 ? '#4a4460' : '#241c34')); p.rect(29, 36, 6, 5, (i) => hex(i < 2 ? '#3a3450' : '#1c1428'));
    },
    sled(p, r) {
        giftBox(p, 15, 18, 14, 13, GREEN, GOLD); bow(p, 22, 16, 4, GOLD); giftBox(p, 28, 22, 12, 9, COL[3], WHITE); bow(p, 34, 20, 3.4, WHITE);
        p.poly([[11, 22], [14, 22], [16, 30], [41, 30], [44, 27], [46, 28], [42, 35], [14, 35]], (x, y) => pick(r, .85 - (y - 22) * .035 - (x - 11) * .006, x, y, .5)); p.line(16, 32, 41, 32, GOLD[4]);
        for (const x of [18, 28, 38]) p.rect(x, 35, 2, 4, GOLD[2]); p.line(12, 39, 42, 39, GOLD[4], 2); p.line(43, 38, 46, 35, GOLD[4], 2); p.line(45, 33, 46, 35, GOLD[4]);
    },
    dog(p, r) {
        const f = R('8a5a2c b8803c e0a858 f4cc88 ffe8b8'); p.disc(39, 32, 2.6, f, 5); p.disc(30, 32, 9, f, 8.6); p.disc(25, 34, 5, WHITE, 6, .08); p.disc(21, 38, 3.4, WHITE, 2.4, .05); p.disc(29, 38.4, 3.4, WHITE, 2.2); p.disc(37, 38, 4.4, f, 2.6, -.05);
        p.disc(24, 19, 8.6, f, 7.8, .06); p.poly([[15, 17], [16, 7], [22, 13]], (x) => f[x < 17 ? 3 : 1]); p.poly([[33, 17], [32, 7], [26, 13]], (x) => f[x > 31 ? 1 : 2]); p.disc(23.5, 23, 4.6, WHITE, 3.6, .1);
        p.disc(23.5, 21, 1.8, [INK, INK, hex('#4a4460')], 1.3); p.rect(19, 17, 2, 2, INK); p.rect(27, 17, 2, 2, INK); p.set(19, 17, WHITE[5]); p.set(27, 17, WHITE[5]); p.line(21, 24, 23, 25, INK); p.line(24, 25, 26, 24, INK); p.rect(23, 25, 2, 3, COL[5][3]);
        p.rect(18, 26, 14, 3, (i, j) => r[4 - j]); p.disc(25, 30, 1.8, GOLD);
    },
    elephant(p, r) {
        const g = R('4a5474 66749a 8a9abc b0bed8 d8e2f0'); p.disc(32, 27, 11, g, 9.4); for (const [x, b] of [[24, .02], [38, -.06], [30, -.1]]) p.rect(x - 3, 32, 6, 9, (i, j, X, Y) => j > 6 && i % 2 === 0 ? WHITE[4] : pick(g, .62 + b - i * .05, X, Y, .5));
        p.disc(19, 20, 8, g, 7.6, .06); p.disc(27, 20, 5.4, g, 7, -.1); p.disc(27, 21, 3, COL[5], 4.6, -.1); for (let i = 0; i < 15; i++) p.rect(12 - Math.sin(i * .2) * 2 + (i > 10 ? (i - 10) * -.8 : 0), 22 + i - (i > 11 ? (i - 11) * 1.6 : 0), 4, 2, g[3 - (i % 3 === 2 ? 1 : 0)]);
        p.rect(18, 18, 2, 2, INK); p.set(18, 18, WHITE[5]); p.set(21, 23, COL[5][4]); p.line(15, 26, 13, 28, WHITE[5], 2); p.line(42, 24, 45, 31, g[1]);
        p.poly([[27, 18], [41, 20], [42, 28], [27, 28]], (x, y) => y > 25 ? GOLD[(x & 1) + 3] : pick(r, .75 - (x - 27) * .02, x, y, .5)); starShape(p, 34, 22, 3.4, 1.5, 5, GOLD); p.poly([[13, 13], [19, 5], [25, 13]], (x, y) => r[x < 19 ? 4 : 2]); p.rect(12, 12, 14, 3, (i) => WHITE[5 - (i >> 2)]); p.disc(19, 5, 1.8, WHITE);
    },
    cake(p, r) {
        const ch = R('2e140c 4a2414 6e3a20 94562e b87a48'); p.rect(14, 23, 28, 15, (i, j, x, y) => j > 5 && j < 8 ? WHITE[4] : pick(ch, .75 - i * .018 + ((i * 5 + j * 3) % 7 === 0 ? .1 : 0), x, y, .5)); p.disc(28, 23, 14, WHITE, 4, .12);
        for (let x = 14; x < 42; x++) { const h = 2 + Math.round((Math.sin(x * .9) + 1) * 2.2); for (let j = 0; j < h; j++) p.set(x, 24 + j, WHITE[5 - (x > 32 ? 2 : j > 2 ? 1 : 0)]); } p.disc(28, 39, 16, GOLD, 2);
        for (const x of [18, 24, 32, 38]) { p.disc(x, 20 + (x === 24 || x === 32 ? 2 : 0), 2.2, r); p.set(x - 1, 19 + (x === 24 || x === 32 ? 2 : 0), r[5]); } for (const [x, h] of [[24, 9], [28, 12], [32, 9]]) { p.rect(x, 20 - h, 2, h, (i, j) => (j + i) % 4 < 2 ? WHITE[5] : COL[3][3]); p.disc(x + .5, 17 - h, 1.2, R('ff9a2c ffd050 fff2a0'), 2.2, .3); }
    },
    cocoa(p, r) {
        for (let a = 0; a < 6.3; a += .1) p.rect(38 + Math.cos(a) * 5, 29 + Math.sin(a) * 6, 2, 2, r[a > 3.1 ? 4 : 2]); p.rect(16, 20, 23, 20, (i, j, x, y) => i + j < 1 ? 0 : pick(r, .82 - i * .026 - (j > 17 ? .2 : 0), x, y, .5)); p.disc(27.5, 20, 11.5, WHITE, 3.4); p.disc(27.5, 20.4, 9.6, R('3a1a10 5a2c18 7e4426'), 2.4);
        for (const [x, y] of [[22, 19], [27, 21], [32, 19], [26, 17]]) p.rect(x, y - 2, 4, 3, (i, j) => WHITE[j ? 4 : 5]); flakeShape(p, 27, 31, 5, WHITE); p.line(33, 6, 31, 18, RED[3], 2); for (let i = 0; i < 6; i += 2) p.rect(33 - i * .4, 7 + i * 2, 2, 2, WHITE[5]);
        for (const x of [21, 26]) for (let y = 4; y < 14; y++) p.set(x + Math.sin(y * .8) * 1.6, y, WHITE[y > 9 ? 4 : 3]);
    },
    poin(p, r) {
        p.poly([[19, 28], [37, 28], [34, 40], [22, 40]], (x, y) => pick(R('6e3018 984a24 c26a38 e09058'), .8 - (x - 19) * .035, x, y, .5)); p.rect(18, 27, 21, 3, (i, j, x, y) => pick(GOLD, .85 - i * .03, x, y, .5));
        const petal = (a, L, w, q, b) => { for (let u = 0; u <= L; u += .5) { const h = Math.sin(Math.pow(u / L, .8) * Math.PI) * w; for (let v = -h; v <= h; v += .5) { const x = 28 + Math.cos(a) * u - Math.sin(a) * v, y = 16 + Math.sin(a) * u * .82 + Math.cos(a) * v; p.set(x, y, Math.abs(v) < .4 ? q[b + 1] : pick(q, (b + .5) / 5 + .08 - v * .05 - Math.cos(a) * .06, Math.round(x), Math.round(y), .6)); } } };
        for (let i = 0; i < 7; i++) petal(i * .898 + .2, 16, 3.6, GREEN, 2); for (let i = 0; i < 7; i++) petal(i * .898 + .65, 13, 3.6, r, 2); for (let i = 0; i < 6; i++) petal(i * 1.047, 8.4, 2.8, r, 3); for (const [x, y] of [[27, 15], [29, 15], [28, 17], [30, 17], [26, 17]]) p.rect(x, y, 1, 1, GOLD[4]); p.set(28, 16, GREEN[4]);
    },
    tuktuk(p, r) {
        p.rect(12, 9, 28, 4, (i, j, x, y) => pick(COL[3], .9 - j * .14 - i * .008, x, y, .5)); p.rect(11, 12, 30, 1, GOLD[4]); for (let x = 12; x < 40; x += 3) p.set(x, 13, x % 2 ? RED[4] : GOLD[4]);
        p.rect(13, 13, 2, 14, GOLD[3]); p.rect(25, 13, 2, 14, GOLD[2]); p.line(37, 13, 41, 25, GOLD[3], 2); p.rect(15, 14, 10, 8, (i, j) => hex(j < 2 ? '#2a3a6a' : '#1a2448')); p.rect(15, 21, 10, 5, (i, j) => RED[3 - (j >> 1)]); p.rect(28, 14, 8, 10, (i, j) => (i + j) % 7 === 0 ? COL[3][5] : hex('#5a90cc'));
        p.poly([[11, 25], [30, 25], [32, 28], [42, 24], [46, 30], [45, 36], [11, 36]], (x, y) => pick(r, .85 - (y - 24) * .04 - (x - 11) * .004, x, y, .5)); p.line(12, 30, 43, 30, GOLD[4]); p.line(12, 31, 43, 31, r[1]); p.disc(44, 29, 1.8, R('ffc050 ffe48a fffad8'), 1.8, .2); p.rect(11, 32, 2, 2, RED[4]); starShape(p, 21, 28, 3, 1.4, 5, GOLD);
        for (const x of [18, 40]) { p.disc(x, 36.5, 4, R('12101c 241c30 3a3048')); p.disc(x, 36.5, 1.8, WHITE); } giftBox(p, 15, 3, 8, 6, GREEN, RED); giftBox(p, 24, 1, 10, 8, RED, GOLD); p.poly([[34, 9], [38, 4], [39, 9]], GREEN[3]);
    },
};
const KINDS = [
    ['ball', 'ลูกบอล'], ['stripe', 'บอลลาย'], ['tiny', 'บอลจิ๋ว'], ['drop', 'หยดแก้ว'], ['bell', 'กระดิ่ง'], ['cane', 'ลูกกวาด'], ['star', 'ดาว'], ['heart', 'หัวใจ'],
    ['flake', 'เกล็ดหิมะ'], ['bow', 'โบว์'], ['ginger', 'ขนมปังขิง'], ['sock', 'ถุงเท้า'], ['stripesock', 'ถุงเท้าลาย'], ['giftsock', 'ถุงของขวัญ'], ['socks', 'ถุงเท้าคู่'], ['mitten', 'ถุงมือ'], ['icicle', 'แท่งน้ำแข็ง'], ['candle', 'เทียน'], ['cone', 'ลูกสน'],
    ['santa', 'ซานต้า'], ['deer', 'กวาง'], ['angel', 'นางฟ้า'], ['bird', 'นกน้อย'], ['wreath', 'พวงหรีด'], ['holly', 'ใบฮอลลี่'], ['globe', 'ลูกแก้วหิมะ'], ['lolly', 'อมยิ้ม'],
    ['shroom', 'เห็ด'], ['moon', 'พระจันทร์'], ['letter', 'จดหมาย'], ['disco', 'ลูกดิสโก้']];
const GROUND = [['gift', 'กล่องกว้าง'], ['tall', 'กล่องสูง'], ['teddy', 'ตุ๊กตาหมี'], ['snowman', 'สโนว์แมน'], ['cat', 'แมวหลับ'], ['train', 'รถไฟ'], ['lantern', 'โคมไฟ'],
    ['penguin', 'เพนกวิน'], ['dog', 'น้องหมา'], ['elephant', 'ช้าง'], ['nut', 'ทหารไม้'], ['sled', 'เลื่อนหิมะ'], ['tuktuk', 'ตุ๊กตุ๊ก'], ['cake', 'เค้ก'], ['cocoa', 'โกโก้ร้อน'], ['poin', 'พอยน์เซตเทีย']];
const DEFCOL = { ball: 0, stripe: 0, tiny: 1, drop: 4, bell: 1, cane: 0, star: 1, heart: 5, flake: 3, bow: 0, ginger: 0, sock: 0, stripesock: 0, giftsock: 0, socks: 0, mitten: 3, icicle: 3, candle: 6, cone: 0, gift: 0, tall: 2, teddy: 0, snowman: 0, cat: 1, train: 0, lantern: 0, santa: 0, deer: 0, angel: 6, bird: 0, wreath: 0, holly: 0, globe: 0, lolly: 5, shroom: 0, moon: 1, letter: 0, disco: 6, penguin: 0, dog: 0, elephant: 0, nut: 0, sled: 0, tuktuk: 2, cake: 0, cocoa: 0, poin: 0, lights: 0, beads: 1, tinsel: 1 };
const sprCache = new Map();
function sprite(kind, color) {
    const key = kind + color; let s = sprCache.get(key);
    if (!s) { const p = new Pix(56, 56); DRAW[kind](p, COL[color], color); p.outline(INK); s = p.done(); sprCache.set(key, s); }
    return s;
}
/* ขยายแบบ EPX (เติมมุมให้เรียบ) เป็น 4 เท่า แล้วเก็บตัวอย่างลงขนาดที่ต้องการ ภาพจึงยังเป็นพิกเซลคม */
const SIZES = [.75, 1, 1.25, 1.5, 2, 2.5, 3];
function epx(s, w, h) {
    const o = new Uint32Array(w * h * 4), g = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? 0 : s[y * w + x];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const p = s[y * w + x], a = g(x, y - 1), b = g(x + 1, y), c = g(x - 1, y), d = g(x, y + 1), i = y * 2 * w * 2 + x * 2;
        o[i] = c === a && c !== d && a !== b ? a : p; o[i + 1] = a === b && a !== c && b !== d ? b : p;
        o[i + w * 2] = d === c && d !== b && c !== a ? c : p; o[i + w * 2 + 1] = b === d && b !== a && d !== c ? d : p;
    }
    return o;
}
const bigCache = new Map();
function sized(key, src, size) {
    const k = SIZES[size] || 1; if (k === 1) return src;
    key += '@' + size; let c = bigCache.get(key); if (c) return c;
    const w = src.width, h = src.height, d = src.getContext('2d').getImageData(0, 0, w, h), up = epx(epx(new Uint32Array(d.data.buffer), w, h), w * 2, h * 2);
    const W = Math.round(w * k), H = Math.round(h * k), p = new Pix(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) p.d[y * W + x] = up[Math.min(h * 4 - 1, Math.floor((y + .5) * 4 / k)) * w * 4 + Math.min(w * 4 - 1, Math.floor((x + .5) * 4 / k))];
    c = p.done(); bigCache.set(key, c); return c;
}
const isGround = kind => GROUND.some(g => g[0] === kind);
/* ของแขวนขยายจากกึ่งกลาง ของวางพื้นขยายขึ้นจากฐาน */
function drawItem(x, it, ox, oy) {
    const size = it[4] === undefined ? 1 : it[4], k = SIZES[size], c = sized(it[0] + it[1], sprite(it[0], it[1]), size), ay = isGround(it[0]) ? 40 : 28;
    x.drawImage(c, Math.round(ox + it[2] - 28 * k), Math.round(oy + it[3] + ay - 28 - ay * k));
}
const topCache = new Map();
function topper(i, color) {
    const key = i + '|' + color; let s = topCache.get(key); if (s) return s;
    const p = new Pix(64, 64), r = COL[color];
    if (i === 0) { starShape(p, 32, 30, 16, 7, 5, r); }
    if (i === 1) { starShape(p, 32, 30, 18, 5, 8, r); p.disc(32, 30, 4.4, WHITE); }
    if (i === 2) bow(p, 32, 40, 13, r);
    if (i === 3) { flakeShape(p, 32, 32, 16, r); flakeShape(p, 33, 32, 16, r); p.disc(32, 32, 3, WHITE); }
    if (i === 4) { heartShape(p, 32, 36, 11, r); }
    if (i < 5) p.outline(INK);
    s = p.done(); topCache.set(key, s); return s;
}
const TOPS = ['ดาวห้าแฉก', 'ดาวประกาย', 'โบว์ใหญ่', 'เกล็ดหิมะ', 'หัวใจ', 'ไม่ใส่'];

/* ---------- เส้นประดับ ---------- */
function walk(pts, step, fn) {
    let carry = 0, n = 0;
    for (let i = 0; i + 3 < pts.length; i += 2) {
        const x0 = pts[i], y0 = pts[i + 1], dx = pts[i + 2] - x0, dy = pts[i + 3] - y0, L = Math.hypot(dx, dy); if (!L) continue;
        let d = carry; for (; d <= L; d += step) fn(x0 + dx * d / L, y0 + dy * d / L, n++, dx / L, dy / L);
        carry = d - L;
    }
}
/* เกลี่ยเส้นที่ลากให้โค้งเรียบ แล้วเก็บเฉพาะช่วงที่อยู่บนต้น (คืนได้หลายช่วง) */
function fitString(pts, d) {
    let q = []; walk(pts, 3, (x, y) => q.push([x, y])); q.push(pts.slice(-2));
    for (let k = 0; k < 3; k++) q = q.map((c, i) => { const n = Math.min(3, i, q.length - 1 - i); let x = 0, y = 0; for (let j = -n; j <= n; j++) { x += q[i + j][0]; y += q[i + j][1]; } return [x / (2 * n + 1), y / (2 * n + 1)]; });
    const span = bareTree(d.shape, d.color, d.snow).span, out = []; let cur = null;
    for (const [x, y] of q) { const e = span[Math.round(y) + BY]; if (e && x >= e[0] - 1 && x <= e[1] + 1) { if (!cur) out.push(cur = []); cur.push(x, y); } else cur = null; }
    return out.filter(a => a.length >= 8);
}
function drawString(p, kind, color, pts, ox, oy, lights) {
    const r = COL[color], rnd = rng(pts.length * 91 + (pts[0] | 0) + 500);
    if (kind === 'lights') {
        const set = LIGHTS[color], w0 = hex('#0c1a1c'), w1 = hex('#2c4a3c');
        walk(pts, 1, (x, y, n) => { p.set(ox + x, oy + y, n % 3 ? w0 : w1); });
        walk(pts, 9, (x, y, n) => {
            const c = set[n % set.length], X = Math.round(ox + x), Y = Math.round(oy + y), side = n % 2 ? 1 : 0;
            p.set(X, Y, INK); p.rect(X - 1, Y + 1, 3, 4, hex('#' + c)); p.set(X, Y + 5, hex('#' + c)); p.set(X - 1, Y + 2, 0xffffffff); p.set(X + side, Y + 1, hex('#2c4a3c'));
            if (lights) lights.push({ x: X, y: Y + 3, c, p: n * 1.7 + pts.length });
        });
    } else if (kind === 'beads') {
        walk(pts, 4, (x, y, n) => { const X = ox + x, Y = oy + y, big = n % 5 === 0; if (big) p.disc(Math.round(X), Math.round(Y), 2, r); else { p.rect(X - 1, Y - 1, 3, 3, (i, j) => i + j === 4 ? r[1] : r[i + j < 1 ? 5 : i + j < 3 ? 4 : 2]); } });
    } else {
        walk(pts, .7, (x, y) => { const a = rnd() * 6.283, l = 2 + rnd() * 3.6; p.line(ox + x, oy + y, ox + x + Math.cos(a) * l, oy + y + Math.sin(a) * l + 1, r[clamp(Math.round(2.6 - Math.sin(a) * 1.6 + (rnd() - .5) * 2.4), 0, 5)]); });
        walk(pts, 6, (x, y) => p.set(ox + x + rnd() * 3 - 1, oy + y + rnd() * 3 - 1, r[5]));
    }
}

/* ---------- ประกอบต้น ---------- */
/* ของที่อยู่นอกตัวต้น (มุมฉาก ขอบข้าง) ไม่อยู่ในภาพต้นไม้ หน้าเว็บวาดแยกตามขนาดจอ */
/* แบบเดียวกันแต่เหลือเฉพาะของที่อยู่ในกรอบต้นไม้และใต้ต้น ใช้ตอนปลูกในสวนเพื่อไม่ให้ล้ำต้นข้าง ๆ */
const framed = d => { const { h, w } = SHAPES[d.shape]; return { ...d, items: d.items.filter(([, , x, y]) => Array.isArray(x) || (y > -12 ? Math.abs(x) <= w && y <= 38 : y >= -h - 16 && Math.abs(x) <= Math.max(0, w * (1 + y / h)) + 12)) }; };
const far = it => !Array.isArray(it[2]) && (Math.abs(it[2]) > 118 || it[3] < -246 || it[3] > 38);
function putItem(x, it, ox, oy, lights) {
    drawItem(x, it, ox, oy); const k = SIZES[it[4] === undefined ? 1 : it[4]];
    if (it[0] === 'candle') lights.push({ x: ox + it[2], y: Math.round(oy + it[3] - 6 * k), c: 'ffc060', p: it[2], s: 1, k });
    if (it[0] === 'lantern') lights.push({ x: ox + it[2], y: Math.round(oy + it[3] + 12 - 12 * k), c: 'ffb050', p: it[2], s: 2, k });
}
function renderTree(d) {
    const c = document.createElement('canvas'); c.width = TW; c.height = TH;
    const x = c.getContext('2d'), base = bareTree(d.shape, d.color, d.snow), lights = [];
    x.drawImage(base.c, 0, 0);
    for (const it of d.items) {
        if (Array.isArray(it[2])) { const p = new Pix(TW, TH); for (const a of fitString(it[2], d)) drawString(p, it[0], it[1], a, BX, BY, lights); x.drawImage(p.done(), 0, 0); continue; }
        if (!far(it)) putItem(x, it, BX, BY, lights);
    }
    if (d.top < 5) {
        const ty = base.top + [-1, 0, -6, 0, -4][d.top];
        const ts = d.topSize === undefined ? 1 : d.topSize, k = SIZES[ts];
        x.drawImage(sized('top' + d.top + '|' + d.topColor, topper(d.top, d.topColor), ts), Math.round(BX - 32 * k), Math.round(ty + 6 - 44 * k));
        if (d.top < 2) lights.push({ x: BX, y: Math.round(ty + 6 - 14 * k), c: SW[d.topColor].slice(1), p: 0, s: 2, k });
    }
    return { c, lights, top: base.top - (d.top < 5 ? 26 : 0) };
}
const glowCache = new Map();
function glow(c, r) {
    const key = c + r; let g = glowCache.get(key); if (g) return g;
    g = document.createElement('canvas'); g.width = g.height = r * 2 + 1; const x = g.getContext('2d'); x.fillStyle = '#' + c;
    for (let j = 0; j <= 2 * r; j++) for (let i = 0; i <= 2 * r; i++) { const d = Math.hypot(i - r, j - r) / r; if (d >= 1) continue; x.globalAlpha = Math.ceil((1 - d) * (1 - d) * 5 + bay(i, j) * .7 - .35) / 5 * .55; if (x.globalAlpha > 0 && x.globalAlpha < 1) x.fillRect(i, j, 1, 1); }
    glowCache.set(key, g); return g;
}
function drawLights(x, lights, ox, oy, t) {
    x.globalCompositeOperation = 'lighter';
    for (const l of lights) {
        const v = .5 + .5 * Math.sin(t * (l.s ? 5 : 2.2) + l.p), r = Math.round((l.s === 2 ? 26 : l.s ? 14 : 9) * (l.k || 1));
        x.globalAlpha = l.s ? .6 + v * .22 : .22 + Math.round(v * 3) / 3 * .78; x.drawImage(glow(l.c, r), ox + l.x - r, oy + l.y - r);
    }
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
}
function treeShadow(x, bx, by, w) {
    x.fillStyle = '#1c2a55';
    for (let j = -9; j <= 9; j++) { const hw = Math.round(w * Math.sqrt(1 - j * j / 90)); for (let i = -hw; i <= hw; i++) { const d = Math.hypot(i / w, j / 9.4); if ((1 - d) * 1.1 > bay(bx + i, by + j)) { x.globalAlpha = .4; x.fillRect(bx + i, by + j, 1, 1); } } }
    x.globalAlpha = 1;
}

/* ---------- ฉาก ---------- */
const noise1 = seed => { const r = rng(seed), v = Array.from({ length: 256 }, r); return x => { const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f); return v[i & 255] * (1 - s) + v[i + 1 & 255] * s; }; };
function pine(p, bx, by, h, ramp, snow, rnd) {
    const w = h * .27;
    for (let y = 0; y < h; y++) {
        const t = y / h, tier = (t * 6) % 1, hw = Math.max(.4, w * t * (.55 + tier * .55));
        for (let x = -Math.round(hw); x <= hw; x++) { const e = Math.abs(x) / (hw + .1); let v = .55 - x / (w + 1) * .35 - (1 - tier) * -.12 - (tier < .2 ? .3 : 0) + (rnd() - .5) * .3; const s = snow && tier > .45 && e > .35 && rnd() < .55 && x < hw * .7; p.set(bx + x, by - h + y, s ? pick(SNOW, .5 - x / w * .3, bx + x, y) : pick(ramp, v, bx + x, y)); }
    }
    p.rect(bx - 1, by, 2, 2, BARK[1]);
}
function cottage(p, x, y, w, h, flip, rnd) {
    const wall = R('2a1820 442630 643a3a 865248'), roof = 14 + (w >> 2);
    p.rect(x, y - h, w, h, (i, j, X, Y) => j % 5 === 4 ? wall[0] : pick(wall, .72 - i / w * .4 + ((i * 7 + (j / 5 | 0) * 13) % 11 === 0 ? -.2 : 0), X, Y, .5));
    const ch = flip ? x + 6 : x + w - 12; p.rect(ch, y - h - roof - 6, 7, 14, (i, j) => (j % 3 === 2 || (i + (j / 3 | 0) * 2) % 4 === 3) ? hex('#3a2028') : hex(i < 3 ? '#8a4a44' : '#6a3638')); p.rect(ch - 1, y - h - roof - 8, 9, 3, (i, j) => SNOW[5 - j]);
    for (let j = 0; j <= roof; j++) { const q = j / roof, a = Math.round(x - 5 + (1 - q) * w * .3), b = Math.round(x + w + 4 - (1 - q) * w * .3); for (let i = a; i <= b; i++) p.set(i, y - h - roof + j, pick(SNOW, .95 - (i - a) / (b - a) * .35 - q * .16, i, j)); }
    for (let i = x - 5; i < x + w + 5; i++) { p.set(i, y - h + 1, SNOW[1]); const L = rnd() < .3 ? 1 + rnd() * 5 | 0 : 0; for (let k = 0; k < L; k++) p.set(i, y - h + 2 + k, SNOW[4 - (k > 2 ? 1 : 0)]); }
    const lit = R('d8701c f59a30 ffc454 ffe690'), win = (wx) => { p.rect(wx - 1, y - h + 7, 11, 11, wall[0]); p.rect(wx, y - h + 8, 9, 9, (i, j, X, Y) => i === 4 || j === 4 ? hex('#5a2c20') : pick(lit, .9 - Math.hypot(i - 4, j - 3) / 8, X, Y)); p.rect(wx - 1, y - h + 18, 11, 2, (i, j) => SNOW[5 - j]); };
    win(x + 6); win(x + w - 15); const dx = x + (w >> 1) - 5;
    p.rect(dx - 1, y - 18, 12, 18, wall[0]); p.rect(dx, y - 17, 10, 17, (i) => hex(i % 3 === 2 ? '#5c1a24' : '#8e2a32')); p.disc(dx + 4.5, y - 11, 3, GREEN); p.set(dx + 4, y - 11, hex('#8e2a32')); p.set(dx + 4, y - 8, RED[4]); p.set(dx + 8, y - 6, GOLD[4]);
    // แสงหน้าต่างบนหิมะ
    for (const wx of [x + 10, x + w - 11]) for (let j = 1; j < 15; j++) for (let i = -5 - j * .4; i < 5 + j * .4; i++) if (bay(Math.round(wx + i), y + j) > .25 + j / 20) p.set(wx + i, y + j + 1, hex(j < 6 ? '#ffd890' : '#e8b890'));
    p.rect(x - 3, y - 1, w + 6, 3, (i, j, X, Y) => i > dx - x + 2 && i < dx - x + 14 ? SNOW[2] : pick(SNOW, .8 - j * .15, X, Y));
}
function outdoors(W, H, hz, opt) {
    const p = new Pix(W, H), rnd = rng(1225), aur = opt.aurora, day = opt.day, cx = W / 2 | 0;
    const sky = day ? R('3f97de 5cb0ea 84c8f3 aedcf7 d3ecfa f8ecea ffd9d2') : aur ? R('050a20 08132e 0c2040 123252 1c4a64 2e6878 4c8a8c') : R('0a0f30 111b48 1b2c64 2a4380 41609a 6484b0 90a8c4');
    for (let y = 0; y <= hz; y++) for (let x = 0; x < W; x++) p.d[y * W + x] = pick(sky, Math.pow(y / hz, 1.35), x, y);
    for (let i = 0, n = day ? 0 : W * hz / 420; i < n; i++) { const x = rnd() * W | 0, y = rnd() * rnd() * hz * .85 | 0, b = rnd(); p.set(x, y, hex(b > .6 ? '#ffffff' : b > .3 ? '#b8ccf0' : '#7088c0')); if (b > .94) for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.set(x + a, y + c, hex('#8aa4dc')); }
    if (aur) {
        const n1 = noise1(5), n2 = noise1(9), ac = R('0e3a50 146a66 22a07c 5cd89a b4f8c4');
        for (let k = 0; k < 3; k++) for (let x = 0; x < W; x++) {
            const u = (x - cx) / 70 + 60, base = hz * (.36 + k * .13) + Math.sin(u * .8 + k * 2) * hz * .07 + n1(u * 1.3 + k * 20) * hz * .09, len = hz * (.2 + n2(u * 3 + k * 40) * .24), st = .55 + n2(u * 9 + k * 11) * .55;
            for (let j = 0; j < len; j++) { const v = Math.pow(1 - j / len, 1.3) * st * Math.min(1, j / 9) * .8, y = Math.round(base - j); if (y < 0 || v * 1.15 < bay(x, y)) continue; p.set(x, y, k === 1 && j > len * .45 ? pick(R('2a2a6a 5a3a9a 9a5ac8'), v * 1.6, x, y) : pick(ac, v * 1.1, x, y)); }
        }
    } else if (!day) {
        const mx = clamp(cx - 128, 24, W - 30), my = Math.max(26, hz * .2) | 0;
        for (let y = -34; y <= 34; y++) for (let x = -34; x <= 34; x++) { const d = Math.hypot(x, y) / 34; if ((1 - d) * .55 > bay(mx + x, my + y) && my + y >= 0) p.set(mx + x, my + y, hex(d < .65 ? '#4a62a4' : '#33488a')); }
        p.disc(mx, my, 14, R('a8a48c d8cfa4 f2e8bc fff8dc fffdf2'), 14, .3); for (const [a, b, r] of [[-4, -3, 3], [5, 2, 2], [-1, 6, 2], [4, -6, 1.4]]) for (let y = -3; y < 4; y++) for (let x = -3; x < 4; x++) if (x * x + y * y <= r * r) p.set(mx + a + x, my + b + y, hex(x + y < 0 ? '#c8be94' : '#e0d6ac'));
    }
    // ภูเขาหน้าผา
    (day ? [[.36, 88, .5, 31, R('9ab4e2 aec6ec c4d8f4 dae8fa f2f9ff')], [.24, 56, 1, 47, R('86a6da a4c0e8 c4daf3 e2effb ffffff')]] : [[.42, 88, .5, 31, R('24386e 34508a 5070a6 7c9ac2 aac2dc')], [.27, 56, 1, 47, R('2c4680 40629a 6488b4 9ab6d4 d0e0ee')]]).forEach(([amp, wl, dk, seed, ramp]) => {
        const n = noise1(seed), rv = rng(seed + 4), va = Array.from({ length: 512 }, rv), li = u => { const i = Math.floor(u), f = u - i; return va[i & 511] * (1 - f) + va[i + 1 & 511] * f; }, h = x => { const u = (x - cx) / wl + 90; return .32 + (Math.floor(u * 1.5) & 1 ? 1 - (u * 1.5 % 1) : u * 1.5 % 1) * .42 * (.6 + li(u * .75) * .8) + (li(u * 4.3) - .5) * .24 + (li(u * 11) - .5) * .1; };
        for (let x = 0; x < W; x++) { const ry = Math.round(hz - h(x) * hz * amp - 4); for (let y = Math.max(0, ry); y <= hz; y++) { const d = y - ry, q = x + (n(y * .13 + 7) - .5) * 14, s = h(q + 2 + d * .4) - h(q - 2 + d * .4); p.set(x, y, pick(ramp, clamp((.5 + s * 6), .08, .95) * (1 - d / (hz * amp) * .45), x, y, .5)); } }
    });
    // แนวป่าไกล
    const far = day ? R('4a8c8c 62a49c 80baac a4d0bc') : R('101f40 182e50 223f62 32567a'), near = day ? R('10543f 1d734c 36955a 66b672') : R('081a26 0e2a32 16403e 235a48');
    for (let x = -6 - (cx % 7); x < W + 8; x += 5 + rnd() * 4 | 0) pine(p, x, hz + 2, 18 + rnd() * 16 | 0, far, true, rnd);
    // พื้นหิมะ
    const gr = day ? R('8fb2e0 aacaee c6def6 deeefb f1f8fe ffffff') : aur ? R('24486a 38688a 5a90a8 86b6c4 b4d8dc dcf2f0') : R('3c5488 5876a8 7e9cc6 a6c0dc cadcee eaf3fa'), g = noise1(3), g2 = noise1(8);
    for (let x = 0; x < W; x++) { const u = (x - cx) / 60 + 80, top = hz + Math.round(Math.sin(u * 1.3) * 2 + g(u * 2) * 3) - 1; for (let y = top; y < H; y++) { const q = (y - hz) / Math.max(60, H - hz), dr = Math.sin((y - hz) * .13 / (1 + q) + g(u * 1.2 + q) * 5 + u * .6) * .11; p.set(x, y, pick(gr, .46 + q * .3 + dr + (g2(u * 3 + y * .07) - .5) * .14 + (y - top < 2 ? .25 : 0), x, y)); } }
    for (let i = 0, n = W * (H - hz) / 160; i < n; i++) p.set(rnd() * W, hz + 6 + rnd() * (H - hz), rnd() < .5 ? 0xffffffff : gr[4]);
    const lamps = [];
    if (opt.village) {
        cottage(p, cx - 168, hz + 12, 62, 30, false, rnd); cottage(p, cx + 112, hz + 15, 68, 32, true, rnd); cottage(p, cx - 292, hz + 10, 54, 28, true, rnd); cottage(p, cx + 236, hz + 11, 56, 28, false, rnd);
        if (cx > 330) { cottage(p, cx - 420, hz + 13, 64, 30, false, rnd); cottage(p, cx + 350, hz + 13, 64, 30, true, rnd); }
        for (const lx of [cx - 96, cx + 98, cx - 218, cx + 214]) { p.rect(lx, hz - 16, 2, 40, hex('#141428')); p.rect(lx - 2, hz + 22, 6, 3, hex('#141428')); p.rect(lx - 3, hz - 26, 8, 10, (i, j) => i === 0 || i === 7 || j === 9 ? hex('#141428') : hex(j < 4 ? '#fff0b0' : '#ffc860')); p.rect(lx - 4, hz - 28, 10, 3, (i, j) => j < 2 ? SNOW[5 - j] : hex('#141428')); lamps.push({ x: lx + 1, y: hz - 21, c: 'ffc870', p: lx, s: 2 }); }
    }
    if (opt.pines) for (let i = 0; i < W / 34; i++) { const s = i % 2 ? 1 : -1, x = cx + s * (opt.gap + (i >> 1) * 30 + rnd() * 16); pine(p, x | 0, hz + 10 + rnd() * 12 | 0, 40 + rnd() * 34 | 0, near, true, rnd); }
    return { c: p.done(), lights: lamps, snow: true };
}
function room(W, H, hz) {
    const p = new Pix(W, H), cx = W / 2 | 0, rnd = rng(42), wall = R('1c1a30 2a2844 3a3a58 4c5070'), wood = R('24120e 3c2016 5a3220 7c4a2c a06a40 c08c58');
    for (let y = 0; y < hz; y++) for (let x = 0; x < W; x++) {
        const s = ((x - cx) % 24 + 24) % 24, d = Math.hypot(x - cx - 118, y - hz + 40) / 230; let v = .75 - d * .55 + (s < 12 ? .1 : 0); const m = (y + (s < 12 ? 0 : 13)) % 26, k = s % 12; if ((m === 6 && k > 3 && k < 8) || (m === 5 && (k === 5 || k === 6)) || (m === 7 && k > 2 && k < 9)) v += .25; p.d[y * W + x] = pick(wall, v, x, y);
    }
    p.rect(0, hz - 46, W, 46, (i, j, x, y) => j < 3 ? wood[5 - j] : j > 40 ? wood[j === 41 ? 4 : 2] : ((i - cx) % 26 + 26) % 26 < 2 ? wood[0] : pick(wood, .46 + (((i - cx) % 26 + 26) % 26 === 2 ? .2 : 0) - j * .003, x, y));
    for (let y = hz; y < H; y++) for (let x = 0; x < W; x++) { const q = (y - hz) / 90 + 1, u = (x - cx) / q, k = Math.floor(u / 20 + 50), e = ((u % 20) + 20) % 20; const gr = Math.sin(y * .5 + k * 9 + Math.sin(u * .9) * 2) * .06; p.set(x, y, e < 1 || (y + k * 37) % 61 === 0 ? wood[1] : pick(wood, .5 + (k * 7 % 5) * .035 + gr - Math.abs(x - cx - 60) / 700, x, y)); }
    // หน้าต่าง
    const wx = cx - 156, wy = Math.max(14, hz - 158), ww = 70, wh = 88; const o = outdoors(ww, wh, 62, { pines: true, gap: 8 });
    p.rect(wx - 6, wy - 6, ww + 12, wh + 12, (i, j, x, y) => pick(wood, .75 - (i + j) * .002, x, y)); const od = o.c.getContext('2d').getImageData(0, 0, ww, wh), o32 = new Uint32Array(od.data.buffer);
    p.rect(wx, wy, ww, wh, (i, j) => Math.abs(i - 35) < 2 || Math.abs(j - 42) < 2 ? wood[4] : j > wh - 6 - Math.abs((i % 35) - 17) * .3 ? SNOW[4] : o32[j * ww + i]); p.rect(wx - 10, wy + wh + 5, ww + 20, 5, (i, j) => wood[5 - j]);
    for (const s of [0, 1]) for (let y = wy - 14; y < wy + wh + 4; y++) { const t = (y - wy + 14) / (wh + 18), w = 13 + (1 - Math.sin(Math.min(1, t * 1.4) * 1.57)) * 18; for (let i = 0; i < w; i++) { const x = s ? wx + ww + 9 - i : wx - 10 + i; p.set(x, y, pick(RED, .42 + Math.sin(i * .9 + t) * .24, x, y)); } } p.rect(wx - 18, wy - 17, ww + 36, 3, (i, j) => GOLD[4 - j]);
    // เตาผิง
    const fx = cx + 84, fw = 92, fy = hz + 8, fh = 84, br = R('3a1a1c 5c2a28 7e3c34 9c5444');
    p.rect(fx + 8, 0, fw - 16, fy - fh, (i, j, x, y) => brick(i, j, x, y, .1)); p.rect(fx, fy - fh, fw, fh, (i, j, x, y) => brick(i, j, x, y, 0));
    function brick(i, j, x, y, k) { const r = j / 6 | 0, c = (i + (r & 1) * 6) / 12 | 0; return j % 6 === 5 || (i + (r & 1) * 6) % 12 === 11 ? br[0] : pick(br, .5 + ((r * 5 + c * 3) % 7) * .06 - k, x, y); }
    p.rect(fx - 6, fy - fh - 7, fw + 12, 8, (i, j) => wood[j < 2 ? 5 : j < 6 ? 4 : 2]);
    p.rect(fx + 18, fy - 50, fw - 36, 50, (i, j, x, y) => { const e = i < 8 ? 8 - i : i > fw - 45 ? i - fw + 45 : 0; return j < e * .8 ? brick(i, j, x, y, 0) : pick(R('0c0608 1c0c0c 3c160e 6c2810'), 1.1 - Math.hypot(i - 28, j - 44) / 44, x, y); });
    p.rect(fx - 4, fy, fw + 8, 5, (i, j) => hex(j < 2 ? '#8a8494' : '#5a5468')); p.rect(fx + 28, fy - 8, 36, 5, (i, j) => wood[3 - (j >> 1)]); p.rect(fx + 32, fy - 12, 28, 4, (i, j) => wood[4 - j]);
    // พวงสนบนหิ้ง
    for (let i = 0; i < 300; i++) { const u = rnd(), x = fx - 5 + u * (fw + 10), y = fy - fh - 6 + Math.abs(Math.sin(u * Math.PI * 3)) * 9, a = rnd() * 6.28; p.line(x, y, x + Math.cos(a) * 4, y + Math.sin(a) * 4, LEAF[0][2 + rnd() * 5 | 0]); }
    for (let i = 0; i < 12; i++) { const u = (i + .5) / 12; p.disc(Math.round(fx - 5 + u * (fw + 10)), Math.round(fy - fh - 4 + Math.abs(Math.sin(u * Math.PI * 3)) * 9), 1.6, i % 3 ? RED : GOLD); }
    // พรม
    for (let y = -20; y <= 22; y++) for (let x = -122; x <= 122; x++) { const d = Math.hypot(x / 122, y / 21); if (d > 1) continue; const Y = hz + 38 + y; if (Y >= H) continue; const v = d > .93 ? GOLD[3] : d > .8 ? RED[2] : d > .74 ? GOLD[2] : ((x + y * 3) % 18 + 18) % 18 < 3 ? RED[3] : RED[(x + y) & 1 ? 1 : 2]; p.set(cx + x, Y, v); }
    return { c: p.done(), lights: [{ x: fx + 46, y: fy - 20, c: 'ff8a30', p: 0, s: 2 }, { x: fx + 40, y: fy - 14, c: 'ffb040', p: 2, s: 2 }], fire: { x: fx + 46, y: fy - 9 } };
}
/* ---------- สวน: หมู่บ้านหิมะยามค่ำ ---------- */
const LAMP = R('f08a2c ffb347 ffd36e fff0b4');
/* พื้นหิมะเรียบ ๆ เป็นเนินนุ่ม ใช้ทั้งในฉากและเป็นพื้นที่เลื่อนตามกล้อง */
/* สีของฟ้า เนินเขา และหิมะในแต่ละชั่วโมง ระหว่างช่วงจะไล่สีต่อกัน — [ชั่วโมง, ฟ้า, เนินไกล, เนินกลาง, เนินใกล้, หิมะ, ความสว่าง, ดาว] */
const HOURS = [
    [6.1, '34407e 5560a4 8478b8 b48cc0 e0a0b8 f6b8a8 fdd0a4 ffe6bc', '8a80bc a294c8 beaad6', 'a8a0d2 c2b8e0 dccfec', 'c0bee4 d8d2ee f0e4f2', '9c9cd0 b6b2de d0c8e8 e6dcf0 f6ecf4 fffaf6', .5, .25],
    [7.8, '3f97e0 56a8e8 6eb8ef 8ac8f4 a6d6f8 c0e2fa d8eefc eef8fe', '86aadc 9cbce6 b6d0f0', 'a2c2ea bad4f2 d2e4f8', 'bcd4f2 d4e4f8 ecf5fd', '9cbce8 b2ceef c8def6 dcebfa eef6fd ffffff', 1, 0],
    [15.8, '3f97e0 56a8e8 6eb8ef 8ac8f4 a6d6f8 c0e2fa d8eefc eef8fe', '86aadc 9cbce6 b6d0f0', 'a2c2ea bad4f2 d2e4f8', 'bcd4f2 d4e4f8 ecf5fd', '9cbce8 b2ceef c8def6 dcebfa eef6fd ffffff', 1, 0],
    [17.7, '3c4690 5f58a8 8c68b4 bc78b0 e48a9c f8a282 fdbe74 ffdc90', '8468a8 9c7cb4 ba94c2', 'a68cc4 c2a4d0 dec0dc', 'c0aede d8c4e6 f2dcec', '988cc8 b2a2d6 cebae2 e8d2ea f8e6f0 fff6f2', .55, .1],
    [19, '141a4a 1d2461 2c3280 47459c 6f5bb4 a078c4 d79ccb f6c3cf', '6a62b4 8078c6 9a92d6', '8b88d0 a5a3e0 c2c2ee', 'a9b2e6 c4cdf2 dfe6fb', '7d8ccb 97a7dc b3c2ea cdd9f5 e3ebfb f4f8ff', 0, 1],
    [21, '0b1038 121a4a 1b265f 273676 38498e 4e60a4 6a7cba 8c9cd0', '444e96 5662aa 6c7abe', '6472b4 7c8cc8 98a8da', '8696cc a2b2de c0cff0', '6476b4 7c90c8 98acda b6c8ea d0dff6 eaf2ff', 0, 1.3],
    [4.6, '0b1038 121a4a 1b265f 273676 38498e 4e60a4 6a7cba 8c9cd0', '444e96 5662aa 6c7abe', '6472b4 7c8cc8 98a8da', '8696cc a2b2de c0cff0', '6476b4 7c90c8 98acda b6c8ea d0dff6 eaf2ff', 0, 1.3]
].sort((a, b) => a[0] - b[0]).map(k => k.map(v => typeof v === 'string' ? R(v) : v));
const blend = (a, b, t) => a.map((c, i) => { const d = b[i]; let o = 0; for (const s of [0, 8, 16]) o |= Math.round((c >>> s & 255) * (1 - t) + (d >>> s & 255) * t) << s; return (o | 0xff000000) >>> 0; });
function mood(h) {
    let i = HOURS.findIndex(k => k[0] > h); if (i < 0) i = 0; const b = HOURS[i], a = HOURS[(i + HOURS.length - 1) % HOURS.length], t = ((h - a[0] + 24) % 24) / ((b[0] - a[0] + 24) % 24);
    const m = a.map((v, k) => k ? Array.isArray(v) ? blend(v, b[k], t) : v + (b[k] - v) * t : h); return { sky: m[1], hills: [m[2], m[3], m[4]], snow: m[5], day: m[6], stars: m[7] };
}
let spillCut = 0;
function snowfield(p, hz, FIELD) {
    const { w: W, h: H } = p, g = noise1(3), rnd = rng(12), cx = W >> 1;
    for (let x = 0; x < W; x++) for (let y = hz + Math.round(Math.sin((x - cx) * .03) * 2); y < H; y++) { const q = (y - hz) / Math.max(60, H - hz), u = Math.abs(x - cx) / 90, a = Math.sin(q * 15 + Math.cos(u * 1.4) * 1.3 + g(u + 9) * 1.6); p.set(x, y, pick(FIELD, .62 + q * .16 + a * .13, x, y, .45)); }
    for (let i = 0, n = W * (H - hz) / 420; i < n; i++) p.set(rnd() * W, hz + 6 + rnd() * (H - hz), 0xffffffff);
}
const WALLS = [R('5e1f30 8c2f3f b34450 cf6463'), R('1f3f5c 2f6181 4584a2 6aa9bf'), R('7a4a22 a86d33 cf9448 e8b96c'), R('24504a 357267 4f978a 78b8a6'), R('6a5a72 9486a0 bfb2c6 e2d8e4')];
/* บ้านหันหน้าจั่ว: x = กึ่งกลาง, y = พื้น */
function gable(p, x, y, w, h, wall, lights, k) {
    const hw = w >> 1, rh = Math.round(w * .52);
    p.rect(x - hw, y - h, w, h, (i, j, X, Y) => j % 6 === 5 ? wall[0] : pick(wall, .74 - i / w * .36, X, Y, .4));
    for (let j = 0; j < rh; j++) { const e = Math.round(hw * j / rh); for (let i = -e; i <= e; i++) p.set(x + i, y - h - rh + j, (rh - j) % 6 === 1 ? wall[0] : pick(wall, .7 - (i + hw) / w * .36, x + i, y + j, .4)); }
    for (let i = -hw - 8; i <= hw + 8; i++) { const top = y - h - rh - 7 + Math.round(Math.abs(i) * rh / hw); for (let j = 0; j < 9; j++) p.set(x + i, top + j, j > 7 ? SNOW[0] : pick(SNOW, (i < 0 ? .98 : .72) - j * .06, x + i, top + j, .5)); if (Math.abs(i) % 9 === 4 && Math.abs(i) <= hw) p.rect(x + i, top + 10, 2, 3, hex(['#ff5a5a', '#ffd35a', '#5ae08a', '#5ab4ff'][(Math.abs(i) / 9 | 0) % 4])), lights.push({ x: x + i + 1, y: top + 11, c: ['ff5a5a', 'ffd35a', '5ae08a', '5ab4ff'][(Math.abs(i) / 9 | 0) % 4], p: i }); }
    pane(p, x - 5, y - h - (rh * .5 | 0), 11, 11); pane(p, x - hw + 7, y - h + 9, 13, 15); pane(p, x + hw - 20, y - h + 9, 13, 15); porch(p, x, y, k); spill(p, [x - hw + 13, x + hw - 14], y);
}
/* บ้านหลังคายาว มีปล่องไฟใหญ่ คืนตำแหน่งปล่อง */
function long(p, x, y, w, h, wall, lights, k) {
    const hw = w >> 1, rh = 34, cxh = x + (w * .24 | 0), top = y - h - rh - 20;
    p.rect(x - hw, y - h, w, h, (i, j, X, Y) => j % 6 === 5 ? wall[0] : pick(wall, .74 - i / w * .36, X, Y, .4));
    p.rect(cxh - 9, top, 19, 40, (i, j) => j % 5 === 4 || (i + (j / 5 | 0) % 2 * 4) % 8 === 7 ? hex('#5c2a34') : hex(i < 6 ? '#b8605a' : i < 14 ? '#9c4a4a' : '#7e383f'));
    for (let j = 0; j < rh; j++) { const e = hw + 8 - Math.round((rh - j) * .55); for (let i = -e; i <= e; i++) p.set(x + i, y - h - rh + 2 + j, pick(SNOW, .98 - (i + e) / (2 * e) * .26 - j / rh * .22, x + i, y + j, .5)); }
    p.rect(cxh - 12, top - 3, 25, 6, (i, j) => j < 4 ? SNOW[5 - (j >> 1)] : hex('#6a3038'));
    for (let i = -hw - 7; i <= hw + 7; i++) { p.set(x + i, y - h + 2, SNOW[0]); if ((i + 200) % 9 === 0) p.rect(x + i, y - h + 3, 2, 3, hex(['#ff5a5a', '#ffd35a', '#5ae08a', '#5ab4ff'][((i + 200) / 9 | 0) % 4])), lights.push({ x: x + i + 1, y: y - h + 4, c: ['ff5a5a', 'ffd35a', '5ae08a', '5ab4ff'][((i + 200) / 9 | 0) % 4], p: i }); }
    pane(p, x - hw + 8, y - h + 10, 15, 15); pane(p, x + hw - 23, y - h + 10, 15, 15); porch(p, x, y, k); spill(p, [x - hw + 15, x + hw - 16], y);
    return { x: cxh, top: top - 3, roof: y - h - rh + 8 };
}
function pane(p, x, y, w, h) { p.rect(x - 2, y - 2, w + 4, h + 4, hex('#fff4e4')); p.rect(x, y, w, h, (i, j, X, Y) => i === w >> 1 || j === h >> 1 ? hex('#fff4e4') : pick(LAMP, .95 - Math.hypot(i - w / 2, j - h / 2) / w * .8, X, Y, .5)); p.rect(x - 3, y + h + 1, w + 6, 3, (i, j) => SNOW[5 - j]); }
function porch(p, x, y, k) { const c = [RED, GREEN][k % 2]; p.rect(x - 8, y - 25, 16, 25, hex('#fff4e4')); p.rect(x - 6, y - 23, 12, 23, (i) => c[i < 5 ? 3 : 2]); p.disc(x - .5, y - 15, 4, k % 2 ? RED : GREEN, 4, .1); p.disc(x - .5, y - 15, 1.4, c); p.set(x + 4, y - 9, GOLD[4]); p.rect(x - 11, y - 2, 22, 4, (i, j) => SNOW[5 - (j >> 1)]); }
function spill(p, xs, y) { for (const wx of xs) for (let j = 1; j < 20; j++) for (let i = -7 - j * .5 | 0; i < 7 + j * .5; i++) if (bay(wx + i & 1023, y + j) > .3 + spillCut + j / 28) p.set(wx + i, y + j + 1, hex(j < 8 ? '#ffe2a8' : '#f0d4c4')); }
function village(W, H, hz, hour) {
    const p = new Pix(W, H), rnd = rng(2412), cx = W >> 1, m = mood(hour), day = m.day, sky = m.sky; let lights = []; spillCut = day * .75;
    for (let y = 0; y <= hz + 4; y++) for (let x = 0; x < W; x++) p.set(x, y, pick(sky, Math.pow(y / hz, 1.25), x, y));
    for (let i = 0, n = W * hz / 700; i < n * 1.3; i++) { const x = rnd() * W | 0, y = rnd() * hz * .62 | 0, b = rnd(); if (i >= n * m.stars) continue; p.set(x, y, hex(b > .5 ? '#ffffff' : '#aab4f0')); if (b > .92) for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.set(x + a, y + c, hex('#8f9cf0')); }
    // พระอาทิตย์ 6–18 น. พระจันทร์ช่วงที่เหลือ เคลื่อนจากซ้ายไปขวา ขึ้นและตกหลังเนินเขา
    const sun = hour >= 6 && hour < 18.2, u = sun ? (hour - 6) / 12.2 : ((hour - 18.2 + 24) % 24) / 11.8, hi = Math.max(84, hz * .33), mx = Math.round(cx + (u - .5) * Math.min(W * .74, 620)), my = Math.round(hi + (1 - Math.min(1, Math.sin(u * Math.PI) * 1.9)) * (hz * .74 - hi));
    if (sun) {
        const warm = 1 - day, halo = blend(R('fff6d0 ffe9a8'), R('ffc890 ff9e78'), Math.min(1, warm * 2));
        for (let y = -70; y <= 70; y++) for (let x = -70; x <= 70; x++) { const d = Math.hypot(x, y) / 70; if (d < 1 && (1 - d) * .8 > bay(mx + x & 1023, my + y & 1023)) p.set(mx + x, my + y, halo[d < .6 ? 0 : 1]); }
        p.disc(mx, my, 25, blend(R('ffd35a ffe07a ffec9c fff6c4 fffdf0'), R('ff8a4a ffa25a ffbc70 ffd890 fff0c0'), Math.min(1, warm * 2)), 25, .3);
    } else {
        for (let y = -62; y <= 62; y++) for (let x = -62; x <= 62; x++) { const d = Math.hypot(x, y) / 62; if (d < 1 && (1 - d) * .8 > bay(mx + x & 1023, my + y & 1023)) p.set(mx + x, my + y, hex(d < .62 ? '#8c86d8' : '#5a58b4')); }
        p.disc(mx, my, 26, R('e8d9b8 f6e9c8 fff4d8 fffbec ffffff'), 26, .3); for (const [a, b, r] of [[-9, -6, 5], [9, 5, 4], [-3, 12, 3], [8, -11, 2.4]]) for (let y = -6; y < 7; y++) for (let x = -6; x < 7; x++) if (x * x + y * y <= r * r) p.set(mx + a + x, my + b + y, hex('#f0e2c0'));
    }
    // เนินหิมะไกลสามชั้น
    [[.40, 150, m.hills[0]], [.27, 110, m.hills[1]], [.13, 80, m.hills[2]]].forEach(([amp, wl, r], k) => {
        const n = noise1(70 + k); for (let x = 0; x < W; x++) { const u = (x - cx) / wl + 40, top = Math.round(hz - hz * amp * (.45 + n(u) * .6)); for (let y = Math.max(0, top); y <= hz + 4; y++) p.set(x, y, pick(r, .95 - (y - top) / 60, x, y, .6)); if (k && x % (k === 1 ? 7 : 11) === 0 && rnd() < .7) pine(p, x, top + 3, (k === 1 ? 11 : 20) + rnd() * 8 | 0, k === 1 ? blend(R('4a4c94 5f64aa 7a82c0'), R('6a9cb4 86b4c4 a4cad4'), day) : blend(R('274a72 34648a 4c86a4'), R('2f7a78 4a968c 6cb2a2'), day), true, rnd); }
    });
    snowfield(p, hz, m.snow);
    // บ้านเรียงจากกลางออกไปสองข้าง หลังกลางมีปล่องไฟที่ซานต้าปีน
    const y0 = hz + 14, near = R('0f3d3c 175950 2a7a66 55a386'); let chim = null;
    for (let x = cx + 118, k = 1; x < W + 60; x += 124, k++) { for (const s of [1, -1]) { const X = s > 0 ? x : 2 * cx - x, i = s > 0 ? k : k + 2; (i % 3 === 0 ? long : gable)(p, X, y0 + (i % 2) * 4, i % 3 === 0 ? 96 : 74, 36, WALLS[i % 5], lights, i); } }
    for (let x = cx + 62; x < W + 20; x += 124) for (const X of [x, 2 * cx - x]) { pine(p, X + 3, y0 + 4, 44 + rnd() * 12 | 0, near, true, rnd); }
    chim = long(p, cx, y0 + 2, 100, 36, WALLS[0], lights, 1);
    for (let x = cx + 62; x < W + 20; x += 124) for (const X of [x - 4, 2 * cx - x + 4]) { p.rect(X, y0 - 14, 2, 34, hex('#2a2450')); p.rect(X - 2, y0 + 19, 6, 3, hex('#2a2450')); p.rect(X - 3, y0 - 24, 8, 10, (i, j) => i === 0 || i === 7 || j === 9 ? hex('#2a2450') : LAMP[j < 5 ? 3 : 2]); p.rect(X - 5, y0 - 27, 12, 4, (i, j) => SNOW[5 - (j >> 1)]); lights.push({ x: X + 1, y: y0 - 19, c: 'ffd070', p: X, s: 2 }); }
    if (day > .6) lights = lights.filter(l => !l.s);   // กลางวันปิดเสาไฟ
    return { c: p.done(), lights, snow: true, chim };
}
function field(w, H, hz, hour) { const p = new Pix(w, H); snowfield(p, hz, mood(hour).snow); return p.done(); }
/* ซานต้าปีนปล่องไฟ: ไต่ข้างปล่อง ข้ามขอบ แล้วหย่อนตัวลงไป */
function climber(f) {
    const p = new Pix(40, 46), skin = R('b87058 e0a080 f8ccaa ffe0c8'), a = f ? 0 : 4;
    p.disc(10, 25, 9, BROWN, 11, .12); p.rect(8, 12, 6, 4, BROWN[2]); p.line(12, 15, 21, 20, GOLD[2], 2);                     // ถุงของขวัญ
    p.line(18, 33, 16 + a, 39 - a, RED[2], 5); p.line(24, 33, 27, 36 + a, RED[3], 5); p.rect(15 + a, 40 - a, 8, 4, INK); p.rect(26, 37 + a, 8, 4, INK);
    p.disc(21, 26, 8, RED, 9, .1); p.rect(14, 29, 15, 3, INK); p.rect(21, 29, 4, 3, GOLD[4]); p.rect(14, 34, 15, 2, WHITE[5]);
    p.line(24, 21, 33, 15 + a, RED[4], 5); p.disc(35, 15 + a, 3, WHITE, 3, .1);
    p.disc(23, 13, 6, skin, 5.6, .1); p.disc(25, 17, 6, WHITE, 5, .15); p.disc(29, 13, 1.6, skin, 1.4, .3); p.rect(26, 11, 2, 2, INK);
    p.poly([[15, 10], [29, 9], [22, 0], [12, 2]], (x, y) => pick(RED, .85 - (x - 12) * .02, x, y, .5)); p.rect(15, 8, 15, 4, (i, j) => WHITE[5 - (j >> 1)]); p.disc(11, 4, 3, WHITE, 3, .15); p.outline(INK); return p.done();
}
function drawClimber(x, c, t) {
    const u = t % 13, im = fly('climb', climber, u < 6 && u % 1.0 < .5 ? 1 : 0), up = c.top - c.roof;
    for (let i = 0; i < 4; i++) { const q = (t * .22 + i / 4) % 1, r = 2 + q * 5 | 0; if (u > 5 && u < 10.5) break; x.globalAlpha = (1 - q) * .55; x.fillStyle = '#ffffff'; const X = Math.round(c.x + 2 + Math.sin(q * 5 + i) * 5 + q * 10), Y = Math.round(c.top - 4 - q * 44); x.fillRect(X - r, Y - r + 1, r * 2, r * 2 - 2); x.fillRect(X - r + 1, Y - r, r * 2 - 2, r * 2); } x.globalAlpha = 1;
    if (u < 6) { const s = Math.floor(u * 2) / 12; x.drawImage(im, c.x - 42, Math.round(c.roof - 40 + up * s)); }                           // ไต่ขึ้นทีละก้าว
    else if (u < 7) { const q = u - 6; x.drawImage(im, Math.round(c.x - 42 + q * 21), Math.round(c.top - 40 - Math.sin(q * Math.PI) * 8)); }  // ข้ามขอบปล่อง
    else if (u < 10) { const d = Math.round(Math.max(0, u - 7.6) / 2.4 * 42), h = 42 - d; if (h > 0) x.drawImage(im, 0, 0, 40, h, c.x - 21, c.top - 40 + d, 40, h); }
}

/* ---------- คนเดินเล่นหน้าปก: ชุดกันหนาว หันขวา เท้าอยู่ที่ y=60 กึ่งกลาง x=24 ---------- */
const NAVY = R('141c44 22306a 34509a 5078c4 88a8e4'), PINKC = R('6a1c44 a8386c dc6498 f294b8 ffc8dc'), MUST = R('6a3a0c a8681a dc9a2c f4c04e ffe08c'), TEAL = R('0c4048 166470 2a9094 58bcb4 9ce0d2'), PLUM = R('34184c 582c7c 8450ac b080d4 d8b4f0'), CREAM = R('9a8468 c4ac88 e4d0ac f6e8cc fffaea');
const SKINS = [R('c07850 e8a880 fccca4 ffe2c4'), R('9a5a34 c8854e e8ac74 f8cc98'), R('d08a68 f0b896 ffdcc0 fff0e0')], HAIRS = [R('120c14 281c24 443038 64484c'), R('3a1c10 643418 8e5026 b87440'), R('8a8a9c b4b4c4 dadae6 ffffff')];
const FOLK = [
    { coat: RED, trim: 1, hat: WHITE, scarf: GREEN, hair: 1, style: 'tails', skin: 0, skirt: 1 },
    { coat: NAVY, hat: RED, scarf: MUST, hair: 0, style: 'short', skin: 1, hold: 'balloon' },
    { coat: TEAL, hat: NAVY, scarf: RED, hair: 0, style: 'short', skin: 0 },
    { coat: PINKC, trim: 1, hat: CREAM, scarf: WHITE, hair: 0, style: 'long', skin: 2, skirt: 1 },
    { coat: PLUM, hat: MUST, scarf: CREAM, hair: 1, style: 'bun', skin: 0, skirt: 1 },
    { coat: MUST, hat: GREEN, scarf: RED, hair: 1, style: 'short', skin: 0, kid: 1 },
    { coat: GREEN, trim: 1, hat: RED, scarf: WHITE, hair: 0, style: 'tails', skin: 1, kid: 1 },
    { coat: BROWN.slice(1), hat: NAVY, scarf: TEAL, hair: 2, style: 'short', skin: 2, beard: 1, hold: 'cane' }
];
/* ท่า 0–3 ก้าวเดิน, 4–5 ยืนโบกมือ */
function folkSprite(id) {
    const f = id % 8, o = FOLK[id >> 3], p = new Pix(50, 64), wave = f > 3, s = wave ? 0 : [4, 0, -4, 0][f], up = wave ? 0 : f & 1, k = o.kid ? 1 : 0, bh = k ? 11 : 16, foot = 60, hip = foot - (k ? 6 : 9), neck = hip - bh - up, hy = neck - 8, hr = k ? 9 : 10, c = o.coat, hair = HAIRS[o.hair], pants = R('1c2040 2c3460 445088'), skin = SKINS[o.skin], cx = 24;
    const leg = (d, sh, lift) => { p.line(cx - 2 + (d > 0 ? 1 : -1), hip - 2, cx - 2 + d, foot - 5 - lift, pants[sh], 4); p.rect(cx - 3 + d, foot - 4 - lift, 7, 4, (i, j) => BROWN[j === 3 ? 0 : 2 + sh - (i > 4 ? 1 : 0)]); };
    if (o.style === 'long') p.poly([[cx - 11, hy - 2], [cx + 4, hy - 2], [cx + 2, neck + 11], [cx - 12, neck + 10]], (x, y) => pick(hair, .6 - (y - hy) * .02, x, y, .5));
    p.line(cx + 2, neck + 4, cx + 3 - s, neck + bh - 4, c[1], 4); p.disc(cx + 5 - s, neck + bh - 2, 2, o.scarf, 2, .05);          // แขนด้านหลัง
    leg(wave ? 3 : -s, 0, f === 1 ? 2 : 0); leg(wave ? -3 : s, 1, f === 3 ? 2 : 0);
    const w0 = k ? 6 : 7, w1 = (k ? 8 : 9) + (o.skirt ? 2 : 0); p.poly([[cx - w0, neck], [cx + w0, neck], [cx + w1, hip + 1], [cx - w1, hip + 1]], (x, y) => pick(c, .85 - (x - cx + w1) / (w1 * 2) * .5, x, y, .5));
    if (o.trim) p.rect(cx - w1, hip - 1, w1 * 2 + 1, 3, (i, j) => WHITE[5 - j]); else p.rect(cx - w1 + 1, hip - 5, w1 * 2 - 1, 2, INK);
    for (let j = neck + 6; j < hip - 6; j += 4) p.rect(cx + 3, j, 2, 2, GOLD[4]);
    if (wave) { const a = f === 4 ? 0 : 4; p.line(cx + 5, neck + 4, cx + 13 + a, neck - 6 + a / 2, c[3], 4); p.disc(cx + 15 + a, neck - 8 + a / 2, 2.6, o.scarf, 2.6, .1); }
    else { p.line(cx - 4, neck + 4, cx - 5 + s * 1.3, neck + bh - 4, c[3], 4); p.disc(cx - 3 + s * 1.3, neck + bh - 2, 2.4, o.scarf, 2.4, .1); }
    if (o.style === 'tails') for (const d of [-11, 9]) p.disc(cx + d, hy + 6, 3.2, hair, 5, .08);
    if (o.style === 'bun') p.disc(cx - 11, hy, 4, hair, 4, .1);
    p.disc(cx, hy, hr, skin, hr - 1, .16);
    for (let y = -hr; y < 3; y++) for (let x = -hr - 1; x <= hr; x++) if (x * x / ((hr + .8) ** 2) + y * y / (hr * hr) <= 1 && (y < -4 || x < -hr + 4 || (y < -2 && x < 2))) p.set(cx + x, hy + y, pick(hair, .75 - (x + hr) * .025, x + 99, y + 99, .5));
    if (o.beard) p.disc(cx + 3, hy + 7, 7, WHITE, 5, .12);
    const blink = 0; p.rect(cx + 1, hy - 1, 2, 4 - blink, INK); p.rect(cx + 7, hy - 1, 2, 4 - blink, INK); p.set(cx + 1, hy - 1, WHITE[5]); p.set(cx + 7, hy - 1, WHITE[5]);
    p.rect(cx - 2, hy + 3, 3, 2, hex('#ff9c94')); p.rect(cx + 8, hy + 3, 2, 2, hex('#ff9c94')); if (wave) p.rect(cx + 3, hy + 4, 4, 2, (i, j) => j ? hex('#d84858') : hex('#7a2030')); else p.rect(cx + 3, hy + 5, 3, 1, hex('#a03c40'));
    p.rect(cx - w0, neck - 1, w0 * 2, 4, (i, j) => o.scarf[(i >> 1) % 3 === 2 ? 1 : 3 - (j > 2 ? 1 : 0)]); p.line(cx - w0, neck + 2, cx - w0 - 5, neck + 5 + (f & 1) * 2, o.scarf[2], 3);
    for (let y = 0; y < 8; y++) { const hw = Math.round(Math.sqrt(1 - ((8 - y) / 8.6) ** 2) * (hr + .5)); for (let x = -hw; x <= hw; x++) p.set(cx + x, hy - hr - 2 + y, pick(o.hat, .85 - (x + hw) / (hw * 2 + 1) * .45, x + 99, y, .5)); }
    p.rect(cx - hr - 1, hy - 5, hr * 2 + 2, 3, (i, j) => (i % 3 === 2 ? WHITE[3] : WHITE[5 - (j > 1 ? 1 : 0)])); p.disc(cx, hy - hr - 4, 2.8, WHITE, 2.8, .15);
    if (o.hold === 'cane' && !wave) p.line(cx + 12, neck + bh - 4, cx + 13, foot - 1, BROWN[3], 2);
    p.outline(INK); return p.done();
}
/* X, Y = จุดที่เท้าแตะพื้น */
function drawFolk(x, i, X, Y, frame, dir, t) {
    const o = FOLK[i], c = fly('folk', folkSprite, i * 8 + frame); x.save(); x.translate(Math.round(X), Math.round(Y)); if (dir < 0) x.scale(-1, 1);
    if (o.hold === 'balloon') { const b = Math.round(Math.sin(t * 1.6) * 2), n = 24; x.fillStyle = '#5a6488'; for (let k = 0; k < n; k++) x.fillRect(-7 + Math.round(b * k / n) - (k >> 3), -20 - k, 1, 1); x.drawImage(sized('heart0', sprite('heart', 0), 2), -10 + b - 35, -54 - 35); }
    x.drawImage(c, -24, -60); x.restore();
}

/* ---------- รถไฟของเล่น หันขวา ล้อแตะรางที่ y=52 ช่อง: 0 หัวรถจักร 1 ตู้ของขวัญ 2 ตู้ต้นไม้ 3 ตู้เด็กนั่ง ---------- */
const CAR_W = 58, TRAIN_W = CAR_W * 4;
function trainCar(id) {
    const f = id & 1, n = id >> 1, p = new Pix(60, 56), wheel = (x, r) => { p.disc(x, 51 - r, r, R('1c1a34 34325a 54527e'), r, .1); p.disc(x, 51 - r, r * .45, GOLD, 3, .1); p.rect(f ? x - r + 2 : x - 1, f ? 50 - r : 53 - r * 2, f ? r * 2 - 3 : 2, f ? 2 : r * 2 - 3, GOLD[3]); };
    if (n === 0) {
        p.rect(4, 14, 19, 27, (i, j) => pick(RED, .8 - i * .015 - j * .008, i, j, .4)); p.rect(8, 18, 11, 10, (i, j) => i === 0 || j === 0 || i === 10 || j === 9 ? GOLD[2] : hex(j < 5 ? '#fff2b0' : '#ffd668'));
        p.rect(1, 10, 25, 5, (i, j) => j < 3 ? WHITE[5 - (j >> 1)] : GREEN[2]);
        p.rect(23, 23, 27, 18, (i, j) => pick(GREEN, .95 - j * .045, i, j, .4)); for (const x of [29, 41]) p.rect(x, 23, 2, 18, (i, j) => GOLD[4 - (j >> 3)]); p.disc(50, 32, 6, R('1c1a34 34325a 54527e'), 8, .1);
        p.rect(39, 11, 6, 12, (i) => R('1c1a34 34325a 54527e')[2 - (i >> 1)]); p.rect(37, 8, 10, 4, (i, j) => GOLD[4 - (j >> 1)]); p.disc(31, 22, 3.4, GOLD, 3.4, .15); p.rect(2, 41, 52, 3, INK);
        p.disc(54, 31, 2.6, R('ffd668 ffec9c fffbe0'), 2.6, .3); p.poly([[50, 44], [55, 44], [59, 51], [50, 51]], (x, y) => RED[y < 47 ? 3 : 2]); wheel(12, 6); wheel(27, 5); wheel(40, 5);
    } else {
        const c = [0, GREEN, RED, COL[3]][n];
        if (n === 1) { giftBox(p, 8, 16, 15, 18, RED, GOLD); bow(p, 15, 14, 4.4, GOLD); giftBox(p, 26, 21, 20, 13, COL[3], WHITE); bow(p, 36, 19, 4.4, WHITE); }
        if (n === 2) { pine(p, 27, 31, 28, R('0f3d3c 175950 2a7a66 55a386'), true, rng(5)); p.disc(27, 4, 2.4, GOLD, 2.4, .1); for (const [x, y, k] of [[24, 14, 0], [30, 19, 1], [23, 25, 1], [32, 28, 0]]) p.disc(x, y, 1.6, k ? GOLD : RED, 1.6, .1); }
        p.rect(3, 31, 48, 12, (i, j) => pick(c, .85 - j * .05, i, j, .4)); p.rect(2, 29, 50, 3, (i, j) => GOLD[4 - (j >> 1)]); flakeShape(p, 27, 37, 3, WHITE); p.rect(51, 41, 8, 2, INK); wheel(13, 5); wheel(41, 5);
    }
    p.outline(INK); return p.done();
}
function drawRails(x, W, y) { x.fillStyle = 'rgba(92,84,128,.5)'; for (let i = 2; i < W; i += 9) x.fillRect(i, y, 4, 2); x.fillStyle = 'rgba(74,72,120,.8)'; x.fillRect(0, y - 1, W, 1); }
/* X = ท้ายขบวน, Y = ราง */
function drawTrain(x, X, Y, t) {
    const f = Math.floor(t * 5) & 1; X = Math.round(X); treeShadow(x, X + TRAIN_W / 2, Y + 2, TRAIN_W / 2);
    for (const [n, k] of [[3, 0], [2, 1], [1, 2], [0, 3]]) { const bob = Math.round(Math.max(0, Math.sin(t * 7 + k * 1.6))), a = X + k * CAR_W; if (n === 3) { drawFolk(x, 6, a + 16, Y - 6 - bob, 4 + (Math.floor(t * 4) & 1), 1, t); drawFolk(x, 5, a + 38, Y - 6 - bob, 4 + (Math.floor(t * 4 + 1) & 1), 1, t); } x.drawImage(fly('car', trainCar, n * 2 + f), a, Y - 52 - bob); }
    x.fillStyle = '#ffffff'; for (let i = 0; i < 6; i++) { const q = (t * .45 + i / 6) % 1, r = 2 + q * 6 | 0, a = Math.round(X + CAR_W * 3 + 42 - q * 46), b = Math.round(Y - 48 - q * 24 + Math.sin(q * 6 + i) * 2); x.globalAlpha = (1 - q) * .8; x.fillRect(a - r, b - r + 1, r * 2, r * 2 - 2); x.fillRect(a - r + 1, b - r, r * 2 - 2, r * 2); } x.globalAlpha = 1;
}

/* กล่องของขวัญที่ซานต้าโปรย: มีร่มตอนลอย ไม่มีร่มตอนถึงพื้น — จุดอ้างอิงคือกลางก้นกล่อง */
function dropSprite(k) {
    const p = new Pix(52, 72), c = [RED, COL[3], GREEN, COL[4]][k >> 1], rib = (k >> 1) % 2 ? WHITE : GOLD;
    if (k & 1) {
        for (const x of [5, 18, 33, 46]) p.line(x, 20, 26, 45, WHITE[2]);
        for (let y = 0; y < 20; y++) { const hw = Math.sqrt(1 - ((20 - y) / 20) ** 2) * 23; for (let x = Math.ceil(-hw); x <= hw; x++) { const s = Math.floor((x / (hw + .1) + 1) * 2.5); if (y < 17 || Math.abs((x / (hw + .1) + 1) * 2.5 - s - .5) > .22) p.set(26 + x, y + 1, pick(s % 2 ? WHITE : c, .9 - (x + 23) / 46 * .4 - y * .008, x + 26, y, .5)); } }
    }
    giftBox(p, 16, 49, 20, 19, c, rib); bow(p, 26, 47, 5, rib); p.outline(INK); return p.done();
}
function drawDrop(x, X, Y, color, chute, tilt) { x.drawImage(fly('drop', dropSprite, color * 2 + (chute ? 1 : 0)), Math.round(X - 26 + tilt), Math.round(Y - 69)); }

/* ลบขอบบนของพื้นแบบจุดสาน ให้กลืนกับภาพข้างหลัง */
function fadeTop(c, y0, n) { const x = c.getContext('2d'), im = x.getImageData(0, y0, c.width, n), d = new Uint32Array(im.data.buffer); for (let y = 0; y < n; y++) for (let i = 0; i < c.width; i++) if (y / n < bay(i, y)) d[y * c.width + i] = 0; x.putImageData(im, 0, y0); return c; }
function scene(i, W, H, hz) { return i === 3 ? outdoors(W, H, hz, { day: true, village: true, pines: true, gap: 190 }) : i === 2 ? room(W, H, hz) : outdoors(W, H, hz, i === 1 ? { aurora: true, pines: true, gap: 96 } : { village: true, pines: true, gap: 190 }); }
function drawFire(x, f, t) {
    const cs = ['#c8381a', '#f07a20', '#ffc040', '#fff2b0'];
    cs.forEach((c, k) => { x.fillStyle = c; for (let i = -14 + k * 3; i <= 14 - k * 3; i++) { const h = (22 - k * 5) * (1 - Math.pow(Math.abs(i) / (15 - k * 3), 2)) * (.62 + .38 * Math.sin(i * .9 + t * 9 + k) * Math.sin(i * .37 - t * 6)); if (h > 0) x.fillRect(f.x + i, Math.round(f.y - h), 1, Math.ceil(h)); } });
}

/* ---------- หน้าต้อนรับ: ซานต้านั่งเลื่อนและเมฆ ---------- */
const flyCache = {};
function flyDeer(f) {
    const p = new Pix(50, 44), b = BROWN.slice(1), leg = (x0, y0, x1, y1, c) => { p.line(x0, y0, x1, y1, b[c], 3); p.rect(x1, y1 + 1, 3, 2, BROWN[0]); };
    if (f) { leg(28, 28, 32, 33, 0); leg(12, 27, 14, 33, 0); } else { leg(28, 27, 38, 30, 0); leg(12, 26, 4, 30, 0); }
    p.disc(9, 20, 2.6, WHITE, 2.2, .1); p.disc(20, 24, 11.5, b, 6.8, .06); p.poly([[24, 24], [31, 10], [38, 13], [33, 29]], (x, y) => pick(b, .75 - (x - 24) * .02, x, y, .5));
    if (f) { leg(25, 29, 26, 35, 1); leg(15, 29, 19, 34, 1); } else { leg(25, 29, 35, 34, 1); leg(15, 29, 6, 35, 1); }
    for (const [a, c, d, e] of [[34, 8, 31, 1], [33, 5, 28, 3], [36, 8, 38, 1], [37, 5, 42, 3]]) p.line(a, c, d, e, GOLD[1], 2);
    p.disc(37, 12, 5.6, b, 4.8, .1); p.disc(42, 14, 3.4, R('a86a38 cc9254 ecc48c f8dcb0'), 2.8, .1); p.disc(31, 9, 2.8, b, 1.6, .1); p.disc(45, 12.5, 2, RED, 2, .25);
    p.rect(38, 10, 2, 3, INK); p.set(38, 10, WHITE[5]); p.disc(37, 15, 1.3, COL[5]);
    p.line(28, 17, 34, 23, RED[3], 3); p.disc(33, 25, 2, GOLD, 2, .1); p.rect(18, 17, 3, 14, (i, j) => RED[4 - (i > 1) - (j > 9)]); p.outline(INK); return p.done();
}
function flySleigh(f) {
    const c = document.createElement('canvas'); c.width = 88; c.height = 70; const x = c.getContext('2d'), a = new Pix(88, 70), b = new Pix(88, 70);
    giftBox(a, 8, 21, 14, 18, COL[3], WHITE); bow(a, 15, 19, 4.4, WHITE); giftBox(a, 21, 14, 13, 24, GREEN, GOLD); bow(a, 27, 12, 4.4, GOLD); a.disc(8, 38, 5, COL[5]);
    a.disc(49, 40, 12, RED, 13, .1); a.rect(47, 28, 4, 22, (i, j) => WHITE[5 - (i > 2)]);
    const [hx, hy] = f ? [70, 19] : [67, 14]; a.line(58, 33, hx - 2, hy + 4, RED[3], 5); a.line(58, 33, hx - 2, hy + 4, RED[4], 2); a.disc(hx, hy + 3, 3.2, WHITE, 2.6, .1); a.disc(hx + 1, hy - 1, 3, GREEN, 3, .1); a.outline(INK);
    b.poly([[2, 30], [8, 28], [13, 40], [58, 40], [68, 35], [75, 27], [80, 29], [77, 43], [66, 54], [14, 54], [5, 46]], (x, y) => pick(RED, .9 - (y - 28) * .022 - x * .003, x, y, .5));
    b.line(3, 29, 8, 28, GOLD[4], 2); b.line(9, 29, 14, 40, GOLD[4], 2); b.line(14, 40, 58, 40, GOLD[4], 2); b.line(58, 40, 68, 35, GOLD[4], 2); b.line(68, 35, 75, 27, GOLD[4], 2); b.disc(79, 28, 2.4, GOLD, 2.4, .1);
    flakeShape(b, 24, 47, 4, WHITE); flakeShape(b, 40, 47, 4, WHITE); flakeShape(b, 56, 47, 4, WHITE);
    for (const u of [20, 40, 60]) b.rect(u, 55, 3, 6, GOLD[2]); b.line(6, 61, 72, 61, GOLD[4], 3); b.line(72, 61, 81, 54, GOLD[4], 3); b.line(81, 54, 80, 48, GOLD[3], 2); b.outline(INK);
    x.drawImage(a.done(), 0, 0); x.drawImage(sized('santa0', sprite('santa', 0), 3), 50 - 42, 24 - 42); x.drawImage(b.done(), 0, 0); return c;
}
const fly = (k, fn, f) => flyCache[k + f] || (flyCache[k + f] = fn(f));
const SLEIGH_W = 208;
/* X, Y = มุมซ้ายบนของตัวเลื่อน กวางสามตัวอยู่ข้างหน้า */
function drawSleigh(x, X, Y, t) {
    const at = i => [X + 84 + i * 40, Y + 12 - i * 3 + Math.round(Math.sin(t * 4 + i) * 2.4)], sy = Y + Math.round(Math.sin(t * 4 - 1) * 1.6); let px = X + 66, py = sy + 34;
    x.fillStyle = '#8f5212'; for (let i = 0; i < 3; i++) { const [a, b] = at(i), n = a + 20 - px; for (let k = 0; k <= n; k++) x.fillRect(px + k, Math.round(py + (b + 20 - py) * k / n + Math.sin(k / n * Math.PI) * 3), 1, 2); px = a + 20; py = b + 20; }
    for (let i = 2; i >= 0; i--) { const [a, b] = at(i); x.drawImage(fly('deer', flyDeer, (Math.floor(t * 4.5 + i * .5) & 1)), a, b); }
    x.drawImage(fly('sleigh', flySleigh, Math.floor(t * 3) & 1), X, sy);
}
function cloud(i) {
    return fly('cloud', () => {
        const p = new Pix(120, 48), r = R('b4d4f2 cfe4f8 e6f2fd ffffff ffffff'), rnd = rng(60 + i * 7), n = 4 + i % 3;
        for (let k = 0; k < n; k++) { const u = (k + .5) / n, s = 8 + Math.sin(u * Math.PI) * 11 + rnd() * 3; p.disc(14 + u * 92, 38 - s * .75, s, r, s * .8, .12); }
        p.rect(10, 34, 100, 6, (a, j, x, y) => (a < j * 2 || a > 99 - j * 2) ? 0 : pick(r, .5 - j * .08, x, y)); return p.done();
    }, i);
}

/* กล่องของขวัญใหญ่ในหน้าผู้รับ แยกฝากับตัวกล่องเพื่อเปิดได้ */
let big;
function bigGift() {
    if (big) return big;
    const body = new Pix(100, 80), lid = new Pix(120, 60);
    body.rect(8, 6, 84, 66, (i, j, x, y) => i > 34 && i < 49 ? pick(GOLD, .8 - (i - 34) * .035 - (j < 6 ? .35 : 0), x, y, .5) : (flk(i, j) ? RED[4] : pick(RED, .6 - i / 84 * .3 - (j < 6 ? .3 : 0) - j * .001, x, y, .6)));
    function flk(i, j) { const a = (i + (j / 16 & 1) * 8) % 16 - 8, b = j % 16 - 8; return (a === 0 && Math.abs(b) < 4) || (b === 0 && Math.abs(a) < 4) || (Math.abs(a) === Math.abs(b) && Math.abs(a) < 3); }
    body.outline(INK);
    lid.rect(13, 38, 94, 17, (i, j, x, y) => i > 39 && i < 54 ? pick(GOLD, .95 - (i - 39) * .035, x, y, .5) : pick(RED, (j < 2 ? .95 : .74) - i / 94 * .3 - (j > 14 ? .2 : 0), x, y, .6));
    bow(lid, 60, 24, 19, GOLD); lid.rect(56, 32, 9, 7, GOLD[2]); lid.outline(INK);
    return big = { body: body.done(), lid: lid.done() };
}
return { TW, TH, BX, BY, SW, LEAFSW, LIGHTS, KINDS, GROUND, TOPS, DEFCOL, SIZES, SHAPES, far, framed, putItem, drawItem, Pix, COL, drawString, fitString, sprite, topper, renderTree, bareTree, scene, outdoors, village, field, drawClimber, drawDrop, drawFolk, drawRails, drawTrain, TRAIN_W, fadeTop, drawLights, treeShadow, drawFire, bigGift, drawSleigh, SLEIGH_W, cloud, rng };
})();
