// Экран дерева: карточки, «Всё сразу» (солнце) и список. Один на страницу гостя, демо и кабинет.
import { TreeSun } from './map.js?v=472472ce';
export const ROOT = 'Саид-Ахмед Якубович';
export const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
export const word = n => { const a = n % 10, b = n % 100; return a > 1 && a < 5 && (b < 12 || b > 14) ? 'человека' : 'человек'; };
export const behind = n => n.size - 1;
const COLORS = ['#36b8ff', '#ff8cc8', '#5fd068', '#ff9a45', '#b99bff', '#4fd6cf'];
const TOP = 100; // строк в списке
const HTML = `<div class="treeTop">
  <div><strong id="total"></strong><span id="totalWord"></span></div>
  <div class="switch" role="group" aria-label="Вид дерева"><button data-view="cards">Карточки</button><button data-view="map">Всё сразу</button><button data-view="list">Список</button></div>
</div>
<p id="sums"></p>
<div id="cards"><nav id="path" aria-label="Путь от начала дерева"></nav><div id="board"><svg id="cords" aria-hidden="true"></svg><div id="focus"></div><div id="kids" class="grid"></div></div></div>
<div id="map" hidden>
  <canvas id="canvas" role="img" aria-label="Всё дерево солнцем: в середине начало, каждое кольцо это следующее приглашение"></canvas>
  <button id="picked" class="sticker"><span><b></b><small></small></span><i>Карточка</i></button>
  <div id="kin" role="group" aria-label="Люди этой ветки"></div>
  <button class="btn red" id="grow">Показать рост</button>
</div>
<div id="list" hidden><h2>Кто сколько привёл</h2><p id="listHint"></p><ol id="rows" class="rows"></ol></div>`;

// list: [{ id, p, name }], у начала p === null
export function buildTree(list) {
  const m = new Map(list.map(q => [q.id, { ...q, kids: [], size: 1, depth: 0 }]));
  let root;
  for (const n of m.values()) { if (n.p === null) root = n; else m.get(n.p)?.kids.push(n); }
  (function walk(n, d) { n.depth = d; n.size = 1; n.leaves = 0; for (const k of n.kids) { walk(k, d + 1); n.size += k.size; n.leaves += k.leaves; } if (!n.kids.length) n.leaves = 1; })(root, 0);
  return { root, map: m };
}

// Номерок человека считаем из его кода в базе: он один на всех страницах, отдельно хранить не нужно
export function nomer(uid) { let h = 2166136261; for (const c of uid) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return 100000 + h % 900000; }
// Люди из базы по порядку прихода. notes: пометки «кто это» с этого телефона
export function fromBase(root, rows, notes = {}) {
  const all = [...rows].sort((a, b) => a.at - b.at), id = new Map(all.map((r, i) => [r.uid, i + 1]));
  return [root, ...all.map((r, i) => ({ ...r, id: i + 1, p: id.get(r.p) ?? root.id, name: notes[r.uid] || '№ ' + nomer(r.uid) }))];
}

