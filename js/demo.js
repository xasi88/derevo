// Выдуманные люди для показа. Совпадения с настоящими случайны.
import { ROOT } from './tree.js?v=32167771';
export function demoPeople() {
  const NAMES = 'Ахмед Мадина Сергей Елена Руслан Айгуль Игорь Зарема Павел Ольга Тимур Наталья Ислам Марина Виктор Лейла Андрей Светлана Магомед Ирина Денис Амина Олег Татьяна Рустам Вера Юрий Хава Максим Галина Адам Людмила Артём Залина Николай Анна Беслан Юлия Роман Седа'.split(' ');
  const LET = 'АБВГДЗИКЛМНОПРСТХ';
  let s = 41;
  const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  const people = [{ id: 0, p: null, name: ROOT }];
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
  // кто-то кого-то привёл: значит, видео включил и ссылку взял
  for (const q of people.slice(1)) { const k = people.some(x => x.p === q.id); q.seen = k || q.id % 5 > 0; q.shared = k || q.id % 7 === 0; }
  return people;
}
