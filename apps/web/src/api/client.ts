import axios, { type InternalAxiosRequestConfig } from 'axios';
import { csrfToken, useAuthStore } from '../stores/authStore';

const API_URL = import.meta.env.VITE_API_URL || '';

const client = axios.create({
  baseURL: `${API_URL}/api`,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

client.interceptors.request.use((config) => {
  const token = csrfToken();
  if (token) config.headers['X-CSRF-Token'] = token;
  return config;
});

let renewal: Promise<void> | null = null;

/** Renews the session once for all waiting requests, one browser tab at a time. */
function renewSession(): Promise<void> {
  const renew = async () => {
    const res = await axios.post(`${API_URL}/api/auth/refresh`, {}, { withCredentials: true });
    useAuthStore.getState().setAuth(res.data.data.user);
  };
  if (!renewal) {
    const running: Promise<void> = navigator.locks
      ? navigator.locks.request('cardova-session', renew).then(() => undefined)
      : renew();
    renewal = running.finally(() => {
      renewal = null;
    });
  }
  return renewal;
}

client.interceptors.response.use(
  (response) => response,
  async (error) => {
    const request = error.config as
      | (InternalAxiosRequestConfig & { retried?: boolean })
      | undefined;
    const isSessionCheck = request?.url === '/auth/me';
    if (
      error.response?.status !== 401 ||
      !request ||
      request.retried ||
      (request.url?.includes('/auth/') && !isSessionCheck)
    ) {
      return Promise.reject(error);
    }

    request.retried = true;
    try {
      await renewSession();
    } catch (renewError) {
      if (axios.isAxiosError(renewError) && renewError.response?.status === 401) {
        useAuthStore.getState().logout();
        // The check also runs on public pages, which stay open for everyone.
        if (!isSessionCheck) window.location.href = '/login';
      }
      return Promise.reject(renewError);
    }
    return client(request);
  },
);

export { client };
