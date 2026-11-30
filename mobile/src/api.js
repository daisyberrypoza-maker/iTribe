import { Alert } from 'react-native';
import { useAppStore } from './store';
import { API_BASE } from './config';

const SAFE_MESSAGES = {
  0: 'Connection problem. Please check your internet connection and try again.',
  400: 'Please check the information you entered and try again.',
  401: 'Your session has expired. Please sign in again.',
  403: 'You do not have permission to do that.',
  404: 'The requested item could not be found.',
  408: 'The request took too long. Please try again.',
  409: 'This action conflicts with the latest data. Refresh and try again.',
  413: 'This file is too large. Please choose a smaller file.',
  415: 'This file type is not supported.',
  422: 'Some information is missing or invalid. Please review and try again.',
  428: 'Review and accept the Terms of Service before sending your first message.',
  429: 'You are doing that too quickly. Please wait a moment and try again.',
};

function safeErrorMessage(status) {
  if (SAFE_MESSAGES[status]) return SAFE_MESSAGES[status];
  if (status >= 500) return 'Something went wrong. Please try again shortly.';
  return 'We could not complete that request. Please try again.';
}

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

// Keep request/auth/error semantics aligned with the web API client.
// FormData remains platform-native so React Native can set its multipart boundary.
export async function api(path, { method = 'GET', body, headers = {} } = {}) {
  const { token, logout, setOffline } = useAppStore.getState();
  const h = { Accept: 'application/json', ...headers };
  if (token) h.Authorization = `Bearer ${token}`;
  let payload = body;
  if (body && !(body instanceof FormData)) {
    h['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, { method, headers: h, body: payload });
  } catch (error) {
    setOffline(true);
    console.warn('[RimSocial] API network request failed:', {
      method,
      path,
      cause: error?.message,
    });
    throw new ApiError(safeErrorMessage(0), 0);
  }

  setOffline(false);
  const data = res.status === 204 ? null : await res.json().catch(() => null);

  if (res.status === 401 && token) logout();

  // Match the web client: ask once, accept explicitly, then retry the blocked action.
  if (res.status === 428 && token && path !== '/v1/auth/accept-terms') {
    const accepted = await new Promise((resolve) => Alert.alert(
      'Terms of Service',
      'Review and accept the RimSocial Terms of Service before publishing or sending your first message.',
      [{ text: 'Not now', style: 'cancel', onPress: () => resolve(false) }, { text: 'Accept', onPress: () => resolve(true) }],
      { cancelable: false, onDismiss: () => resolve(false) },
    ));
    if (accepted) {
      const termsResponse = await fetch(`${API_BASE}/v1/auth/accept-terms`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      });
      if (termsResponse.ok) return api(path, { method, body, headers });
    }
  }

  if (!res.ok) {
    console.warn('[RimSocial] API request failed:', {
      method,
      path,
      status: res.status,
      serverMessage: typeof data?.error === 'string' ? data.error : undefined,
    });
    throw new ApiError(safeErrorMessage(res.status), res.status);
  }
  return data;
}


// XHR is used for native media uploads so the app can report actual bytes sent.
export function apiWithProgress(path, { method = 'POST', body, headers = {}, onUploadProgress } = {}) {
  const { token, logout, setOffline } = useAppStore.getState();
  const requestHeaders = { Accept: 'application/json', ...headers };
  if (token) requestHeaders.Authorization = `Bearer ${token}`;
  let payload = body;
  if (body && !(body instanceof FormData) && !(typeof Blob !== 'undefined' && body instanceof Blob)) {
    requestHeaders['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, `${API_BASE}${path}`);
    Object.entries(requestHeaders).forEach(([key, value]) => xhr.setRequestHeader(key, value));
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && typeof onUploadProgress === 'function') {
        onUploadProgress({
          loaded: event.loaded,
          total: event.total,
          percent: Math.round((event.loaded / event.total) * 100),
        });
      }
    };
    xhr.onerror = () => {
      setOffline(true);
      reject(new ApiError(safeErrorMessage(0), 0));
    };
    xhr.ontimeout = () => {
      setOffline(true);
      reject(new ApiError(safeErrorMessage(408), 408));
    };
    xhr.onabort = () => reject(new ApiError(safeErrorMessage(0), 0));
    xhr.onload = () => {
      setOffline(false);
      const data = xhr.status === 204 ? null : (() => {
        try { return JSON.parse(xhr.responseText || 'null'); } catch { return null; }
      })();
      if (xhr.status === 401 && token) logout();
      if (xhr.status < 200 || xhr.status >= 300) {
        console.warn('[RimSocial] API upload failed:', {
          method,
          path,
          status: xhr.status,
          serverMessage: typeof data?.error === 'string' ? data.error : undefined,
        });
        reject(new ApiError(safeErrorMessage(xhr.status), xhr.status));
        return;
      }
      if (typeof onUploadProgress === 'function') onUploadProgress({ loaded: 1, total: 1, percent: 100 });
      resolve(data);
    };
    xhr.send(payload);
  });
}
