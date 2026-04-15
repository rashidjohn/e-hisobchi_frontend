import { useState } from 'react';

export function Spinner({ size = 20, color = '#1a6fe8' }) {
  return (
    <div style={{ width: size, height: size, border: `2px solid rgba(255,255,255,0.1)`, borderTop: `2px solid ${color}`, borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
  );
}

export function EmptyState({ icon, faIcon, title, desc }) {
  return (
    <div style={{ textAlign: 'center', padding: '48px 24px', color: '#475569' }}>
      {faIcon
        ? <i className={`fa-solid ${faIcon}`} style={{ fontSize: 36, marginBottom: 14, display: 'block', color: '#1e293b' }} />
        : <div style={{ fontSize: 40, marginBottom: 12 }}>{icon || '📭'}</div>
      }
      <div style={{ fontSize: 15, fontWeight: 600, color: '#64748b', marginBottom: 6 }}>{title}</div>
      {desc && <div style={{ fontSize: 13 }}>{desc}</div>}
    </div>
  );
}

export function ErrorMessage({ message, onRetry }) {
  return (
    <div style={{ textAlign: 'center', padding: '40px 24px' }}>
      <i className="fa-solid fa-triangle-exclamation" style={{ fontSize: 32, color: '#f87171', marginBottom: 14, display: 'block' }} />
      <div style={{ fontSize: 14, color: '#f87171', marginBottom: 16 }}>{message}</div>
      {onRetry && <Btn variant="outline" onClick={onRetry}><i className="fa-solid fa-rotate-right" /> Qayta urinish</Btn>}
    </div>
  );
}

export function Card({ children, style = {} }) {
  return (
    <div style={{ background: '#111827', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 16, padding: 24, ...style }}>
      {children}
    </div>
  );
}

export function CardHeader({ title, action }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, gap: 12 }}>
      <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>{title}</h3>
      {action}
    </div>
  );
}

