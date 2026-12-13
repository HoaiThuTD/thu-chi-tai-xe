import { createStore } from './store.js';

const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Math.round(n).toLocaleString('vi-VN') + ' đ';
const k = n => { const a = Math.abs(n), s = n < 0 ? '−' : ''; return s + (a >= 1e6 ? (a / 1e6).toFixed(1).replace('.0', '') + 'tr' : Math.round(a / 1e3) + 'k'); };
const pad = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => iso(new Date());
const vnDate = s => { const [y, m, d] = s.split('-'); return d + '/' + m + '/' + y; };
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const hm = () => { const d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const APPS = { xanh: 'Xanh SM', grab: 'Grab' };
const LOGO = { xanh: 'XSM', grab: 'G' };
const PHI = ['Gửi xe', 'Rửa xe'];
const TH = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const TABS = [{ id: 'xanh', n: 'Xanh SM' }, { id: 'grab', n: 'Grab' },
  { id: 'chi', n: 'Chi tiêu', ic: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M16 14.5h2"/>' },
  { id: 'pn', n: 'Phí năm', ic: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M9 15l2 2 4-4"/>' },
  { id: 'tk', n: 'Thống kê', ic: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>' },
  { id: 'lich', n: 'Lịch', ic: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M7 14h4M7 17h7"/>' }];

const inc = e => (e.rong || 0) + (e.thuong || 0) + (e.tip || 0);
const cost = e => e.t === 'chi' ? (e.amt || 0) : (e.bot || 0) + (e.phi || 0);
const who = e => (e.note || 'Khách lẻ').split(/[,·]/)[0].trim() || 'Khách lẻ';
const byTime = (a, b) => (a.tm || '') < (b.tm || '') ? -1 : (a.tm || '') > (b.tm || '') ? 1 : 0;

let tab = 'xanh', pick = today(), cat = null, per = 'ngay', ref = new Date(), wref = new Date();
// Phí năm: phát sinh (1 lần) hoặc định kỳ (có hạn lần sau). Chỉ trừ vào lợi nhuận NĂM.
const CYC = [['3m', '3 tháng', 3], ['6m', '6 tháng', 6], ['1y', '1 năm', 12], ['2y', '2 năm', 24], ['date', 'Chọn ngày', 0]];
let pkind = 'dk', pcat = null, pcyc = '1y', renewOf = null;
const addM = (s, n) => { const d = parse(s), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return iso(d); };
const daysTo = s => Math.round((parse(s) - parse(today())) / 864e5);
const dueAll = () => E().filter(e => e.t === 'pn' && e.kind === 'dk' && !e.done && e.next).sort((a, b) => a.next < b.next ? -1 : 1);
const dueSoon = () => dueAll().filter(e => daysTo(e.next) <= (e.pre ?? 7));
const pnIn = (a, b) => E().filter(e => e.t === 'pn' && e.d >= a && e.d <= b);
// Lịch làm việc: việc + ghi chú, nhắc việc 7 ngày tới (chưa liên kết chi phí)
let lpick = today(), lref = new Date();
const addD = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
const lvAll = () => E().filter(e => e.t === 'lv');
const lvSoon = () => lvAll().filter(e => !e.done && e.d >= today() && e.d <= addD(today(), 7)).sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : byTime(a, b));
const lvLate = () => lvAll().filter(e => !e.done && e.d < today()).sort((a, b) => a.d < b.d ? -1 : 1);
const MONEY = e => e.t === 'thu' || e.t === 'chi';
let rFrom = iso(new Date(Date.now() - 6 * 864e5)), rTo = today(), modal = null, ready = false;
try { let t = localStorage.getItem('thuchi.tab'); if (t === 'bc') t = 'tk'; if (TABS.some(x => x.id === t)) tab = t; } catch (_) {}

const store = createStore(() => ready && render());
const E = () => store.all();

function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2200); }

function header() {
  if (tab === 'lich') {
    const n = lvSoon(), t = n.filter(e => e.d === today()).length;
    $('#hTitle').textContent = 'Lịch làm việc'; $('#hBig').textContent = n.length + ' việc';
    $('#hRow').innerHTML = `<span>trong 7 ngày tới · <b>${t} việc hôm nay</b></span>${lvLate().length ? `<span>Quá hạn <b>${lvLate().length}</b></span>` : ''}`;
    $('#hGoal').innerHTML = ''; return;
  }
  if (tab === 'pn') {
    const y = today().slice(0, 4), xs = pnIn(y + '-01-01', y + '-12-31');
    $('#hTitle').textContent = 'Phí năm ' + y; $('#hBig').textContent = fmt(xs.reduce((s, e) => s + e.amt, 0));
    $('#hRow').innerHTML = `<span>Định kỳ <b>${xs.filter(e => e.kind === 'dk').length} khoản</b></span><span>Phát sinh <b>${xs.filter(e => e.kind !== 'dk').length} khoản</b></span>`;
    $('#hGoal').innerHTML = ''; return;
  }
  const t = today(), xs = E().filter(e => e.d === t), th = xs.filter(e => e.t === 'thu');
  const thu = th.reduce((s, e) => s + inc(e), 0), chi = xs.reduce((s, e) => s + cost(e), 0), lai = thu - chi;
  const no = E().filter(e => e.no).reduce((s, e) => s + inc(e), 0), goal = store.settings.goal || 1;
  $('#hTitle').textContent = 'Lãi hôm nay ' + vnDate(t).slice(0, 5); $('#hBig').textContent = fmt(lai);
  $('#hRow').innerHTML = `<span>Thu <b>${k(thu)}</b></span><span>Chi <b>${k(chi)}</b></span><span>Cuốc <b>${th.length}</b></span><span>Khách nợ <b>${k(no)}</b></span>`;
  const p = Math.max(0, Math.min(100, lai / goal * 100));
  $('#hGoal').innerHTML = `<span>Mục tiêu ${k(goal)}</span><div class="bar"><i style="width:${p}%"></i></div><span>${Math.round(p)}%</span>`;
}

const ical = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>';
const dateBox = () => `<label class="date${pick !== today() ? ' old' : ''}">${ical}<input type="date" id="dt" value="${pick}" max="${today()}" aria-label="Ngày"></label>`;
const oldBar = () => pick !== today() ? `<div class="oldbar">Đang nhập cho ngày <b>${vnDate(pick)}</b><button type="button" data-today="1">Về hôm nay</button></div>` : '';
const nv = v => v ? Number(v).toLocaleString('vi-VN') : '';
const money = (id, l, v = 0, w = '', q = true) => `<div class="${w}"><label for="${id}">${l}</label><div class="in"><input id="${id}" inputmode="numeric" autocomplete="off" placeholder="0" value="${nv(v)}"><span>đ</span></div>${q ? `<div class="quick">${[10, 20, 50, 100].map(x => `<button type="button" data-add="${id}" data-v="${x * 1000}">+${x}k</button>`).join('')}</div>` : ''}</div>`;

function tripFields(e = {}) {
  return `<div class="f">
 ${money('rong', 'Ròng (thực nhận)', e.rong, 'w')}${money('thuong', 'Thưởng', e.thuong, '', false)}${money('tip', 'Tip', e.tip, '', false)}
 ${money('bot', 'Trạm thu phí', e.bot, '', false)}
 <div><label for="phiTen">Phí khác</label><select id="phiTen">${PHI.map(p => `<option ${p === e.phiTen ? 'selected' : ''}>${p}</option>`).join('')}</select></div>
 ${money('phi', 'Số tiền phí khác', e.phi, 'w', false)}
 <div class="w"><label for="note">Ghi chú (tên khách, SĐT, điểm đón…)</label><textarea id="note" rows="1" placeholder="VD: Chị Lan 0903…, sân bay">${esc(e.note)}</textarea></div>
 <label class="chk w"><input type="checkbox" id="no" ${e.no ? 'checked' : ''}> Khách chưa trả (ghi nợ)</label></div>`;
}
const tripLine = e => `<li><div>${esc(e.tm)} · ${k(inc(e))}${e.no ? '<span class="tag">Nợ</span>' : ''}<small>${[e.bot ? 'Thu phí ' + k(e.bot) : '', e.phi ? esc(e.phiTen) + ' ' + k(e.phi) : '', e.thuong ? 'Thưởng ' + k(e.thuong) : '', e.tip ? 'Tip ' + k(e.tip) : '', esc(e.note)].filter(Boolean).join(' · ') || '&nbsp;'}</small></div><div class="acts"><span class="amt p">+${fmt(inc(e) - cost(e))}</span>${e.no ? `<label class="chk"><input type="checkbox" data-paid="${esc(e.id)}"> Đã trả</label>` : ''}<button class="x" data-edit="${esc(e.id)}">Sửa</button><button class="x" data-del="${esc(e.id)}">Xoá</button></div></li>`;

function thuView(a) {
  const rows = E().filter(e => e.t === 'thu' && e.app === a && e.d === pick).sort(byTime).reverse();
  return `<form class="card" id="frm"><h2><span><span class="logo ${a}">${LOGO[a]}</span>Thêm cuốc</span> ${dateBox()}</h2>${oldBar()}${tripFields()}<button class="go">NHẬP CUỐC</button></form>
 <div class="card"><h2>${pick === today() ? 'Hôm nay' : vnDate(pick)} <span class="cnt">${rows.length} cuốc đã nhập</span></h2>${rows.length ? `<ul class="list">${rows.map(tripLine).join('')}</ul>` : '<div class="empty">Chưa có cuốc nào.</div>'}</div>`;
}
function chiView() {
  const cats = store.settings.chiCats; if (!cats.includes(cat)) cat = cats[0];
  const rows = E().filter(e => e.t === 'chi' && e.d === pick).sort(byTime).reverse();
  return `<form class="card" id="frm"><h2>Chi tiêu ${dateBox()}</h2>${oldBar()}
 <label>Loại chi</label><div class="chips" id="chips">${cats.map(c => `<button type="button" class="${c === cat ? 'on' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}<button type="button" data-newcat="1">+ Thêm</button></div>
 <div class="f" style="margin-top:10px">${money('amt', 'Số tiền', 0, 'w')}<div class="w"><label for="note">Ghi chú (không bắt buộc)</label><textarea id="note" rows="1" placeholder="VD: thay dầu, trạm sạc…"></textarea></div></div>
 <button class="go">NHẬP</button></form>
 <div class="card"><h2>Đã chi ${pick === today() ? 'hôm nay' : vnDate(pick)}</h2>${rows.length ? `<ul class="list">${rows.map(e => `<li><div>${esc(e.cat)}<small>${esc(e.note) || '&nbsp;'}</small></div><div class="acts"><span class="amt m">−${fmt(e.amt)}</span><button class="x" data-edit="${esc(e.id)}">Sửa</button><button class="x" data-del="${esc(e.id)}">Xoá</button></div></li>`).join('')}</ul>` : '<div class="empty">Chưa có khoản chi nào.</div>'}
 <p class="cnt" style="margin:8px 0 0">Trạm thu phí, gửi xe, rửa xe đã nhập trong cuốc thì không cần nhập lại ở đây.</p></div>`;
}

function pnNext() {
  const d = val('pd') || today(); if (pcyc === 'date') return val('pnext') || '';
  return addM(d, CYC.find(c => c[0] === pcyc)[2]);
}
const pnNote = () => { const n = pnNext(), p = num('pre'); return n ? `Hạn lần sau: <b>${vnDate(n)}</b>${p ? ' · nhắc trước ' + p + ' ngày' : ''}` : 'Chọn ngày hạn lần sau'; };
function pnView() {
  const cats = store.settings.pnCats || []; if (!cats.includes(pcat)) pcat = cats[0];
  const y = today().slice(0, 4), due = dueAll(), rows = pnIn(y + '-01-01', y + '-12-31').sort((a, b) => a.d < b.d ? 1 : -1);
  const left = e => { const n = daysTo(e.next); return n < 0 ? 'quá hạn ' + (-n) + ' ngày' : n === 0 ? 'hôm nay' : 'còn ' + n + ' ngày'; };
  const cyc = e => e.kind === 'dk' ? 'Định kỳ' + (e.cyc && e.cyc !== 'date' ? ' ' + CYC.find(c => c[0] === e.cyc)[1] : '') : 'Phát sinh';
  return `${due.length ? `<div class="card"><h2>Sắp đến hạn ${dueSoon().length ? `<span class="tag">${dueSoon().length} khoản</span>` : ''}</h2><ul class="list">${due.map(e => `<li><div>${esc(e.cat)}${daysTo(e.next) <= (e.pre ?? 7) ? '<span class="tag">Sắp hạn</span>' : ''}<small>Hạn ${vnDate(e.next)} · ${left(e)}</small></div><button type="button" class="mini" data-renew="${esc(e.id)}">Đã đóng</button></li>`).join('')}</ul></div>` : ''}
 <form class="card" id="frm"><h2>${renewOf ? 'Đóng phí kỳ mới' : 'Thêm phí'}</h2>
 <div class="seg s2">${[['ps', 'Phát sinh', '1 lần'], ['dk', 'Định kỳ', 'lặp lại']].map(([v, n, m]) => `<button type="button" class="${pkind === v ? 'on' : ''}" data-kind="${v}">${n}<small>${m}</small></button>`).join('')}</div>
 <label style="margin-top:10px">Loại phí</label><div class="chips" id="pchips">${cats.map(c => `<button type="button" class="${c === pcat ? 'on' : ''}" data-pcat="${esc(c)}">${esc(c)}</button>`).join('')}<button type="button" data-newpcat="1">+ Thêm</button></div>
 <div class="f" style="margin-top:10px">${money('amt', 'Số tiền', 0, '', false)}<div><label for="pd">Ngày chi</label><input type="date" id="pd" class="tx" value="${today()}"></div></div>
 ${pkind === 'dk' ? `<label style="margin-top:10px">Nhắc lại sau</label><div class="chips">${CYC.map(([v, n]) => `<button type="button" class="${pcyc === v ? 'on' : ''}" data-cyc="${v}">${n}</button>`).join('')}</div>
 <div class="f" style="margin-top:10px">${pcyc === 'date' ? `<div><label for="pnext">Hạn lần sau</label><input type="date" id="pnext" class="tx" min="${today()}"></div>` : ''}<div class="${pcyc === 'date' ? '' : 'w'}"><label for="pre">Nhắc trước (số ngày)</label><input id="pre" class="tx" inputmode="numeric" value="7"></div></div>
 <div class="next" id="pnote"></div>` : ''}
 <div class="f" style="margin-top:10px"><div class="w"><label for="note">Ghi chú (không bắt buộc)</label><textarea id="note" rows="1" placeholder="VD: trung tâm đăng kiểm, số hợp đồng…"></textarea></div></div>
 <button class="go">LƯU PHÍ</button>${renewOf ? '<button type="button" class="btn2" data-unrenew="1">Huỷ, nhập khoản khác</button>' : ''}</form>
 <div class="card"><h2>Đã chi năm ${y} <span class="cnt">${fmt(rows.reduce((s, e) => s + e.amt, 0))}</span></h2>${rows.length ? `<ul class="list">${rows.map(e => `<li><div>${esc(e.cat)} <span class="tag k2">${cyc(e)}</span><small>${vnDate(e.d).slice(0, 5)}${e.kind === 'dk' && e.next ? ' · lần sau ' + vnDate(e.next) : ''}${e.note ? ' · ' + esc(e.note) : ''}</small></div><div class="acts"><span class="amt m">−${fmt(e.amt)}</span>${e.kind === 'dk' && e.next ? `<button class="x" data-cal="${esc(e.id)}">Lịch</button>` : ''}<button class="x" data-edit="${esc(e.id)}">Sửa</button><button class="x" data-del="${esc(e.id)}">Xoá</button></div></li>`).join('')}</ul>` : '<div class="empty">Chưa có khoản nào.</div>'}
 <p class="cnt" style="margin:8px 0 0">Phí năm chỉ trừ vào lợi nhuận NĂM (Thống kê → Năm), không làm âm ngày, tuần, tháng.</p></div>`;
}
const pnPaint = () => { const n = $('#pnote'); if (n) n.innerHTML = pnNote(); };

// Thêm vào lịch điện thoại: iPhone mở file .ics, Android mở Google Lịch điền sẵn.
// Web không đặt được báo thức trực tiếp; lịch sẽ báo bằng thông báo theo các mốc dưới đây.
const ymd = s => s.replace(/-/g, '');
function evOf(e) {
  if (e.t === 'lv') return { id: e.id, title: e.title, d: e.d, tm: e.tm, note: e.note, al: e.tm ? ['-PT1H', '-PT0M'] : ['-PT15H', 'PT7H'], info: e.tm ? 'nhắc trước 1 giờ và đúng giờ' : 'nhắc 9 giờ tối hôm trước và 7 giờ sáng' };
  return { id: e.id, title: 'Đóng phí: ' + e.cat + ' (' + fmt(e.amt) + ')', d: e.next, note: e.note, al: ['-P' + (e.pre ?? 7) + 'D'], info: 'nhắc trước ' + (e.pre ?? 7) + ' ngày' };
}
const evTimes = v => { if (!v.tm) return [ymd(v.d), ymd(addD(v.d, 1))]; const [h, mi] = v.tm.split(':').map(Number), e = new Date(parse(v.d).getTime() + (h * 60 + mi + 60) * 6e4); return [ymd(v.d) + 'T' + pad(h) + pad(mi) + '00', ymd(iso(e)) + 'T' + pad(e.getHours()) + pad(e.getMinutes()) + '00']; };
function icsOf(v) {
  const x = s => String(s).replace(/[\\,;]/g, m => '\\' + m).replace(/\n/g, '\\n'), [st, en] = evTimes(v), dv = v.tm ? '' : ';VALUE=DATE';
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//thu-chi-tai-xe//VI', 'BEGIN:VEVENT', 'UID:' + v.id + '-' + st + '@thu-chi-tai-xe',
    'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z', 'DTSTART' + dv + ':' + st, 'DTEND' + dv + ':' + en,
    'SUMMARY:' + x(v.title), 'DESCRIPTION:' + x((v.note ? v.note + '\n' : '') + 'Nhắc từ app Thu chi tài xế'),
    ...v.al.flatMap(t => ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + x(v.title), 'TRIGGER:' + t, 'END:VALARM']), 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}
const gcal = v => 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(v.title) + '&dates=' + evTimes(v).join('/') + '&details=' + encodeURIComponent((v.note ? v.note + '\n' : '') + 'Nhắc từ app Thu chi tài xế');
function calSheet(e) {
  const v = evOf(e);
  open(`<h3>Thêm nhắc vào lịch điện thoại?</h3><p class="cnt">Điện thoại sẽ mở lịch để anh bấm Lưu. Lịch sẽ hiện thông báo (${esc(v.info)}).</p>
  <div class="ev"><b>${esc(v.title)}</b>${v.tm ? esc(v.tm) + ' · ' : ''}${vnDate(v.d)}</div>
  <div class="row2" style="margin-top:0"><button type="button" class="pri" data-ics="${esc(e.id)}">Lịch iPhone</button><a class="cal2" href="${esc(gcal(v))}" target="_blank" rel="noopener">Google Lịch (Android)</a></div>
  <div class="row2" style="margin-top:8px"><button type="button" data-close="1" style="grid-column:1/-1">Để sau</button></div>`, { ok() {} });
}
function icsDownload(e) {
  const v = evOf(e), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([icsOf(v)], { type: 'text/calendar;charset=utf-8' }));
  a.download = 'nhac-' + ymd(v.d) + '.ics'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

function range() {
  const d = ref;
  if (per === 'ngay') { const s = iso(d); return { a: s, b: s, lab: vnDate(s), days: [] }; }
  if (per === 'tuan') { const m = new Date(d); m.setDate(d.getDate() - ((d.getDay() + 6) % 7)); const ds = [...Array(7)].map((_, i) => { const x = new Date(m); x.setDate(m.getDate() + i); return iso(x); }); return { a: ds[0], b: ds[6], lab: vnDate(ds[0]).slice(0, 5) + ' – ' + vnDate(ds[6]), days: ds }; }
  if (per === 'thang') { const p = d.getFullYear() + '-' + pad(d.getMonth() + 1), n = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); return { a: p + '-01', b: p + '-' + pad(n), lab: 'Tháng ' + (d.getMonth() + 1) + '/' + d.getFullYear(), days: [...Array(n)].map((_, i) => p + '-' + pad(i + 1)) }; }
  if (per === 'nam') { const y = String(d.getFullYear()); return { a: y + '-01-01', b: y + '-12-31', lab: 'Năm ' + y, months: [...Array(12)].map((_, i) => y + '-' + pad(i + 1)) }; }
  const a = rFrom <= rTo ? rFrom : rTo, b = rFrom <= rTo ? rTo : rFrom, ds = [];
  for (let x = parse(a); iso(x) <= b && ds.length < 93; x.setDate(x.getDate() + 1)) ds.push(iso(x));
  return { a, b, lab: vnDate(a) + ' – ' + vnDate(b), days: ds };
}
const inR = R => e => e.d >= R.a && e.d <= R.b;

function catsOf(xs, tag = '') {
  const c = {};
  xs.forEach(e => { if (e.t === 'chi') c[e.cat] = (c[e.cat] || 0) + e.amt; else { if (e.bot) { const n = 'Trạm thu phí' + tag; c[n] = (c[n] || 0) + e.bot; } if (e.phi) { const n = e.phiTen + tag; c[n] = (c[n] || 0) + e.phi; } } });
  return Object.entries(c).sort((a, b) => b[1] - a[1]);
}

function debtCard() {
  const ds = E().filter(e => e.no).sort((x, y) => x.d < y.d ? 1 : -1); if (!ds.length) return '';
  const g = {}; ds.forEach(e => (g[who(e)] = g[who(e)] || []).push(e));
  return `<div class="card"><h2>Khách còn nợ <span class="cnt">${fmt(ds.reduce((s, e) => s + inc(e), 0))}</span></h2>${Object.entries(g).sort((a, b) => b[1].length - a[1].length).map(([n, xs]) => `<details ${xs.length > 1 ? 'open' : ''}><summary style="justify-content:space-between;gap:8px"><span>${esc(n)} <span class="cnt">${xs.length} cuốc</span></span><b class="amt">${fmt(xs.reduce((s, e) => s + inc(e), 0))}</b></summary><ul class="list">${xs.map(e => `<li><div>${vnDate(e.d)} · ${APPS[e.app]}<small>${esc(e.note)}</small></div><div class="acts"><span class="amt">${fmt(inc(e))}</span><label class="chk"><input type="checkbox" data-paid="${esc(e.id)}"> Đã trả</label></div></li>`).join('')}</ul></details>`).join('')}<p class="cnt" style="margin:8px 0 0">Gom theo tên khách là phần đầu ô Ghi chú (trước dấu phẩy).</p></div>`;
}

function tkView() {
  const R = range(); store.ensureRange(R.a, R.b);
  const xs = E().filter(inR(R)), th = xs.filter(e => e.t === 'thu');
  const sum = (a, fn) => th.filter(e => !a || e.app === a).reduce((s, e) => s + fn(e), 0), cnt = a => th.filter(e => !a || e.app === a).length;
  const thu = sum(null, inc), chi = xs.reduce((s, e) => s + cost(e), 0), cu = th.length, no = sum(null, e => e.no ? inc(e) : 0);
  const cats = catsOf(xs, ' (trong cuốc)');
  const pns = pnIn(R.a, R.b), pnSum = pns.reduce((s, e) => s + e.amt, 0), yr = per === 'nam';
  const pnCats = Object.entries(pns.reduce((c, e) => (c[e.cat] = (c[e.cat] || 0) + e.amt, c), {})).sort((a, b) => b[1] - a[1]);
  const keys = R.months || (R.days.length > 1 ? R.days : []);
  const bars = keys.map(p => { const z = th.filter(e => e.d.startsWith(p)); return { l: R.months ? Number(p.slice(5)) : Number(p.slice(8)), x: z.filter(e => e.app === 'xanh').reduce((s, e) => s + inc(e), 0), g: z.filter(e => e.app === 'grab').reduce((s, e) => s + inc(e), 0) }; });
  const mx = Math.max(1, ...bars.map(b => b.x + b.g)), every = bars.length > 20 ? 5 : 1;
  return `<div class="card"><div class="seg s5">${[['ngay', 'Ngày'], ['tuan', 'Tuần'], ['thang', 'Tháng'], ['nam', 'Năm'], ['tc', 'Tự chọn']].map(([v, n]) => `<button class="${per === v ? 'on' : ''}" data-per="${v}">${n}</button>`).join('')}</div>
 ${per === 'tc' ? `<div class="rng"><div><label for="rf">Từ ngày</label><input type="date" id="rf" value="${rFrom}"></div><div><label for="rt">Đến ngày</label><input type="date" id="rt" value="${rTo}"></div></div><div class="nav" style="justify-content:center"><b>${R.lab}</b></div>`
      : `<div class="nav"><button data-mv="-1" aria-label="Trước">‹</button><b>${R.lab}</b><button data-mv="1" aria-label="Sau">›</button></div>`}</div>
 <div class="card"><div class="kpi">${yr ? `<div><small>Lợi nhuận chạy xe</small><b>${k(thu - chi)}</b></div><div><small>Trừ phí năm</small><b class="amt m">−${k(pnSum)}</b></div>
 <div class="hl"><small>Lợi nhuận ${R.lab.toLowerCase()} (đã trừ phí năm)</small><b>${fmt(thu - chi - pnSum)}</b></div>` : `<div class="hl"><small>Lợi nhuận (thu − chi, đã gồm nợ)</small><b>${fmt(thu - chi)}</b></div>`}
 <div><small>Tổng thu</small><b>${fmt(thu)}</b></div><div><small>Tổng chi</small><b>${fmt(chi)}</b></div>
 <div class="warn"><small>Khách còn nợ</small><b>${fmt(no)}</b></div><div><small>Tiền đã cầm về</small><b>${fmt(thu - chi - no)}</b></div>
 <div><small>Số cuốc</small><b>${cu}</b></div><div><small>Lãi / cuốc</small><b>${cu ? fmt((thu - chi) / cu) : '–'}</b></div></div>
 <div class="row2" style="margin-top:10px"><button type="button" class="pri" data-pdf="1">Xuất PDF</button><button type="button" class="sec" data-csv="1">Xuất Excel</button></div>
 ${!yr && pnSum ? `<p class="cnt" style="margin:8px 0 0">Chưa trừ ${k(pnSum)} phí năm (${esc([...new Set(pns.map(e => e.cat))].join(', '))}). Xem ở mục Năm.</p>` : ''}</div>
 ${repCard(R)}
 <div class="card"><h2>Thu theo app</h2><table><tr><th></th><th>Xanh SM</th><th>Grab</th><th>Tổng</th></tr>
 ${[['Ròng', e => e.rong || 0], ['Thưởng', e => e.thuong || 0], ['Tip', e => e.tip || 0]].map(([n, fn]) => `<tr><td>${n}</td><td>${k(sum('xanh', fn))}</td><td>${k(sum('grab', fn))}</td><td>${k(sum(null, fn))}</td></tr>`).join('')}
 <tr><td>Số cuốc</td><td>${cnt('xanh')}</td><td>${cnt('grab')}</td><td>${cu}</td></tr>
 <tr class="t"><td>Tổng thu</td><td>${k(sum('xanh', inc))}</td><td>${k(sum('grab', inc))}</td><td>${k(thu)}</td></tr></table></div>
 ${bars.length ? `<div class="card"><h2>Thu theo ${R.months ? 'tháng' : 'ngày'}</h2><div class="chart">${bars.map((b, i) => `<div title="${b.l}: ${fmt(b.x + b.g)}"><i style="height:${b.g / mx * 100}%;background:#0e7d3c"></i><i style="height:${b.x / mx * 100}%;background:#5cc8d8;border-radius:3px 3px 0 0"></i><span>${i % every === 0 ? b.l : ''}</span></div>`).join('')}</div><div class="legend"><span><i class="dot" style="background:#5cc8d8"></i>Xanh SM</span><span><i class="dot" style="background:#0e7d3c"></i>Grab</span></div></div>` : ''}
 <div class="card"><h2>Chi phí theo loại</h2>${cats.length ? `<table>${cats.map(([c, v]) => `<tr><td>${esc(c)}</td><td>${fmt(v)}</td></tr>`).join('')}<tr class="t"><td>Tổng chi</td><td>${fmt(chi)}</td></tr></table>` : '<div class="empty">Không có khoản chi.</div>'}</div>
 ${yr && pnCats.length ? `<div class="card"><h2>Phí năm theo loại</h2><table>${pnCats.map(([c, v]) => `<tr><td>${esc(c)}</td><td>${fmt(v)}</td></tr>`).join('')}<tr class="t"><td>Tổng phí năm</td><td>${fmt(pnSum)}</td></tr></table></div>` : ''}${debtCard()}`;
}

function repCard(R) {
  const xs = E().filter(inR(R)).filter(MONEY), th = xs.filter(e => e.t === 'thu');
  const thu = th.reduce((s, e) => s + inc(e), 0), chi = xs.reduce((s, e) => s + cost(e), 0), no = th.filter(e => e.no).reduce((s, e) => s + inc(e), 0);
  const units = R.months || (R.days.length ? R.days : [R.a]);
  const lab = u => R.months ? 'Tháng ' + Number(u.slice(5)) : TH[parse(u).getDay()] + ' ' + vnDate(u).slice(0, 5);
  let rows = units.map(u => { const z = xs.filter(e => e.d.startsWith(u)), t = z.filter(e => e.t === 'thu'), x = t.filter(e => e.app === 'xanh').reduce((s, e) => s + inc(e), 0), g = t.filter(e => e.app === 'grab').reduce((s, e) => s + inc(e), 0), c = z.reduce((s, e) => s + cost(e), 0); return { u, z, t, x, g, c, l: x + g - c }; });
  if (rows.length > 10) rows = rows.filter(r => r.z.length);
  const cats = catsOf(xs), best = rows.length ? rows.reduce((a, b) => b.l > a.l ? b : a, rows[0]) : null;
  const title = per === 'ngay' ? 'ngày ' + R.lab : per === 'tuan' ? 'tuần ' + R.lab : R.lab.toLowerCase();
  const pn = per === 'nam' ? pnIn(R.a, R.b).reduce((s, e) => s + e.amt, 0) : 0;
  return `<div class="card rep" id="rep"><h3>Báo cáo ${esc(title)}</h3><div class="sub">Xanh SM + Grab · lập lúc ${hm()} ${vnDate(today())}</div>
 <div class="ponly"><table><tr><td>Tổng thu</td><td>${fmt(thu)}</td></tr><tr><td>Tổng chi</td><td>${fmt(chi)}</td></tr><tr class="t"><td>Lợi nhuận</td><td>${fmt(thu - chi)}</td></tr>${pn ? `<tr><td>Trừ phí năm</td><td class="neg">−${fmt(pn)}</td></tr><tr class="t"><td>Lợi nhuận sau phí năm</td><td>${fmt(thu - chi - pn)}</td></tr>` : ''}<tr><td>Khách còn nợ</td><td class="neg">${fmt(no)}</td></tr><tr><td>Tiền đã cầm về</td><td>${fmt(thu - chi - no)}</td></tr><tr><td>Số cuốc</td><td>${th.length} (Xanh SM ${th.filter(e => e.app === 'xanh').length}, Grab ${th.filter(e => e.app === 'grab').length})</td></tr><tr><td>Lãi / cuốc</td><td>${th.length ? fmt((thu - chi) / th.length) : '–'}</td></tr>${best && best.z.length && rows.length > 1 ? `<tr><td>${R.months ? 'Tháng' : 'Ngày'} lãi cao nhất</td><td>${lab(best.u)} · ${k(best.l)}</td></tr>` : ''}</table></div>
 <h2 style="margin-top:14px">Theo ${R.months ? 'tháng' : 'ngày'}</h2>${rows.length ? `<table><tr><th>${R.months ? 'Tháng' : 'Ngày'}</th><th>Cuốc</th><th>XSM</th><th>Grab</th><th>Chi</th><th>Lãi</th></tr>
 ${rows.map(r => `<tr><td>${lab(r.u)}</td><td>${r.t.length}</td><td>${k(r.x)}</td><td>${k(r.g)}</td><td>${k(r.c)}</td><td class="${r.l < 0 ? 'neg' : ''}">${k(r.l)}</td></tr>`).join('')}
 <tr class="t"><td>Tổng</td><td>${th.length}</td><td>${k(rows.reduce((s, r) => s + r.x, 0))}</td><td>${k(rows.reduce((s, r) => s + r.g, 0))}</td><td>${k(chi)}</td><td>${k(thu - chi)}</td></tr></table>` : '<div class="empty">Chưa có dữ liệu.</div>'}
 <div class="ponly"><h2 style="margin-top:14px">Chi phí theo loại</h2><table>${cats.map(([c, v]) => `<tr><td>${esc(c)}</td><td>${fmt(v)}</td></tr>`).join('') || '<tr><td>Không có</td><td></td></tr>'}</table></div>
 ${R.months ? '' : `<h2 style="margin-top:14px">Chi tiết từng ngày</h2>${rows.filter(r => r.z.length).map(r => `<details ${rows.length === 1 ? 'open' : ''}><summary>${TH[parse(r.u).getDay()]} ${vnDate(r.u)} · ${r.t.length} cuốc · lãi ${k(r.l)}</summary><table>${r.z.slice().sort(byTime).map(e => e.t === 'thu' ? `<tr><td>${esc(e.tm)} ${e.app === 'xanh' ? 'XSM' : 'Grab'}${e.no ? ' <span class="tag">Nợ</span>' : ''}<br><small>${esc(e.note)}</small></td><td>+${k(inc(e))}${cost(e) ? '<br><small class="neg">−' + k(cost(e)) + '</small>' : ''}</td></tr>` : `<tr><td>Chi: ${esc(e.cat)}<br><small>${esc(e.note)}</small></td><td class="neg">−${k(e.amt)}</td></tr>`).join('')}</table></details>`).join('') || '<div class="empty">Chưa có dữ liệu.</div>'}`}</div>`;
}

const lvWhen = e => { const n = Math.round((parse(e.d) - parse(today())) / 864e5); return n < 0 ? 'Quá hạn' : n === 0 ? 'Hôm nay' : n === 1 ? 'Ngày mai' : TH[parse(e.d).getDay()] + ' ' + vnDate(e.d).slice(0, 5); };
const lvItem = (e, when) => `<li class="it${e.done ? ' done' : ''}"><input type="checkbox" class="ck" data-lvdone="${esc(e.id)}" ${e.done ? 'checked' : ''} aria-label="Xong việc"><div class="itb"><b>${esc(e.title)}</b><small>${e.tm ? esc(e.tm) : 'cả ngày'}${e.note ? ' · ' + esc(e.note) : ''}</small>${when ? '' : `<div class="acts" style="justify-content:flex-start"><button class="x" data-cal="${esc(e.id)}">Lịch</button><button class="x" data-edit="${esc(e.id)}">Sửa</button><button class="x" data-del="${esc(e.id)}">Xoá</button></div>`}</div>${when ? `<span class="when${lvWhen(e) === 'Hôm nay' || lvWhen(e) === 'Quá hạn' ? ' hot' : ''}">${lvWhen(e)}</span>` : ''}</li>`;
function lichView() {
  const y = lref.getFullYear(), m = lref.getMonth(), first = new Date(y, m, 1), n = new Date(y, m + 1, 0).getDate(), lead = (first.getDay() + 6) % 7;
  const a = iso(first), b = iso(new Date(y, m, n)); store.ensureRange(a, b);
  const has = new Set(lvAll().filter(e => !e.done).map(e => e.d)), soon = [...lvLate(), ...lvSoon()];
  const cells = [...Array(lead)].map(() => '<span></span>').join('') + [...Array(n)].map((_, i) => { const d = iso(new Date(y, m, i + 1)); return `<button type="button" class="d${d === today() ? ' t' : ''}${d === lpick ? ' s' : ''}" data-lday="${d}" aria-label="${vnDate(d)}">${i + 1}${has.has(d) ? '<i></i>' : ''}</button>`; }).join('');
  const day = lvAll().filter(e => e.d === lpick).sort(byTime);
  return `<div class="card"><h2>7 ngày tới</h2>${soon.length ? `<ul class="list lv">${soon.map(e => lvItem(e, true)).join('')}</ul>` : '<div class="empty">Không có việc nào trong 7 ngày tới.</div>'}</div>
 <div class="card"><div class="nav" style="margin:0 0 8px"><button data-lm="-1" aria-label="Tháng trước">‹</button><b>Tháng ${m + 1}/${y}</b><button data-lm="1" aria-label="Tháng sau">›</button></div>
 <div class="cal">${['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(x => `<span class="h">${x}</span>`).join('')}${cells}</div></div>
 <div class="card"><h2>${TH[parse(lpick).getDay()] === 'CN' ? 'Chủ nhật' : 'Thứ ' + (parse(lpick).getDay() + 1)} ${vnDate(lpick)} <span class="cnt">${day.length} việc</span></h2>${day.length ? `<ul class="list lv">${day.map(e => lvItem(e, false)).join('')}</ul>` : '<div class="empty">Chưa có việc ngày này.</div>'}</div>
 <form class="card" id="frm"><h2>Thêm việc</h2><div class="f"><div class="w"><label for="lt">Việc cần làm</label><input id="lt" class="tx" autocomplete="off" placeholder="VD: Đón khách sân bay"></div>
 <div><label for="ld">Ngày</label><input type="date" id="ld" class="tx" value="${lpick}"></div><div><label for="ltm">Giờ (không bắt buộc)</label><input type="time" id="ltm" class="tx"></div>
 <div class="w"><label for="note">Ghi chú</label><textarea id="note" rows="2" placeholder="Tên, SĐT, địa chỉ…"></textarea></div></div><button class="go">LƯU VIỆC</button></form>`;
}

function loginView() {
  return `<div class="card" style="text-align:center;padding:28px 16px"><h2 style="justify-content:center">Đăng nhập để lưu dữ liệu</h2><p class="cnt">Dữ liệu lưu trên Firebase theo tài khoản Google, đổi điện thoại không mất.</p><button class="go" data-login="1">Đăng nhập bằng Google</button></div>`;
}

function render() {
  document.body.dataset.t = tab;
  $('#tabs').innerHTML = TABS.map(t => `<button class="${t.id === tab ? 'on' : ''}" data-tab="${t.id}">${LOGO[t.id] ? `<span class="logo ${t.id}">${LOGO[t.id]}</span>` : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${t.ic}</svg>`}${t.n}${(t.id === 'pn' && store.user && dueSoon().length) || (t.id === 'lich' && store.user && (lvSoon().length || lvLate().length)) ? '<em class="badge" aria-label="Có phí sắp đến hạn"></em>' : ''}</button>`).join('');
  if (!store.user) { $('#view').innerHTML = loginView(); header(); return; }
  // giữ nguyên form đang gõ dở khi dữ liệu đồng bộ về
  const draft = {}; document.querySelectorAll('#frm input,#frm textarea,#frm select').forEach(i => { if (i.id && i.id !== 'dt') draft[i.id] = i.type === 'checkbox' ? i.checked : i.value; });
  const opens = [...document.querySelectorAll('#view details')].map(d => d.open);
  $('#view').innerHTML = tab === 'tk' ? tkView() : tab === 'chi' ? chiView() : tab === 'lich' ? lichView() : tab === 'pn' ? pnView() : thuView(tab);
  if (render.keep) { Object.entries(draft).forEach(([id, v]) => { const i = $('#frm #' + id); if (i) i.type === 'checkbox' ? i.checked = v : i.value = v; }); [...document.querySelectorAll('#view details')].forEach((d, i) => { if (i < opens.length) d.open = opens[i]; }); }
  render.keep = true;
  pnPaint(); header();
}
const go = () => { render.keep = false; render(); restoreDraft(); pnPaint(); };
// Bản nháp form: lưu vào máy để tắt màn hình / app bị tắt vẫn còn
const NODRAFT = ['dt', 'ld', 'pd'];
const DKEY = () => 'thuchi.draft.' + tab;
function saveDraft() {
  const f = $('#frm'); if (!f) return; const o = {};
  f.querySelectorAll('input,textarea,select').forEach(i => { if (i.id && !NODRAFT.includes(i.id)) o[i.id] = i.type === 'checkbox' ? i.checked : i.value; });
  const empty = Object.entries(o).every(([key, v]) => v === '' || v === false || key === 'phiTen');
  try { empty ? localStorage.removeItem(DKEY()) : localStorage.setItem(DKEY(), JSON.stringify(o)); } catch (_) {}
}
function restoreDraft() {
  let o; try { o = JSON.parse(localStorage.getItem(DKEY())); } catch (_) {} if (!o) return;
  Object.entries(o).forEach(([id, v]) => { const i = $('#frm #' + id); if (i) i.type === 'checkbox' ? i.checked = v : i.value = v; });
}
const clearDraft = () => { try { localStorage.removeItem(DKEY()); } catch (_) {} };
// Ngày đang nhập: giữ nguyên sau khi lưu, nhớ cả khi tắt app
try { const p = localStorage.getItem('thuchi.pick'); if (p && p <= today()) pick = p; } catch (_) {}
const setPick = v => { pick = v && v <= today() ? v : today(); try { localStorage.setItem('thuchi.pick', pick); } catch (_) {} };

const scope = () => modal ? $('#sheet') : document;
const $$ = id => scope().querySelector('#' + id);
const num = id => { const v = $$(id); return v ? Number(String(v.value).replace(/\D/g, '')) || 0 : 0; };
const val = id => ($$(id) || {}).value || '';
const readTrip = () => ({ rong: num('rong'), thuong: num('thuong'), tip: num('tip'), bot: num('bot'), phiTen: val('phiTen'), phi: num('phi'), note: val('note').trim(), no: !!($$('no') || {}).checked });
function open(html, m) { modal = m; $('#sheet').innerHTML = html; $('#mask').classList.add('on'); }
function close() { modal = null; $('#mask').classList.remove('on'); $('#sheet').innerHTML = ''; }
const btns = (ok, cls = 'pri') => `<div class="row2"><button type="button" data-close="1">Huỷ</button><button type="button" class="${cls}" data-ok="1">${ok}</button></div>`;
const find = id => E().find(x => x.id === id);

function csv() {
  const R = range(), xs = E().filter(inR(R)).filter(e => e.t !== 'lv').sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : byTime(a, b));
  const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const head = ['Ngày', 'Giờ', 'Loại', 'App', 'Ròng', 'Thưởng', 'Tip', 'Trạm thu phí', 'Phí khác', 'Loại phí', 'Chi tiêu', 'Loại chi', 'Còn nợ', 'Ghi chú'];
  const lines = xs.map(e => e.t === 'thu'
    ? [vnDate(e.d), e.tm, 'Cuốc', APPS[e.app], e.rong, e.thuong, e.tip, e.bot, e.phi, e.phi ? e.phiTen : '', '', '', e.no ? 'Có' : '', e.note]
    : [vnDate(e.d), e.tm, e.t === 'pn' ? 'Phí năm' : 'Chi', '', '', '', '', '', '', '', e.amt, e.cat, '', e.note]);
  const text = '﻿' + [head, ...lines].map(r => r.map(q).join(',')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  a.download = 'thu-chi_' + R.a + '_' + R.b + '.csv'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

function settingsSheet() {
  const s = store.settings;
  open(`<h3>Cài đặt</h3><div class="f">${money('goal', 'Mục tiêu lãi mỗi ngày', s.goal, 'w', false)}
  <div class="w"><label for="cats">Loại chi (mỗi dòng một loại)</label><textarea id="cats" rows="6">${esc(s.chiCats.join('\n'))}</textarea></div>
  <div class="w"><label for="pcats">Loại phí năm (mỗi dòng một loại)</label><textarea id="pcats" rows="5">${esc((s.pnCats || []).join('\n'))}</textarea></div></div>
  <p class="cnt">${store.mode === 'local' ? 'Đang chạy chế độ thử: dữ liệu chỉ lưu trên trình duyệt này. Gắn Firebase để lưu online.' : 'Tài khoản: ' + esc(store.user && (store.user.email || store.user.name))}</p>
  ${store.mode === 'firebase' && store.user ? '<button type="button" class="btn2" data-logout="1" style="margin-top:0">Đăng xuất</button>' : ''}${btns('Lưu')}`,
  { ok() { const cats = val('cats').split('\n').map(x => x.trim()).filter(Boolean); const pc = val('pcats').split('\n').map(x => x.trim()).filter(Boolean); store.saveSettings({ goal: num('goal') || 1000000, chiCats: cats.length ? cats : s.chiCats, pnCats: pc.length ? pc : s.pnCats }); close(); go(); toast('Đã lưu cài đặt'); } });
}

document.addEventListener('click', async ev => {
  if (ev.target.id === 'mask') return close();
  const b = ev.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.tab) { tab = d.tab; try { localStorage.setItem('thuchi.tab', tab); } catch (_) {} go(); scrollTo(0, 0); }
  else if (d.add) { const i = $$(d.add); i.value = (num(d.add) + Number(d.v)).toLocaleString('vi-VN'); }
  else if (d.cat) { cat = d.cat; document.querySelectorAll('#chips button').forEach(x => x.classList.toggle('on', x.dataset.cat === cat)); }
  else if (d.newcat) open(`<h3>Thêm loại chi</h3><label for="ncat">Tên loại</label><input id="ncat" class="tx">${btns('Thêm')}`, { ok() { const n = val('ncat').trim(); if (!n) return toast('Gõ tên loại'); const c = store.settings.chiCats.slice(); c.splice(Math.max(0, c.length - 1), 0, n); cat = n; store.saveSettings({ chiCats: c }); close(); go(); } });
  else if (d.kind) { saveDraft(); pkind = d.kind; go(); }
  else if (d.cyc) { saveDraft(); pcyc = d.cyc; go(); }
  else if (d.pcat) { pcat = d.pcat; document.querySelectorAll('#pchips button').forEach(x => x.classList.toggle('on', x.dataset.pcat === pcat)); }
  else if (d.newpcat) open(`<h3>Thêm loại phí năm</h3><label for="ncat">Tên loại</label><input id="ncat" class="tx">${btns('Thêm')}`, { ok() { const n = val('ncat').trim(); if (!n) return toast('Gõ tên loại'); const c = (store.settings.pnCats || []).slice(); c.splice(Math.max(0, c.length - 1), 0, n); pcat = n; store.saveSettings({ pnCats: c }); close(); go(); } });
  else if (d.renew) {
    const e = find(d.renew); if (!e) return; renewOf = e.id; pkind = 'dk'; pcat = e.cat; pcyc = e.cyc || '1y'; clearDraft(); go();
    const a = $('#frm #amt'); if (a) a.value = nv(e.amt); const p = $('#frm #pre'); if (p) p.value = e.pre ?? 7; pnPaint();
    $('#frm').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  else if (d.unrenew) { renewOf = null; clearDraft(); go(); }
  else if (d.cal) { const e = find(d.cal); if (e) calSheet(e); }
  else if (d.ics) { const e = find(d.ics); if (e) { try { icsDownload(e); } catch (_) { toast('Không mở được lịch trên trình duyệt này'); } close(); } }
  else if (d.del) {
    const e = find(d.del); if (!e) return;
    if (e.no) return open(`<h3>Chưa xoá được</h3><p>Cuốc này khách còn nợ ${fmt(inc(e))}. Tick "Đã trả" trước rồi mới xoá được.</p><div class="row2"><button type="button" class="pri" data-close="1" style="grid-column:1/-1">Đã hiểu</button></div>`, { ok() {} });
    open(`<h3>Xoá khoản này?</h3><p>${e.t === 'thu' ? 'Cuốc ' + APPS[e.app] + ' lúc ' + esc(e.tm) + ', ' + fmt(inc(e)) : e.t === 'lv' ? 'Việc "' + esc(e.title) + '"' : esc(e.cat) + ', ' + fmt(e.amt)} ngày ${vnDate(e.d)}. Xoá rồi không lấy lại được.</p>${btns('Xoá', 'danger')}`, { ok() { store.remove(e.id); close(); toast('Đã xoá'); } });
  }
  else if (d.edit) {
    const e = find(d.edit); if (!e) return;
    const dt = `<div class="rng" style="margin:0 0 10px"><div><label for="ed">Ngày</label><input type="date" id="ed" value="${e.d}" max="${today()}"></div><div><label for="etm">Giờ</label><input type="time" id="etm" value="${esc(e.tm)}"></div></div>`;
    if (e.t === 'lv') return open(`<h3>Sửa việc</h3><div class="f"><div class="w"><label for="elt">Việc cần làm</label><input id="elt" class="tx" value="${esc(e.title)}"></div><div><label for="eld">Ngày</label><input type="date" id="eld" class="tx" value="${e.d}"></div><div><label for="eltm">Giờ</label><input type="time" id="eltm" class="tx" value="${esc(e.tm || '')}"></div><div class="w"><label for="note">Ghi chú</label><textarea id="note" rows="2">${esc(e.note)}</textarea></div></div>${btns('Lưu')}`,
      { ok() { const t = val('elt').trim(); if (!t) return toast('Gõ tên việc'); store.update(e.id, { title: t, d: val('eld') || e.d, tm: val('eltm'), note: val('note').trim() }); close(); toast('Đã lưu thay đổi'); } });
    if (e.t === 'pn') return open(`<h3>Sửa phí năm</h3><div class="f"><div class="w"><label for="ecat">Loại</label><select id="ecat">${[...new Set([...(store.settings.pnCats || []), e.cat])].map(c => `<option ${c === e.cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>${money('amt', 'Số tiền', e.amt, 'w', false)}
      <div><label for="ed2">Ngày chi</label><input type="date" id="ed2" class="tx" value="${e.d}"></div>${e.kind === 'dk' ? `<div><label for="enext">Hạn lần sau</label><input type="date" id="enext" class="tx" value="${esc(e.next || '')}"></div><div class="w"><label for="epre">Nhắc trước (số ngày)</label><input id="epre" class="tx" inputmode="numeric" value="${e.pre ?? 7}"></div>` : ''}
      <div class="w"><label for="note">Ghi chú</label><textarea id="note" rows="1">${esc(e.note)}</textarea></div></div>${btns('Lưu')}`,
      { ok() { const a = num('amt'); if (!a) return toast('Nhập số tiền'); const p = { cat: val('ecat'), amt: a, d: val('ed2') || e.d, note: val('note').trim() }; if (e.kind === 'dk') { p.next = val('enext') || e.next; p.pre = num('epre'); } store.update(e.id, p); close(); toast('Đã lưu thay đổi'); } });
    if (e.t === 'thu') open(`<h3>Sửa cuốc ${APPS[e.app]}</h3>${dt}${tripFields(e)}${btns('Lưu')}`, { ok() { store.update(e.id, { ...readTrip(), d: val('ed') || e.d, tm: val('etm') || e.tm }); close(); toast('Đã lưu thay đổi'); } });
    else open(`<h3>Sửa khoản chi</h3>${dt}<div class="f"><div class="w"><label for="ecat">Loại</label><select id="ecat">${[...new Set([...store.settings.chiCats, e.cat])].map(c => `<option ${c === e.cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>${money('amt', 'Số tiền', e.amt, 'w', false)}<div class="w"><label for="note">Ghi chú</label><textarea id="note" rows="1">${esc(e.note)}</textarea></div></div>${btns('Lưu')}`, { ok() { const a = num('amt'); if (!a) return toast('Nhập số tiền'); store.update(e.id, { cat: val('ecat'), amt: a, note: val('note').trim(), d: val('ed') || e.d, tm: val('etm') || e.tm }); close(); toast('Đã lưu thay đổi'); } });
  }
  else if (d.today) { saveDraft(); setPick(today()); go(); }
  else if (d.close) close();
  else if (d.ok && modal) modal.ok();
  else if (d.per) { per = d.per; ref = new Date(); go(); }
  else if (d.mv) { const m = Number(d.mv); if (per === 'ngay') ref.setDate(ref.getDate() + m); else if (per === 'tuan') ref.setDate(ref.getDate() + 7 * m); else if (per === 'thang') ref.setMonth(ref.getMonth() + m, 1); else ref.setFullYear(ref.getFullYear() + m); ref = new Date(ref); go(); }
  else if (d.lm) { saveDraft(); lref = new Date(lref.getFullYear(), lref.getMonth() + Number(d.lm), 1); go(); }
  else if (d.lday) { saveDraft(); lpick = d.lday; go(); }
  else if (d.pdf) { document.querySelectorAll('#rep details').forEach(x => x.open = true); setTimeout(() => window.print(), 50); }
  else if (d.csv) { try { csv(); } catch (_) { toast('Không tải được file trên trình duyệt này'); } }
  else if (d.set) settingsSheet();
  else if (d.login) { try { await store.signIn(); } catch (e) { toast('Đăng nhập lỗi: ' + (e.code || e.message)); } }
  else if (d.logout) { close(); await store.signOut(); }
});
document.addEventListener('change', ev => {
  const t = ev.target;
  if (t.id === 'dt') { saveDraft(); setPick(t.value); go(); }
  else if (t.id === 'pd' || t.id === 'pnext') pnPaint();
  else if (t.dataset.lvdone) { const e = find(t.dataset.lvdone); if (e) { store.update(e.id, { done: t.checked }); toast(t.checked ? 'Đã xong việc' : 'Đã bỏ đánh dấu xong'); } }
  else if (t.id === 'ld' && t.value) { lpick = t.value; lref = parse(t.value); saveDraft(); go(); }
  else if (t.id === 'rf' || t.id === 'rt') { if (t.id === 'rf') rFrom = t.value || rFrom; else rTo = t.value || rTo; go(); }
  else if (t.dataset.paid) { const e = find(t.dataset.paid); t.checked = false; if (!e) return; open(`<h3>Xác nhận khách đã trả?</h3><p>${esc(e.note || 'Khách')} trả ${fmt(inc(e))} cho cuốc ngày ${vnDate(e.d)}.</p>${btns('Đã trả')}`, { ok() { store.update(e.id, { no: false, paidAt: today() }); close(); toast('Đã xoá nợ'); } }); }
});
document.addEventListener('input', ev => { if (ev.target.closest('#frm')) { setTimeout(saveDraft, 0); pnPaint(); } if (ev.target.matches('.in input')) { const n = Number(ev.target.value.replace(/\D/g, '')); ev.target.value = n ? n.toLocaleString('vi-VN') : ''; } });
document.addEventListener('submit', async ev => {
  ev.preventDefault(); if (modal) return; const back = pick !== today();
  if (tab === 'lich') {
    const title = val('lt').trim(); if (!title) return toast('Gõ tên việc'); const d = val('ld') || lpick;
    const e = { t: 'lv', d, tm: val('ltm'), title, note: val('note').trim(), done: false };
    const id = await store.add(e); lpick = d; lref = parse(d); clearDraft(); go(); toast('Đã lưu việc'); calSheet({ ...e, id });
    return;
  }
  if (tab === 'pn') {
    const a = num('amt'); if (!a) return toast('Nhập số tiền'); const d = val('pd') || today();
    const e = { t: 'pn', d, tm: hm(), cat: pcat, amt: a, kind: pkind, note: val('note').trim() };
    if (pkind === 'dk') { e.cyc = pcyc; e.next = pnNext(); e.pre = num('pre'); if (!e.next) return toast('Chọn ngày hạn lần sau'); }
    const id = await store.add(e); if (renewOf) store.update(renewOf, { done: true });
    renewOf = null; clearDraft(); go(); toast('Đã lưu phí ' + pcat);
    if (pkind === 'dk') calSheet({ ...e, id });
    return;
  }
  if (tab === 'chi') { const a = num('amt'); if (!a) return toast('Nhập số tiền'); await store.add({ t: 'chi', d: pick, tm: hm(), cat, amt: a, note: val('note').trim() }); }
  else { const e = { t: 'thu', app: tab, d: pick, tm: hm(), ...readTrip() }; if (!inc(e)) return toast('Nhập tiền Ròng của cuốc'); await store.add(e); }
  const n = E().filter(e => e.t === 'thu' && e.app === tab && e.d === pick).length;
  const msg = (tab === 'chi' ? 'Đã lưu' : 'Đã lưu cuốc thứ ' + n) + (back ? ' cho ngày ' + vnDate(pick) : '');
  clearDraft(); go(); toast(msg);
});
// sang ngày mới khi app vẫn mở
document.addEventListener('visibilitychange', () => { if (document.hidden) saveDraft(); else if (ready) render(); });
addEventListener('pagehide', saveDraft);

store.init(() => { ready = true; go(); }).then(() => {
  if (store.mode === 'local') $('#modeNote').hidden = false;
}).catch(e => { console.error(e); $('#view').innerHTML = `<div class="card"><h2>Không tải được Firebase</h2><p class="cnt">Kiểm tra mạng hoặc file firebase-config.js. Lỗi: ${esc(e.message)}</p></div>`; });

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
