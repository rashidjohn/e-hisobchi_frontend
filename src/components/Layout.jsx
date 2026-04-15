import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';

const SIDEBAR_FULL = 252;
const SIDEBAR_MINI = 60;

const ROUTE_TO_PAGE = {
  '/dashboard':    'dashboard',
  '/accounts':     'accounts',
  '/cards':        'cards',
  '/transactions': 'transactions',
  '/categories':   'categories',
  '/transfers':    'transfers',
  '/budgets':      'budgets',
  '/debts':        'debts',
  '/family':       'family',
  '/statistics':   'statistics',
  '/currency':     'currency',
  '/devices':      'devices',
  '/profile':      'profile',
};

export function AppLayout({ children }) {
  const { user, logout } = useAuth();
  const { t, lang, setLang, theme, toggleTheme } = useApp();
  const navigate  = useNavigate();
  const location  = useLocation();

  const [drawer,        setDrawer]        = useState(false);
  const [mobile,        setMobile]        = useState(() => window.innerWidth < 900);
  const [mini,          setMini]          = useState(() => localStorage.getItem('sidebarMini') === '1');
  const [logoutConfirm, setLogoutConfirm] = useState(false);

  const activePage = ROUTE_TO_PAGE[location.pathname] || 'dashboard';

  const NAV = [
    { id:'dashboard',    path:'/dashboard',    fa:'fa-chart-pie',              label:t('dashboard') },
    { id:'accounts',     path:'/accounts',     fa:'fa-wallet',                 label:t('accounts') },
    { id:'cards',        path:'/cards',        fa:'fa-credit-card',            label:t('cards') },
    { id:'transactions', path:'/transactions', fa:'fa-arrow-right-arrow-left', label:t('transactions') },
    { id:'categories',   path:'/categories',   fa:'fa-tag',                    label:t('categories_title') },
    { id:'transfers',    path:'/transfers',    fa:'fa-shuffle',                label:t('transfers') },
    { id:'budgets',      path:'/budgets',      fa:'fa-chart-line',             label:t('budgets') },
    { id:'debts',        path:'/debts',        fa:'fa-building-columns',       label:t('debts') },
    { id:'family',       path:'/family',       fa:'fa-people-roof',            label:t('family') },
    { id:'statistics',   path:'/statistics',   fa:'fa-chart-bar',              label:t('statistics') },
    { id:'currency',     path:'/currency',     fa:'fa-coins',                  label:t('currency') },
    { id:'devices',      path:'/devices',      fa:'fa-desktop',                label:t('devices') },
    { id:'profile',      path:'/profile',      fa:'fa-circle-user',            label:t('profile') },
  ];

  const initials  = (user?.fullName || 'U').split(' ').map(n => n[0]).join('').slice(0,2).toUpperCase();
  const firstName = (user?.fullName || 'Foydalanuvchi').split(' ')[0];

  useEffect(() => {
    const fn = () => {
      const m = window.innerWidth < 900;
      setMobile(m);
      if (!m) setDrawer(false);
    };
    window.addEventListener('resize', fn);
    return () => window.removeEventListener('resize', fn);
  }, []);

  const toggleMini = () => {
    const next = !mini;
    setMini(next);
    localStorage.setItem('sidebarMini', next ? '1' : '0');
  };

  const go = (path) => {
    navigate(path);
    if (mobile) setDrawer(false);
  };

  const doLogout = () => {
    setLogoutConfirm(false);
    logout();
  };

  const isDark    = theme === 'dark';
  const sidebarBg = isDark ? '#07101f' : '#ffffff';
  const contentBg = isDark ? '#050c1a' : '#f0f4f8';
  const isMini    = mini && !mobile;
  const sideW     = isMini ? SIDEBAR_MINI : SIDEBAR_FULL;

  return (
    <div style={{ display:'flex', height:'100vh', overflow:'hidden',
      background:contentBg, color:'var(--text-primary)',
      fontFamily:"'Sora',sans-serif", transition:'background 0.3s' }}>

      <style>{`
        @keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
        @keyframes tooltipIn{from{opacity:0;transform:translateY(-50%) scale(0.92)}to{opacity:1;transform:translateY(-50%) scale(1)}}
      `}</style>

      {mobile && drawer && (
        <div onClick={() => setDrawer(false)}
          style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.65)',
            zIndex:98, backdropFilter:'blur(4px)' }}/>
      )}

      {/* ── SIDEBAR ── */}
      <aside style={{
        width: sideW,
        minWidth: sideW,
        background: sidebarBg,
        borderRight: '1px solid var(--border)',
        display: 'flex', flexDirection: 'column',
        position: 'fixed', top:0, left:0, height:'100vh',
        zIndex: 100, overflow: 'hidden',
        transition: 'width 0.22s cubic-bezier(.4,0,.2,1), transform 0.26s cubic-bezier(.4,0,.2,1), background 0.3s',
        transform: mobile && !drawer ? `translateX(-${SIDEBAR_FULL}px)` : 'translateX(0)',
      }}>

        {/* Logo qatori */}
        <div style={{ height:60, display:'flex', alignItems:'center',
          justifyContent: isMini ? 'center' : 'space-between',
          padding: isMini ? '0 14px' : '0 14px 0 20px',
          borderBottom:'1px solid var(--border)', flexShrink:0, gap:8 }}>

          {!isMini && (
            <img src="/logo.png" alt="e-hisobchi"
              style={{ height:24, width:'auto', maxWidth:120, objectFit:'contain', flex:1, minWidth:0 }}/>
          )}

          <div style={{ display:'flex', alignItems:'center', gap:6, flexShrink:0 }}>
            <IconBtn onClick={toggleTheme} icon={isDark ? 'fa-sun' : 'fa-moon'}/>
            {!mobile && <IconBtn onClick={toggleMini} icon={isMini ? 'fa-chevron-right' : 'fa-bars'}/>}
            {mobile  && <IconBtn onClick={() => setDrawer(false)} icon="fa-xmark"/>}
          </div>
        </div>

        {/* User pill */}
        {!isMini ? (
          <div style={{ margin:'12px 12px 4px', padding:'11px 12px',
            background: isDark ? 'rgba(26,111,232,0.07)' : 'rgba(26,111,232,0.05)',
            border:'1px solid rgba(26,111,232,0.13)', borderRadius:11 }}>
            <div style={{ display:'flex', alignItems:'center', gap:9 }}>
              <Avatar initials={initials}/>
              <div style={{ overflow:'hidden', minWidth:0 }}>
                <div style={{ fontSize:13, fontWeight:700, color:'var(--text-primary)',
                  whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>{firstName}</div>
                <div style={{ fontSize:11, color:'var(--text-dim)',
                  whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>{user?.email}</div>
              </div>
            </div>
          </div>
        ) : (
          <div style={{ display:'flex', justifyContent:'center', padding:'12px 0 4px' }}>
            <Avatar initials={initials}/>
          </div>
        )}

        {/* Lang switcher — faqat full mode */}
        {!isMini && (
          <div style={{ margin:'8px 12px', display:'flex', gap:4 }}>
            {['uz','ru','en'].map(l => (
              <button key={l} onClick={() => setLang(l)}
                style={{ flex:1, padding:'5px 0', borderRadius:7,
                  border:`1px solid ${lang===l ? 'rgba(26,111,232,0.4)' : 'var(--border)'}`,
                  background: lang===l ? 'rgba(26,111,232,0.12)' : 'transparent',
                  color: lang===l ? '#60a5fa' : 'var(--text-dim)',
                  fontSize:10, fontWeight:700, cursor:'pointer',
                  fontFamily:'monospace', transition:'all 0.15s' }}>
                {l.toUpperCase()}
              </button>
            ))}
          </div>
        )}

        {/* Menu label */}
        {!isMini && (
          <div style={{ padding:'6px 20px 4px' }}>
            <span style={{ fontSize:9, fontWeight:700, color:'var(--text-dim)',
              textTransform:'uppercase', letterSpacing:'1.8px', fontFamily:'monospace' }}>
              {t('menu')}
            </span>
          </div>
        )}

        {/* NAV */}
        <nav style={{ flex:1, padding: isMini ? '4px 0' : '2px 8px',
          overflowY:'auto', overflowX:'hidden' }}>
          {NAV.map(n => (
            <SideItem key={n.id} fa={n.fa} label={n.label}
              active={activePage === n.id}
              mini={isMini}
              isDark={isDark}
              onClick={() => go(n.path)}
            />
          ))}
        </nav>

        {/* Logout */}
        <div style={{ padding: isMini ? '8px 0 18px' : '8px 8px 18px',
          borderTop:'1px solid var(--border)' }}>
          <SideItem fa="fa-right-from-bracket" label={t('logout')}
            mini={isMini} isDark={isDark}
            onClick={() => setLogoutConfirm(true)} danger/>
        </div>
      </aside>

      {/* ── CONTENT ── */}
      <div style={{ marginLeft: mobile ? 0 : sideW, flex:1,
        display:'flex', flexDirection:'column', height:'100vh', overflow:'hidden',
        transition:'margin-left 0.22s cubic-bezier(.4,0,.2,1)' }}>

        {mobile && (
          <div style={{ height:56, background:sidebarBg,
            borderBottom:'1px solid var(--border)',
            display:'flex', alignItems:'center',
            justifyContent:'space-between', padding:'0 16px',
            flexShrink:0, transition:'background 0.3s' }}>
            <button onClick={() => setDrawer(true)}
              style={{ background:'var(--border-subtle)', border:'none',
                color:'var(--text-muted)', width:34, height:34, borderRadius:8,
                display:'flex', alignItems:'center', justifyContent:'center',
                cursor:'pointer', fontSize:14 }}>
              <i className="fa-solid fa-bars"/>
            </button>
            <img src="/logo.png" alt="e-hisobchi"
              style={{ height:22, width:'auto', maxWidth:100, objectFit:'contain' }}/>
            <IconBtn onClick={toggleTheme} icon={isDark ? 'fa-sun' : 'fa-moon'}/>
          </div>
        )}

        <main style={{ flex:1, overflowY:'auto', overflowX:'hidden' }}>
          {children}
        </main>
      </div>

      {/* Logout confirm */}
      {logoutConfirm && (
        <div style={{ position:'fixed', inset:0, zIndex:9001,
          background:'rgba(0,0,0,0.78)', backdropFilter:'blur(6px)',
          display:'flex', alignItems:'center', justifyContent:'center', padding:16 }}
          onClick={e => e.target === e.currentTarget && setLogoutConfirm(false)}>
          <div style={{ background:'var(--bg-card)', border:'1px solid rgba(239,68,68,0.2)',
            borderRadius:20, padding:28, maxWidth:340, width:'100%',
            textAlign:'center', animation:'fadeUp 0.2s ease' }}>
            <div style={{ width:52, height:52, background:'rgba(239,68,68,0.1)',
              border:'1px solid rgba(239,68,68,0.2)', borderRadius:14,
              display:'flex', alignItems:'center', justifyContent:'center',
              margin:'0 auto 16px', fontSize:22 }}>
              <i className="fa-solid fa-right-from-bracket" style={{ color:'#f87171' }}/>
            </div>
            <h3 style={{ fontSize:16, fontWeight:800, margin:'0 0 8px',
              color:'var(--text-primary)' }}>{t('logout_confirm')}</h3>
            <p style={{ fontSize:13, color:'var(--text-muted)',
              marginBottom:22, lineHeight:1.6 }}>{t('logout_desc')}</p>
            <div style={{ display:'flex', gap:10 }}>
              <button onClick={() => setLogoutConfirm(false)}
                style={{ flex:1, padding:'10px', background:'var(--bg-secondary)',
                  border:'1px solid var(--border)', borderRadius:9,
                  color:'var(--text-muted)', cursor:'pointer',
                  fontFamily:'inherit', fontWeight:600, fontSize:13 }}>
                {t('cancel')}
              </button>
              <button onClick={doLogout}
                style={{ flex:1, padding:'10px', background:'rgba(239,68,68,0.12)',
                  border:'1px solid rgba(239,68,68,0.25)', borderRadius:9,
                  color:'#f87171', cursor:'pointer',
                  fontFamily:'inherit', fontWeight:700, fontSize:13 }}>
                <i className="fa-solid fa-right-from-bracket" style={{ marginRight:6 }}/>
                {t('logout')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Avatar({ initials }) {
  return (
    <div style={{ width:34, height:34, borderRadius:9, flexShrink:0,
      background:'linear-gradient(135deg,#1a6fe8,#22c55e)',
      display:'flex', alignItems:'center', justifyContent:'center',
      fontSize:12, fontWeight:800, color:'#fff' }}>
      {initials}
    </div>
  );
}

function IconBtn({ onClick, icon }) {
  return (
    <button onClick={onClick}
      style={{ width:30, height:30, borderRadius:8, background:'transparent',
        border:'1px solid var(--border)', display:'flex', alignItems:'center',
        justifyContent:'center', cursor:'pointer', color:'var(--text-muted)', fontSize:11 }}>
      <i className={`fa-solid ${icon}`}/>
    </button>
  );
}

function SideItem({ fa, label, active, mini, isDark, onClick, danger }) {
  const [hov,     setHov]     = useState(false);
  const [tooltip, setTooltip] = useState(false);

  const color = danger
    ? (hov ? '#fca5a5' : '#f87171')
    : active ? 'var(--text-primary)' : hov ? 'var(--text-secondary)' : 'var(--text-muted)';

  const bg = danger
    ? (hov ? 'rgba(239,68,68,0.1)' : 'transparent')
    : active
      ? (isDark ? 'rgba(26,111,232,0.14)' : 'rgba(26,111,232,0.08)')
      : hov ? (isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)') : 'transparent';

  const iconColor = danger
    ? (hov ? '#fca5a5' : '#f87171')
    : active ? '#60a5fa' : hov ? 'var(--text-muted)' : 'var(--text-dim)';

  return (
    <div
      onClick={onClick}
      onMouseEnter={() => { setHov(true);  if (mini) setTooltip(true);  }}
      onMouseLeave={() => { setHov(false); if (mini) setTooltip(false); }}
      style={{
        display:'flex', alignItems:'center',
        justifyContent: mini ? 'center' : 'flex-start',
        gap: mini ? 0 : 10,
        padding: mini ? '10px 0' : '8px 11px',
        borderRadius:9,
        margin: mini ? '1px 8px' : '1px 0',
        cursor:'pointer',
        fontSize:13, fontWeight: active ? 600 : 500,
        transition:'background 0.13s',
        color, background:bg,
        borderLeft: mini ? 'none' : `2px solid ${active && !danger ? '#1a6fe8' : 'transparent'}`,
        position:'relative',
      }}>

      <i className={`fa-solid ${fa}`}
        style={{ width:16, textAlign:'center', fontSize: mini ? 16 : 13,
          color:iconColor, flexShrink:0 }}/>

      {!mini && <span style={{ flex:1 }}>{label}</span>}
      {!mini && active && !danger && (
        <span style={{ width:5, height:5, borderRadius:'50%', background:'#22c55e', flexShrink:0 }}/>
      )}

      {/* Tooltip — faqat mini mode */}
      {mini && tooltip && (
        <div style={{
          position:'absolute', left:'calc(100% + 12px)', top:'50%',
          transform:'translateY(-50%)',
          background:'#1e293b', color:'#f1f5f9',
          fontSize:12, fontWeight:600, padding:'6px 12px',
          borderRadius:8, whiteSpace:'nowrap',
          zIndex:9999, pointerEvents:'none',
          boxShadow:'0 4px 20px rgba(0,0,0,0.35)',
          border:'1px solid rgba(255,255,255,0.1)',
          animation:'tooltipIn 0.12s ease',
        }}>
          {label}
          <div style={{
            position:'absolute', left:-5, top:'50%', transform:'translateY(-50%)',
            width:0, height:0,
            borderTop:'5px solid transparent',
            borderBottom:'5px solid transparent',
            borderRight:'5px solid #1e293b',
          }}/>
        </div>
      )}
    </div>
  );
}
