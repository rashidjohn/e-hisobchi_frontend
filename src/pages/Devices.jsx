/**
 * DEVICES PAGE — Faol qurilmalar va seanslarni boshqarish
 *
 * Backend (DeviceDto.java):
 *   DeviceResponse  { deviceId, userAgent, ipAddress, lastActiveAt, expiresAt, current }
 *   DeviceListResponse { devices: DeviceResponse[], total: int }
 *
 * DeviceController:
 *   GET    /api/devices          Header: X-Refresh-Token  (ixtiyoriy, joriy qurilmani aniqlash)
 *   DELETE /api/devices/{deviceId}
 *   DELETE /api/devices/others   Header: X-Refresh-Token  (majburiy — ForbiddenException agar yo'q)
 *
 * DeviceService:
 *   - lastActiveAt = RefreshToken.createdAt  (token yaratilgan vaqt)
 *   - expiresAt    = RefreshToken.expiresAt
 *   - current      = currentHash.equals(token.getToken())
 */
import { useState, useEffect, useCallback } from 'react';
import { deviceApi } from '../api/services';
import { useApp } from '../context/AppContext';
import { Toast, Loader, ErrBox, ConfirmModal } from './Transactions';

/* ─── Vaqt yordamchilari ─────────────────────────────────────────────────── */
function timeAgo(dateStr) {
  if (!dateStr) return '—';
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1)  return 'Hozirgina';
  if (mins < 60) return `${mins} daqiqa oldin`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24)  return `${hrs} soat oldin`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days} kun oldin`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} oy oldin`;
  return `${Math.floor(months / 12)} yil oldin`;
}

