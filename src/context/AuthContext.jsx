import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authApi } from '../api/services';
import { setLogoutCallback } from '../api/client';

const AuthContext = createContext(null);

// URL parametrlarni o'qib localStorage ga darhol saqlash
function initFromUrl() {
  const p  = new URLSearchParams(window.location.search);
  const t  = p.get('token');
  const rt = p.get('refreshToken');
  const u  = p.get('user');
  if (t) {
    localStorage.setItem('token', t);
    if (rt) localStorage.setItem('refreshToken', rt);
    if (u) {
      try {
        const parsed = JSON.parse(u);
        localStorage.setItem('user', JSON.stringify(parsed));
      } catch {
        try {
          const parsed = JSON.parse(decodeURIComponent(u));
          localStorage.setItem('user', JSON.stringify(parsed));
        } catch {}
      }
    }
    const clean = new URL(window.location.href);
    ['token', 'refreshToken', 'user'].forEach(k => clean.searchParams.delete(k));
    window.history.replaceState({}, '', clean.pathname + (clean.search || ''));
  }
}
initFromUrl();

function readToken() { return localStorage.getItem('token') || null; }
function readUser()  { try { return JSON.parse(localStorage.getItem('user')); } catch { return null; } }

export function AuthProvider({ children }) {
  const [token,        setToken]        = useState(() => readToken());
  const [user,         setUser]         = useState(() => readUser());
  const [logoutMsg,    setLogoutMsg]    = useState(null); // server xato xabari
  // 2-qadam login
  const [loginStep,    setLoginStep]    = useState('credentials');
  const [sessionToken, setSessionToken] = useState(null);
  const [loginEmail,   setLoginEmail]   = useState('');

  // Logout funksiyasi
  const logout = useCallback((reason = null) => {
    authApi.logout().catch(() => {});
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
    setLoginStep('credentials');
    setSessionToken(null);
    if (reason) setLogoutMsg(reason);
  }, []);

  // client.js ga logout callback beramiz (server xato uchun)
  useEffect(() => {
    setLogoutCallback((reason) => {
      localStorage.removeItem('token');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
      setToken(null);
      setUser(null);
      setLoginStep('credentials');
      setSessionToken(null);
      if (reason) setLogoutMsg(reason);
    });
  }, []);

  // Token bor lekin user yo'q → /auth/me dan olamiz (Google redirect holati)
  useEffect(() => {
    if (token && !user) {
      authApi.me()
        .then(u => {
          if (u) {
            setUser(u);
            localStorage.setItem('user', JSON.stringify(u));
          }
        })
        .catch(() => {
          localStorage.removeItem('token');
          localStorage.removeItem('refreshToken');
          setToken(null);
        });
    }
  }, [token]);

  // Boshqa tab storage o'zgarishi
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === 'token')  setToken(e.newValue || null);
      if (e.key === 'user') {
        try { setUser(JSON.parse(e.newValue)); } catch { setUser(null); }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Login step 1: credentials → sessionToken
  const loginStep1 = useCallback(async (email, password) => {
    const res = await authApi.login({ email, password });
    const st = res?.sessionToken || res?.token || res;
    setSessionToken(typeof st === 'string' ? st : JSON.stringify(st));
    setLoginEmail(email);
    setLoginStep('otp');
    return res;
  }, []);

  // Login step 2: OTP → token
  const loginStep2 = useCallback(async (otpCode) => {
    const res = await authApi.verifyLoginOtp({ sessionToken, code: otpCode });
    const accessToken  = res?.accessToken || res?.token;
    const refreshToken = res?.refreshToken;
    const userData     = res?.user;

    if (!accessToken) throw new Error('Token olinmadi');
    localStorage.setItem('token', accessToken);
    if (refreshToken) localStorage.setItem('refreshToken', refreshToken);
    if (userData) { localStorage.setItem('user', JSON.stringify(userData)); setUser(userData); }

    setToken(accessToken);
    setLoginStep('credentials');
    setSessionToken(null);
    setLoginEmail('');
    setLogoutMsg(null);
    return res;
  }, [sessionToken]);

  const resetLoginStep = useCallback(() => {
    setLoginStep('credentials');
    setSessionToken(null);
    setLoginEmail('');
  }, []);

  const updateUser = useCallback((u) => {
    setUser(u);
    localStorage.setItem('user', JSON.stringify(u));
  }, []);

  return (
    <AuthContext.Provider value={{
      token, user, logout, updateUser, logoutMsg, setLogoutMsg,
      loginStep, loginEmail, loginStep1, loginStep2, resetLoginStep,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
