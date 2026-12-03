// Open another app's share screen with the invite link, so the user only picks a person.
// Android: an intent targeted at the app's package opens its share/Direct screen with the text.
// iOS: the app is opened by its URL scheme; the link is copied first so it can be pasted there,
// because iOS apps can't be given a pre-filled message from a web page.
// If the app isn't installed, the caller's fallback (the invite sheet) is shown.

export const APP_TARGETS = {
  instagram: { label: 'Instagram', androidPackage: 'com.instagram.android', iosScheme: 'instagram://', store: 'https://play.google.com/store/apps/details?id=com.instagram.android' },
  snapchat: { label: 'Snapchat', androidPackage: 'com.snapchat.android', iosScheme: 'snapchat://', store: 'https://play.google.com/store/apps/details?id=com.snapchat.android' },
  facebook: { label: 'Facebook', androidPackage: 'com.facebook.katana', iosScheme: 'fb://', store: 'https://play.google.com/store/apps/details?id=com.facebook.katana' },
  tiktok: { label: 'TikTok', androidPackage: 'com.zhiliaoapp.musically', iosScheme: 'tiktok://', store: 'https://play.google.com/store/apps/details?id=com.zhiliaoapp.musically' },
};

function isAndroid() {
  return typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent || '');
}

function isIos() {
  return typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent || '');
}

// Android intent URL: ACTION_SEND with the text, aimed at one package; falls back to the Play Store.
export function androidShareIntent(target, text) {
  const body = encodeURIComponent(text);
  const fallback = encodeURIComponent(target.store);
  return `intent://share?text=${body}#Intent;action=android.intent.action.SEND;type=text/plain;package=${target.androidPackage};S.android.intent.extra.TEXT=${body};S.browser_fallback_url=${fallback};end`;
}

// Opens the app's share screen. Returns 'opened' or 'fallback'. onFallback runs if the app isn't installed.
export async function openAppShare(key, link, { onFallback, onCopied } = {}) {
  const target = APP_TARGETS[key];
  if (!target) { onFallback?.(); return 'fallback'; }
  const message = `I want to add you to my iTribe. Tap the link to accept: ${link}`;

  if (isAndroid()) {
    window.location.href = androidShareIntent(target, message);
    return 'opened';
  }

  if (isIos()) {
    try { await navigator.clipboard.writeText(link); onCopied?.(target.label); } catch { /* clipboard blocked */ }
    let hidden = false;
    const onVisibility = () => { if (document.hidden) hidden = true; };
    document.addEventListener('visibilitychange', onVisibility);
    window.location.href = target.iosScheme;
    // If the page is still visible after a moment, the app did not open: show the fallback.
    await new Promise((resolve) => setTimeout(resolve, 1200));
    document.removeEventListener('visibilitychange', onVisibility);
    if (hidden) return 'opened';
    onFallback?.();
    return 'fallback';
  }

  // Desktop browsers: no app to open.
  onFallback?.();
  return 'fallback';
}
