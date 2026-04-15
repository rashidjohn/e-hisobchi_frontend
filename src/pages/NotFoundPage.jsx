import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';

export default function NotFoundPage() {
  const navigate = useNavigate();
  const { theme } = useApp();
  const { token } = useAuth();
  const isDark = theme === 'dark';

  return (
    <div style={{
      minHeight: '100vh',
      background: isDark ? '#050c1a' : '#f0f4f8',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: "'Sora',sans-serif",
      padding: 24,
    }}>
      <div style={{ textAlign: 'center', maxWidth: 420 }}>
        {/* 404 raqam */}
        <div style={{
          fontSize: 'clamp(80px,15vw,140px)',
          fontWeight: 900,
          lineHeight: 1,
          background: 'linear-gradient(135deg,#1a6fe8,#22c55e)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          backgroundClip: 'text',
          marginBottom: 8,
          fontFamily: 'monospace',
        }}>
          404
        </div>

        <div style={{
          width: 60, height: 3,
          background: 'linear-gradient(135deg,#1a6fe8,#22c55e)',
          borderRadius: 2,
          margin: '0 auto 24px',
        }}/>

        <h1 style={{
          fontSize: 22,
          fontWeight: 800,
          color: isDark ? '#f1f5f9' : '#1e293b',
          marginBottom: 12,
        }}>
          Sahifa topilmadi
        </h1>
        <p style={{
          fontSize: 14,
          color: isDark ? '#64748b' : '#94a3b8',
          lineHeight: 1.7,
          marginBottom: 32,
        }}>
          Siz qidirgan sahifa mavjud emas yoki ko'chirilgan bo'lishi mumkin.
        </p>

        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          <button
            onClick={() => navigate(-1)}
            style={{
              padding: '11px 24px',
              background: 'transparent',
              border: `1px solid ${isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'}`,
              borderRadius: 10,
              color: isDark ? '#94a3b8' : '#64748b',
              fontFamily: "'Sora',sans-serif",
              fontWeight: 600,
              fontSize: 14,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 7,
            }}
          >
            <i className="fa-solid fa-arrow-left" style={{ fontSize: 12 }} />
            Orqaga
          </button>

          <button
            onClick={() => navigate(token ? '/dashboard' : '/login', { replace: true })}
            style={{
              padding: '11px 24px',
              background: 'linear-gradient(135deg,#1a6fe8,#22c55e)',
              border: 'none',
              borderRadius: 10,
              color: '#fff',
              fontFamily: "'Sora',sans-serif",
              fontWeight: 700,
              fontSize: 14,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 7,
              boxShadow: '0 4px 16px rgba(26,111,232,0.3)',
            }}
          >
            <i className="fa-solid fa-house" style={{ fontSize: 12 }} />
            {token ? 'Bosh sahifaga' : 'Kirishga'}
          </button>
        </div>
      </div>
    </div>
  );
}
