import { api } from './client';

// ─── AUTH ────────────────────────────────────────────────────────────────────
export const authApi = {
  login:          (data)  => api.post('/auth/login', {
    identifier: data.identifier ?? data.email,
    password:   data.password,
    deviceId:   data.deviceId || 'web',
  }, false),
  verifyLoginOtp: (data)  => api.post('/auth/login/verify-otp', data, false),
  register:       (data)  => api.post('/auth/register', data, false),
  logout: () => {
    const rt = localStorage.getItem('refreshToken') || '';
    return api.request('POST', '/auth/logout', { refreshToken: rt }, true, rt ? { 'X-Refresh-Token': rt } : {});
  },
  me:      () => api.get('/auth/me'),
  refresh: (refreshToken) => api.request('POST', '/auth/refresh', { refreshToken }, false, refreshToken ? { 'X-Refresh-Token': refreshToken } : {}),

  // ── Email tasdiqlash (/auth/verify/email/send → /auth/verify/email) ──────
  sendEmailVerification: ()    => api.post('/auth/verify/email/send', null),
  // Backend: { code } kutadi — TUZATILDI (oldin { otp } yuborilardi)
  verifyEmail:           (otp) => api.post('/auth/verify/email', { code: otp }),

  // ── Telefon tasdiqlash (/auth/verify/phone/send → /auth/verify/phone) ────
  sendPhoneVerification: ()    => api.post('/auth/verify/phone/send', null),
  // Backend: { code } kutadi — TUZATILDI (oldin { otp } yuborilardi)
  verifyPhone:           (otp) => api.post('/auth/verify/phone', { code: otp }),

  forgotPassword: (data) => api.post('/auth/forgot-password', data, false),
  resetPassword:  (data) => api.post('/auth/reset-password', data, false),

  getGoogleUrl:   ()     => api.get('/auth/google/url'),
  googleComplete: (data) => api.post('/auth/google/complete', data, false),
};

// ─── ADMIN AUTH ──────────────────────────────────────────────────────────────
export const adminAuthApi = {
  login: (data) => api.post('/auth/admin/login', { username: data.username, password: data.password }, false),
  getMe: ()     => api.get('/auth/admin/me'),
};

// ─── SUPERADMIN ──────────────────────────────────────────────────────────────
export const superadminApi = {
  getAll:        ()                => api.get('/superadmin/admins'),
  getById:       (id)              => api.get(`/superadmin/admins/${id}`),
  create:        (data)            => api.post('/superadmin/admins', data),
  update:        (id, data)        => api.put(`/superadmin/admins/${id}`, data),
  disable:       (id)              => api.patch(`/superadmin/admins/${id}/disable`, null),
  enable:        (id)              => api.patch(`/superadmin/admins/${id}/enable`, null),
  resetPassword: (id, newPassword) => api.patch(`/superadmin/admins/${id}/reset-password`, { newPassword }),
};

// ─── ADMIN DASHBOARD ─────────────────────────────────────────────────────────
export const adminDashboardApi = {
  getActivity: () => api.get('/admin/dashboard/activity'),
  getGrowth:   () => api.get('/admin/dashboard/growth'),
  getStats:    () => api.get('/admin/dashboard/stats'),
};

// ─── ADMIN USER MANAGEMENT ───────────────────────────────────────────────────
export const adminUsersApi = {
  getUsers: (params = {}) => {
    const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v != null));
    const q = new URLSearchParams(clean).toString();
    return api.get(`/admin/users${q ? '?' + q : ''}`);
  },
  getById: (id)           => api.get(`/admin/users/${id}`),
  delete:  (id)           => api.request('DELETE', `/admin/users/${id}`),
  block:   (id, body = {}) => api.patch(`/admin/users/${id}/block`, body),
  unblock: (id)           => api.patch(`/admin/users/${id}/unblock`, null),
};

// ─── USERS ───────────────────────────────────────────────────────────────────
export const userApi = {
  getMe:          ()     => api.get('/users/me'),
  updateMe:       (data) => api.put('/users/me', data),
  changePassword: (data) => api.patch('/users/me/password', data),

  requestEmailChange: (newEmail) => api.post('/users/me/email/change', { newEmail }),
  // Backend: { code } kutadi
  verifyEmailChange:  (otp)      => api.post('/users/me/email/verify', { code: typeof otp === 'string' ? otp : otp?.otp }),

  requestPhoneChange: (newPhone) => api.post('/users/me/phone/change', { newPhone }),
  // Backend: { code } kutadi
  verifyPhoneChange:  (otp)      => api.post('/users/me/phone/verify', { code: typeof otp === 'string' ? otp : otp?.otp }),

  deleteAccount: (password) => api.request('DELETE', `/users/me?password=${encodeURIComponent(password)}`),
};

