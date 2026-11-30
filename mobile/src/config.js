import { DEFAULT_API_BASE, PUBLIC_APP_URL } from '../../shared/api-config';

// React Native uses the same production API endpoint as the React.js website.
export const API_BASE = DEFAULT_API_BASE;
export { PUBLIC_APP_URL };

export function postShareUrl(postId) {
  return postId ? \`${PUBLIC_APP_URL}/p/\${encodeURIComponent(postId)}\` : null;
}

// Server media paths are absolute on native; preserve already absolute URLs.
export function mediaUrl(path) {
  if (!path) return path;
  if (/^https?:\/\//i.test(path)) return path;
  return API_BASE + (path.startsWith('/') ? '' : '/') + path;
}

// Cloudinary streams a smaller, compressed copy (max 720px wide), same as the web app.
export function videoStreamUrl(url) {
  if (!url || !url.includes('res.cloudinary.com/') || !url.includes('/video/upload/') || url.includes('/video/upload/q_auto')) return url;
  return url.replace('/video/upload/', '/video/upload/q_auto,f_auto,w_720,c_limit/');
}
