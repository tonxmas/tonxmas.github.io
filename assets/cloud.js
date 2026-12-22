/* สวนออนไลน์ผ่าน Firebase Realtime Database (REST ไม่ต้องใช้ SDK)
   ดูสวนได้โดยไม่ต้องมีบัญชี ตอนปลูกหรือสร้างสวนจะได้บัญชีนิรนามผูกกับเบราว์เซอร์นี้ */
window.XmasCloud = (function () {
'use strict';
const conf = window.XMAS_FIREBASE || {}, L = window.XmasLocal, A = window.XmasArt;
if (!conf.apiKey || !conf.databaseURL || document.documentElement.hasAttribute('data-server')) return null;
document.documentElement.setAttribute('data-cloud', '');
const DB = conf.databaseURL.replace(/\/$/, ''), KEY = 'xmas_cloud', SHOW = 60, MINE = 5;
const online = c => c === 'public' || /^o[a-z0-9]{13}$/.test(c || '');
const cut = (s, n) => [...String(s || '').replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g, '').trim()].slice(0, n).join('');
const load = () => { let d = null; try { d = JSON.parse(localStorage.getItem(KEY)); } catch { /* ยังไม่มี */ } return { refresh: '', uid: '', groves: [], plants: [], ...d }; };
const keep = d => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { throw new Error('เบราว์เซอร์นี้ไม่ยอมให้เก็บข้อมูล ลองปิดโหมดส่วนตัวหรือใช้เบราว์เซอร์อื่น'); } };
const edit = fn => { const d = load(); fn(d); keep(d); };

async function http(url, opt) {
    let r; try { r = await fetch(url, opt); } catch { throw new Error('เชื่อมต่อสวนไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่'); }
    const d = await r.json().catch(() => null);
    if (!r.ok) { const e = new Error(r.status === 401 || r.status === 403 ? 'สวนไม่รับรายการนี้ รอสักครู่แล้วลองใหม่' : 'สวนขัดข้องชั่วคราว ลองใหม่อีกครั้ง'); e.status = r.status; throw e; }
    return d;
}
/* ---------- บัญชีนิรนาม ---------- */
let token = '', until = 0, signing = null;
function auth() {
    if (token && Date.now() < until) return Promise.resolve(token);
    return signing || (signing = sign().finally(() => { signing = null; }));
}
async function sign() {
    const me = load(); let r = null;
    if (me.refresh) {
        try { const d = await http('https://securetoken.googleapis.com/v1/token?key=' + conf.apiKey, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(me.refresh) }); r = [d.id_token, d.refresh_token, d.user_id, d.expires_in]; }
        catch (e) { if (e.status !== 400) throw e; }   // 400 = บัญชีถูกลบแล้ว เริ่มใหม่
    }
    if (!r) { const d = await http('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=' + conf.apiKey, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"returnSecureToken":true}' }); r = [d.idToken, d.refreshToken, d.localId, d.expiresIn]; }
    edit(d => { if (d.uid !== r[2]) { d.plants = []; d.groves.forEach(g => { g.keeper = false; }); } d.refresh = r[1]; d.uid = r[2]; });
    until = Date.now() + (r[3] - 120) * 1000; return token = r[0];
}
const get = (path, q = '') => http(`${DB}/${path}.json${q}`);
const send = async (method, path, body) => http(`${DB}/${path}.json?auth=${await auth()}`, { method, body: body === undefined ? undefined : JSON.stringify(body) });
const NOW = { '.sv': 'timestamp' };