// ─── ACCOUNTS ────────────────────────────────────────────────────────────────
// Backend AccountUpdateRequest: { name, type, color?, cardExpiresAt? }
// ESLATMA: currency va initialBalance update da o'zgartirib bo'lmaydi
export const accountApi = {
  getAll:          ()         => api.get('/accounts'),
  // Backend TotalBalanceResponse: { totalBalance, currency, originalBalances }
  // TUZATILDI: eski response { balances: {...} } edi, yangi { totalBalance, currency, originalBalances }
  getTotalBalance: ()         => api.get('/accounts/total-balance'),
  getById:         (id)       => api.get(`/accounts/${id}`),
  create: (data) => api.post('/accounts', {
    name:           data.name,
    type:           data.type,
    currency:       data.currency,
    initialBalance: data.initialBalance,
    color:          data.color || undefined,
    cardExpiresAt:  data.cardExpiresAt || undefined,
  }),
  // TUZATILDI: currency va initialBalance yuborilmaydi (backend qabul qilmaydi)
  update: (id, data) => api.put(`/accounts/${id}`, {
    name:          data.name,
    type:          data.type,
    color:         data.color || undefined,
    cardExpiresAt: data.cardExpiresAt || undefined,
  }),
  deposit:  (id, data) => api.patch(`/accounts/${id}/deposit`, data),
  withdraw: (id, data) => api.patch(`/accounts/${id}/withdraw`, data),
  archive:  (id)       => api.patch(`/accounts/${id}/archive`, null),
};

// ─── TRANSACTIONS ─────────────────────────────────────────────────────────────
export const transactionApi = {
  getAll: (params = {}) => {
    const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v != null));
    const q = new URLSearchParams(clean).toString();
    return api.get(`/transactions${q ? '?' + q : ''}`);
  },
  getById: (id)       => api.get(`/transactions/${id}`),
  create:  (data)     => api.post('/transactions', data),
  update:  (id, data) => api.put(`/transactions/${id}`, data),
  delete:  (id)       => api.delete(`/transactions/${id}`),
};

// ─── TRANSFERS ───────────────────────────────────────────────────────────────
export const transferApi = {
  getPurposes: () => api.get('/transfers/purposes'),
  getAll: (params = {}) => {
    const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v != null));
    const q = new URLSearchParams(clean).toString();
    return api.get(`/transfers${q ? '?' + q : ''}`);
  },
  getById: (id)   => api.get(`/transfers/${id}`),
  // fromAccountId (Account) YOKI fromCardId (BankCard) — bittasi bo'lishi shart
  create: (data) => api.post('/transfers', {
    ...(data.fromCardId    ? { fromCardId:    data.fromCardId    } : {}),
    ...(data.fromAccountId ? { fromAccountId: data.fromAccountId } : {}),
    ...(data.toAccountId   ? { toAccountId:   data.toAccountId   } : {}),
    ...(data.toCardNumber  ? { toCardNumber:  data.toCardNumber  } : {}),
    amount:      data.amount,
    purpose:     data.purpose,
    description: data.description,
  }),
};

// ─── BUDGETS ─────────────────────────────────────────────────────────────────
export const budgetApi = {
  getAll:    ()         => api.get('/budgets'),
  getStatus: ()         => api.get('/budgets/status'),
  getById:   (id)       => api.get(`/budgets/${id}`),
  create:    (data)     => api.post('/budgets', data),
  update:    (id, data) => api.put(`/budgets/${id}`, data),
  delete:    (id)       => api.delete(`/budgets/${id}`),
};

// ─── DEBTS ───────────────────────────────────────────────────────────────────
export const debtApi = {
  getAll: (params = {}) => {
    const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v != null));
    const q = new URLSearchParams(clean).toString();
    return api.get(`/debts${q ? '?' + q : ''}`);
  },
  getSummary: ()         => api.get('/debts/summary'),
  getById:    (id)       => api.get(`/debts/${id}`),
  create:     (data)     => api.post('/debts', data),
  update:     (id, data) => api.put(`/debts/${id}`, data),
  close:      (id)       => api.patch(`/debts/${id}/close`, null),
};

// ─── CATEGORIES ──────────────────────────────────────────────────────────────
export const categoryApi = {
  getAll:  (type)      => api.get(`/categories${type ? '?type=' + type : ''}`),
  create:  (data)      => api.post('/categories', data),
  update:  (id, data)  => api.put(`/categories/${id}`, data),
  delete:  (id)        => api.delete(`/categories/${id}`),
};

