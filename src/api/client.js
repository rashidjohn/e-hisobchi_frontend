const BASE_URL = '/api';

const STATUS_MESSAGES = {
  401: 'Sessiya tugadi. Qayta kiring.',
  403: "Bunday amalga ruxsat yo'q.",
  404: "Topilmadi.",
  500: 'Server xatosi. Keyinroq urinib ko\'ring.',
  502: 'Server hozir mavjud emas. Keyinroq urinib ko\'ring.',
  503: 'Server hozir mavjud emas. Keyinroq urinib ko\'ring.',
  504: 'Server javob bermadi. Keyinroq urinib ko\'ring.',
};

// Logout callback — AuthContext tomonidan set qilinadi
let _logoutCallback = null;
export function setLogoutCallback(fn) { _logoutCallback = fn; }

function doLogout(reason = '') {
  localStorage.removeItem('token');
  localStorage.removeItem('refreshToken');
  localStorage.removeItem('user');
  if (_logoutCallback) _logoutCallback(reason);
  else window.location.href = '/login';
}

class ApiClient {
  getToken()        { return localStorage.getItem('token'); }
  getRefreshToken() { return localStorage.getItem('refreshToken'); }

  headers(auth = true) {
    const h = { 'Content-Type': 'application/json' };
    if (auth) {
      const t = this.getToken();
      if (t) h['Authorization'] = `Bearer ${t}`;
    }
    return h;
  }

  async request(method, path, body = null, auth = true, extraHeaders = {}) {
    const opts = { method, headers: { ...this.headers(auth), ...extraHeaders } };
    if (body !== null) opts.body = JSON.stringify(body);

    let res;
    try {
      res = await fetch(`${BASE_URL}${path}`, opts);
    } catch (err) {
      // Network xatosi — "Failed to fetch" ni yashirib user-friendly xabar
      const isOffline = !navigator.onLine;
      throw new Error(isOffline
        ? 'Internet aloqasi yo\'q. Ulanishni tekshiring.'
        : 'Server bilan bog\'lanib bo\'lmadi. Keyinroq urinib ko\'ring.'
      );
    }

    // 401 → refresh once
    if (res.status === 401 && auth) {
      const ok = await this.tryRefresh();
      if (ok) {
        const retryOpts = { method, headers: { ...this.headers(auth), ...extraHeaders } };
        if (body !== null) retryOpts.body = JSON.stringify(body);
        try {
          res = await fetch(`${BASE_URL}${path}`, retryOpts);
        } catch {
          throw new Error('Server bilan bog\'lanib bo\'lmadi.');
        }
      } else {
        doLogout('Sessiya tugadi. Iltimos, qayta kiring.');
        return;
      }
    }

    // 401 refresh dan keyin ham 401 → logout
    if (res.status === 401) {
      doLogout('Sessiya tugadi. Iltimos, qayta kiring.');
      return;
    }

    return this.parse(res);
  }

  async parse(res) {
    const text = await res.text();
    let data;
    try { data = JSON.parse(text); } catch { data = text; }

    if (!res.ok) {
      let errMsg = data?.message || STATUS_MESSAGES[res.status] || 'Xatolik yuz berdi';
      errMsg = String(errMsg).replace(/\/api\/[\w/.-]+/g, '').replace(/\s{2,}/g, ' ').trim();
      if (!errMsg || errMsg === 'null') errMsg = STATUS_MESSAGES[res.status] || 'Xatolik yuz berdi';

      if (data?.data && typeof data.data === 'object' && !Array.isArray(data.data)) {
        const vals = Object.values(data.data);
        if (vals.length > 0 && typeof vals[0] === 'string') errMsg = vals[0];
      }

      const err = new Error(errMsg);
      err.status = res.status;
      err.rawMessage = data?.message;
      err.errors = data?.data || null;
      throw err;
    }

    if (data && typeof data === 'object' && 'success' in data && 'data' in data) {
      return data.data;
    }
    return data;
  }

  async tryRefresh() {
    const rt = this.getRefreshToken();
    if (!rt) return false;
    try {
      const res = await fetch(`${BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Refresh-Token': rt },
        body: JSON.stringify({ refreshToken: rt }),
      });
      if (!res.ok) return false;
      const text = await res.text();
      const data = JSON.parse(text);
      const payload = data?.data ?? data;
      if (payload?.accessToken) {
        localStorage.setItem('token', payload.accessToken);
        if (payload.refreshToken) localStorage.setItem('refreshToken', payload.refreshToken);
        return true;
      }
      return false;
    } catch { return false; }
  }

  get(path, auth = true)         { return this.request('GET',    path, null, auth); }
  post(path, body, auth = true)  { return this.request('POST',   path, body, auth); }
  put(path, body, auth = true)   { return this.request('PUT',    path, body, auth); }
  patch(path, body, auth = true) { return this.request('PATCH',  path, body, auth); }
  delete(path, auth = true)      { return this.request('DELETE', path, null, auth); }
}

export const api = new ApiClient();
