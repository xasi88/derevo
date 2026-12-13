(function () {
  const $ = id => document.getElementById(id);
  const COLORS = ['#36b8ff', '#ff8cc8', '#5fd068', '#ff9a45', '#b99bff', '#4fd6cf'];
  const LEVELS = [[0, 'Семечко'], [1, 'Росток'], [5, 'Ветка'], [15, 'Дерево'], [40, 'Роща']];
  const GUESTS = [['Зелимхан', 0], ['Наташа', 0], ['Юсуф', 1], ['Лариса', 1], ['Егор', 3], ['Малика', 2], ['Степан', 0], ['Камила', 3]];
  const KEY = 'derevo-ya'; // кто уже записан в этом браузере
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const ROOT = window.PEOPLE[0];
  let demo = false, people = [{ ...ROOT }], inviter = 0;
  let tree = buildTree(people), me = null, focusId = 0, mapView = false, timer = 0, screen = 'enter';

  const word = n => { const a = n % 10, b = n % 100; return a > 1 && a < 5 && (b < 12 || b > 14) ? 'человека' : 'человек'; };
  const behind = n => n.size - 1;
  const get = id => tree.map.get(id);
  function colorOf(n) {
    if (!n.depth) return '#ff5a3c';
    if (n.id === me) return '#ffffff';
    while (n.depth > 1) n = get(n.p);
    return COLORS[tree.root.kids.indexOf(n) % COLORS.length];
  }
  function add(name, p) { const id = people.length; people.push({ id, p, name }); tree = buildTree(people); return id; }
  const label = n => n.id === me ? 'Вы: ' + n.name : n.name;

  function card(n, go, pop) {
    const b = document.createElement(go ? 'button' : 'div');
    b.className = 'card' + (pop ? ' pop' : ''); b.style.setProperty('--c', colorOf(n));
    const t = document.createElement('b'), c = document.createElement('span');
    t.textContent = label(n); c.textContent = behind(n); b.append(t, c);
    if (go) { b.setAttribute('aria-label', `${label(n)}, в ветке ${behind(n)} ${word(behind(n))}`); b.onclick = () => go(n.id); }
    return b;
  }
  const bySize = list => [...list].sort((a, b) => b.size - a.size || a.id - b.id);

  function show(name) {
    screen = name;
    for (const s of ['enter', 'mine', 'tree']) $(s).hidden = s !== name;
    $('tabs').hidden = name === 'enter';
    document.querySelectorAll('#tabs button').forEach(b => b.dataset.go === name ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
    if (name !== 'tree') map.stop();
    if (name === 'mine') drawMine();
    if (name === 'tree') drawTree();
    scrollTo(0, 0);
  }

  function drawMine(fresh) {
    const n = get(me), c = behind(n), i = LEVELS.findLastIndex(l => c >= l[0]), next = LEVELS[i + 1];
    $('meName').textContent = n.name; $('meCount').textContent = c; $('meWord').textContent = word(c) + ' в вашей ветке';
    $('levelName').textContent = 'Уровень: ' + LEVELS[i][1];
    $('levelBar').style.transform = `scaleX(${next ? (c - LEVELS[i][0]) / (next[0] - LEVELS[i][0]) : 1})`;
    $('levelNext').textContent = next ? `До уровня «${next[1]}»: ещё ${next[0] - c} ${word(next[0] - c)}` : 'Это самый высокий уровень';
    $('meFrom').textContent = n.kids.length ? `По вашей ссылке: ${n.kids.length}. Через ваших людей:\u00a0${c - n.kids.length}.` : `Вы в ветке: ${get(n.p).name}. За вами пока никого.` + (demo ? '' : ' Второго человека в этом браузере записать нельзя.');
    $('meKids').replaceChildren(...n.kids.map(k => card(k, id => { focusId = id; mapView = false; show('tree'); }, k.id === fresh)));
  }

  function setTotal(c) { $('total').textContent = c; $('totalWord').textContent = word(c) + ' в дереве'; }
  function drawTree() {
    setTotal(behind(tree.root)); $('grow').hidden = people.length < 5;
    $('vCards').setAttribute('aria-pressed', !mapView); $('vMap').setAttribute('aria-pressed', mapView);
    $('cards').hidden = mapView; $('map').hidden = !mapView;
    if (mapView) { $('picked').hidden = true; map.pick(null); map.show(tree); } else { map.stop(); drawCards(); }
  }
  function drawCards() {
    const n = get(focusId), chain = []; let q = n;
    while (q) { chain.unshift(q); q = get(q.p); }
    $('path').replaceChildren(...chain.slice(0, -1).map(x => { const b = document.createElement('button'); b.textContent = '← ' + label(x); b.onclick = () => go(x.id); return b; }));
    $('path').scrollLeft = 9999;
    const f = card(n, null, true), s = document.createElement('small');
    s.textContent = word(behind(n)) + ' в ветке'; f.append(s); $('focus').replaceChildren(f);
    const kids = bySize(n.kids).map((k, i) => { const c = card(k, go, true); c.style.animationDelay = i * 45 + 'ms'; return c; });
    if (!kids.length) { const e = document.createElement('p'); e.className = 'empty'; e.textContent = n.depth ? 'По этой ссылке пока никто не пришёл.' : 'Дерево пустое. Первый человек появится здесь.'; kids.push(e); }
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

  const map = TreeMap($('canvas'), colorOf);
  let pickedId = 0;
  $('canvas').onclick = e => {
    map.stop();
    const r = $('canvas').getBoundingClientRect(), n = map.hit(e.clientX - r.left, e.clientY - r.top), p = $('picked');
    p.hidden = !n; map.pick(n ? n.id : null); if (!n) return;
    pickedId = n.id; p.children[0].textContent = label(n); p.children[1].textContent = `${behind(n)} ${word(behind(n))}. Открыть`;
  };
  $('picked').onclick = () => { focusId = pickedId; mapView = false; drawTree(); };
  $('grow').onclick = () => {
    $('picked').hidden = true;
    if (still) { map.pick(null); return; }
    $('grow').disabled = true;
    map.grow(setTotal, () => { $('grow').disabled = false; setTotal(behind(tree.root)); });
  };
  $('vCards').onclick = () => { mapView = false; drawTree(); };
  $('vMap').onclick = () => { mapView = true; drawTree(); };

  const saved = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const save = v => { try { localStorage.setItem(KEY, v); } catch { /* хранилище закрыто: запись до закрытия страницы */ } };
  let memory = null; // запись этой страницы, если хранилище закрыто

  // Чистый лист или демо. Демо живёт отдельно и настоящую запись не трогает.
  function start(on, go) {
    clearInterval(timer); map.stop(); $('share').disabled = false;
    demo = on; me = null; focusId = 0; mapView = false; inviter = on ? 1 : 0;
    people = on ? window.PEOPLE.map(p => ({ ...p })) : [{ ...ROOT }];
    tree = buildTree(people);
    const mine = on ? null : saved() || memory;
    if (mine) me = add(mine, 0);
    document.body.classList.toggle('demo', on);
    $('modeText').textContent = on ? 'Демо: люди выдуманы' : 'Пробная версия';
    $('modeBtn').textContent = on ? 'Выключить демо' : 'Показать демо';
    const q = get(inviter), c = behind(q);
    $('inviter').textContent = q.name;
    $('inviterCount').textContent = c ? `уже ${c} ${word(c)} в ветке` : 'Дерево только начинается';
    $('name').value = ''; hint();
    $('sheetTitle').textContent = on ? 'Здесь откроется WhatsApp или Telegram' : 'Ссылки заработают в рабочей версии';
    $('simulate').textContent = on ? 'Показать, как придут люди' : 'Посмотреть на демо';
    show(go || (me === null ? 'enter' : 'mine'));
  }
  function hint() {
    $('nameHint').classList.remove('bad');
    $('nameHint').textContent = demo ? 'Это демо. Имя исчезнет, когда вы его выключите.' : 'Имя останется только в этом браузере и никуда не отправится.';
  }
  $('modeBtn').onclick = () => start(!demo, demo ? '' : 'tree');
  $('form').onsubmit = e => {
    e.preventDefault();
    const name = $('name').value.trim().replace(/\s+/g, ' '), h = $('nameHint');
    if (!name) { h.textContent = 'Впишите имя, чтобы войти.'; h.classList.add('bad'); $('name').focus(); return; }
    hint();
    if (!demo) {
      const old = saved() || memory; // записались в соседней вкладке
      if (old) { start(false); return; }
      memory = name; save(name);
    }
    me = add(name, inviter); $('name').blur(); show('mine');
  };
  $('skip').onclick = () => show('tree');
  document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => b.dataset.go === 'mine' && me === null ? show('enter') : show(b.dataset.go));

  $('share').onclick = () => $('sheet').showModal();
  $('closeSheet').onclick = () => $('sheet').close();
  $('simulate').onclick = () => {
    $('sheet').close();
    if (!demo) { start(true, 'tree'); return; }
    $('share').disabled = true;
    const ids = [me]; let i = 0; scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' });
    timer = setInterval(() => {
      const [name, p] = GUESTS[i++], id = add(name, ids[p]); ids.push(id);
      if (screen === 'mine') drawMine(id); else if (screen === 'tree' && !mapView) drawTree();
      if (i === GUESTS.length) { clearInterval(timer); $('share').disabled = false; }
    }, still ? 50 : 750);
  };
  start(false);
  let w = innerWidth;
  addEventListener('resize', () => { if (innerWidth === w || screen !== 'tree') return; w = innerWidth; mapView ? map.show(tree) : cords(); });
  document.fonts.ready.then(() => screen === 'tree' && !mapView && cords());
})();
