// Всё дерево на одном холсте: организатор в середине, ветки вокруг.
window.TreeMap = function (canvas, colorOf) {
  const ctx = canvas.getContext('2d');
  let nodes = [], byId, W = 0, H = 0, picked = null, shown = Infinity, raf = 0, onDone = null;

  function layout(tree) {
    byId = tree.map;
    nodes = [...byId.values()].sort((a, b) => a.id - b.id);
    W = canvas.clientWidth; H = canvas.clientHeight;
    const k = Math.min(devicePixelRatio || 1, 2);
    canvas.width = W * k; canvas.height = H * k; ctx.setTransform(k, 0, 0, k, 0, 0);
    let i = 0; const leaves = tree.root.leaves;
    (function walk(n) {
      if (!n.kids.length) n.t = i++;
      else { n.kids.forEach(walk); n.t = n.kids.reduce((a, c) => a + c.t * c.leaves, 0) / n.leaves; }
    })(tree.root);
    const deep = Math.max(1, ...nodes.map(n => n.depth)), rx = W / 2 - 14, ry = H / 2 - 14;
    const at = (a, d) => { const r = d ? .2 + .8 * (d - 1) / Math.max(1, deep - 1) : 0; return [W / 2 + Math.cos(a) * rx * r, H / 2 + Math.sin(a) * ry * r]; };
    for (const n of nodes) {
      n.a = 2 * Math.PI * (n.t + .5) / leaves - 1.2;
      [n.x, n.y] = at(n.a, n.depth);
      const p = byId.get(n.p);
      n.m1 = p && (p.depth ? at(p.a, (p.depth + n.depth) / 2) : [p.x, p.y]);
      n.m2 = p && at(n.a, (p.depth + n.depth) / 2);
    }
  }
  function inPicked(n) { while (n) { if (n.id === picked) return true; n = byId.get(n.p); } return false; }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    const age = n => Math.max(0, Math.min(1, shown - nodes.indexOf(n)));
    const vis = nodes.map(n => ({ n, k: n.depth ? age(n) : 1 })).filter(v => v.k > 0);
    const size = new Map(); // размер ветки среди уже пришедших
    for (const { n } of vis) { let q = n; while (q) { size.set(q.id, (size.get(q.id) || 0) + 1); q = byId.get(q.p); } }
    const dim = n => picked !== null && !inPicked(n) ? .22 : 1;
    ctx.strokeStyle = '#15120a'; ctx.lineCap = 'round';
    for (const { n, k } of vis) if (n.depth) {
      const p = byId.get(n.p);
      ctx.globalAlpha = dim(n) * k; ctx.lineWidth = 1 + Math.sqrt(size.get(n.id)) * .6;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.bezierCurveTo(...n.m1, ...n.m2, n.x, n.y); ctx.stroke();
    }
    for (const { n, k } of vis) {
      const r = (n.depth ? 4 + Math.sqrt(size.get(n.id)) * 1.35 : 20) * (k < 1 ? k * (1.9 - .9 * k) : 1);
      ctx.globalAlpha = dim(n); ctx.lineWidth = 2.2; ctx.fillStyle = colorOf(n);
      ctx.beginPath(); ctx.arc(n.x, n.y, r, 0, 7); ctx.fill(); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    return vis.length - 1;
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; shown = Infinity; if (onDone) { const f = onDone; onDone = null; f(); } }
  return {
    show(tree) { stop(); layout(tree); draw(); },
    pick(id) { picked = id; draw(); },
    hit(x, y) { // палец толстый: берём ближайшего в пределах 32 точек
      let best = null, d = 32;
      for (const n of nodes) { const q = Math.hypot(n.x - x, n.y - y); if (q < d) { d = q; best = n; } }
      return best;
    },
    grow(onCount, done) {
      stop(); picked = null; onDone = done;
      const t0 = performance.now(), T = 11000, N = nodes.length;
      const step = t => {
        const q = Math.min(1, Math.max(0, t - t0) / T);
        shown = 1 + (N - 1) * Math.pow(q, 1.9); onCount(draw());
        if (q < 1) raf = requestAnimationFrame(step); else { stop(); onCount(draw()); }
      };
      raf = requestAnimationFrame(step);
    },
    stop
  };
};