export function Modal({ isOpen, onClose, title, children, width = 480 }) {
  if (!isOpen) return null;
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 9000, background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
      onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div style={{ background: '#111827', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 20, padding: '28px 28px', width: '100%', maxWidth: width, maxHeight: '92vh', overflowY: 'auto', animation: 'slideUp 0.2s ease' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 22 }}>
          <h2 style={{ fontSize: 17, fontWeight: 800, margin: 0 }}>{title}</h2>
          <button onClick={onClose} style={{ background: 'rgba(255,255,255,0.06)', border: 'none', color: '#94a3b8', fontSize: 14, cursor: 'pointer', width: 30, height: 30, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <i className="fa-solid fa-xmark" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function FormGroup({ label, error, children }) {
  return (
    <div style={{ marginBottom: 16 }}>
      {label && <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#94a3b8', marginBottom: 7, textTransform: 'uppercase', letterSpacing: '0.5px' }}>{label}</label>}
      {children}
      {error && <div style={{ fontSize: 12, color: '#f87171', marginTop: 5 }}>{error}</div>}
    </div>
  );
}

export function Input({ faIcon, rightEl, error, style: s = {}, ...props }) {
  return (
    <div style={{ position: 'relative' }}>
      {faIcon && <i className={`fa-solid ${faIcon}`} style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', fontSize: 14, color: '#475569', pointerEvents: 'none', zIndex: 1 }} />}
      <input
        style={{ width: '100%', background: 'rgba(255,255,255,0.04)', border: `1px solid ${error ? '#ef4444' : 'rgba(255,255,255,0.08)'}`, borderRadius: 11, padding: faIcon ? '11px 14px 11px 40px' : '11px 14px', paddingRight: rightEl ? '44px' : '14px', fontFamily: "'Sora',sans-serif", fontSize: 14, color: '#f1f5f9', outline: 'none', boxSizing: 'border-box', transition: 'border-color 0.2s, box-shadow 0.2s', ...s }}
        onFocus={e => { e.target.style.borderColor = 'rgba(26,111,232,0.5)'; e.target.style.boxShadow = '0 0 0 3px rgba(26,111,232,0.1)'; }}
        onBlur={e => { e.target.style.borderColor = error ? '#ef4444' : 'rgba(255,255,255,0.08)'; e.target.style.boxShadow = 'none'; }}
        {...props}
      />
      {rightEl && <span style={{ position: 'absolute', right: 0, top: 0, height: '100%', display: 'flex', alignItems: 'center', paddingRight: 12 }}>{rightEl}</span>}
    </div>
  );
}

export function Select({ faIcon, error, children, style: s = {}, ...props }) {
  return (
    <div style={{ position: 'relative' }}>
      {faIcon && <i className={`fa-solid ${faIcon}`} style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', fontSize: 14, color: '#475569', pointerEvents: 'none', zIndex: 1 }} />}
      <select style={{ width: '100%', background: '#0f172a', border: `1px solid ${error ? '#ef4444' : 'rgba(255,255,255,0.08)'}`, borderRadius: 11, padding: faIcon ? '11px 36px 11px 40px' : '11px 36px 11px 14px', fontFamily: "'Sora',sans-serif", fontSize: 14, color: '#f1f5f9', outline: 'none', boxSizing: 'border-box', cursor: 'pointer', appearance: 'none', ...s }} {...props}>
        {children}
      </select>
      <i className="fa-solid fa-chevron-down" style={{ position: 'absolute', right: 13, top: '50%', transform: 'translateY(-50%)', fontSize: 11, color: '#475569', pointerEvents: 'none' }} />
    </div>
  );
}

export function Btn({ children, variant = 'primary', size = 'md', loading = false, style: s = {}, ...props }) {
  const sizes = { sm: { padding: '7px 14px', fontSize: 12 }, md: { padding: '10px 20px', fontSize: 14 }, lg: { padding: '13px 28px', fontSize: 15 } };
  const variants = {
    primary: { background: 'linear-gradient(135deg,#1a6fe8,#22c55e)', color: '#fff', border: 'none', boxShadow: '0 2px 12px rgba(26,111,232,0.25)' },
    outline: { background: 'transparent', border: '1px solid rgba(255,255,255,0.12)', color: '#e2e8f0' },
    danger: { background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#fca5a5' },
    ghost: { background: 'rgba(255,255,255,0.05)', border: 'none', color: '#94a3b8' },
  };
  return (
    <button disabled={loading} style={{ ...sizes[size], ...variants[variant], fontFamily: "'Sora',sans-serif", fontWeight: 700, cursor: loading ? 'not-allowed' : 'pointer', borderRadius: 10, display: 'inline-flex', alignItems: 'center', gap: 7, transition: 'all 0.18s', opacity: loading ? 0.7 : 1, ...s }} {...props}>
      {loading ? <Spinner size={13} color="#fff" /> : null}
      {children}
    </button>
  );
}

export function Alert({ type = 'error', message, onClose }) {
  if (!message) return null;
  const cfg = {
    error:   { bg: 'rgba(248,113,113,0.1)', border: 'rgba(248,113,113,0.3)', color: '#fca5a5', fa: 'fa-circle-exclamation' },
    success: { bg: 'rgba(34,197,94,0.1)',   border: 'rgba(34,197,94,0.3)',   color: '#86efac', fa: 'fa-circle-check' },
    info:    { bg: 'rgba(96,165,250,0.1)',   border: 'rgba(96,165,250,0.3)',  color: '#93c5fd', fa: 'fa-circle-info' },
  };
  const c = cfg[type] || cfg.error;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '11px 14px', background: c.bg, border: `1px solid ${c.border}`, borderRadius: 10, color: c.color, fontSize: 13, marginBottom: 16 }}>
      <i className={`fa-solid ${c.fa}`} />
      <span style={{ flex: 1 }}>{message}</span>
      {onClose && <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', padding: '0 2px', fontSize: 14 }}><i className="fa-solid fa-xmark" /></button>}
    </div>
  );
}

export function Badge({ children, color = 'blue' }) {
  const map = { blue: ['rgba(96,165,250,0.1)','#60a5fa'], green: ['rgba(34,197,94,0.1)','#4ade80'], red: ['rgba(248,113,113,0.1)','#f87171'], amber: ['rgba(251,191,36,0.1)','#fbbf24'], gray: ['rgba(100,116,139,0.15)','#94a3b8'] };
  const [bg, clr] = map[color] || map.gray;
  return <span style={{ background: bg, color: clr, fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 6, display: 'inline-block' }}>{children}</span>;
}

export function Amount({ value, currency = 'UZS', showSign = false }) {
  const n = Number(value);
  const isPos = n >= 0;
  return (
    <span style={{ fontFamily: 'monospace', fontWeight: 700, color: showSign ? (isPos ? '#4ade80' : '#f87171') : 'inherit' }}>
      {showSign ? (isPos ? '+' : '-') : ''}{Math.abs(n).toLocaleString('uz-UZ')} {currency}
    </span>
  );
}

export function PageHeader({ title, subtitle, action }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 24, gap: 12, flexWrap: 'wrap' }}>
      <div>
        <h1 style={{ fontSize: 20, fontWeight: 800, margin: 0 }}>{title}</h1>
        {subtitle && <p style={{ fontSize: 13, color: '#94a3b8', marginTop: 3 }}>{subtitle}</p>}
      </div>
      {action && <div style={{ flexShrink: 0 }}>{action}</div>}
    </div>
  );
}

export function ConfirmModal({ isOpen, onClose, onConfirm, title, message, loading }) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} width={380}>
      <p style={{ color: '#94a3b8', fontSize: 14, marginBottom: 26, lineHeight: 1.6 }}>{message}</p>
      <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
        <Btn variant="outline" onClick={onClose}>Bekor qilish</Btn>
        <Btn variant="danger" onClick={onConfirm} loading={loading}><i className="fa-solid fa-trash" /> O'chirish</Btn>
      </div>
    </Modal>
  );
}
