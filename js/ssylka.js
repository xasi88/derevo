// Разбор ссылки на ролик: YouTube, VK Видео, Rutube. В базе только сервис и номер ролика, адрес собираем сами.
const YT = /^[\w-]{11}$/, VK = /^-?\d{1,12}_\d{1,12}$/, RT = /^[0-9a-f]{32}$/;
export const NAMES = { youtube: 'YouTube', vk: 'VK Видео', rutube: 'Rutube' };

export function parse(text) {
  const m = text.match(/(?:https?:\/\/)?[\w.-]+\.(?:com|be|ru)\/\S+/i); if (!m) return null;
  let u; try { u = new URL(/^http/i.test(m[0]) ? m[0] : 'https://' + m[0]); } catch { return null; }
  const host = u.hostname.toLowerCase().replace(/^(www|m|music)\./, ''), parts = u.pathname.split('/').filter(Boolean);
  const good = (kind, ref, rule, tall = false) => rule.test(ref || '') ? { kind, ref, tall } : null;
  if (host === 'youtu.be') return good('youtube', parts[0], YT);
  if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (parts[0] === 'watch') return good('youtube', u.searchParams.get('v'), YT);
    if (['shorts', 'live', 'embed'].includes(parts[0])) return good('youtube', parts[1], YT, parts[0] === 'shorts');
  }
  if (host === 'vk.com' || host === 'vk.ru' || host === 'vkvideo.ru') {
    if (parts[0] === 'video_ext.php') return good('vk', u.searchParams.get('oid') + '_' + u.searchParams.get('id'), VK);
    const v = (u.pathname + ' ' + (u.searchParams.get('z') || '')).match(/(video|clip)(-?\d+_\d+)/);
    return v ? good('vk', v[2], VK, v[1] === 'clip') : null;
  }
  if (host === 'rutube.ru') return good('rutube', parts.find(p => RT.test(p)), RT, parts[0] === 'shorts');
  return null;
}
export function frameUrl({ kind, ref }) {
  if (kind === 'youtube' && YT.test(ref)) return `https://www.youtube-nocookie.com/embed/${ref}?autoplay=1&playsinline=1&rel=0`;
  if (kind === 'vk' && VK.test(ref)) { const [oid, id] = ref.split('_'); return `https://vk.com/video_ext.php?oid=${oid}&id=${id}&hd=2&autoplay=1`; }
  if (kind === 'rutube' && RT.test(ref)) return `https://rutube.ru/play/embed/${ref}/`;
  return '';
}
export function pageUrl({ kind, ref }) {
  return kind === 'youtube' ? 'https://youtu.be/' + ref : kind === 'vk' ? 'https://vkvideo.ru/video' + ref : `https://rutube.ru/video/${ref}/`;
}
