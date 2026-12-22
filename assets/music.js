/* เพลงคริสต์มาส: บรรเลงสดด้วย Web Audio จากโน้ตด้านล่าง ไม่มีไฟล์เสียง
   ทำนองทั้งหมดเป็นเพลงเก่าที่หมดลิขสิทธิ์แล้ว
   โน้ต: ชื่อ+ช่วงเสียง[:จำนวนจังหวะ]  r = เงียบ  | = ขึ้นห้องใหม่   คอร์ด: ชื่อ[:จำนวนจังหวะ] */
window.XmasMusic = (function () {
'use strict';
const twice = s => s + ' | ' + s;
const J1 = 'e5 e5 e5:2 | e5 e5 e5:2 | e5 g5 c5:1.5 d5:.5 | e5:4 | f5 f5 f5:1.5 f5:.5 | f5 e5 e5 e5:.5 e5:.5';
const T1 = 'c5:.75 c5:.25 c5:1.5 d5:.5 | e5:.75 e5:.25 e5:1.5 e5:.5 | d5:.5 e5:.5 f5 b4', TC = 'C | C | G7 | G7:1 C:2';
const D1 = 'g5:1.5 f5:.5 e5 d5 | c5 d5 e5 c5 | d5:.5 e5:.5 f5:.5 d5:.5 e5:1.5 d5:.5 | c5 b4 c5:2';
const N1 = 'c4:1.5 d4:.5 e4:.5 f4:.5 | g4:2 a4:.5 b4:.5 | c5 b4 a4 | g4:2 a4:.5 b4:.5 | c5 b4 a4 | g4 a4 b4 | c5 g4 f4 | e4:2 e4:.5 d4:.5';
const NC = 'C | C | F | C | F | C:1 F:1 G7:1 | C:2 F:1 | C';
const G1 = 'g5:2 a5:.5 g5:.5 f5:.5 e5:.5 | f5:2 g5:.5 f5:.5 e5:.5 d5:.5 | e5:2 f5:.5 e5:.5 d5:.5 c5:.5 | d5:1.5 g4:.5 g4:2 | c5 d5 e5 f5 | e5:2 d5:2';
const S1 = 'e5 e5 e5 e5 | d5 d5 d5:2 | c5 c5 c5 c5 | e5:4 | a4 a4 a4 a4 | g4 g4 c5:2 | d5 c5 d5 e5';
const B1 = 'c5 b4:.5 c5:.5 a4', B2 = 'e5 d5:.5 e5:.5 c5', four = s => twice(twice(s));
/* ชื่อ, กลุ่ม, จังหวะต่อห้อง, ความเร็ว, โน้ตนำก่อนห้องแรก, ทำนอง, คอร์ด, มีกระดิ่ง */
const SONGS = [
    ['Jingle Bells', 0, 4, 184, '', 'g4 e5 d5 c5 | g4:3 g4:.5 g4:.5 | g4 e5 d5 c5 | a4:4 | a4 f5 e5 d5 | b4:4 | g5 g5 f5 d5 | e5:4 | g4 e5 d5 c5 | g4:4 | g4 e5 d5 c5 | a4:3 a4 | a4 f5 e5 d5 | g5 g5 g5 g5 | a5 g5 f5 d5 | c5:2 g5:2 | ' + J1 + ' | e5 d5 d5 e5 | d5:2 g5:2 | ' + J1 + ' | g5 g5 f5 d5 | c5:4',
        'C | C | C | F | F | G7 | G7 | C | C | C | C | F | F | G7 | G7 | C | C | C | C | C | F | C | D7 | G7 | C | C | C | C | F | C | G7 | C', 1],
    ['We Wish You a Merry Christmas', 0, 3, 168, 'g4', 'c5 c5:.5 d5:.5 c5:.5 b4:.5 | a4 a4 a4 | d5 d5:.5 e5:.5 d5:.5 c5:.5 | b4 g4 g4 | e5 e5:.5 f5:.5 e5:.5 d5:.5 | c5 a4 g4:.5 g4:.5 | a4 d5 b4 | c5:2 g4 | c5 c5 c5 | b4:2 b4 | c5 b4 a4 | g4:2 d5 | e5 d5 c5 | g5 g4 g4:.5 g4:.5 | a4 d5 b4 | c5:3',
        'C | F | D7 | G | E7 | Am | F:1 G7:2 | C | C | G | D7 | G | C | G | F:1 G7:2 | C', 1],
    ['Deck the Halls', 0, 4, 168, '', twice(D1) + ' | d5:1.5 e5:.5 f5 d5 | e5:1.5 f5:.5 g5 d5 | e5:.5 f#5:.5 g5 a5:.5 b5:.5 c6 | b5 a5 g5:2 | g5:1.5 f5:.5 e5 d5 | c5 d5 e5 c5 | a5:.5 a5:.5 a5:.5 a5:.5 g5:1.5 f5:.5 | e5 d5 c5:2',
        twice('C | C | G7:2 C:2 | C:1 G7:1 C:2') + ' | G7 | C | C | G:1 D7:1 G:2 | C | C | F:2 C:2 | C:1 G7:1 C:2', 1],
    ['Joy to the World', 0, 4, 176, '', 'c6:2 b5:1.5 a5:.5 | g5:3 f5 | e5:2 d5:2 | c5:3 g5 | a5:3 a5 | b5:3 b5 | c6:3 c6 | c6 b5 a5 g5 | g5:1.5 f5:.5 e5 c6 | c6 b5 a5 g5 | g5:1.5 f5:.5 e5 e5 | e5 e5 e5 e5:.5 f5:.5 | g5:3 f5:.5 e5:.5 | d5 d5 d5 d5:.5 e5:.5 | f5:3 e5:.5 d5:.5 | c5 c6:2 a5 | g5:1.5 f5:.5 e5 f5 | e5:2 d5:2 | c5:4',
        'C:2 G7:2 | C:3 F:1 | C:2 G7:2 | C | F | G7 | C | C | C | C | C | C | C | G7 | G7 | C:3 F:1 | C:3 F:1 | C:2 G7:2 | C', 1],
    ['Jolly Old Saint Nicholas', 0, 4, 160, '', S1 + ' | d5:4 | ' + S1 + ' | c5:4', 'C | G | Am | Em | F | C | D7 | G7 | C | G | Am | Em | F | C | G7 | C', 1],
    ['Good King Wenceslas', 0, 4, 160, '', twice('c5 c5 c5 d5 | c5 c5 g4:2 | a4 g4 a4 b4 | c5:2 c5:2') + ' | g5 f5 e5 d5 | e5 d5 c5:2 | a4 g4 a4 b4 | c5:2 c5:2 | g4 g4 a4 b4 | c5 c5 d5:2 | g5 f5 e5 d5 | c5:2 f5:2 | c5:4',
        twice('C | C | F:2 G7:2 | C') + ' | C:2 G7:2 | C | F:2 G7:2 | C | C:2 G7:2 | C:2 G7:2 | C:2 G7:2 | C:2 F:2 | C', 1],
    ['God Rest Ye Merry, Gentlemen', 0, 4, 152, 'e4', 'e4 b4 b4 a4 | g4 f#4 e4 d4 | e4 f#4 g4 a4 | b4:3 e4 | e4 b4 b4 a4 | g4 f#4 e4 d4 | e4 f#4 g4 a4 | b4:3 b4 | c5 a4 b4 c5 | d5 e5 b4 a4 | g4 e4 f#4 g4 | a4:2 g4 a4 | b4:2 c5 b4 | b4 a4 g4 f#4 | e4:2 g4:.5 f#4:.5 e4 | a4:2 g4 a4 | b4 c5 d5 e5 | b4 a4 g4 f#4 | e4:4',
        twice('Em | Em | Em | B7') + ' | Am | G | Em | D | G | Em:2 B7:2 | Em | D | G | Em:2 B7:2 | Em', 0],
    ['Angels We Have Heard on High', 0, 4, 152, '', twice('e5 e5 e5 g5 | g5:1.5 f5:.5 e5:2 | e5 d5 e5 g5 | e5:1.5 d5:.5 c5:2') + ' | ' + twice(G1) + ' | c5:4',
        twice('C | G7:2 C:2 | C | C:1 G7:1 C:2') + ' | ' + twice('C | Dm | C | G | C | C:2 G7:2') + ' | C', 0],
    ['Hark! The Herald Angels Sing', 0, 4, 144, '', 'g4 c5 c5:1.5 b4:.5 | c5 e5 e5 d5 | g5 g5 g5:1.5 f5:.5 | e5 d5 e5:2 | g4 c5 c5:1.5 b4:.5 | c5 e5 e5 d5 | g5 d5 d5:1.5 b4:.5 | b4 a4 g4:2 | ' + twice('g5 g5 g5 c5 | f5 e5 e5 d5') + ' | a5 a5 a5 g5 | f5 e5 f5:2 | d5 e5:.5 f5:.5 g5:1.5 c5:.5 | c5 d5 e5:2 | a5:1.5 a5:.5 a5 g5 | f5 e5 f5:2 | d5 e5:.5 f5:.5 g5:1.5 c5:.5 | c5 d5 c5:2',
        'C | C:3 G7:1 | C | G7:2 C:2 | C | C:3 G:1 | G | D7:2 G:2 | ' + twice('C | C:3 G7:1') + ' | F | Dm | G7:2 C:2 | C:1 G7:1 C:2 | F | Dm | G7:2 C:2 | C:1 G7:1 C:2', 0],
    ['Silent Night', 1, 3, 96, '', twice('g4:1.5 a4:.5 g4 | e4:3') + ' | d5:2 d5 | b4:3 | c5:2 c5 | g4:3 | ' + twice('a4:2 a4 | c5:1.5 b4:.5 a4 | g4:1.5 a4:.5 g4 | e4:3') + ' | d5:2 d5 | f5:1.5 d5:.5 b4 | c5:3 | e5:3 | c5 g4 e4 | g4:1.5 f4:.5 d4 | c4:3 | r:3',
        'C | C | C | C | G7 | G7 | C | C | F | F | C | C | F | F | C | C | G7 | G7 | C | C | C | G7 | C | C', 0],
    ['O Christmas Tree', 1, 3, 104, 'g4', T1 + ' | d5 c5 g4 | ' + T1 + ' | d5 c5 r:.5 g5:.5 | g5:.5 e5:.5 a5:1.5 g5:.5 | g5:.5 f5:.5 f5:1.5 f5:.5 | f5:.5 d5:.5 g5:1.5 f5:.5 | f5:.5 e5:.5 e5 g4 | ' + T1 + ' | d5 c5:2',
        twice(TC) + ' | C:1 F:2 | Dm | G7 | C | ' + TC, 0],
    ['The First Noel', 1, 3, 112, 'e4:.5 d4:.5', twice(N1) + ' | c4:1.5 d4:.5 e4:.5 f4:.5 | g4:2 c5:.5 b4:.5 | a4:2 a4 | g4:3 | c5 b4 a4 | g4 a4 b4 | c5 g4 f4 | e4:3', twice(NC) + ' | C | C | F | C | F | C:1 F:1 G7:1 | C:2 F:1 | C', 0],
    ['O Come, All Ye Faithful', 1, 4, 116, 'c5', 'c5:2 g4 c5 | d5:2 g4:2 | e5 d5 e5 f5 | e5:2 d5 c5 | c5:2 b4 a4 | b4 c5 d5 e5 | b4:2 a4:1.5 g4:.5 | g4:4 | g5:2 f5 e5 | f5:2 e5:2 | d5 e5 c5 d5 | b4:1.5 a4:.5 g4 c5 | c5 b4 c5 d5 | c5:2 g4 e5 | e5 d5 e5 f5 | e5:2 d5 e5 | f5 e5 d5 c5 | b4:2 c5 f5 | e5:2 d5:1.5 c5:.5 | c5:4',
        'C | G | C:3 F:1 | C:2 G:2 | Am | G | G:2 D7:2 | G | C | F:2 C:2 | G7 | G | C:1 G7:3 | C | C:3 F:1 | C:2 G7:2 | F:2 G7:2 | G7:2 F:2 | C:2 G7:2 | C', 0],
    ['Away in a Manger', 1, 3, 108, 'g5', 'g5:1.5 f5:.5 e5 | e5:1.5 d5:.5 c5 | c5 b4 a4 | g4:2 g4 | g4:1.5 a4:.5 g4 | g4 d5 b4 | a4 g4 c5 | e5:2 g5 | g5:1.5 f5:.5 e5 | e5:1.5 d5:.5 c5 | c5 b4 a4 | g4:2 g4 | f5:1.5 e5:.5 d5 | e5 d5 c5 | d5 a4 b4 | c5:3',
        'C | C | F | C | G7 | G7 | F:1 C:2 | C | C | C | F | C | G7 | C | Dm:2 G7:1 | C', 0],
    ['What Child Is This', 1, 3, 126, 'a4', 'c5:2 d5 | e5:1.5 f5:.5 e5 | d5:2 b4 | g4:1.5 a4:.5 b4 | c5:2 a4 | a4:1.5 g#4:.5 a4 | b4:2 g#4 | e4:2 a4 | c5:2 d5 | e5:1.5 f5:.5 e5 | d5:2 b4 | g4:1.5 a4:.5 b4 | c5:1.5 b4:.5 a4 | g#4:1.5 f#4:.5 g#4 | a4:3 | a4:3 | g5:3 | g5:1.5 f5:.5 e5 | d5:2 b4 | g4:1.5 a4:.5 b4 | c5:2 a4 | a4:1.5 g#4:.5 a4 | b4:2 g#4 | e4:3 | g5:3 | g5:1.5 f5:.5 e5 | d5:2 b4 | g4:1.5 a4:.5 b4 | c5:1.5 b4:.5 a4 | g#4:1.5 f#4:.5 g#4 | a4:3 | a4:3',
        'Am | Am | G | G | Am | Am | E7 | E7 | Am | Am | G | G | Am | E7 | Am | Am | C | C | G | G | Am | Am | E7 | E7 | C | C | G | G | Am | E7 | Am | Am', 0],
    ['Carol of the Bells', 1, 3, 168, '', [four(B1), four(B1), four(B2), four(B1), four(B2), four(B1)].join(' | '), four('Am | Am | F | Am') + ' | ' + twice('Am | Am | F | Am'), 0],
    ['Auld Lang Syne', 1, 4, 116, 'g4', twice('c5:1.5 c5:.5 c5 e5 | d5:1.5 c5:.5 d5 e5 | c5:1.5 c5:.5 e5 g5 | a5:3 a5 | g5:1.5 e5:.5 e5 c5 | d5:1.5 c5:.5 d5 e5 | c5:1.5 a4:.5 a4 g4 | c5:3 a5').replace('a5 | c5:1.5 c5:.5 c5 e5 | d5:1.5 c5:.5 d5 e5 | c5:1.5 c5:.5 e5 g5', 'a5 | g5:1.5 e5:.5 e5 c5 | d5:1.5 c5:.5 d5 a5 | g5:1.5 e5:.5 e5 g5').replace(/c5:3 a5$/, 'c5:4'),
        twice('C | G7 | C | F | C | G7 | F:2 G7:2 | C'), 0],
];
const GROUPS = ['สนุกสดใส', 'ซึ้งนุ่มนวล'], SOUNDS = ['กล่องดนตรี', 'ระฆัง', 'เปียโน', '8 บิต'];

/* ---------- อ่านโน้ต ---------- */
const PC = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }, QUAL = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10] };
const midi = n => PC[n[0]] + (n[1] === '#' ? 1 : 0) + 12 * (+n.slice(-1) + 1);
const bars = s => s.split('|').map(b => b.trim().split(/\s+/).filter(Boolean).map(t => t.split(':')));
/* คืนรายการเสียง [จังหวะที่, โน้ต midi, ความยาว, ความดัง, ส่วน] ส่วน: 0 ทำนอง 1 เบส 2 คอร์ด 3 กระดิ่ง */
function parse(i) {
    const [, , per, bpm, lead, mel, cho, jing] = SONGS[i], ev = []; let t = 0;
    const put = b => b.forEach(([n, d]) => { d = +(d || 1); if (n !== 'r') ev.push([t, midi(n), d, 1, 0]); t += d; });
    if (lead) put(bars(lead)[0]); const start = t; bars(mel).forEach(put); const end = t; t = start;
    bars(cho).forEach(b => b.forEach(([n, d]) => {
        d = +(d || per); const m = /^([A-G]#?)(m|7)?$/.exec(n), root = midi(m[1].toLowerCase() + '3'), q = QUAL[m[2] || ''];
        ev.push([t, root > 55 ? root - 24 : root - 12, d, .75, 1]);
        for (let k = 1; k < d * 2; k++) ev.push([t + k / 2, root + q[[1, 2, q.length - 1, 1, 2, 1, 2][k % 7]], .5, k % 2 ? .28 : .4, 2]);
        if (jing) for (let k = 0; k < d; k++) ev.push([t + k, 0, .2, .5, 3]);
        t += d;
    }));
    return { ev: ev.sort((a, b) => a[0] - b[0]), len: Math.max(end, t), end, chordEnd: t, beat: 60 / bpm };
}

/* ---------- เสียงเครื่องดนตรี: [คลื่น, เท่าของความถี่, ความดัง, เวลาจางหาย] ---------- */
const TONE = [[['sine', 1, .5, 1.5], ['sine', 4, .13, .45], ['sine', 9.2, .03, .12]], [['sine', 1, .4, 2.6], ['sine', 2.76, .16, 1.5], ['sine', 5.4, .07, .7]], [['triangle', 1, .5, 1.3], ['sine', 2, .16, .8], ['sine', 3, .06, .5]], [['square', 1, .34, .5]]];
let noise = null;
function hit(ac, out, sound, at, [, m, len, vol, part], beat) {
    const g = ac.createGain(); g.connect(out);
    if (part === 3) {
        if (!noise || noise.sampleRate !== ac.sampleRate) { noise = ac.createBuffer(1, ac.sampleRate * .12 | 0, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
        const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = noise; f.type = 'highpass'; f.frequency.value = 7000; s.connect(f).connect(g); g.gain.setValueAtTime(.07 * vol, at); g.gain.exponentialRampToValueAtTime(.0005, at + .1); s.start(at); return;
    }
    const low = part === 1, tone = low && sound !== 3 ? TONE[2] : TONE[sound], hz = 440 * 2 ** ((m + (sound === 0 && !low ? 12 : 0) - 69) / 12); g.gain.value = vol * (part ? .5 : .62);
    for (const [type, mul, v, dec] of tone) {
        if (hz * mul > 15000) continue; const o = ac.createOscillator(), e = ac.createGain(), d = sound === 3 ? Math.min(len * beat * .9, 1.2) : Math.max(dec, Math.min(len * beat, 2.5));
        o.type = type; o.frequency.value = hz * mul; e.gain.setValueAtTime(0, at); e.gain.linearRampToValueAtTime(v, at + .006); e.gain.exponentialRampToValueAtTime(sound === 3 ? v * .4 : .0008, at + d); e.gain.linearRampToValueAtTime(0, at + d + .03);
        o.connect(e).connect(g); o.start(at); o.stop(at + d + .05);
    }
}

/* ---------- เล่น ---------- */
let ac = null, vol = null, bus = null, timer = 0, song = 0, sound = 0, volume = .7, on = false, cur = null, idx = 0, t0 = 0, round = 0;
const api = { SONGS, GROUPS, SOUNDS, parse, hit, onchange: null, get state() { return { song, sound, volume, on }; } };
const tell = () => api.onchange && api.onchange();
function tick() {   // วางเสียงล่วงหน้า 1.8 วินาที เพราะเบราว์เซอร์ปลุกแท็บที่ไม่ได้ดูอยู่แค่วินาทีละครั้ง
    if (!on) return; const till = ac.currentTime + 1.8;
    for (;;) {
        if (idx >= cur.ev.length) { const next = t0 + cur.len * cur.beat; if (next > till) return; round++; if (round > 1) { round = 0; song = (song + 1) % SONGS.length; cur = parse(song); tell(); t0 = next + 1.2; } else t0 = next; idx = 0; }
        const e = cur.ev[idx], at = t0 + e[0] * cur.beat; if (at > till) return; if (at > ac.currentTime - .05) hit(ac, bus, sound, Math.max(at, ac.currentTime), e, cur.beat); idx++;
    }
}
function cutBus() { if (!bus) return; const b = bus; b.gain.setTargetAtTime(0, ac.currentTime, .04); setTimeout(() => b.disconnect(), 400); bus = null; }
const open = () => {
    if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); vol = ac.createGain(); const lim = ac.createDynamicsCompressor(); lim.threshold.value = -14; vol.connect(lim).connect(ac.destination); }
};
api.play = i => {
    open(); ac.resume(); vol.gain.value = volume; cutBus(); bus = ac.createGain(); bus.connect(vol); song = i; cur = parse(i); idx = 0; round = 0; t0 = ac.currentTime + .12; on = true; clearInterval(timer); timer = setInterval(tick, 200); tick(); tell();
};
api.stop = () => { on = false; clearInterval(timer); cutBus(); tell(); };
/* เปลี่ยนเครื่องดนตรีระหว่างเล่น: ตัดเสียงที่วางล่วงหน้าไว้ แล้วเล่นต่อจากจุดเดิม */
api.setSound = i => { sound = i; if (on) { cutBus(); bus = ac.createGain(); bus.connect(vol); const pos = (ac.currentTime + .05 - t0) / cur.beat; if (pos >= 0) idx = cur.ev.findIndex(e => e[0] >= pos); if (idx < 0) idx = cur.ev.length; if (pos < 0) idx = 0; tick(); } tell(); };
api.setVolume = v => { volume = v; if (vol) vol.gain.setTargetAtTime(v, ac.currentTime, .03); };
/* เริ่มเองตอนเข้าเว็บ: เบราว์เซอร์ส่วนใหญ่ห้ามเสียงดังก่อนผู้ใช้แตะหน้าเว็บ จึงรอการแตะหรือกดปุ่มครั้งแรก */
api.auto = () => {
    const ways = ['pointerup', 'touchend', 'click', 'keydown'], end = () => ways.forEach(w => removeEventListener(w, go, true));
    const start = () => { if (ac.state !== 'running') return; end(); if (!on) api.play(song); };
    const go = () => { if (on) { end(); return; } open(); ac.resume().then(start, () => {}); };
    ways.forEach(w => addEventListener(w, go, true)); go(); api.cancelAuto = end;
};
api.cancelAuto = () => {};
document.addEventListener('visibilitychange', () => { if (!ac || !on) return; if (document.hidden) ac.suspend(); else ac.resume(); });   // ออกจากหน้าเว็บแล้วเพลงพัก
api.pick = i => { song = i; };
return api;
})();
