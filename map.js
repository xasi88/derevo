// Всё дерево солнцем: в середине человек, каждое кольцо это следующее приглашение.
// Первые кольца широкие, в них имена. Нажатие в любое место ветки ведёт на один шаг внутрь.
window.TreeSun = function (canvas, opt) {
  const ctx = canvas.getContext('2d'), TAU = 2 * Math.PI, INK = '#15120a', START = -Math.PI / 2;
  let tree, focus, R = 0, cx = 0, cy = 0, now = new Map(), from = null, mix = 1, picked = null, shown = Infinity, raf = 0, onDone = null;

  const sorted = n => [...n.kids].sort((a, b) => b.size - a.size || a.id - b.id);
  const lighter = (hex, k) => 'rgb(' + [1, 3, 5].map(i => { const v = parseInt(hex.slice(i, i + 2), 16); return Math.round(v + (255 - v) * k); }) + ')';

  function size() {
    const W = canvas.clientWidth, H = canvas.clientHeight, k = Math.min(devicePixelRatio || 1, 3);
    canvas.width = W * k; canvas.height = H * k; ctx.setTransform(k, 0, 0, k, 0, 0);
    R = Math.min(W, H - 5) / 2 - 2; cx = W / 2; cy = (H - 5) / 2;
  }
  function layout() {
    const out = new Map(), deep = (function d(n) { return n.kids.length ? 1 + Math.max(...n.kids.map(d)) : 0; })(focus);
    const want = i => i === 1 ? 2.4 : i === 2 ? 1.1 : .4, most = i => i === 1 ? .42 : i === 2 ? .24 : .12;
    let sum = 0; for (let i = 1; i <= deep; i++) sum += want(i);
    const edge = [0, R * .25]; for (let i = 1; i <= deep; i++) edge.push(edge[i] + R * Math.min(most(i), .75 * want(i) / sum));
    out.set(focus.id, { n: focus, d: 0, a0: START, a1: START + TAU, r0: 0, r1: edge[1], c: opt.colorOf(focus) });
    // прямым людям место не уже подписи, остальное делим по числу людей
    const kids = sorted(focus), least = Math.min(.3, TAU * .6 / Math.max(1, kids.length)), free = TAU - least * kids.length;
    let a = START;
    kids.forEach((k, i) => { const w = least + free * k.leaves / focus.leaves; walk(k, 1, a, a + w, opt.kidColor(k, i, kids.length)); a += w; });
    function walk(n, d, a0, a1, c) {
      out.set(n.id, { n, d, a0, a1, r0: edge[d], r1: edge[d + 1], c: opt.isMe(n) ? '#ffffff' : lighter(c, Math.min(.5, (d - 1) * .17)) });
      let b = a0; for (const k of sorted(n)) { const w = (a1 - a0) * k.leaves / n.leaves; walk(k, d + 1, b, b + w, c); b += w; }
    }
    return out;
  }

  function slice(s, y = 0) {
    ctx.beginPath();
    if (s.r0 < 1 && s.a1 - s.a0 > TAU - .01) ctx.arc(cx, cy + y, s.r1, 0, TAU);
    else { ctx.arc(cx, cy + y, s.r1, s.a0, s.a1); ctx.arc(cx, cy + y, Math.max(0, s.r0), s.a1, s.a0, true); ctx.closePath(); }
  }
  const font = (px, f = 'Man') => { ctx.font = (f === 'Man' ? '800 ' : '400 ') + px + 'px ' + f + ', sans-serif'; };
  function fit(t, w) { // целиком или с многоточием, короче четырёх букв не пишем
    if (ctx.measureText(t).width <= w) return t;
    for (let i = t.length - 1; i > 3; i--) { const q = t.slice(0, i).trim() + '…'; if (ctx.measureText(q).width <= w) return q; }
    return '';
  }
  function name(s, text = opt.label(s.n)) {
    const px = Math.max(12, Math.min(17, R / 14)), r = (s.r0 + s.r1) / 2, m = (s.a0 + s.a1) / 2, arc = (s.a1 - s.a0) * r, wide = s.r1 - s.r0;
    font(px); ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const full = text, w = ctx.measureText(full).width;
    if (wide >= px + 5 && arc >= w + 12) { // по дуге
      const down = Math.sin(m) > 0, dir = down ? -1 : 1; let a = m - dir * w / 2 / r;
      for (const ch of full) {
        const q = ctx.measureText(ch).width / r; a += dir * q / 2;
        ctx.save(); ctx.translate(cx + r * Math.cos(a), cy + r * Math.sin(a)); ctx.rotate(a + (down ? -1 : 1) * Math.PI / 2); ctx.fillText(ch, 0, 1); ctx.restore();
        a += dir * q / 2;
      }
    } else if ((s.a1 - s.a0) * s.r0 >= px + 1) { // вдоль луча
      if (full !== 'Вы' && opt.isMe(s.n) && w > wide - 8) { name(s, 'Вы'); return; }
      const t = fit(full, wide - 8); if (!t) return;
      ctx.save(); ctx.translate(cx + r * Math.cos(m), cy + r * Math.sin(m)); ctx.rotate(m + (Math.cos(m) < 0 ? Math.PI : 0)); ctx.fillText(t, 0, 1); ctx.restore();
    } else if (full !== 'Вы' && opt.isMe(s.n)) name(s, 'Вы');
  }
  function middle(count) {
    const r = now.get(focus.id).r1, up = focus.depth > 0;
    ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const big = Math.min(r * .72, 1.5 * r / String(count).length); font(up ? big * .8 : big, 'Rus'); ctx.fillText(count, cx, cy + 1);
    if (!up) return;
    const px = Math.max(12, r * .24); font(px);
    ctx.fillText(fit(opt.label(focus), r * 1.5), cx, cy - r * .52); ctx.fillText('← назад', cx, cy + r * .56);
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    const list = [], growing = shown !== Infinity, order = growing ? new Map([...tree.map.keys()].sort((a, b) => a - b).map((id, i) => [id, i])) : null;
    let count = growing ? 0 : focus.size - 1;
    for (const s of now.values()) {
      let q = { ...s, k: 1 };
      if (growing && s.d) { const g = Math.max(0, Math.min(1, shown - order.get(s.n.id))); if (!g) continue; count++; q.r1 = s.r0 + (s.r1 - s.r0) * g; }
      if (from) {
        const o = from.get(s.n.id);
        if (o) for (const f of ['a0', 'a1', 'r0', 'r1']) q[f] = o[f] + (s[f] - o[f]) * mix; else q.k = mix;
      }
      list.push(q);
    }
    if (focus.kids.length === 0) { // места для будущих людей
      ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.setLineDash([3, 9]); ctx.lineCap = 'round';
      for (const r of [.5, .74, .97]) { ctx.beginPath(); ctx.arc(cx, cy, R * r, 0, TAU); ctx.stroke(); }
      ctx.setLineDash([]);
    }
    ctx.fillStyle = INK; for (const s of list) { ctx.globalAlpha = s.k; if (s.d || list.length < 2) { slice(s, 5); ctx.fill(); } }
    ctx.lineJoin = 'round'; ctx.strokeStyle = INK;
    for (const s of list.sort((a, b) => b.d - a.d)) {
      ctx.globalAlpha = s.k; slice(s); ctx.fillStyle = picked !== null && s.d && s.n.id !== picked ? lighter('#ffd02b', .55) : s.c; ctx.fill();
      ctx.lineWidth = s.d > 2 ? 1.5 : 2.5; if ((s.a1 - s.a0) * s.r1 > 3) ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (mix === 1) { for (const s of list) if (s.d && (!growing || s.r1 === now.get(s.n.id).r1)) name(s); middle(count); }
    return count;
  }
  function stop() {
    cancelAnimationFrame(raf); raf = 0; shown = Infinity; from = null; mix = 1;
    if (onDone) { const f = onDone; onDone = null; f(); }
  }
  function run(ms, frame, end) {
    const t0 = performance.now();
    const step = t => { const q = Math.min(1, Math.max(0, t - t0) / ms); if (q < 1) { frame(q); raf = requestAnimationFrame(step); } else end(); };
    raf = requestAnimationFrame(step);
  }
  return {
    show(t, id, move) {
      stop(); const old = move ? now : null;
      tree = t; focus = t.map.get(id); picked = null; size(); now = layout();
      if (!old) { draw(); return; }
      from = old; mix = 0; draw();
      run(420, q => { mix = .999 * (1 - Math.pow(1 - q, 3)); draw(); }, () => { stop(); draw(); });
    },
    pick(id) { picked = id; draw(); },
    redraw() { if (tree && !raf) draw(); },
    // середина или прямой человек, в чей луч попал палец
    hit(x, y) {
      const d = Math.hypot(x - cx, y - cy); if (d <= now.get(focus.id).r1 + 2) return focus;
      if (d > R + 12) return null;
      const a = START + (((Math.atan2(y - cy, x - cx) - START) % TAU) + TAU) % TAU;
      for (const s of now.values()) if (s.d === 1 && a >= s.a0 && a < s.a1) return s.n;
      return null;
    },
    grow(onCount, done) {
      stop(); picked = null; onDone = done; const N = tree.map.size;
      run(11000, q => { shown = 1 + (N - 1) * Math.pow(q, 1.9); onCount(draw()); }, () => { stop(); onCount(draw()); });
    },
    stop
  };
};
