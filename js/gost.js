// Страница ролика для гостя: видео, своя ссылка, своя ветка. Без кода страницы или с «?demo»: ролик-объяснение и проба с именем на выдуманных людях, база не трогается.
import { TreeView, fromBase, nomer, still, word, behind } from './tree.js?v=472472ce';
import { showVideo } from './obrashenie.js?v=472472ce';
import { parse } from './ssylka.js?v=472472ce';
const $ = id => document.getElementById(id);
const LEVELS = [[0, 'Семечко'], [1, 'Росток'], [5, 'Ветка'], [15, 'Дерево'], [40, 'Роща']];
const query = new URLSearchParams(location.search), from = query.get('ot') || '';
const code = /^[a-z0-9]{6,20}$/.test(query.get('v') || '') ? query.get('v') : '', demo = !query.get('v');
const COMES = [0, 0, 1, 1, 3, 2, 0, 3]; // показ: кто по чьей ссылке придёт
const FRIENDS = 'Билал Оксана Степан Раиса Заур Алина Фёдор Луиза Султан Ксения Арби Полина Глеб Малика Иса Дарья'.split(' ');
const FILM = { kind: 'file', tall: true, src: 'video/derevo.mp4?v=1', poster: 'video/oblozhka.jpg?v=1' };
const view = TreeView($('tree'), demo ? { hint: 'Так дерево видит лидер: сверху те, кто привёл больше людей.' } : { where: 'в\u00a0вашей ветке', hint: 'Люди вашей ветки. Сверху те, кто привёл больше.' });
let me = null, people = [], screen = 'hello', timer = 0, db = null, coming = null, played = false;