/* ---------- สวน ---------- */
const day = ms => new Date(ms).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
const seed = s => { let h = 7; for (const c of s) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; return h >>> 0; };
function rows(data) {
    const uid = load().uid, out = [];
    for (const [id, p] of Object.entries(data || {})) { try { const label = cut(p.label, 24); if (!label) continue; out.push({ id, seed: seed(id), label, at: +p.at || 0, rev: +p.rev || 0, date: day(+p.at || 0), mine: !!uid && id.startsWith(uid + '-'), design: L.open(p.design) }); } catch { /* ข้อมูลเสีย ข้ามไป */ } }
    return out.sort((a, b) => b.mine - a.mine || b.at - a.at);
}
async function grove(code) {
    const [info, data, likes] = await Promise.all([code === 'public' ? { name: 'สวนกลาง' } : get('groves/' + code), get('plants/' + code, `?orderBy="at"&limitToLast=${SHOW}`), scores(code).catch(() => ({}))]);
    if (!info) throw new Error('ไม่พบสวนนี้ ลองขอลิงก์จากเพื่อนอีกครั้ง');
    const plants = rows(data), uid = load().uid, name = cut(info.name, 40) || 'สวน', keeper = !!uid && info.owner === uid;
    if (code !== 'public') { try { edit(d => { d.groves = [{ code, name, keeper, n: plants.length }, ...d.groves.filter(g => g.code !== code)].slice(0, 50); }); } catch { /* ดูได้แม้เก็บไม่ได้ */ } }
    return { code, name, keeper, online: true, likes, total: plants.length, many: plants.length >= SHOW, plants };
}
/* ต้นที่ปลูกหรือแก้หลังเวลา rev */
const news = async (code, rev) => rows(await get('plants/' + code, `?orderBy="rev"&startAt=${rev + 1}&limitToLast=${SHOW}`));
const designOf = id => { const t = L('me').trees.find(t => t.id === id); if (!t) throw new Error('ไม่พบต้นไม้ของคุณ'); return L.pack(A.framed(t.design)); };
async function plant({ id, code, label }) {
    label = cut(label, 24); if (!label) throw new Error('ใส่ชื่อบนป้ายก่อน'); const design = designOf(id); if (design.length > 12000) throw new Error('ต้นนี้มีของเยอะเกินไปสำหรับสวน ลองลบบางชิ้นออก');
    await auth(); const me = load(), had = me.plants.find(p => p.tree === id && p.code === code), used = me.plants.filter(p => p.code === code).map(p => p.slot);
    const slot = had ? had.slot : [0, 1, 2, 3, 4].find(n => !used.includes(n)); if (slot === undefined) throw new Error(`ปลูกในสวนเดียวกันได้คนละ ${MINE} ต้น ถอนต้นเก่าก่อนจึงจะปลูกเพิ่มได้`);
    const key = `${me.uid}-${slot}`, path = `plants/${code}/${key}`, there = had && await get(path + '/at');
    if (there) await send('PATCH', path, { label, design, rev: NOW }); else await send('PUT', path, { label, design, at: NOW, rev: NOW });
    edit(d => { d.plants = d.plants.filter(p => !(p.code === code && p.slot === slot)); d.plants.push({ code, slot, tree: id, label, sent: design }); }); return { id: key };
}
async function unplant({ id, code }) {
    for (const k of ['likes', 'stars', 'talk']) await send('DELETE', `${k}/${code}/${id}`).catch(() => {});   // ใจและคอมเมนต์ไปพร้อมต้น ต้นใหม่ช่องเดิมจะได้เริ่มจากศูนย์
    await send('DELETE', `plants/${code}/${id}`); const me = load(); edit(d => { d.plants = d.plants.filter(p => !(p.code === code && `${me.uid}-${p.slot}` === id)); }); return { ok: true }; }
