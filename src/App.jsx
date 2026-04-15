import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppLayout } from './components/Layout';

// Pages
import LoginPage     from './pages/LoginPage';
import Dashboard     from './pages/Dashboard';
import Accounts      from './pages/Accounts';
import Transactions  from './pages/Transactions';
import Categories    from './pages/Categories';
import BankCards     from './pages/BankCards';
import Devices       from './pages/Devices';
import NotFoundPage  from './pages/NotFoundPage';
import {
  Transfers, Budgets, Debts, Family,
  Statistics, Profile, CurrencyRates,
} from './pages/OtherPages';

// ── Protected route ──────────────────────────────────────────────────────────
function ProtectedLayout({ children }) {
  const { token } = useAuth();
  const [ready, setReady] = useState(false);

  useEffect(() => { setReady(true); }, []);
  if (!ready) return null;
  if (!token)  return <Navigate to="/login" replace />;

  return <AppLayout>{children}</AppLayout>;
}

// ── Redirect / → /dashboard yoki /login ─────────────────────────────────────
function RootRedirect() {
  const { token } = useAuth();
  const [ready, setReady] = useState(false);
  useEffect(() => { setReady(true); }, []);
  if (!ready) return null;
  return <Navigate to={token ? '/dashboard' : '/login'} replace />;
}

// ── Scroll to top on route change ────────────────────────────────────────────
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0,0); }, [pathname]);
  return null;
}

// ── App routes ───────────────────────────────────────────────────────────────
function AppRoutes() {
  return (
    <>
      <ScrollToTop/>
      <Routes>
        {/* Root */}
        <Route path="/"      element={<RootRedirect/>}/>
        <Route path="/login" element={<LoginPage/>}/>

        {/* Protected pages */}
        <Route path="/dashboard"   element={<ProtectedLayout><Dashboard/></ProtectedLayout>}/>
        <Route path="/accounts"    element={<ProtectedLayout><Accounts/></ProtectedLayout>}/>
        <Route path="/cards"       element={<ProtectedLayout><BankCards/></ProtectedLayout>}/>
        <Route path="/transactions"element={<ProtectedLayout><Transactions/></ProtectedLayout>}/>
        <Route path="/categories"  element={<ProtectedLayout><Categories/></ProtectedLayout>}/>
        <Route path="/transfers"   element={<ProtectedLayout><Transfers/></ProtectedLayout>}/>
        <Route path="/budgets"     element={<ProtectedLayout><Budgets/></ProtectedLayout>}/>
        <Route path="/debts"       element={<ProtectedLayout><Debts/></ProtectedLayout>}/>
        <Route path="/family"      element={<ProtectedLayout><Family/></ProtectedLayout>}/>
        <Route path="/statistics"  element={<ProtectedLayout><Statistics/></ProtectedLayout>}/>
        <Route path="/currency"    element={<ProtectedLayout><CurrencyRates/></ProtectedLayout>}/>
        <Route path="/devices"     element={<ProtectedLayout><Devices/></ProtectedLayout>}/>
        <Route path="/profile"     element={<ProtectedLayout><Profile/></ProtectedLayout>}/>

        {/* 404 */}
        <Route path="*" element={<NotFoundPage/>}/>
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes/>
        </BrowserRouter>
      </AuthProvider>
    </AppProvider>
  );
}
