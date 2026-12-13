// Выдуманные люди. Совпадения с настоящими случайны.
(function () {
  const NAMES = 'Ахмед Мадина Сергей Елена Руслан Айгуль Игорь Зарема Павел Ольга Тимур Наталья Ислам Марина Виктор Лейла Андрей Светлана Магомед Ирина Денис Амина Олег Татьяна Рустам Вера Юрий Хава Максим Галина Адам Людмила Артём Залина Николай Анна Беслан Юлия Роман Седа'.split(' ');
  const LET = 'АБВГДЗИКЛМНОПРСТХ';
  let s = 41;
  const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  const people = [{ id: 0, p: null, name: 'Справедливая Россия' }];
  // первые шестеро пришли по ссылке корня, дальше ветки растут сами
  for (let i = 1; i < 150; i++) {
    let p = 0;
    if (i > 6) {
      const pool = people.slice(1).map(q => {
        const kids = people.filter(x => x.p === q.id).length;
        let d = 0, t = q; while (t.p !== null) { d++; t = people[t.p]; }
        return { id: q.id, w: d > 5 ? 0 : (kids >= 6 ? 0.05 : 1 + kids * 1.3) / (1 + d * 0.18) };
      });
      let r = rnd() * pool.reduce((a, b) => a + b.w, 0);
      for (const q of pool) { r -= q.w; if (r <= 0) { p = q.id; break; } }
    }
    const n = i <= NAMES.length ? NAMES[i - 1] : NAMES[Math.floor(rnd() * NAMES.length)] + ' ' + LET[Math.floor(rnd() * LET.length)] + '.';
    people.push({ id: i, p, name: n });
  }
  window.PEOPLE = people;
  window.buildTree = function (list) {
    const m = new Map(list.map(q => [q.id, { ...q, kids: [], size: 1, depth: 0 }]));
    let root;
    for (const n of m.values()) { if (n.p === null) root = n; else m.get(n.p).kids.push(n); }
    (function walk(n, d) { n.depth = d; n.size = 1; n.leaves = 0; for (const k of n.kids) { walk(k, d + 1); n.size += k.size; n.leaves += k.leaves; } if (!n.kids.length) n.leaves = 1; })(root, 0);
    return { root, map: m };
  };
})();