/* ---------- ถูกใจ ให้ดาว คอมเมนต์ ---------- */
const SAYS = 5, isMine = id => { const u = load().uid; return !!u && id.startsWith(u + '-'); };
/* คะแนนของทุกต้นในสวน = จำนวนใจ + ดาวรวม */
const tally = (who, star, uid) => { const v = Object.values(star || {}).map(Number).filter(v => v >= 1 && v <= 5), sum = v.reduce((a, b) => a + b, 0), n = Object.keys(who || {}).length; return { n, me: !!(uid && who && who[uid]), stars: v.length, avg: v.length ? sum / v.length : 0, star: (uid && star && +star[uid]) || 0, score: n + sum }; };
async function scores(code) { const uid = load().uid, [a, b] = await Promise.all([get('likes/' + code), get('stars/' + code)]), out = {}; for (const id of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) out[id] = tally((a || {})[id], (b || {})[id], uid); return out; }
async function talk(code, id) {
    const [who, star, d] = await Promise.all(['likes', 'stars', 'talk'].map(k => get(`${k}/${code}/${id}`)));
    const says = Object.entries(d || {}).map(([cid, c]) => ({ id: cid, name: cut(c.name, 24), text: cut(c.text, 120), at: +c.at || 0, date: day(+c.at || 0), mine: isMine(cid) })).filter(c => c.name && c.text).sort((a, b) => b.at - a.at);
    return { ...tally(who, star, load().uid), says };
}
async function like(code, id, on) { await auth(); await send(on ? 'PUT' : 'DELETE', `likes/${code}/${id}/${load().uid}`, on ? true : undefined); }
async function star(code, id, n) { await auth(); await send(n ? 'PUT' : 'DELETE', `stars/${code}/${id}/${load().uid}`, n || undefined); }
async function say(code, id, name, text) {
    name = cut(name, 24); text = cut(text, 120); if (!name) throw new Error('ใส่ชื่อก่อน'); if (!text) throw new Error('พิมพ์คอมเมนต์ก่อน'); if (/https?:|www\./i.test(text)) throw new Error('คอมเมนต์ใส่ลิงก์ไม่ได้');
    await auth(); const uid = load().uid, used = Object.keys(await get(`talk/${code}/${id}`) || {}), slot = Array.from({ length: SAYS }, (_, i) => `${uid}-${i}`).find(k => !used.includes(k));
    if (!slot) throw new Error(`คอมเมนต์ต้นเดียวกันได้ ${SAYS} ข้อความ ลบอันเก่าก่อนจึงจะเพิ่มได้`); await send('PUT', `talk/${code}/${id}/${slot}`, { name, text, at: NOW });
}
const unsay = (code, id, cid) => send('DELETE', `talk/${code}/${id}/${cid}`);
async function newGrove({ name }) {
    name = cut(name, 40); if (!name) throw new Error('ตั้งชื่อสวนก่อน'); await auth(); const code = 'o' + Array.from(crypto.getRandomValues(new Uint8Array(13)), b => (b % 36).toString(36)).join('');
    await send('PUT', 'groves/' + code, { name, owner: load().uid, at: NOW }); edit(d => { d.groves.unshift({ code, name, keeper: true, n: 0 }); }); return { code };
}
/* แก้ต้นแล้ว ต้นในสวนเปลี่ยนตาม: รอให้หยุดแก้ก่อนค่อยส่ง */
let timer = 0;
async function sync() {
    clearTimeout(timer); const trees = L('me').trees;
    for (const p of load().plants) {
        const t = trees.find(t => t.id === p.tree); if (!t) continue; const design = L.pack(A.framed(t.design)); if (design === p.sent || design.length > 12000) continue;
        const path = `plants/${p.code}/${load().uid}-${p.slot}`, same = q => q.code === p.code && q.slot === p.slot;
        if (await get(path + '/at')) { await send('PATCH', path, { design, rev: NOW }); edit(d => { const q = d.plants.find(same); if (q) q.sent = design; }); } else edit(d => { d.plants = d.plants.filter(q => !same(q)); });   // ถูกถอนไปแล้ว ไม่ปลูกซ้ำเอง
    }
}
const later = () => { if (!load().plants.length) return; clearTimeout(timer); timer = setTimeout(() => sync().catch(() => {}), 4000); };
async function drop(tree) { for (const p of load().plants.filter(p => p.tree === tree)) await unplant({ id: `${load().uid}-${p.slot}`, code: p.code }); }

/* คืน undefined = ให้ local.js ทำแทน */
function call(a, body, code) {
    if (a === 'grove') return body ? newGrove(body) : online(code) ? sync().catch(() => {}).then(() => grove(code)) : undefined;
    if (a === 'plant' && online(body.code)) return plant(body);
    if (a === 'unplant' && online(body.code)) return unplant(body);
    if (a === 'me') { const d = L('me'); d.groves = [...load().groves.map(g => ({ code: g.code, name: g.name, n: g.n })), ...d.groves]; return Promise.resolve(d); }
    if (a === 'save') { const r = L('save', body); later(); return Promise.resolve(r); }
    if (a === 'delete') return drop(body.id).then(() => L('delete', body));
}
return { call, news, sync, scores, talk, like, star, say, unsay };
})();
