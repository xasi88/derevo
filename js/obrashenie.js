// Ролик на экране. Чужой сервис подключаем только по нажатию: страница открывается быстро, и видно, кто включил видео.
import { frameUrl, pageUrl, NAMES } from './ssylka.js?v=472472ce';
// Ролик-объяснение лежит на самом сайте: открывается без VPN и чужих сервисов
function showFile(v, box, onPlay) {
  const b = document.createElement('button'), t = document.createElement('span'), i = new Image();
  b.className = 'play'; b.setAttribute('aria-label', 'Включить видео'); t.textContent = 'Смотреть'; i.alt = ''; i.src = v.poster; b.append(i, t);
  b.onclick = () => {
    const f = document.createElement('video'); f.controls = true; f.playsInline = true; f.poster = v.poster; f.src = v.src;
    b.replaceWith(f); f.play().catch(() => { /* останется кнопка плеера */ }); onPlay();
  };
  box.append(b);
}
export function showVideo(v, box, onPlay = () => {}) {
  box.replaceChildren(); box.hidden = !v?.kind; box.classList.toggle('tall', !!v?.tall); box.classList.toggle('file', v?.kind === 'file'); if (!v?.kind) return;
  if (v.kind === 'file') { showFile(v, box, onPlay); return; }
  const b = document.createElement('button'), t = document.createElement('span'), a = document.createElement('a');
  b.className = 'play'; b.setAttribute('aria-label', 'Включить видео'); t.textContent = 'Включить видео';
  if (v.kind === 'youtube') { const i = new Image(); i.alt = ''; i.onerror = () => i.remove(); i.src = `https://i.ytimg.com/vi/${v.ref}/hqdefault.jpg`; b.append(i); }
  b.append(t);
  b.onclick = () => {
    const f = document.createElement('iframe'); f.title = 'Видео'; f.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture'; f.allowFullscreen = true;
    f.referrerPolicy = 'strict-origin-when-cross-origin'; f.src = frameUrl(v); b.replaceWith(f); onPlay();
  };
  a.className = 'outside'; a.href = pageUrl(v); a.target = '_blank'; a.rel = 'noopener'; a.textContent = `Не открывается? Смотреть на ${NAMES[v.kind]}`; a.onclick = () => onPlay();
  box.append(b, a);
}