function formatDateTime(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleString('uz-UZ', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function expiryStatus(expiresAt) {
  if (!expiresAt) return null;
  const diff = new Date(expiresAt) - Date.now();
  if (diff < 0)          return { label: "Muddati o'tgan",    warn: true  };
  const days = Math.floor(diff / 86400000);
  if (days === 0) {
    const hrs = Math.floor(diff / 3600000);
    return { label: hrs > 0 ? `${hrs} soatda tugaydi` : 'Tez orada tugaydi', warn: true };
  }
  if (days < 3)          return { label: `${days} kunda tugaydi`, warn: true  };
  if (days < 14)         return { label: `${days} kunda tugaydi`, warn: false };
  return null;
}

/* ─── User-Agent parse ──────────────────────────────────────────────────── */
function parseUA(ua = '') {
  const u = ua.toLowerCase();
  let iconClass  = 'fa-desktop';
  let deviceType = 'Kompyuter';
  if (u.includes('ipad') || (u.includes('android') && u.includes('tablet'))) {
    iconClass = 'fa-tablet-screen-button'; deviceType = 'Planshet';
  } else if (u.includes('iphone') || (u.includes('android') && u.includes('mobile'))) {
    iconClass = 'fa-mobile-screen-button'; deviceType = 'Telefon';
  }

  let os = "Noma'lum OS";
  if (ua.includes('Windows NT 10.0') || ua.includes('Windows NT 11')) os = 'Windows 10/11';
  else if (ua.includes('Windows'))   os = 'Windows';
  else if (ua.includes('iPhone'))    os = 'iOS';
  else if (ua.includes('iPad'))      os = 'iPadOS';
  else if (ua.includes('Android')) {
    const m = ua.match(/Android ([\d.]+)/);
    os = m ? `Android ${m[1]}` : 'Android';
  }
  else if (ua.includes('Macintosh') || ua.includes('Mac OS X')) os = 'macOS';
  else if (ua.includes('CrOS'))      os = 'ChromeOS';
  else if (ua.includes('Linux'))     os = 'Linux';

  let browser = '';
  if (ua.includes('Edg/') || ua.includes('Edge/'))       browser = 'Edge';
  else if (ua.includes('OPR/') || ua.includes('Opera'))  browser = 'Opera';
  else if (ua.includes('YaBrowser'))                      browser = 'Yandex';
  else if (ua.includes('SamsungBrowser'))                 browser = 'Samsung';
  else if (ua.includes('Firefox/')) {
    const m = ua.match(/Firefox\/([\d]+)/);
    browser = m ? `Firefox ${m[1]}` : 'Firefox';
  } else if (ua.includes('Chrome/') && !ua.includes('Chromium')) {
    const m = ua.match(/Chrome\/([\d]+)/);
    browser = m ? `Chrome ${m[1]}` : 'Chrome';
  } else if (ua.includes('Safari/') && !ua.includes('Chrome')) browser = 'Safari';

  return { iconClass, deviceType, os, browser };
}

/* ─── Asosiy sahifa ─────────────────────────────────────────────────────── */
export default function Devices() {
  const { theme } = useApp();
  const isDark = theme === 'dark';

  const [devices,   setDevices]   = useState([]);
  const [total,     setTotal]     = useState(0);
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState(null);
  const [revokeId,  setRevokeId]  = useState(null);
  const [revokeAll, setRevokeAll] = useState(false);
  const [saving,    setSaving]    = useState(false);
  const [toast,     setToast]     = useState(null);

  const showToast = (msg, ok = true) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3200);
  };

  const getRefreshToken = () => localStorage.getItem('refreshToken') || '';

  /* ── Ma'lumot yuklash ──────────────────────────────────────────────── */
  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res = await deviceApi.getAll(getRefreshToken());

      let list = [];
      if (Array.isArray(res?.devices)) list = res.devices;
      else if (Array.isArray(res))     list = res;

      const tot = typeof res?.total === 'number' ? res.total : list.length;

      // Joriy qurilma birinchi, keyin lastActiveAt desc
      list.sort((a, b) => {
        if (a.current && !b.current) return -1;
        if (!a.current && b.current) return 1;
        return new Date(b.lastActiveAt || 0) - new Date(a.lastActiveAt || 0);
      });

      setDevices(list);
      setTotal(tot);
    } catch (e) {
      setError(e.message || "Yuklab bo'lmadi");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  /* ── DELETE /api/devices/{deviceId} ───────────────────────────────── */
  async function handleRevoke() {
    if (!revokeId) return;
    setSaving(true);
    try {
      await deviceApi.revoke(revokeId);
      showToast('Qurilma seansdan chiqarildi');
      setRevokeId(null);
      load();
    } catch (e) {
      showToast(e.message || 'Xatolik yuz berdi', false);
    } finally {
      setSaving(false);
    }
  }

  /* ── DELETE /api/devices/others  Header: X-Refresh-Token ──────────── */
  async function handleRevokeAll() {
    const rt = getRefreshToken();
    if (!rt) {
      showToast('Sessiya tokeni topilmadi', false);
      setRevokeAll(false);
      return;
    }
    setSaving(true);
    try {
      await deviceApi.revokeOthers(rt);
      showToast('Barcha boshqa qurilmalar chiqarildi');
      setRevokeAll(false);
      load();
    } catch (e) {
      showToast(e.message || 'Xatolik yuz berdi', false);
    } finally {
      setSaving(false);
    }
  }

  const currentDevice = devices.find(d => d.current);
  const otherDevices  = devices.filter(d => !d.current);

  return (
    <div style={{ padding: 'clamp(16px,4vw,32px)', maxWidth: 780, margin: '0 auto' }}>
      <style>{`
        @keyframes fadeUp { from{opacity:0;transform:translateY(10px)} to{opacity:1;transform:none} }
        .dv-card { transition: box-shadow 0.15s, border-color 0.15s; }
        .dv-card:hover { box-shadow: 0 6px 24px rgba(0,0,0,0.13); }
        .dv-btn { transition: background 0.14s, transform 0.1s; }
        .dv-btn:hover { transform: translateY(-1px); }
        .dv-btn:active { transform: scale(0.97); }
      `}</style>

      {toast && <Toast {...toast} />}

      {/* ── Header ───────────────────────────────────────────────────── */}
      <div style={{
        display:'flex', alignItems:'flex-start',
        justifyContent:'space-between', marginBottom:28,
        gap:12, flexWrap:'wrap',
      }}>
        <div style={{ display:'flex', alignItems:'center', gap:12 }}>
          <div style={{
            width:42, height:42, borderRadius:12, flexShrink:0,
            background:'rgba(26,111,232,0.1)',
            border:'1px solid rgba(26,111,232,0.22)',
            display:'flex', alignItems:'center', justifyContent:'center',
          }}>
            <i className="fa-solid fa-shield-halved" style={{ fontSize:18, color:'#60a5fa' }} />
          </div>
          <div>
            <h1 style={{ fontSize:'clamp(18px,3vw,24px)', fontWeight:800, margin:0, color:'var(--text-primary)' }}>
              Faol qurilmalar
            </h1>
            <p style={{ fontSize:11, color:'var(--text-dim)', margin:0 }}>
              {loading ? '...' : `${total} ta faol seans · hisobingizga kirgan qurilmalar`}
            </p>
          </div>
        </div>

        {!loading && otherDevices.length > 0 && (
          <button className="dv-btn" onClick={() => setRevokeAll(true)} style={{
            padding:'9px 16px',
            background:'rgba(239,68,68,0.07)',
            border:'1px solid rgba(239,68,68,0.22)',
            borderRadius:10, color:'#f87171',
            fontWeight:700, fontSize:12, cursor:'pointer',
            fontFamily:'inherit', display:'flex', alignItems:'center', gap:7,
          }}>
            <i className="fa-solid fa-right-from-bracket" />
            Boshqalarini chiqarish
          </button>
        )}
      </div>

      {error && <ErrBox msg={error} onRetry={load} />}

      {loading ? <Loader /> : devices.length === 0 ? (
        <div style={{ textAlign:'center', padding:'80px 20px', color:'var(--text-dim)' }}>
          <i className="fa-solid fa-desktop" style={{ fontSize:44, marginBottom:14, display:'block', opacity:0.25 }} />
          <div style={{ fontSize:15, fontWeight:700, color:'var(--text-muted)' }}>Faol qurilmalar topilmadi</div>
          <div style={{ fontSize:12, marginTop:6, color:'var(--text-dim)' }}>
            Hisob boshqa qurilmalardan kirilmagan
          </div>
        </div>
      ) : (
        <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
          {currentDevice && (
            <>
              <SectionLabel color="#4ade80" dot label="Joriy qurilma (bu seans)" />
              <DeviceCard d={currentDevice} isCurrent isDark={isDark} onRevoke={null} />
            </>
          )}
          {otherDevices.length > 0 && (
            <>
              <SectionLabel
                color="var(--text-dim)"
                label={`Boshqa seanslar (${otherDevices.length})`}
                style={{ marginTop: currentDevice ? 18 : 0 }}
              />
              {otherDevices.map((d, i) => (
                <DeviceCard
                  key={d.deviceId || i}
                  d={d}
                  isCurrent={false}
                  isDark={isDark}
                  onRevoke={setRevokeId}
                />
              ))}
            </>
          )}
        </div>
      )}

      {/* ── Xavfsizlik eslatmasi ─────────────────────────────────────── */}
      {!loading && devices.length > 0 && (
        <div style={{
          marginTop:24, padding:'14px 18px',
          background:'rgba(26,111,232,0.05)',
          border:'1px solid rgba(26,111,232,0.14)',
          borderRadius:12, display:'flex', gap:12, alignItems:'flex-start',
        }}>
          <i className="fa-solid fa-circle-info" style={{ color:'#60a5fa', fontSize:14, marginTop:2, flexShrink:0 }} />
          <div style={{ fontSize:12, color:'var(--text-dim)', lineHeight:1.65 }}>
            Tanish bo'lmagan qurilma ko'rsangiz —{' '}
            <strong style={{ color:'var(--text-primary)' }}>darhol chiqaring</strong>{' '}
            va parolingizni o'zgartiring.
            Joriy qurilmangizni chiqarib bo'lmaydi.
          </div>
        </div>
      )}

      {revokeId && (
        <ConfirmModal
          icon="fa-right-from-bracket" color="#f87171"
          title="Qurilmani chiqarish"
          desc="Bu qurilmadagi seans yakunlanadi. Qayta kirish uchun login va OTP talab qilinadi."
          onCancel={() => setRevokeId(null)}
          onConfirm={handleRevoke}
          saving={saving}
          confirmLabel="Chiqarish"
        />
      )}
      {revokeAll && (
        <ConfirmModal
          icon="fa-shield-halved" color="#f87171"
          title="Barcha boshqa qurilmalarni chiqarish"
          desc={`Joriy qurilmadan tashqari ${otherDevices.length} ta seans yakunlanadi. Bu amalni ortga qaytarib bo'lmaydi.`}
          onCancel={() => setRevokeAll(false)}
          onConfirm={handleRevokeAll}
          saving={saving}
          confirmLabel="Hammasini chiqarish"
        />
      )}
    </div>
  );
}