function show(name) {
  screen = name;
  for (const s of ['hello', 'mine', 'tree']) $(s).hidden = s !== name;
  document.querySelectorAll('#tabs button').forEach(b => b.dataset.go === name ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  if (name !== 'tree') view.stop();
  if (name === 'mine') drawMine();
  if (name === 'tree') view.draw();
  scrollTo(0, 0);
}
function drawButtons() {
  const on = !!me?.shared;
  $('tabs').hidden = !on && !demo;
  document.querySelector('[data-go=mine]').hidden = !on;
  $('want').textContent = on ? 'Распространить' : demo ? 'Попробовать' : 'Хочу распространить';
}
function drawPage(p) {
  $('title').textContent = p.title; $('title').hidden = !p.title;
  $('text').textContent = p.text; $('text').hidden = !p.text;
  showVideo(p, $('media'), seen);
}

function drawMine(fresh) {
  const n = view.tree.map.get(me.id), c = behind(n), i = LEVELS.findLastIndex(l => c >= l[0]), next = LEVELS[i + 1];
  $('meName').textContent = demo ? n.name : 'Ваш номерок: ' + me.num; $('meCount').textContent = c; $('meWord').textContent = word(c) + ' в вашей ветке';
  $('levelName').textContent = 'Уровень: ' + LEVELS[i][1];
  $('levelBar').style.transform = `scaleX(${next ? (c - LEVELS[i][0]) / (next[0] - LEVELS[i][0]) : 1})`;
  $('levelNext').textContent = next ? `До уровня «${next[1]}»: ещё ${next[0] - c} ${word(next[0] - c)}` : 'Это самый высокий уровень';
  $('meFrom').textContent = n.kids.length ? `По вашей ссылке: ${n.kids.length}. Через ваших людей:\u00a0${c - n.kids.length}.`
    : 'Пока никого. Человек появится здесь, когда откроет вашу ссылку.';
  $('meKids').replaceChildren(...n.kids.slice(0, 60).map(k => view.card(k, id => { view.openCard(id); show('tree'); }, k.id === fresh)));
}

const root = () => ({ id: 0, p: null, name: '№ ' + me.num });
// Своя ветка из базы. Не загрузилась: старые числа остаются, строка об этом.
async function load() {
  if (demo || !me?.shared) return;
  try { view.set(fromBase(root(), await db.branch(code, me.uid)), 0); $('netMine').hidden = true; } catch { $('netMine').hidden = false; }
  if (screen === 'mine') drawMine(); else if (screen === 'tree') view.draw();
}
// Записать приход. Не вышло: следующее нажатие попробует ещё раз.
function come() {
  return coming ||= db.enter(code, from).then(r => { me = { ...r, id: 0, num: nomer(r.uid) }; view.set([root()], 0); drawButtons(); }).catch(e => { coming = null; throw e; });
}
async function seen() {
  played = true; if (demo) return;
  try { await come(); if (!me.seen) { await db.mark(code, 'seen'); me.seen = true; } } catch { /* видео идёт и без счёта */ }
}

$('want').onclick = async () => {
  if (me?.shared) { show('mine'); return; }
  if (demo) { $('nameBad').hidden = true; $('name').showModal(); return; }
  const b = $('want'); b.disabled = true; b.textContent = 'Готовлю ссылку…'; $('wantError').hidden = true;
  try {
    await come(); if (!me.shared) { await db.mark(code, 'shared'); me.shared = true; }
    show('mine'); load();
  } catch { $('wantError').hidden = false; }
  b.disabled = false; drawButtons();
};

$('share').onclick = async () => {
  if (demo) { $('sheet').showModal(); return; }
  const url = `${location.origin}${location.pathname}?v=${code}&ot=${me.uid}`, text = ($('title').textContent || 'Видеообращение') + '. Посмотрите и передайте дальше';
  if (navigator.share) { try { await navigator.share({ text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  $('linkText').value = text + ': ' + url; $('wa').href = 'https://wa.me/?text=' + encodeURIComponent($('linkText').value);
  $('copy').textContent = 'Скопировать'; $('link').showModal();
};
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText($('linkText').value); } catch { $('linkText').select(); document.execCommand('copy'); }
  $('copy').textContent = 'Скопировано';
};
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => { show(b.dataset.go); if (b.dataset.go !== 'hello') load(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && screen !== 'hello') load(); });

async function startDemo() {
  document.body.classList.add('demo'); $('modeOut').hidden = !query.has('demo');
  for (const id of ['mode', 'own', 'act', 'lead']) $(id).hidden = false;
  $('counts').textContent = 'Впишите своё имя, получите ссылку и посмотрите, как растёт ваше дерево.';
  drawPage({ ...FILM, title: '', text: '' });
  $('nameText').oninput = () => { $('nameBad').hidden = true; };
  people = (await import('./demo.js?v=472472ce')).demoPeople(); view.set(people); view.openList(); view.stop();
  $('nameForm').onsubmit = e => {
    e.preventDefault(); const name = $('nameText').value.trim().replace(/\s+/g, ' ');
    if (!name) { $('nameBad').hidden = false; $('nameText').focus(); return; }
    $('nameText').blur(); $('name').close(); const id = people.length;
    people.push({ id, p: 0, name, seen: played, shared: true }); view.set(people, id); me = { id, shared: true }; show('mine'); drawButtons();
  };
  $('lead').onclick = () => { view.openList(); show('tree'); };
  $('try').onsubmit = e => {
    e.preventDefault(); const v = parse($('tryLink').value); $('tryBad').hidden = !!v; $('tryLink').blur();
    if (v) { drawPage({ ...v, title: 'Здесь будет название', text: 'Здесь будет ваш текст, если он нужен.' }); scrollTo(0, 0); }
  };
  $('simulate').onclick = () => {
    $('sheet').close(); $('share').disabled = true; clearInterval(timer);
    const ids = [me.id]; let i = 0; scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' });
    timer = setInterval(() => {
      const id = people.length; people.push({ id, p: ids[COMES[i]], name: friend(id), seen: true, shared: COMES.includes(i + 1) }); i++; ids.push(id); view.set(people, me.id);
      if (screen === 'mine') drawMine(id); else if (screen === 'tree' && view.view !== 'map') view.draw();
      if (i === COMES.length) { clearInterval(timer); $('share').disabled = false; }
    }, still ? 50 : 750);
  };
  drawButtons();
}
// Имена друзей не повторяются: второй круг идёт с буквой
function friend(id) { const k = id - 151, n = Math.max(0, Math.floor(k / FRIENDS.length)); return FRIENDS[k % FRIENDS.length] + (n ? ' ' + 'БВГДЗ'[(n - 1) % 5] + '.' : ''); }
async function start() {
  const none = t => { $('title').hidden = true; $('text').textContent = t; };
  document.title = 'Видеообращение';
  if (!code) { none('Такой страницы нет. Проверьте, целиком ли скопирована ссылка.'); return; }
  db = await import('./db.js?v=472472ce');
  const read = async () => {
    $('netHello').hidden = true; let p;
    try { p = await db.page(code); } catch { $('text').hidden = true; $('netHello').hidden = false; return; }
    if (!p) { none('Такой страницы нет. Проверьте, целиком ли скопирована ссылка.'); return; }
    if (!p.on) { none('Эта страница закрыта.'); return; }
    drawPage(p); if (p.title) document.title = p.title; $('act').hidden = false; drawButtons();
    come().then(load).catch(() => { /* запишем при следующем нажатии */ });
  };
  $('again').onclick = read; read();
}
show('hello'); demo ? startDemo() : start();