// opt: where (слова после числа), hint (под заголовком списка), onSign (подписать человека, только кабинет)
export function TreeView(box, opt = {}) {
  box.innerHTML = HTML;
  const $ = id => box.querySelector('#' + id);
  let tree = buildTree([{ id: 0, p: null, name: ROOT }]), me = null, view = 'cards', focusId = 0, sunId = 0, pickedId = 0;
  const get = id => tree.map.get(id);
  const label = n => n.id === me ? 'Вы: ' + n.name : n.name;
  const bySize = list => [...list].sort((a, b) => b.size - a.size || a.id - b.id);
  function colorOf(n) {
    if (n.id === me) return '#ffffff';
    if (!n.depth) return '#ff5a3c';
    while (n.depth > 1) n = get(n.p);
    return COLORS[tree.root.kids.indexOf(n) % COLORS.length];
  }
  function card(n, go, pop) {
    const b = document.createElement(go ? 'button' : 'div');
    b.className = 'card' + (pop ? ' pop' : ''); b.style.setProperty('--c', colorOf(n));
    const t = document.createElement('b'), c = document.createElement('span');
    t.textContent = label(n); c.textContent = behind(n); b.append(t, c);
    if (go) { b.setAttribute('aria-label', `${label(n)}, в ветке ${behind(n)} ${word(behind(n))}`); b.onclick = () => go(n.id); }
    return b;
  }
  function setTotal(c) { $('total').textContent = c; $('totalWord').textContent = word(c) + '\u00a0' + (opt.where || 'в\u00a0дереве'); }
  const did = n => n.seen === undefined ? '' : (n.seen ? 'видео включил' : 'видео не включил') + (n.shared ? ', взял ссылку' : '');
  function draw() {
    const all = [...tree.map.values()].filter(n => n.depth), sum = k => all.filter(n => n[k]).length;
    $('sums').textContent = all.length ? `Включили видео: ${sum('seen')}. Взяли свою ссылку: ${sum('shared')}.` : '';
    setTotal(behind(tree.root)); $('grow').hidden = tree.map.size < 5;
    box.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === view));
    for (const v of ['cards', 'map', 'list']) $(v).hidden = v !== view;
    if (view !== 'map') sun.stop();
    if (view === 'map') drawSun(get(sunId) ? sunId : tree.root.id); else if (view === 'cards') drawCards(); else drawList();
  }
  function openCard(id) { focusId = id; view = 'cards'; draw(); }
  function openList() { view = 'list'; draw(); }
  function drawList() {
    const all = bySize([...tree.map.values()].filter(n => n.depth && n.kids.length)), top = all.slice(0, TOP);
    $('listHint').textContent = !all.length ? 'Пока никто никого не привёл.' : (opt.hint || '') + (all.length > TOP ? ` Показаны первые ${TOP} из ${all.length}.` : '');
    $('rows').replaceChildren(...top.map(n => {
      const li = document.createElement('li'), b = document.createElement('button'), t = document.createElement('span'), name = document.createElement('b'), s = document.createElement('small'), c = document.createElement('strong');
      name.textContent = label(n); s.textContent = `сам привёл: ${n.kids.length}`; c.textContent = behind(n);
      b.style.setProperty('--c', colorOf(n)); b.setAttribute('aria-label', `${label(n)}: всего ${behind(n)}, сам привёл ${n.kids.length}`);
      t.append(name, s); b.append(t, c); b.onclick = () => openCard(n.id); li.append(b); return li;
    }));
  }
  function drawCards() {
    const n = get(focusId), chain = []; let q = n;
    while (q) { chain.unshift(q); q = get(q.p); }
    $('path').replaceChildren(...chain.slice(0, -1).map(x => { const b = document.createElement('button'); b.textContent = '← ' + label(x); b.onclick = () => go(x.id); return b; }));
    $('path').scrollLeft = 9999;
    const f = card(n, null, true), s = document.createElement('small');
    s.textContent = word(behind(n)) + ' в ветке'; f.append(s);
    if (n.depth) { const w = document.createElement('small'); w.textContent = did(n); f.append(w); if (opt.onSign) { const e = document.createElement('button'); e.className = 'sign'; e.textContent = 'Подписать'; e.onclick = () => opt.onSign(n); f.append(e); } } $('focus').replaceChildren(f);
    const kids = bySize(n.kids).map((k, i) => { const c = card(k, go, true); c.style.animationDelay = i * 45 + 'ms'; return c; });
    if (!kids.length) { const e = document.createElement('p'); e.className = 'empty'; e.textContent = n.depth ? 'По этой ссылке пока никто не пришёл.' : 'Пока никого. Первый человек появится здесь.'; kids.push(e); }
    $('kids').replaceChildren(...kids); cords();
  }
  function go(id) { focusId = id; drawCards(); scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' }); }
  function cords() { // размеры без учёта анимации: offset*, а не getBoundingClientRect
    const f = $('focus'), g = $('kids'), x = f.offsetLeft + f.offsetWidth / 2, y = f.offsetTop + f.offsetHeight;
    const list = [...g.querySelectorAll('.card')], row = list.length ? list[0].offsetTop : 0;
    const gap = parseFloat(getComputedStyle(g).columnGap) / 2;
    $('cords').innerHTML = list.map(c => {
      if (c.offsetTop > row) { // ряд ниже первого: линия идёт в просвете между карточками и входит сбоку
        const L = g.offsetLeft + c.offsetLeft, G = L - gap, T = g.offsetTop + row, M = g.offsetTop + c.offsetTop + c.offsetHeight / 2;
        return `<path data-side d="M${x} ${y}C${x} ${y + 34} ${G} ${y + 22} ${G} ${T}V${M}H${L + 4}"/>`;
      }
      const X = g.offsetLeft + c.offsetLeft + c.offsetWidth / 2, Y = g.offsetTop + c.offsetTop + 6, m = Math.min(Y, y + 60);
      return `<path d="M${x} ${y}C${x} ${y + 34} ${X} ${y + 22} ${X} ${m}V${Y}"/>`;
    }).join('');
  }

  // Солнце: sunId стоит в середине, pickedId показан в строке под солнцем
  const sun = TreeSun($('canvas'), { colorOf, kidColor, label, isMe: n => n.id === me });
  function kidColor(k, i, count) { // у корня цвета как на карточках, глубже у каждого человека свой
    if (k.depth === 1 || k.id === me) return colorOf(k);
    return COLORS[i && i === count - 1 && i % COLORS.length === 0 ? 3 : i % COLORS.length];
  }
  function drawSun(id, move) {
    sunId = id; sun.show(tree, id, move && !still); tell(get(id));
    const n = get(id), chips = bySize(n.kids).map((k, i, all) => {
      const b = document.createElement('button'), t = document.createElement('span'), c = document.createElement('b');
      b.style.setProperty('--c', kidColor(k, i, all.length));
      t.textContent = label(k); c.textContent = behind(k); b.append(t, c);
      b.setAttribute('aria-label', `${label(k)}, в ветке ${behind(k)} ${word(behind(k))}`); b.onclick = () => enter(k); return b;
    });
    if (n.depth) { const b = document.createElement('button'); b.className = 'back'; b.textContent = '← Назад'; b.onclick = () => drawSun(n.p, true); chips.unshift(b); }
    $('kin').replaceChildren(...chips); $('kin').scrollLeft = 0; $('kin').hidden = !chips.length;
  }
  function tell(n) {
    pickedId = n.id; const p = $('picked'), c = behind(n);
    p.querySelector('b').textContent = label(n);
    p.querySelector('small').textContent = !c ? 'Пока никого не пригласили' : n.depth ? `${c} ${word(c)} в ветке` : 'Нажмите на любую ветку';
  }
  function enter(n) { if (n.kids.length) drawSun(n.id, true); else { sun.pick(n.id); tell(n); } }
  $('canvas').onclick = e => {
    if ($('grow').disabled) { sun.stop(); drawSun(tree.root.id); return; }
    const r = $('canvas').getBoundingClientRect(), n = sun.hit(e.clientX - r.left, e.clientY - r.top);
    if (!n) { sun.pick(null); tell(get(sunId)); } else if (n.id !== sunId) enter(n); else if (n.depth) drawSun(n.p, true);
  };
  $('picked').onclick = () => openCard(pickedId);
  $('grow').onclick = () => {
    drawSun(tree.root.id); if (still) return;
    $('grow').disabled = true;
    sun.grow(setTotal, () => { $('grow').disabled = false; setTotal(behind(tree.root)); });
  };
  box.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { view = b.dataset.view; draw(); });
  let w = innerWidth;
  addEventListener('resize', () => { if (innerWidth === w || box.hidden) return; w = innerWidth; if (view === 'map') drawSun(sunId); else if (view === 'cards') cords(); });
  document.fonts.ready.then(() => { if (!box.hidden) { if (view === 'map') sun.redraw(); else if (view === 'cards') cords(); } });
  return {
    get tree() { return tree; }, get view() { return view; }, card, openCard, openList, draw,
    stop() { sun.stop(); },
    set(list, who = null) { tree = buildTree(list); me = who; if (!get(focusId)) focusId = tree.root.id; if (!get(sunId)) sunId = tree.root.id; }
  };
}