/* ─── SectionLabel ──────────────────────────────────────────────────────── */
function SectionLabel({ color, dot, label, style = {} }) {
  return (
    <div style={{
      fontSize:10, fontWeight:700, color,
      textTransform:'uppercase', letterSpacing:'0.9px',
      marginBottom:4, display:'flex', alignItems:'center', gap:6,
      ...style,
    }}>
      {dot && (
        <span style={{
          width:6, height:6, borderRadius:'50%',
          background:color, display:'inline-block',
          boxShadow:`0 0 6px ${color}88`,
        }}/>
      )}
      {label}
    </div>
  );
}

/* ─── DeviceCard ────────────────────────────────────────────────────────── */
function DeviceCard({ d, isCurrent, isDark, onRevoke }) {
  const [hov, setHov] = useState(false);
  const { iconClass, deviceType, os, browser } = parseUA(d.userAgent || '');
  const exp = expiryStatus(d.expiresAt);

  // DeviceDto.deviceId — String (UUID yoki deviceId string)
  const shortId = d.deviceId
    ? String(d.deviceId).replace(/-/g, '').slice(0, 10).toUpperCase()
    : null;

  const borderColor = isCurrent
    ? 'rgba(34,197,94,0.3)'
    : hov
      ? (isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.11)')
      : (isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.07)');

  const bg = isCurrent
    ? (isDark ? 'rgba(34,197,94,0.035)' : 'rgba(34,197,94,0.02)')
    : (isDark ? '#07101f' : '#ffffff');

  return (
    <div
      className="dv-card"
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        background:bg, border:`1px solid ${borderColor}`,
        borderRadius:14, padding:'14px 18px',
        display:'flex', alignItems:'center', gap:14, flexWrap:'wrap',
        position:'relative', animation:'fadeUp 0.22s ease',
      }}
    >
      {/* Qurilma ikona */}
      <div style={{
        width:48, height:48, borderRadius:13, flexShrink:0,
        background: isCurrent
          ? 'rgba(34,197,94,0.1)'
          : isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)',
        border: `1px solid ${isCurrent ? 'rgba(34,197,94,0.28)' : 'var(--border)'}`,
        display:'flex', flexDirection:'column',
        alignItems:'center', justifyContent:'center', gap:3,
      }}>
        <i className={`fa-solid ${iconClass}`}
          style={{ fontSize:18, color: isCurrent ? '#4ade80' : 'var(--text-muted)' }} />
        <span style={{
          fontSize:7, fontWeight:700, letterSpacing:'0.4px',
          color: isCurrent ? '#4ade80' : 'var(--text-dim)',
        }}>
          {deviceType.toUpperCase()}
        </span>
      </div>

      {/* Ma'lumotlar */}
      <div style={{ flex:1, minWidth:0 }}>
        {/* OS + Browser + "Joriy" badge */}
        <div style={{
          fontSize:14, fontWeight:700, color:'var(--text-primary)',
          marginBottom:4, display:'flex', alignItems:'center', gap:8, flexWrap:'wrap',
        }}>
          {os}
          {browser && (
            <span style={{ fontSize:11, fontWeight:500, color:'var(--text-dim)', display:'flex', alignItems:'center', gap:3 }}>
              · {browser}
            </span>
          )}
          {isCurrent && (
            <span style={{
              fontSize:10, fontWeight:700,
              background:'rgba(34,197,94,0.1)', border:'1px solid rgba(34,197,94,0.25)',
              borderRadius:6, padding:'2px 7px', color:'#4ade80',
            }}>
              Bu qurilma
            </span>
          )}
        </div>

        {/* IP + deviceId qisqa */}
        <div style={{ fontSize:11, color:'var(--text-dim)', marginBottom:4, display:'flex', alignItems:'center', gap:8, flexWrap:'wrap' }}>
          {d.ipAddress && (
            <span>
              <i className="fa-solid fa-location-dot" style={{ marginRight:4, opacity:0.5 }} />
              {d.ipAddress}
            </span>
          )}
          {shortId && (
            <span style={{ fontFamily:'monospace', opacity:0.4, fontSize:10 }} title={`Device ID: ${d.deviceId}`}>
              · {shortId}
            </span>
          )}
        </div>

        {/* Vaqt: lastActiveAt = RefreshToken.createdAt (DeviceService) */}
        <div style={{ display:'flex', gap:14, flexWrap:'wrap', fontSize:11, color:'var(--text-dim)' }}>
          <span title={`Seans yaratildi: ${formatDateTime(d.lastActiveAt)}`}>
            <i className="fa-regular fa-clock" style={{ marginRight:4 }} />
            Seans: {timeAgo(d.lastActiveAt)}
          </span>
          {exp && (
            <span style={{ color: exp.warn ? '#fbbf24' : 'var(--text-dim)' }}>
              <i className="fa-regular fa-calendar-xmark" style={{ marginRight:4 }} />
              {exp.label}
            </span>
          )}
        </div>
      </div>

      {/* Chiqarish tugmasi — faqat boshqa qurilmalarda */}
      {!isCurrent && onRevoke && (
        <button className="dv-btn" onClick={() => onRevoke(d.deviceId)} style={{
          padding:'8px 15px',
          background: hov ? 'rgba(239,68,68,0.12)' : 'rgba(239,68,68,0.06)',
          border:'1px solid rgba(239,68,68,0.22)',
          borderRadius:9, color:'#f87171',
          fontSize:12, fontWeight:700, cursor:'pointer',
          fontFamily:'inherit', flexShrink:0, whiteSpace:'nowrap',
          display:'flex', alignItems:'center', gap:6,
        }}>
          <i className="fa-solid fa-right-from-bracket" style={{ fontSize:11 }} />
          Chiqarish
        </button>
      )}
    </div>
  );
}
