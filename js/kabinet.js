// Кабинет: страницы роликов и дерево каждой. Пускает правило базы, а не эта страница.
import { TreeView, fromBase, nomer, word, ROOT } from './tree.js?v=32167771';
import { showVideo } from './obrashenie.js?v=32167771';
import { parse, NAMES } from './ssylka.js?v=32167771';
import * as db from './db.js?v=32167771';
const $ = id => document.getElementById(id);
const NOTES = 'derevo-kto', PEOPLE = 'derevo-lyudi-';
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
let list = [], page = null, rows = [], notes = read(NOTES, {}), picked = null;
const view = TreeView($('tree'), { hint: 'Нажмите на номерок, чтобы открыть его ветку и подписать, кто это.', onSign: ask });
const say = (id, text, bad) => { $(id).textContent = text; $(id).classList.toggle('bad', !!bad); };

function show(name) {
  for (const s of ['door', 'home', 'page']) $(s).hidden = s !== name;
  $('tree').hidden = name !== 'page'; if (name !== 'page') view.stop();
  scrollTo(0, 0);
}

// Все страницы
async function loadList() {
  try { list = await db.pages(); drawList(); } catch { say('listState', 'Нет связи. Список не загрузился.', true); }
}
function drawList() {
  say('listState', list.length ? '' : 'Пока пусто. Вставьте ссылку на видео выше.');
  $('pages').replaceChildren(...list.map(p => {
    const li = document.createElement('li'), b = document.createElement('button'), t = document.createElement('span'), n = document.createElement('b'), s = document.createElement('small'), c = document.createElement('strong');
    n.textContent = p.title || 'Без названия'; s.textContent = `${new Date(p.at).toLocaleDateString('ru-RU')}, ${NAMES[p.kind]}${p.on ? '' : ', закрыта'}`;
    c.textContent = '…'; db.count(p.code).then(x => { c.textContent = x; b.setAttribute('aria-label', `${n.textContent}, ${x} ${word(x)}`); }, () => { c.textContent = '?'; });
    t.append(n, s); b.append(t, c); b.onclick = () => openPage(p); li.append(b); return li;
  }));
}
$('url').oninput = () => say('newState', '');
$('new').onsubmit = async e => {
  e.preventDefault(); const v = parse($('url').value.trim());
  if (!v) { say('newState', 'Не вижу ссылку на ролик. Подходят YouTube, VK Видео и Rutube.', true); return; }
  $('create').disabled = true; say('newState', 'Создаю страницу…');
  const p = { ...v, title: $('newTitle').value.trim(), text: $('newText').value.trim() };
  try {
    const code = await db.create(p); $('new').reset(); say('newState', '');
    const made = { ...p, code, on: true, at: Date.now() }; list.unshift(made); drawList(); openPage(made);
  } catch { say('newState', 'Страница не создана: нет связи. Нажмите ещё раз.', true); }
  $('create').disabled = false;
};

// Одна страница
const link = () => new URL('./?v=' + page.code, location.href).href;
function openPage(p) {
  page = p; rows = read(PEOPLE + p.code, []); refresh(); view.openCard(0); show('page'); view.draw(); drawPage(); say('pageState', ''); loadPeople();
}
function drawPage() {
  $('pageTitle').textContent = page.title || 'Без названия'; $('pageText').textContent = page.text; $('pageText').hidden = !page.text;
  $('pageLink').textContent = link().replace(/^https?:\/\//, ''); $('pageLink').href = link(); $('turn').textContent = page.on ? 'Закрыть страницу для людей' : 'Снова открыть страницу';
  showVideo(page, $('media'));
}
const refresh = () => view.set(fromBase({ id: 0, p: null, name: ROOT }, rows, notes));
// Старых людей держим на телефоне, из базы берём новых и тех, кто с тех пор включил видео или взял ссылку
async function loadPeople() {
  const p = page;
  try {
    const more = await db.people(p.code, rows.reduce((m, r) => Math.max(m, r.upd), 0)); if (page !== p) return;
    const all = new Map(rows.map(r => [r.uid, r])); for (const r of more) all.set(r.uid, r);
    const was = JSON.stringify(rows); rows = [...all.values()]; if (JSON.stringify(rows) === was) return;
    write(PEOPLE + p.code, rows); refresh(); if (!$('page').hidden) view.draw();
  } catch { say('pageState', 'Нет связи. Числа могут быть старыми.', true); }
}
$('refresh').onclick = () => { say('pageState', ''); loadPeople(); };
$('back').onclick = () => { page = null; $('media').replaceChildren(); drawList(); show('home'); };
$('send').onclick = async () => {
  const text = (page.title || 'Видеообращение') + '. Посмотрите и передайте дальше';
  if (navigator.share) { try { await navigator.share({ text, url: link() }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text + ': ' + link()); say('pageState', 'Ссылка скопирована. Вставьте её в сообщение.'); } catch { say('pageState', 'Скопируйте ссылку выше.'); }
};
$('turn').onclick = async () => {
  const p = page, on = !p.on;
  try { await db.change(p.code, { on }); p.on = on; drawPage(); say('pageState', on ? 'Страница снова открыта.' : 'Страница закрыта. Люди её не увидят, дерево осталось у вас.'); } catch { say('pageState', 'Не получилось: нет связи. Нажмите ещё раз.', true); }
};

// Подпись «кто это»: одна на все страницы, живёт только на этом устройстве
function ask(n) { picked = n; $('whoTitle').textContent = 'Номерок ' + nomer(n.uid); $('whoName').value = notes[n.uid] || ''; $('who').showModal(); }
$('whoSave').onclick = () => {
  const v = $('whoName').value.trim().replace(/\s+/g, ' ');
  if (v) notes[picked.uid] = v; else delete notes[picked.uid];
  if (!write(NOTES, notes)) { $('whoTitle').textContent = 'Подпись не сохранилась: память браузера закрыта'; return; }
  $('who').close(); refresh(); view.draw();
};
$('whoClose').onclick = () => $('who').close();

$('saveOwner').onclick = async () => {
  try { await db.setStaff($('emails').value.split(/[\s,]+/).map(x => x.trim().toLowerCase()).filter(Boolean)); say('ownerState', 'Сохранено.'); }
  catch { say('ownerState', 'Не сохранилось. Менять список может только автор программы.', true); }
};
document.addEventListener('visibilitychange', () => { if (!document.hidden && page) loadPeople(); });
$('login').onclick = async () => { try { await db.login(); } catch { $('doorText').textContent = 'Вход не получился. Откройте эту страницу в Chrome или Safari и нажмите ещё раз.'; } };
$('leave').onclick = $('logout').onclick = () => db.logout();
db.onUser(async user => {
  $('login').hidden = !!user; $('leave').hidden = !user;
  if (!user?.ok) {
    page = null; list = []; rows = [];
    try { Object.keys(localStorage).filter(k => k.startsWith(PEOPLE)).forEach(k => localStorage.removeItem(k)); } catch { /* хранилище закрыто */ }
    $('doorText').textContent = !user ? 'Вход только для Саид-Ахмеда Якубовича и тех, кому он разрешил.' : user.denied ? `Почте ${user.email} кабинет не открыт.` : 'Нет связи с базой. Обновите страницу.';
    show('door'); return;
  }
  show('home'); loadList();
  try { $('emails').value = (await db.getStaff()).join('\n'); } catch { /* список почт не нужен для работы */ }
}).catch(() => { $('doorText').textContent = 'Нет связи. Обновите страницу.'; });
