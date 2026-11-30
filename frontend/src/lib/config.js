import { Capacitor } from '@capacitor/core';
import { DEFAULT_API_BASE, PUBLIC_APP_URL } from '../../../shared/api-config';

// Keep same-origin Vite proxy in development; use the shared production API by default.
export const API_BASE = (import.meta.env.VITE_API_URL || (import.meta.env.DEV ? '' : DEFAULT_API_BASE)).replace(/\/$/, '');

// Server media paths remain relative on the website unless an API host is configured.
export function mediaUrl(path) {
  if (!path) return path;
  if (/^https?:\/\//i.test(path)) return path;
  return API_BASE + (path.startsWith('/') ? '' : '/') + path;
}

// Use the same canonical post URL on native and a configurable public URL on web.
export function postShareUrl(postId) {
  const configured = (import.meta.env.VITE_PUBLIC_APP_URL || '').replace(/\/$/, '');
  const base = configured || (Capacitor.isNativePlatform() ? PUBLIC_APP_URL : window.location.origin);
  return postId ? base + '/p/' + encodeURIComponent(postId) : null;
}

// Cloudinary videos use the same compressed stream as React Native.
export function videoStreamUrl(url) {
  if (!url || !url.includes('res.cloudinary.com/') || !url.includes('/video/upload/') || url.includes('/video/upload/q_auto')) return url;
  return url.replace('/video/upload/', '/video/upload/q_auto,f_auto,w_720,c_limit/');
}