// ─── BANK CARDS ───────────────────────────────────────────────────────────────
export const cardApi = {
  getAll:  ()           => api.get('/cards'),
  getById: (id)         => api.get(`/cards/${id}`),
  create:  (data)       => api.post('/cards', data),
  update:  (id, data)   => api.put(`/cards/${id}`, data),
  archive: (id)         => api.patch(`/cards/${id}/archive`, null),
  lookup:  (cardNumber) => api.post('/cards/lookup', { cardNumber }),
};

// ─── DEVICES ─────────────────────────────────────────────────────────────────
// Backend: GET /devices (X-Refresh-Token header)
//          DELETE /devices/{deviceId}
//          DELETE /devices/others (X-Refresh-Token header)
// MUHIM: Spring'da "others" literal path /{deviceId} dan OLDIN kelishi kerak
// Bu backend'da tartib to'g'ri (@DeleteMapping("/others") + @DeleteMapping("/{deviceId}"))
export const deviceApi = {
  getAll: (refreshToken) => {
    const headers = refreshToken ? { 'X-Refresh-Token': refreshToken } : {};
    return api.request('GET', '/devices', null, true, headers);
  },
  // TUZATILDI: deviceId String ekanligini ta'minlash
  revoke: (deviceId) => api.request('DELETE', `/devices/${encodeURIComponent(deviceId)}`, null, true),
  revokeOthers: (refreshToken) => {
    const headers = refreshToken ? { 'X-Refresh-Token': refreshToken } : {};
    return api.request('DELETE', '/devices/others', null, true, headers);
  },
};

// ─── CURRENCY RATES ──────────────────────────────────────────────────────────
export const currencyApi = {
  getAll: () => api.get('/currency-rates'),
};

// ─── FAMILY ──────────────────────────────────────────────────────────────────
export const familyApi = {
  get:             ()      => api.get('/family/me'),
  create:          (data)  => api.post('/family', data),
  update:          (data)  => api.put('/family', data),
  generateInvite:  ()      => api.patch('/family/invite-link', null),
  join:            (token) => api.post(`/family/join?token=${encodeURIComponent(token)}`, null),
  getTransactions: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return api.get(`/family/transactions${q ? '?' + q : ''}`);
  },
  getStats:     ()       => api.get('/family/stats'),
  removeMember: (userId) => api.delete(`/family/members/${userId}`),
  leave:        ()       => api.delete('/family/leave'),
  dissolve:     ()       => api.delete('/family'),
};

// ─── STATISTICS ──────────────────────────────────────────────────────────────
// Backend SummaryResponse: { totalIncome, totalExpense, netBalance, currency, dateFrom, dateTo }
// Backend CategoryStatResponse: { categoryId, categoryName, type, amount, currency, transactionCount, percentage }
// Backend TimelineResponse: { label, income, expense, currency }
// Backend CalendarDayResponse: { date, income, expense, currency }
// Backend TopCategoryResponse: { categoryId, categoryName, amount, currency, transactionCount, percentage }
export const statsApi = {
  getSummary: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return api.get(`/stats/summary${q ? '?' + q : ''}`);
  },
  getByCategory: (params = {}) => {
    const p = { type: 'EXPENSE', ...params };
    const q = new URLSearchParams(p).toString();
    return api.get(`/stats/by-category${q ? '?' + q : ''}`);
  },
  getTimeline: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return api.get(`/stats/timeline${q ? '?' + q : ''}`);
  },
  getCalendar: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return api.get(`/stats/calendar${q ? '?' + q : ''}`);
  },
  getTopCategories: (params = {}) => {
    const p = { limit: 5, ...params };
    const q = new URLSearchParams(p).toString();
    return api.get(`/stats/top-categories${q ? '?' + q : ''}`);
  },
};

// ─── AI ──────────────────────────────────────────────────────────────────────
// GET /ai/suggest-category?description=&type=EXPENSE
// GET /ai/monthly-insight
// GET /ai/alerts
export const aiApi = {
  suggestCategory: (description, type = 'EXPENSE', lang = 'uz') =>
      api.get(`/ai/suggest-category?description=${encodeURIComponent(description)}&type=${type}&lang=${lang}`),
  getMonthlyInsight: (lang='uz') => api.get(`/ai/monthly-insight?lang=${lang}`),
  getAlerts:         () => api.get('/ai/alerts'),
  getForecast:       (lang='uz') => api.get(`/ai/forecast?lang=${lang}`),
};