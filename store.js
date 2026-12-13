// Lớp dữ liệu: Firebase (Firestore + đăng nhập Google) nếu có cấu hình, nếu không thì lưu trong trình duyệt.
import { firebaseConfig } from './firebase-config.js';

const V = '13.4.0';
const CDN = `https://www.gstatic.com/firebasejs/${V}/`;

const pad = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());

// Chỉ nghe thay đổi trực tiếp cho khoảng gần đây để tiết kiệm lượt đọc Firestore (gói miễn phí).
// Các khoảng cũ hơn được tải một lần khi cần (thống kê năm, tháng trước…).
function liveFrom() { const d = new Date(); d.setDate(1); d.setDate(d.getDate() - 7); return iso(d); }

const DEFAULT_SETTINGS = { goal: 1000000, chiCats: ['Sạc', 'Ăn uống', 'Bảo dưỡng', 'Rửa xe', 'Gửi xe', 'Trạm thu phí', 'Khác'], pnCats: ['Đăng kiểm', 'Bảo hiểm xe', 'Phí đường bộ', 'Bảo dưỡng lớn', 'Thay lốp', 'Sửa chữa', 'Khác'] };

export function createStore(onChange) {
  const entries = new Map();
  let settings = { ...DEFAULT_SETTINGS };
  const fetched = []; // các khoảng [a,b] đã tải
  const emit = () => onChange && onChange();
  let impl;

  const api = {
    mode: firebaseConfig ? 'firebase' : 'local',
    user: null,
    all: () => [...entries.values()],
    get settings() { return settings; },
    async init(onAuth) { impl = firebaseConfig ? await firebaseImpl(onAuth) : localImpl(onAuth); },
    add: e => impl.add(e),
    update: (id, patch) => impl.update(id, patch),
    remove: id => impl.remove(id),
    saveSettings: s => { settings = { ...settings, ...s }; emit(); return impl.saveSettings(settings); },
    ensureRange: (a, b) => impl.ensureRange(a, b),
    signIn: () => impl.signIn(),
    signOut: () => impl.signOut(),
  };

  function localImpl(onAuth) {
    const KEY = 'thuchi.v1.entries', SKEY = 'thuchi.v1.settings';
    try { (JSON.parse(localStorage.getItem(KEY)) || []).forEach(e => entries.set(e.id, e)); } catch (_) {}
    try { settings = { ...settings, ...(JSON.parse(localStorage.getItem(SKEY)) || {}) }; } catch (_) {}
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify([...entries.values()])); } catch (_) {} emit(); };
    api.user = { name: 'Thử trên máy này', local: true };
    setTimeout(() => onAuth(api.user), 0);
    return {
      async add(e) { const id = 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); entries.set(id, { ...e, id, createdAt: Date.now() }); save(); return id; },
      async update(id, p) { const e = entries.get(id); if (e) { entries.set(id, { ...e, ...p }); save(); } },
      async remove(id) { entries.delete(id); save(); },
      async saveSettings(s) { try { localStorage.setItem(SKEY, JSON.stringify(s)); } catch (_) {} },
      async ensureRange() {},
      async signIn() {}, async signOut() {},
    };
  }

  async function firebaseImpl(onAuth) {
    const [{ initializeApp }, A, F] = await Promise.all([
      import(CDN + 'firebase-app.js'), import(CDN + 'firebase-auth.js'), import(CDN + 'firebase-firestore.js')]);
    const app = initializeApp(firebaseConfig);
    const auth = A.getAuth(app);
    let db;
    try { db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) }); }
    catch (_) { db = F.getFirestore(app); }
    let unsubs = [], col = null, userDoc = null;
    const put = snap => snap.docChanges ? snap.docChanges().forEach(ch => {
      if (ch.type === 'removed') entries.delete(ch.doc.id); else entries.set(ch.doc.id, { ...ch.doc.data(), id: ch.doc.id });
    }) : snap.forEach(d => entries.set(d.id, { ...d.data(), id: d.id }));
    A.getRedirectResult(auth).catch(() => {});
    A.onAuthStateChanged(auth, async u => {
      unsubs.forEach(f => f()); unsubs = []; entries.clear(); fetched.length = 0;
      if (!u) { api.user = null; onAuth(null); return; }
      api.user = { name: u.displayName || u.email, email: u.email, uid: u.uid };
      col = F.collection(db, 'users', u.uid, 'entries');
      userDoc = F.doc(db, 'users', u.uid);
      unsubs.push(F.onSnapshot(F.query(col, F.where('d', '>=', liveFrom())), s => { put(s); emit(); }, err => console.error(err)));
      // Phí năm (đăng kiểm, bảo hiểm…): ít khoản, luôn tải hết để tính năm và nhắc hạn
      unsubs.push(F.onSnapshot(F.query(col, F.where('t', '==', 'pn')), s => { put(s); emit(); }, err => console.error(err)));
      unsubs.push(F.onSnapshot(F.query(col, F.where('no', '==', true)), s => { put(s); emit(); }, err => console.error(err)));
      unsubs.push(F.onSnapshot(userDoc, s => { if (s.exists()) settings = { ...DEFAULT_SETTINGS, ...(s.data().settings || {}) }; emit(); }));
      onAuth(api.user);
    });
    return {
      async add(e) { const r = F.doc(col); entries.set(r.id, { ...e, id: r.id }); emit(); F.setDoc(r, { ...e, createdAt: F.serverTimestamp() }); return r.id; },
      async update(id, p) { const e = entries.get(id); if (e) entries.set(id, { ...e, ...p }); emit(); F.updateDoc(F.doc(col, id), p); },
      async remove(id) { entries.delete(id); emit(); F.deleteDoc(F.doc(col, id)); },
      async saveSettings(s) { F.setDoc(userDoc, { settings: s }, { merge: true }); },
      async ensureRange(a, b) {
        const lf = liveFrom(); if (!col || a >= lf) return;
        const to = b < lf ? b : iso(new Date(new Date(lf).getTime() - 864e5));
        if (fetched.some(([x, y]) => x <= a && y >= to)) return;
        fetched.push([a, to]);
        const s = await F.getDocs(F.query(col, F.where('d', '>=', a), F.where('d', '<=', to)));
        put(s); emit();
      },
      async signIn() {
        const p = new A.GoogleAuthProvider();
        try { await A.signInWithPopup(auth, p); }
        catch (e) { if (e && ['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment'].includes(e.code)) await A.signInWithRedirect(auth, p); else throw e; }
      },
      async signOut() { await A.signOut(auth); },
    };
  }
  return api;
}
