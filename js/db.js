// База: Firestore. У каждого ролика своя страница pages/<код> и свои люди pages/<код>/people/<uid>.
// Гость входит без имени (анонимно), кабинет через Google. Два отдельных входа не мешают друг другу в одном браузере.
import { FB } from './config.js?v=472472ce';
const SDK = 'https://www.gstatic.com/firebasejs/10.14.1/firebase-';
const open = {};

function connect(name) {
  return open[name] ||= (async () => {
    const [a, u, f] = await Promise.all(['app', 'auth', 'firestore'].map(m => import(SDK + m + '.js')));
    const app = a.initializeApp(FB, name), auth = u.getAuth(app);
    await auth.authStateReady();
    return { u, f, auth, base: f.getFirestore(app) };
  })().catch(e => { delete open[name]; throw e; });
}
const human = d => { const q = d.data({ serverTimestamps: 'estimate' }); return { uid: d.id, p: q.p, at: q.at.toMillis(), upd: q.upd.toMillis(), seen: q.seen, shared: q.shared }; };

// Плохая связь: ждём ответ 5 секунд, до трёх попыток
async function again(url, n = 3) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 5000);
  try { return await fetch(url, { signal: stop.signal }); } catch (e) { if (n < 2) throw e; } finally { clearTimeout(t); }
  return again(url, n - 1);
}
// Страницу ролика читаем без библиотеки: видео появляется быстрее. null: такой страницы нет
export async function page(code) {
  const r = await again(`https://firestore.googleapis.com/v1/projects/${FB.projectId}/databases/(default)/documents/pages/${code}?key=${FB.apiKey}`);
  if (r.status === 404) return null;
  if (!r.ok) throw Error('page ' + r.status);
  const q = (await r.json()).fields;
  return { title: q.title.stringValue, text: q.text.stringValue, kind: q.kind.stringValue, ref: q.ref.stringValue, tall: q.tall.booleanValue, on: q.on.booleanValue };
}

// Гость пришёл: записать один раз, по чьей ссылке. Повторный приход ничего не меняет.
export async function enter(code, from) {
  const { u, f, auth, base } = await connect('gost');
  if (!auth.currentUser) await u.signInAnonymously(auth);
  const uid = auth.currentUser.uid, one = id => f.doc(base, 'pages', code, 'people', id);
  const good = from && from !== uid && /^[\w-]{10,128}$/.test(from);
  return f.runTransaction(base, async t => {
    const old = await t.get(one(uid)); if (old.exists()) return human(old);
    const up = good ? await t.get(one(from)) : null, has = !!up && up.exists() && up.data().path.length < 100;
    t.set(one(uid), { p: has ? from : '', path: has ? [...up.data().path, from] : [], seen: false, shared: false, at: f.serverTimestamp(), upd: f.serverTimestamp() });
    return { uid, p: has ? from : '', seen: false, shared: false };
  });
}
export async function mark(code, what) { // what: seen или shared
  const { f, auth, base } = await connect('gost');
  await f.updateDoc(f.doc(base, 'pages', code, 'people', auth.currentUser.uid), { [what]: true, upd: f.serverTimestamp() });
}
export async function branch(code, uid) {
  const { f, base } = await connect('gost');
  return (await f.getDocs(f.query(f.collection(base, 'pages', code, 'people'), f.where('path', 'array-contains', uid)))).docs.map(human);
}

// Кабинет
export async function onUser(cb) {
  const { u, f, auth, base } = await connect('kabinet');
  u.onAuthStateChanged(auth, async user => {
    if (!user) return cb(null);
    let ok = true, denied = false;
    try { await f.getDoc(f.doc(base, 'config', 'staff')); } catch (e) { ok = false; denied = e.code === 'permission-denied'; }
    cb({ email: user.email, ok, denied });
  });
}
export async function login() { const { u, auth } = await connect('kabinet'); await u.signInWithPopup(auth, new u.GoogleAuthProvider()); }
export async function logout() { const { u, auth } = await connect('kabinet'); await u.signOut(auth); }
export async function pages() {
  const { f, base } = await connect('kabinet');
  return (await f.getDocs(f.query(f.collection(base, 'pages'), f.orderBy('at', 'desc'), f.limit(100)))).docs.map(d => ({ code: d.id, ...d.data({ serverTimestamps: 'estimate' }), at: d.data({ serverTimestamps: 'estimate' }).at.toMillis() }));
}
export async function count(code) { const { f, base } = await connect('kabinet'); return (await f.getCountFromServer(f.collection(base, 'pages', code, 'people'))).data().count; }
export async function create(p) {
  const { f, base } = await connect('kabinet'), code = [...crypto.getRandomValues(new Uint8Array(10))].map(x => 'abcdefghjkmnpqrstuvwxyz23456789'[x % 31]).join('');
  await f.setDoc(f.doc(base, 'pages', code), { ...p, on: true, at: f.serverTimestamp() }); return code;
}
export async function change(code, part) { const { f, base } = await connect('kabinet'); await f.updateDoc(f.doc(base, 'pages', code), part); }
// Только новые и изменившиеся. Минута запаса: запись могла дойти с опозданием.
export async function people(code, after) {
  const { f, base } = await connect('kabinet');
  return (await f.getDocs(f.query(f.collection(base, 'pages', code, 'people'), f.where('upd', '>', f.Timestamp.fromMillis(Math.max(0, after - 60e3)))))).docs.map(human);
}
export async function getStaff() {
  const { f, base } = await connect('kabinet'), s = await f.getDoc(f.doc(base, 'config', 'staff'));
  return s.exists() ? s.data().emails : [];
}
export async function setStaff(emails) { const { f, base } = await connect('kabinet'); await f.setDoc(f.doc(base, 'config', 'staff'), { emails }); }
