import axios from 'axios';

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5080/api/v1',
  withCredentials: true,
});

/**
 * Whose session a request uses (docs/adr/0004 in nexorarent-api): the admin area signs in staff,
 * the rest of the site is a store whose visitors sign in as its customers. Each has its own
 * access token here and its own refresh cookie on the API, so both can be open in one browser.
 */
export type AuthScope = 'customer' | 'staff';

export const currentScope = (): AuthScope =>
  typeof window !== 'undefined' && window.location.pathname.startsWith('/admin') ? 'staff' : 'customer';

const endpoints: Record<AuthScope, { refresh: string; signIn: string }> = {
  customer: { refresh: '/auth/refresh', signIn: '/auth/login' },
  staff: { refresh: '/auth/staff/refresh', signIn: '/staff/login' },
};

const accessTokens: Record<AuthScope, string | null> = { customer: null, staff: null };

export const setAccessToken = (token: string | null, scope: AuthScope = currentScope()) => {
  accessTokens[scope] = token;
};

export const getAccessToken = (scope: AuthScope = currentScope()) => accessTokens[scope];

api.interceptors.request.use((config) => {
  const token = accessTokens[currentScope()];
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

/**
 * The refresh in flight per scope, shared by every request that got a 401 meanwhile.
 *
 * Each refresh rotates the refresh-token cookie, so the old token works only once. When a page
 * load sends several requests at once and they all get 401, separate refreshes would race: the
 * first wins, the rest present a token that was just replaced, fail, and log the user out.
 */
const refreshInFlight: Record<AuthScope, Promise<string> | null> = { customer: null, staff: null };

const refreshAccessToken = (scope: AuthScope): Promise<string> => {
  refreshInFlight[scope] ??= axios
    .post<{ accessToken: string }>(`${api.defaults.baseURL}${endpoints[scope].refresh}`, {}, { withCredentials: true })
    .then(({ data }) => {
      setAccessToken(data.accessToken, scope);
      return data.accessToken;
    })
    .finally(() => {
      refreshInFlight[scope] = null;
    });
  return refreshInFlight[scope];
};

/** A 401 from these is a wrong password, not an expired session: the form shows it. */
const signInRequests = new Set(['/auth/login', '/auth/register', '/auth/staff/login']);

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry && !signInRequests.has(originalRequest.url)) {
      originalRequest._retry = true;
      const scope = currentScope();
      try {
        const token = await refreshAccessToken(scope);
        originalRequest.headers.Authorization = `Bearer ${token}`;
        return api(originalRequest);
      } catch {
        setAccessToken(null, scope);
        if (typeof window !== 'undefined') {
          window.location.href = endpoints[scope].signIn;
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;
