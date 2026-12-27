import { env } from './env';

/** Same path rule as the website's getAvatarSrc (public/assets/trainers/<file>). */
export function avatarUrl(file: string) {
  const src = file.replace(/\\/g, '/');
  if (/^https?:\/\//i.test(src)) return src;
  return env.webUrl.replace(/\/$/, '') + (src.startsWith('/') ? src : '/assets/trainers/' + src);
}

/** "/assets/trainers/black-belt.png" -> "black-belt.png". Older rows store the whole path. */
export const avatarFile = (stored: string) => stored.replace(/\\/g, '/').split('/').pop() ?? stored;
