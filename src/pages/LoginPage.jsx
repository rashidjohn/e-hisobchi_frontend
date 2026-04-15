import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';

const API         = '/api';
const TELEGRAM_BOT = 'https://t.me/e_hisobchi_auth_bot'; // ← bot linki

const TX = {
  uz: {
    login:'Kirish', register:"Ro'yxatdan o'tish",
    email:'Email', password:'Parol', fullName:"To'liq ism",
    phone:'Telefon (+998XXXXXXXXX)', confirm:'Parolni tasdiqlang', currency:'Valyuta',
    login_btn:'Kirish', reg_btn:"Ro'yxatdan o'tish", google:'Google orqali',
    forgot:'Parolni unutdingizmi?',
    otp_title:'Kirish kodini kiriting',
    otp_desc:'Email va Telegramga 6 raqamli kod yuborildi:',
    otp_btn:'Tasdiqlash', resend:'Qayta yuborish', back:'Orqaga',
    reset_title:'Parolni tiklash', reset_email:'Emailingiz',
    reset_send:'Kod yuborish', reset_code:'Tiklash kodi (6 raqam)',
    reset_new:'Yangi parol', reset_btn:'Parolni yangilash',
    weak_pass:"Parol: kamida 6 ta belgi, 1 ta katta va 1 ta kichik harf, 1 ta raqam bo'lsin",
    phone_fmt:'Telefon +998XXXXXXXXX formatida bo\'lishi kerak',
    pass_mismatch:'Parollar mos emas',
    google_phone_title:'Telefon raqamini kiriting',
    google_phone_desc:"Google orqali ro'yxatdan o'tish uchun telefon majburiy.",
    google_otp_title:'Telefon raqamini tasdiqlang',
    google_otp_desc:'Telegramga 6 raqamli kod yuborildi:',
    complete:'Davom etish',
    telegram_title:'Telegram botni faollashtiring',
    telegram_desc:"Kodlar Telegram orqali yuboriladi. Ro'yxatdan o'tishdan oldin botni ishga tushiring:",
    telegram_btn:"Botni ochish (@EHisobchiBot)",
    telegram_done:"Botni ochdim, davom etish",
    req_fullname:"To'liq ism majburiy",
    req_email:"Email majburiy",
    req_email_fmt:"Email formati noto'g'ri",
    req_password:"Parol majburiy",
    req_confirm:"Parolni tasdiqlang",
    req_phone:"Telefon majburiy",
    identifier:"Email yoki telefon",
    req_identifier:"Email yoki telefon raqami kiriting",
    req_identifier_fmt:"Email (example@mail.com) yoki telefon (+998901234567) formatida kiriting",
    req_otp:"6 raqamli kodni kiriting",
  },
  ru: {
    login:'Вход', register:'Регистрация',
    email:'Email', password:'Пароль', fullName:'Полное имя',
    phone:'Телефон (+998XXXXXXXXX)', confirm:'Подтвердите пароль', currency:'Валюта',
    login_btn:'Войти', reg_btn:'Зарегистрироваться', google:'Через Google',
    forgot:'Забыли пароль?',
    otp_title:'Введите код входа',
    otp_desc:'Код отправлен на email и Telegram:',
    otp_btn:'Подтвердить', resend:'Отправить снова', back:'Назад',
    reset_title:'Сброс пароля', reset_email:'Ваш email',
    reset_send:'Отправить код', reset_code:'Код сброса (6 цифр)',
    reset_new:'Новый пароль', reset_btn:'Сбросить пароль',
    weak_pass:'Пароль: минимум 6 символов, 1 заглавная, 1 строчная, 1 цифра',
    phone_fmt:'Телефон должен быть в формате +998XXXXXXXXX',
    pass_mismatch:'Пароли не совпадают',
    google_phone_title:'Введите номер телефона',
    google_phone_desc:'Номер телефона обязателен для регистрации через Google.',
    google_otp_title:'Подтвердите номер телефона',
    google_otp_desc:'6-значный код отправлен в Telegram:',
    complete:'Продолжить',
    telegram_title:'Активируйте Telegram бот',
    telegram_desc:'Коды отправляются через Telegram. Запустите бот перед регистрацией:',
    telegram_btn:'Открыть бот (@EHisobchiBot)',
    telegram_done:'Бот открыт, продолжить',
    req_fullname:'Полное имя обязательно',
    req_email:'Email обязателен',
    req_email_fmt:'Неверный формат email',
    req_password:'Пароль обязателен',
    req_confirm:'Подтвердите пароль',
    req_phone:'Телефон обязателен',
    identifier:'Email или телефон',
    req_identifier:'Введите email или номер телефона',
    req_identifier_fmt:'Введите email (example@mail.com) или телефон (+998901234567)',
    req_otp:'Введите 6-значный код',
  },
  en: {
    login:'Login', register:'Register',
    email:'Email', password:'Password', fullName:'Full Name',
    phone:'Phone (+998XXXXXXXXX)', confirm:'Confirm Password', currency:'Currency',
    login_btn:'Sign In', reg_btn:'Sign Up', google:'Continue with Google',
    forgot:'Forgot password?',
    otp_title:'Enter Login Code',
    otp_desc:'A 6-digit code was sent to your email and Telegram:',
    otp_btn:'Verify', resend:'Resend', back:'Back',
    reset_title:'Reset Password', reset_email:'Your email address',
    reset_send:'Send Code', reset_code:'Reset Code (6 digits)',
    reset_new:'New Password', reset_btn:'Reset Password',
    weak_pass:'Password: at least 6 chars, 1 uppercase, 1 lowercase, 1 digit',
    phone_fmt:'Phone must be in +998XXXXXXXXX format',
    pass_mismatch:'Passwords do not match',
    google_phone_title:'Enter your phone number',
    google_phone_desc:'A phone number is required to complete Google sign-up.',
    google_otp_title:'Verify your phone number',
    google_otp_desc:'A 6-digit code was sent to your Telegram:',
    complete:'Continue',
    telegram_title:'Activate Telegram Bot',
    telegram_desc:'Codes are sent via Telegram. Please start the bot before registering:',
    telegram_btn:'Open Bot (@EHisobchiBot)',
    telegram_done:'Bot opened, continue',
    req_fullname:'Full name is required',
    req_email:'Email is required',
    req_email_fmt:'Invalid email format',
    req_password:'Password is required',
    req_confirm:'Please confirm your password',
    req_phone:'Phone number is required',
    identifier:'Email or phone',
    req_identifier:'Enter email or phone number',
    req_identifier_fmt:'Enter email (example@mail.com) or phone (+998901234567)',
    req_otp:'Enter the 6-digit code',
  },
};
const t = (lang, key) => TX[lang]?.[key] ?? TX.uz?.[key] ?? key;

// ── Validation helpers ────────────────────────────────────────────────────────
const isValidEmail    = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
const isValidPhone    = (v) => /^\+998[0-9]{9}$/.test((v || '').trim());
const isStrongPass    = (v) => /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{6,}$/.test(v);
const isValidAmount   = (v) => !isNaN(Number(v)) && Number(v) > 0;
const isValidOtp      = (v) => /^\d{6}$/.test(v.trim());
const isValidFullName   = (v) => v.trim().length >= 2;
// Identifier: email yoki +998XXXXXXXXX telefon (9 ta raqam bilan ham qabul qiladi)
const isValidIdentifier = (v) => {
  const val = v.trim();
  if (isValidEmail(val)) return true;
  // +998XXXXXXXXX yoki 998XXXXXXXXX yoki 0XXXXXXXXX yoki 9 raqam
  if (/^\+998[0-9]{9}$/.test(val)) return true;
  if (/^998[0-9]{9}$/.test(val)) return true;
  if (/^[0-9]{9}$/.test(val)) return true;
  return false;
};
const normalizeIdentifier = (v) => {
  const val = v.trim();
  if (/^[0-9]{9}$/.test(val)) return '+998' + val;
  if (/^998[0-9]{9}$/.test(val)) return '+' + val;
  return val;
};

// ── API ───────────────────────────────────────────────────────────────────────
async function apicall(path, body = null, method = 'POST') {
  try {
    const res = await fetch(`${API}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body !== null ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let json;
    try { json = JSON.parse(text); } catch { json = {}; }
    if (!res.ok) throw new Error(json?.message || `Xatolik ${res.status}`);
    return json?.data ?? json;
  } catch (err) {
    if (err.message?.includes('fetch') || err.name === 'TypeError') {
      throw new Error("Server bilan bog'lanib bo'lmadi. Keyinroq urinib ko'ring.");
    }
    throw err;
  }
}

// ── Small UI components ───────────────────────────────────────────────────────
function Spinner() {
  return <div style={{ width:16, height:16, border:'2px solid rgba(255,255,255,0.3)', borderTop:'2px solid #fff', borderRadius:'50%', animation:'spin 0.7s linear infinite', flexShrink:0 }} />;
}

function GoogleIcon() {
  return (
      <svg width="16" height="16" viewBox="0 0 24 24" style={{ flexShrink:0 }}>
        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
      </svg>
  );
}

function AuthInput({ icon, type='text', value, onChange, placeholder, autoComplete, readOnly, rightEl, colors, error }) {
  const [focused, setFocused] = useState(false);
  const { dark, border, inputBg, textCol } = colors;
  const borderColor = error ? 'rgba(239,68,68,0.6)' : focused ? 'rgba(26,111,232,0.6)' : border;
  const shadow = error ? '0 0 0 3px rgba(239,68,68,0.08)' : focused ? '0 0 0 3px rgba(26,111,232,0.1)' : 'none';
  return (
      <div style={{ marginBottom: error ? 4 : 14 }}>
        <div style={{ position:'relative' }}>
          {icon && <i className={`fa-solid ${icon}`} style={{ position:'absolute', left:13, top:'50%', transform:'translateY(-50%)', fontSize:13, color: error ? '#f87171' : focused ? '#1a6fe8' : '#64748b', pointerEvents:'none', zIndex:1, transition:'color 0.15s' }}/>}
          <input type={type} value={value} onChange={onChange} placeholder={placeholder}
                 autoComplete={autoComplete||'off'} readOnly={readOnly}
                 onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
                 style={{ width:'100%', background:readOnly?(dark?'rgba(255,255,255,0.02)':'#f0f0f0'):inputBg, border:`1px solid ${borderColor}`, borderRadius:11, padding:icon?'11px 14px 11px 40px':'11px 14px', paddingRight:rightEl?'44px':'14px', fontFamily:"'Sora',sans-serif", fontSize:14, color:textCol, outline:'none', boxSizing:'border-box', opacity:readOnly?0.6:1, boxShadow:shadow, transition:'border-color 0.15s,box-shadow 0.15s' }}
          />
          {rightEl && <span style={{ position:'absolute', right:0, top:0, height:'100%', display:'flex', alignItems:'center', paddingRight:12 }}>{rightEl}</span>}
        </div>
        {error && <div style={{ fontSize:11, color:'#f87171', marginTop:4, marginBottom:10, display:'flex', alignItems:'center', gap:5 }}><i className="fa-solid fa-circle-exclamation" style={{ fontSize:10 }}/>{error}</div>}
      </div>
  );
}

function AuthPwInput({ id, value, onChange, placeholder, colors, error }) {
  const [show, setShow] = useState(false);
  return (
      <AuthInput icon="fa-lock" type={show?'text':'password'} value={value} onChange={onChange}
                 placeholder={placeholder} autoComplete={id==='lp'?'current-password':'new-password'}
                 colors={colors} error={error}
                 rightEl={
                   <button type="button" onClick={() => setShow(s=>!s)} style={{ background:'none', border:'none', cursor:'pointer', color:'#64748b', fontSize:13, padding:0 }}>
                     <i className={`fa-solid ${show?'fa-eye-slash':'fa-eye'}`}/>
                   </button>
                 }
      />
  );
}

function AuthSelect({ icon, value, onChange, options, colors }) {
  const { dark, border, inputBg, textCol } = colors;
  return (
      <div style={{ position:'relative', marginBottom:14 }}>
        {icon && <i className={`fa-solid ${icon}`} style={{ position:'absolute', left:13, top:'50%', transform:'translateY(-50%)', fontSize:13, color:'#64748b', pointerEvents:'none' }}/>}
        <select value={value} onChange={onChange} style={{ width:'100%', background:dark?'#0f172a':inputBg, border:`1px solid ${border}`, borderRadius:11, padding:icon?'11px 36px 11px 40px':'11px 36px 11px 14px', fontFamily:"'Sora',sans-serif", fontSize:14, color:textCol, outline:'none', appearance:'none', cursor:'pointer', boxSizing:'border-box' }}>
          {options.map(o => <option key={o} value={o}>{o}</option>)}
        </select>
        <i className="fa-solid fa-chevron-down" style={{ position:'absolute', right:13, top:'50%', transform:'translateY(-50%)', fontSize:10, color:'#64748b', pointerEvents:'none' }}/>
      </div>
  );
}

function ErrBox({ msg }) {
  if (!msg) return null;
  return (
      <div style={{ background:'rgba(239,68,68,0.1)', border:'1px solid rgba(239,68,68,0.25)', borderRadius:10, padding:'10px 14px', marginBottom:16, fontSize:13, color:'#fca5a5', display:'flex', alignItems:'flex-start', gap:8 }}>
        <i className="fa-solid fa-circle-exclamation" style={{ color:'#f87171', flexShrink:0, marginTop:2 }}/>
        <span>{msg}</span>
      </div>
  );
}

function InfoBox({ msg, onClose }) {
  if (!msg) return null;
  return (
      <div style={{ background:'rgba(34,197,94,0.1)', border:'1px solid rgba(34,197,94,0.25)', borderRadius:10, padding:'10px 14px', marginBottom:16, fontSize:13, color:'#4ade80', display:'flex', alignItems:'center', gap:8 }}>
        <i className="fa-solid fa-circle-check" style={{ color:'#4ade80', flexShrink:0 }}/>
        <span style={{ flex:1 }}>{msg}</span>
        {onClose && <button onClick={onClose} style={{ background:'none', border:'none', color:'#4ade80', cursor:'pointer', padding:0 }}><i className="fa-solid fa-xmark"/></button>}
      </div>
  );
}

const LANGS = [
  { code:'uz', flag:'🇺🇿', label:"O'zbek" },
  { code:'ru', flag:'🇷🇺', label:'Русский' },
  { code:'en', flag:'🇬🇧', label:'English' },
];


// ── Phone Input — faqat +998 + 9 raqam ───────────────────────────────────────
// +998 prefixi o'chmas, faqat raqam kiritiladi, avtomatik formatlash
function PhoneInput({ value, onChange, colors, error, autoComplete }) {
  const [focused, setFocused] = useState(false);
  const { border, inputBg, textCol } = colors;
  const borderColor = error ? 'rgba(239,68,68,0.6)' : focused ? 'rgba(26,111,232,0.6)' : border;
  const shadow = error ? '0 0 0 3px rgba(239,68,68,0.08)' : focused ? '0 0 0 3px rgba(26,111,232,0.1)' : 'none';

  // Faqat +998 dan keyingi 9 raqamni oladi
  const digits = (value || '').replace(/^\+998/, '').replace(/\D/g, '').slice(0, 9);
  // Ko'rinish: +998 XX XXX XX XX
  const display = '+998' + (digits.length > 0
      ? ' ' + [
    digits.slice(0,2),
    digits.slice(2,5),
    digits.slice(5,7),
    digits.slice(7,9),
  ].filter(Boolean).join(' ')
      : '');

  function handleChange(e) {
    const raw = e.target.value;
    // Faqat +998 dan keyingi qismni raqamga aylantirish
    const afterPrefix = raw.replace(/^\+998\s?/, '').replace(/\s/g, '');
    const nums = afterPrefix.replace(/\D/g, '').slice(0, 9);
    onChange('+998' + nums);
  }

  function handleKeyDown(e) {
    // +998 qismini backspace bilan o'chirib bo'lmaydi
    const pos = e.target.selectionStart;
    if ((e.key === 'Backspace' || e.key === 'Delete') && pos <= 4) {
      e.preventDefault();
    }
  }

  return (
      <div style={{ marginBottom: error ? 4 : 14 }}>
        <div style={{ position: 'relative' }}>
          <i className="fa-solid fa-phone" style={{ position:'absolute', left:13, top:'50%', transform:'translateY(-50%)', fontSize:13, color: error ? '#f87171' : focused ? '#1a6fe8' : '#64748b', pointerEvents:'none', zIndex:1 }}/>
          <input
              type="tel"
              value={display}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              placeholder="+998 90 123 45 67"
              autoComplete={autoComplete || 'tel'}
              inputMode="numeric"
              style={{ width:'100%', background:inputBg, border:`1px solid ${borderColor}`, borderRadius:11, padding:'11px 14px 11px 40px', fontFamily:"'Sora',sans-serif", fontSize:14, color:textCol, outline:'none', boxSizing:'border-box', boxShadow:shadow, transition:'border-color 0.15s,box-shadow 0.15s', letterSpacing:'0.5px' }}
          />
          {/* Progress indicator — nechta raqam kiritilgani */}
          <span style={{ position:'absolute', right:12, top:'50%', transform:'translateY(-50%)', fontSize:10, fontFamily:'monospace', color: digits.length === 9 ? '#4ade80' : '#64748b', fontWeight:700 }}>
          {digits.length}/9
        </span>
        </div>
        {error && (
            <div style={{ fontSize:11, color:'#f87171', marginTop:4, marginBottom:10, display:'flex', alignItems:'center', gap:5 }}>
              <i className="fa-solid fa-circle-exclamation" style={{ fontSize:10 }}/>{error}
            </div>
        )}
      </div>
  );
}

// ── OTP Input component ───────────────────────────────────────────────────────
function OtpInput({ value, onChange, colors }) {
  return (
      <input
          type="text" inputMode="numeric" value={value}
          onChange={e => onChange(e.target.value.replace(/\D/g,'').slice(0,6))}
          placeholder="0 0 0 0 0 0" maxLength={6} autoFocus
          style={{ width:'100%', background:colors.inputBg, border:'1.5px solid rgba(26,111,232,0.4)', borderRadius:14, padding:'16px', marginBottom:16, textAlign:'center', fontSize:30, fontFamily:'monospace', fontWeight:800, letterSpacing:'10px', color:colors.textCol, outline:'none', boxSizing:'border-box', boxShadow:'0 0 0 3px rgba(26,111,232,0.08)' }}
      />
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function LoginPage() {
  const navigate       = useNavigate();
  const [searchParams] = useSearchParams();
  const { token, setLogoutMsg, logoutMsg } = useAuth();
  const { lang, setLang, theme, toggleTheme } = useApp();

  const initType    = searchParams.get('type') || 'login';
  const G_EMAIL     = searchParams.get('email')    || '';
  const G_GOOGLE_ID = searchParams.get('googleId') || '';
  const G_FULLNAME  = searchParams.get('fullName') || '';

  // step: 'main' | 'otp' | 'forgot' | 'telegram_prompt' | 'google_phone' | 'google_otp'
  const [tab,      setTab]      = useState(initType === 'register' ? 'register' : 'login');
  const [step,     setStep]     = useState('main');
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState('');
  const [info,     setInfo]     = useState(logoutMsg || '');
  const [langOpen, setLangOpen] = useState(false);

  // Login OTP
  const [sessionToken, setSessionToken] = useState('');
  const [maskedEmail,  setMaskedEmail]  = useState('');
  const [otpCode,      setOtpCode]      = useState('');
  const [loginEmail,   setLoginEmail]   = useState('');
  const [loginPw,      setLoginPw]      = useState('');

  // Forgot password
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotCode,  setForgotCode]  = useState('');
  const [forgotNew,   setForgotNew]   = useState('');
  const [resetSent,   setResetSent]   = useState(false);

  // Google complete
  const [googleMeta,     setGoogleMeta]     = useState(
      G_GOOGLE_ID ? { email:G_EMAIL, googleId:G_GOOGLE_ID, fullName:G_FULLNAME } : null
  );
  const [googlePhone,    setGooglePhone]    = useState('+998');
  const [googleCurrency, setGoogleCurrency] = useState('UZS');
  const [googleOtp,      setGoogleOtp]      = useState('');

  // Register
  const [rFullName, setRFullName] = useState('');
  const [rEmail,    setREmail]    = useState('');
  const [rPassword, setRPassword] = useState('');
  const [rConfirm,  setRConfirm]  = useState('');
  const [rPhone,    setRPhone]    = useState('+998');
  const [rCurrency, setRCurrency] = useState('UZS');

  // Login
  const [lIdentifier, setLIdentifier] = useState('');
  const [lPassword, setLPassword] = useState('');

  // Field-level errors
  const [ferr, setFerr] = useState({});
  const fe = (k, msg) => setFerr(p => ({ ...p, [k]: msg }));
  const fc = (k) => setFerr(p => { const n={...p}; delete n[k]; return n; });

  useEffect(() => { if (token) navigate('/dashboard', { replace:true }); }, [token]);
  useEffect(() => { if (logoutMsg) { setInfo(logoutMsg); setLogoutMsg?.(null); } }, [logoutMsg]);

  // Google callback — URL param bor bo'lsa
  useEffect(() => {
    if (G_GOOGLE_ID) {
      setGoogleMeta({ email:G_EMAIL, googleId:G_GOOGLE_ID, fullName:G_FULLNAME });
      setStep('google_phone');
    }
  }, []);

  const dark     = theme === 'dark';
  const colors   = { dark, border: dark?'rgba(255,255,255,0.1)':'rgba(0,0,0,0.1)', inputBg: dark?'rgba(255,255,255,0.04)':'#f8fafc', textCol: dark?'#f1f5f9':'#1e293b' };
  const cardBg   = dark ? '#0f1a2e' : '#ffffff';
  const pageBg   = dark ? '#050c1a' : '#f0f4f8';
  const subCol   = dark ? '#64748b' : '#94a3b8';
  const cardStyle = { background:cardBg, border:`1px solid ${colors.border}`, borderRadius:22, padding:'32px 30px', width:'100%', maxWidth:440, boxShadow:dark?'0 20px 60px rgba(0,0,0,0.5)':'0 8px 40px rgba(0,0,0,0.1)' };
  const pageStyle = { minHeight:'100vh', background:pageBg, display:'flex', alignItems:'center', justifyContent:'center', fontFamily:"'Sora',sans-serif", padding:16 };

  function PrimaryBtn({ children, type='button', onClick, disabled }) {
    return (
        <button type={type} onClick={onClick} disabled={loading || disabled}
                style={{ width:'100%', padding:'13px', borderRadius:12, border:'none', background:'linear-gradient(135deg,#1a6fe8,#22c55e)', color:'#fff', fontFamily:"'Sora',sans-serif", fontWeight:800, fontSize:14, cursor:(loading||disabled)?'not-allowed':'pointer', display:'flex', alignItems:'center', justifyContent:'center', gap:8, opacity:(loading||disabled)?0.75:1, boxShadow:'0 4px 16px rgba(26,111,232,0.28)' }}>
          {loading ? <Spinner /> : children}
        </button>
    );
  }

  function BackBtn({ onClick }) {
    return (
        <button type="button" onClick={onClick}
                style={{ background:'none', border:'none', color:subCol, cursor:'pointer', fontSize:13, display:'flex', alignItems:'center', gap:6, marginTop:16, fontFamily:"'Sora',sans-serif" }}>
          <i className="fa-solid fa-arrow-left"/> {t(lang,'back')}
        </button>
    );
  }

  const Header = (
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:28 }}>
        <img src="/logo.png" alt="e-hisobchi" style={{ height:28, objectFit:'contain' }}/>
        <div style={{ display:'flex', gap:8, alignItems:'center' }}>
          <button onClick={toggleTheme} style={{ background:'none', border:`1px solid ${colors.border}`, borderRadius:9, padding:'7px 11px', cursor:'pointer', color:dark?'#94a3b8':'#64748b', fontSize:14 }}>
            <i className={`fa-solid ${dark?'fa-sun':'fa-moon'}`}/>
          </button>
          <div style={{ position:'relative' }}>
            <button onClick={() => setLangOpen(o=>!o)} style={{ background:'none', border:`1px solid ${colors.border}`, borderRadius:9, padding:'7px 12px', cursor:'pointer', color:dark?'#94a3b8':'#64748b', fontSize:12, fontWeight:700, display:'flex', alignItems:'center', gap:5, fontFamily:"'Sora',sans-serif" }}>
              {LANGS.find(l=>l.code===lang)?.flag} {lang.toUpperCase()}
              <i className="fa-solid fa-chevron-down" style={{ fontSize:9 }}/>
            </button>
            {langOpen && <>
              <div onClick={()=>setLangOpen(false)} style={{ position:'fixed', inset:0, zIndex:998 }}/>
              <div style={{ position:'absolute', top:'calc(100% + 6px)', right:0, background:cardBg, border:`1px solid ${colors.border}`, borderRadius:12, overflow:'hidden', zIndex:999, minWidth:140, boxShadow:'0 8px 32px rgba(0,0,0,0.3)' }}>
                {LANGS.map(l => (
                    <button key={l.code} onClick={() => { setLang(l.code); setLangOpen(false); }} style={{ width:'100%', padding:'10px 16px', background:lang===l.code?(dark?'rgba(26,111,232,0.12)':'rgba(26,111,232,0.07)'):'transparent', border:'none', cursor:'pointer', display:'flex', alignItems:'center', gap:9, fontSize:13, fontWeight:700, color:lang===l.code?'#1a6fe8':colors.textCol, textAlign:'left', fontFamily:"'Sora',sans-serif" }}>
                      {l.flag} {l.label}
                    </button>
                ))}
              </div>
            </>}
          </div>
        </div>
      </div>
  );

  // ── Helpers ──────────────────────────────────────────────────────────────────
  async function doLogin(email, password) {
    const d = await apicall('/auth/login', { identifier:email, password, deviceId:'web-browser' });
    if (d?.sessionToken) {
      setSessionToken(d.sessionToken);
      setMaskedEmail(d.maskedEmail || email);
      setLoginEmail(email);
      setLoginPw(password);
      setOtpCode('');
      setStep('otp');
    } else if (d?.accessToken) {
      localStorage.setItem('token', d.accessToken);
      if (d.refreshToken) localStorage.setItem('refreshToken', d.refreshToken);
      if (d.user) localStorage.setItem('user', JSON.stringify(d.user));
      window.location.href = '/dashboard';
    }
  }

  // ── Login ────────────────────────────────────────────────────────────────────
  async function handleLogin(e) {
    e.preventDefault();
    const errs = {};
    if (!lIdentifier.trim())              errs.lIdentifier = t(lang,'req_identifier');
    else if (!isValidIdentifier(lIdentifier)) errs.lIdentifier = t(lang,'req_identifier_fmt');
    if (!lPassword)                       errs.lPassword   = t(lang,'req_password');
    setFerr(errs);
    if (Object.keys(errs).length) return;
    setLoading(true); setError('');
    try { await doLogin(normalizeIdentifier(lIdentifier), lPassword); }
    catch(err) { setError(err.message); }
    finally { setLoading(false); }
  }

  // ── OTP ──────────────────────────────────────────────────────────────────────
  async function handleOtp(e) {
    e.preventDefault();
    if (!isValidOtp(otpCode)) { setError(t(lang,'req_otp')); return; }
    setLoading(true); setError('');
    try {
      const d = await apicall('/auth/login/verify-otp', { sessionToken, code:otpCode });
      localStorage.setItem('token', d.accessToken);
      if (d.refreshToken) localStorage.setItem('refreshToken', d.refreshToken);
      if (d.user) localStorage.setItem('user', JSON.stringify(d.user));
      window.location.href = '/dashboard';
    } catch(err) { setError(err.message); }
    finally { setLoading(false); }
  }

  async function handleResend() {
    setLoading(true); setError('');
    try { await doLogin(loginEmail, loginPw); setInfo('Yangi kod yuborildi!'); }
    catch(err) { setError(err.message); }
    finally { setLoading(false); }
  }

  // ── Register — 1-qadam: Telegram prompt ──────────────────────────────────────
  function handleRegisterClick(e) {
    e.preventDefault();
    const errs = {};
    if (!isValidFullName(rFullName))  errs.rFullName = t(lang,'req_fullname');
    if (!rEmail.trim())               errs.rEmail    = t(lang,'req_email');
    else if (!isValidEmail(rEmail))   errs.rEmail    = t(lang,'req_email_fmt');
    if (!rPassword)                   errs.rPassword = t(lang,'req_password');
    else if (!isStrongPass(rPassword)) errs.rPassword = t(lang,'weak_pass');
    if (rPassword !== rConfirm)       errs.rConfirm  = t(lang,'pass_mismatch');
    if (!rPhone || rPhone === '+998') errs.rPhone    = t(lang,'req_phone');
    else if (!isValidPhone(rPhone))   errs.rPhone    = t(lang,'phone_fmt');
    setFerr(errs);
    if (Object.keys(errs).length) return;
    // Validatsiya o'tdi → Telegram botni faollashtirish ekraniga o'tish
    setError('');
    setStep('telegram_prompt');
  }

  // ── Register — 2-qadam: Telegram confirm → API ───────────────────────────────
  async function handleRegisterSubmit() {
    setLoading(true); setError('');
    try {
      await apicall('/auth/register', {
        fullName:        rFullName.trim(),
        email:           rEmail.trim(),
        password:        rPassword,
        phoneNumber:     rPhone.trim(),
        defaultCurrency: rCurrency,
      });
      await doLogin(rEmail.trim(), rPassword);
    } catch(err) { setError(err.message); setStep('main'); setTab('register'); }
    finally { setLoading(false); }
  }

  // ── Google ───────────────────────────────────────────────────────────────────
  async function handleGoogle() {
    setLoading(true); setError('');
    try {
      const url = await apicall('/auth/google/url', null, 'GET');
      window.location.href = typeof url === 'string' ? url : String(url);
    } catch(err) { setError(err.message); setLoading(false); }
  }

  // Google — phone submit → OTP step
  async function handleGooglePhoneSubmit(e) {
    e.preventDefault();
    const errs = {};
    if (!googlePhone || googlePhone === '+998') errs.googlePhone = t(lang,'req_phone');
    else if (!isValidPhone(googlePhone))        errs.googlePhone = t(lang,'phone_fmt');
    setFerr(errs);
    if (Object.keys(errs).length) return;
    setLoading(true); setError('');
    try {
      const d = await apicall('/auth/google/complete', {
        email:           googleMeta.email,
        googleId:        googleMeta.googleId,
        fullName:        googleMeta.fullName,
        phoneNumber:     googlePhone.trim(),
        defaultCurrency: googleCurrency,
      });
      // Backend phone verification yuboradi — OTP step ga o'tamiz
      if (d?.accessToken) {
        // Agar to'g'ridan login bo'lsa
        localStorage.setItem('token', d.accessToken);
        if (d.refreshToken) localStorage.setItem('refreshToken', d.refreshToken);
        if (d.user) localStorage.setItem('user', JSON.stringify(d.user));
        window.location.href = '/dashboard';
      } else {
        // OTP talab qilinsa
        setGoogleOtp('');
        setStep('google_otp');
        setInfo('Telegramga tasdiqlash kodi yuborildi');
      }
    } catch(err) { setError(err.message); }
    finally { setLoading(false); }
  }

  // Google OTP verify
  async function handleGoogleOtpSubmit(e) {
    e.preventDefault();
    if (!isValidOtp(googleOtp)) { setError(t(lang,'req_otp')); return; }
    setLoading(true); setError('');
    try {
      // Phone verify endpoint
      const d = await apicall('/auth/verify/phone', { code: googleOtp });
      // Verify dan keyin login qilamiz
      const loginData = await apicall('/auth/login', {
        identifier: googleMeta.email,
        email:      googleMeta.email,
        password:   '', // Google user parolsiz
        deviceId:   'web-browser',
      }).catch(() => null);

      if (loginData?.accessToken) {
        localStorage.setItem('token', loginData.accessToken);
        if (loginData.refreshToken) localStorage.setItem('refreshToken', loginData.refreshToken);
        if (loginData.user) localStorage.setItem('user', JSON.stringify(loginData.user));
        window.location.href = '/dashboard';
      } else {
        setInfo('Telefon tasdiqlandi! Iltimos, kiring.');
        setStep('main'); setTab('login');
      }
    } catch(err) { setError(err.message); }
    finally { setLoading(false); }
  }

  // ── Forgot ───────────────────────────────────────────────────────────────────
  async function handleForgotSend(e) {
    e.preventDefault();
    if (!forgotEmail)             { setError(t(lang,'req_email')); return; }
    if (!isValidEmail(forgotEmail)) { setError(t(lang,'req_email_fmt')); return; }
    setLoading(true); setError('');
    try {
      await apicall('/auth/forgot-password', { email:forgotEmail });
      setResetSent(true); setInfo('Kod emailga yuborildi!');
    } catch(err) { setError(err.message); }
    finally { setLoading(false); }
  }

  async function handleForgotReset(e) {
    e.preventDefault();
    if (!isValidOtp(forgotCode)) { setError(t(lang,'req_otp')); return; }
    if (!isStrongPass(forgotNew)) { setError(t(lang,'weak_pass')); return; }
    setLoading(true); setError('');
    try {
      await apicall('/auth/reset-password', { email:forgotEmail, code:forgotCode, newPassword:forgotNew });
      setInfo('Parol yangilandi! Kiring.');
      setStep('main'); setResetSent(false);
      setForgotEmail(''); setForgotCode(''); setForgotNew('');
    } catch(err) { setError(err.message); }
    finally { setLoading(false); }
  }

  // ════════════════════════════════════════════════════════════════════════════
  // RENDER
  // ════════════════════════════════════════════════════════════════════════════

  // ── OTP (login) ──────────────────────────────────────────────────────────────
  if (step === 'otp') return (
      <div style={pageStyle}>
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        <div style={{ ...cardStyle, maxWidth:400 }}>
          {Header}
          <div style={{ textAlign:'center', marginBottom:24 }}>
            <div style={{ width:64, height:64, borderRadius:'50%', background:'rgba(26,111,232,0.1)', border:'1.5px solid rgba(26,111,232,0.25)', display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 16px' }}>
              <i className="fa-brands fa-telegram" style={{ fontSize:30, color:'#1a6fe8' }}/>
            </div>
            <h2 style={{ fontSize:20, fontWeight:800, color:colors.textCol, marginBottom:8 }}>{t(lang,'otp_title')}</h2>
            <p style={{ fontSize:13, color:subCol, lineHeight:1.7 }}>
              {t(lang,'otp_desc')}<br/>
              <strong style={{ color:'#60a5fa' }}>{maskedEmail}</strong>
            </p>
          </div>
          <ErrBox msg={error}/>
          <InfoBox msg={info} onClose={() => setInfo('')}/>
          <form onSubmit={handleOtp} noValidate>
            <OtpInput value={otpCode} onChange={setOtpCode} colors={colors}/>
            <PrimaryBtn type="submit">{t(lang,'otp_btn')}</PrimaryBtn>
            <div style={{ display:'flex', justifyContent:'space-between', marginTop:14 }}>
              <BackBtn onClick={() => { setStep('main'); setOtpCode(''); setError(''); }}/>
              <button type="button" onClick={handleResend} disabled={loading}
                      style={{ background:'none', border:'none', color:'#60a5fa', cursor:'pointer', fontSize:13, fontWeight:600, fontFamily:"'Sora',sans-serif" }}>
                <i className="fa-solid fa-rotate-right" style={{ marginRight:5 }}/>{t(lang,'resend')}
              </button>
            </div>
          </form>
        </div>
      </div>
  );

  // ── FORGOT ───────────────────────────────────────────────────────────────────
  if (step === 'forgot') return (
      <div style={pageStyle}>
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        <div style={{ ...cardStyle, maxWidth:400 }}>
          {Header}
          <div style={{ textAlign:'center', marginBottom:22 }}>
            <div style={{ width:58, height:58, borderRadius:'50%', background:'rgba(245,158,11,0.1)', border:'1.5px solid rgba(245,158,11,0.3)', display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 14px' }}>
              <i className="fa-solid fa-key" style={{ fontSize:24, color:'#fbbf24' }}/>
            </div>
            <h2 style={{ fontSize:19, fontWeight:800, color:colors.textCol }}>{t(lang,'reset_title')}</h2>
          </div>
          <ErrBox msg={error}/>
          <InfoBox msg={info} onClose={() => setInfo('')}/>
          {!resetSent ? (
              <form onSubmit={handleForgotSend} noValidate>
                <AuthInput icon="fa-envelope" type="email" value={forgotEmail}
                           onChange={e => setForgotEmail(e.target.value)}
                           placeholder={t(lang,'reset_email')} autoComplete="email" colors={colors}/>
                <PrimaryBtn type="submit">{t(lang,'reset_send')}</PrimaryBtn>
              </form>
          ) : (
              <form onSubmit={handleForgotReset} noValidate>
                <AuthInput icon="fa-envelope" type="email" value={forgotEmail}
                           onChange={e => setForgotEmail(e.target.value)} placeholder="Email" readOnly colors={colors}/>
                <AuthInput icon="fa-hashtag" type="text" value={forgotCode}
                           onChange={e => setForgotCode(e.target.value.replace(/\D/g,'').slice(0,6))}
                           placeholder={t(lang,'reset_code')} autoComplete="one-time-code" colors={colors}/>
                <AuthPwInput id="fn" value={forgotNew} onChange={e => setForgotNew(e.target.value)}
                             placeholder={t(lang,'reset_new')} colors={colors}/>
                <PrimaryBtn type="submit">{t(lang,'reset_btn')}</PrimaryBtn>
              </form>
          )}
          <BackBtn onClick={() => { setStep('main'); setResetSent(false); setError(''); }}/>
        </div>
      </div>
  );

  // ── TELEGRAM PROMPT (register dan oldin) ─────────────────────────────────────
  if (step === 'telegram_prompt') return (
      <div style={pageStyle}>
        <style>{`@keyframes spin{to{transform:rotate(360deg)}} @keyframes pulse{0%,100%{opacity:1}50%{opacity:0.6}}`}</style>
        <div style={{ ...cardStyle, maxWidth:420 }}>
          {Header}
          <div style={{ textAlign:'center', marginBottom:28 }}>
            <div style={{ width:76, height:76, borderRadius:'50%', background:'rgba(26,111,232,0.1)', border:'2px solid rgba(26,111,232,0.3)', display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 18px', animation:'pulse 2s ease-in-out infinite' }}>
              <i className="fa-brands fa-telegram" style={{ fontSize:38, color:'#1a6fe8' }}/>
            </div>
            <h2 style={{ fontSize:20, fontWeight:800, color:colors.textCol, marginBottom:10 }}>
              {t(lang,'telegram_title')}
            </h2>
            <p style={{ fontSize:13, color:subCol, lineHeight:1.8, maxWidth:320, margin:'0 auto' }}>
              {t(lang,'telegram_desc')}
            </p>
          </div>

          {/* Bot link banner */}
          <a href={TELEGRAM_BOT} target="_blank" rel="noopener noreferrer"
             style={{ display:'flex', alignItems:'center', gap:14, padding:'16px 18px', background:'rgba(26,111,232,0.08)', border:'1.5px solid rgba(26,111,232,0.25)', borderRadius:14, marginBottom:20, textDecoration:'none', transition:'background 0.15s' }}
             onMouseEnter={e => e.currentTarget.style.background='rgba(26,111,232,0.14)'}
             onMouseLeave={e => e.currentTarget.style.background='rgba(26,111,232,0.08)'}>
            <div style={{ width:44, height:44, borderRadius:12, background:'#1a6fe8', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
              <i className="fa-brands fa-telegram" style={{ fontSize:22, color:'#fff' }}/>
            </div>
            <div>
              <div style={{ fontSize:13, fontWeight:700, color:'#60a5fa', marginBottom:2 }}>@EHisobchiBot</div>
              <div style={{ fontSize:11, color:subCol }}>t.me/EHisobchiBot</div>
            </div>
            <i className="fa-solid fa-arrow-up-right-from-square" style={{ marginLeft:'auto', fontSize:13, color:'#60a5fa', flexShrink:0 }}/>
          </a>

          {/* Steps */}
          <div style={{ marginBottom:24 }}>
            {[
              { n:1, text: lang==='uz' ? "Yuqoridagi havolani bosing" : lang==='ru' ? "Нажмите на ссылку выше" : "Click the link above" },
              { n:2, text: lang==='uz' ? "Telegramda /start bosing" : lang==='ru' ? "Нажмите /start в Telegram" : "Press /start in Telegram" },
              { n:3, text: lang==='uz' ? "Davom etish tugmasini bosing" : lang==='ru' ? "Нажмите кнопку 'Продолжить'" : "Click 'Continue' button below" },
            ].map(s => (
                <div key={s.n} style={{ display:'flex', alignItems:'center', gap:12, marginBottom:10 }}>
                  <div style={{ width:26, height:26, borderRadius:'50%', background:'rgba(26,111,232,0.12)', border:'1px solid rgba(26,111,232,0.25)', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                    <span style={{ fontSize:12, fontWeight:800, color:'#60a5fa' }}>{s.n}</span>
                  </div>
                  <span style={{ fontSize:13, color:colors.textCol }}>{s.text}</span>
                </div>
            ))}
          </div>

          <ErrBox msg={error}/>

          <PrimaryBtn onClick={handleRegisterSubmit}>
            <i className="fa-solid fa-check"/> {t(lang,'telegram_done')}
          </PrimaryBtn>
          <BackBtn onClick={() => { setStep('main'); setTab('register'); setError(''); }}/>
        </div>
      </div>
  );

  // ── GOOGLE PHONE ──────────────────────────────────────────────────────────────
  if (step === 'google_phone') return (
      <div style={pageStyle}>
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        <div style={{ ...cardStyle, maxWidth:400 }}>
          {Header}
          <div style={{ textAlign:'center', marginBottom:22 }}>
            <div style={{ width:58, height:58, borderRadius:'50%', background:'rgba(26,111,232,0.1)', border:'1.5px solid rgba(26,111,232,0.25)', display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 14px' }}>
              <GoogleIcon/>
            </div>
            <h2 style={{ fontSize:18, fontWeight:800, color:colors.textCol, marginBottom:6 }}>{t(lang,'google_phone_title')}</h2>
            <p style={{ fontSize:12, color:subCol }}>{t(lang,'google_phone_desc')}</p>
          </div>
          <ErrBox msg={error}/>
          {/* Telegram bot eslatmasi */}
          <div style={{ display:'flex', gap:10, padding:'10px 12px', background:'rgba(26,111,232,0.06)', border:'1px solid rgba(26,111,232,0.18)', borderRadius:10, marginBottom:16, fontSize:12, color:'#60a5fa', alignItems:'center' }}>
            <i className="fa-brands fa-telegram" style={{ fontSize:16, flexShrink:0 }}/>
            <span>
            {lang==='uz' ? 'OTP kodi Telegram botga keladi. ' : lang==='ru' ? 'Код придёт в Telegram бот. ' : 'OTP code will be sent via Telegram bot. '}
              <a href={TELEGRAM_BOT} target="_blank" rel="noopener noreferrer" style={{ color:'#60a5fa', fontWeight:700 }}>@EHisobchiBot</a>
          </span>
          </div>
          <form onSubmit={handleGooglePhoneSubmit} noValidate>
            <PhoneInput value={googlePhone}
                        onChange={v => { setGooglePhone(v); fc('googlePhone'); }}
                        autoComplete="tel" colors={colors} error={ferr.googlePhone}/>
            <AuthSelect icon="fa-coins" value={googleCurrency}
                        onChange={e => setGoogleCurrency(e.target.value)}
                        options={['UZS','USD','EUR','RUB']} colors={colors}/>
            <PrimaryBtn type="submit">{t(lang,'complete')}</PrimaryBtn>
          </form>
          <BackBtn onClick={() => { setStep('main'); setError(''); }}/>
        </div>
      </div>
  );

  // ── GOOGLE OTP ────────────────────────────────────────────────────────────────
  if (step === 'google_otp') return (
      <div style={pageStyle}>
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        <div style={{ ...cardStyle, maxWidth:400 }}>
          {Header}
          <div style={{ textAlign:'center', marginBottom:24 }}>
            <div style={{ width:64, height:64, borderRadius:'50%', background:'rgba(26,111,232,0.1)', border:'1.5px solid rgba(26,111,232,0.25)', display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 16px' }}>
              <i className="fa-brands fa-telegram" style={{ fontSize:30, color:'#1a6fe8' }}/>
            </div>
            <h2 style={{ fontSize:20, fontWeight:800, color:colors.textCol, marginBottom:8 }}>{t(lang,'google_otp_title')}</h2>
            <p style={{ fontSize:13, color:subCol, lineHeight:1.7 }}>
              {t(lang,'google_otp_desc')}<br/>
              <strong style={{ color:'#60a5fa' }}>{googlePhone}</strong>
            </p>
          </div>
          <ErrBox msg={error}/>
          <InfoBox msg={info} onClose={() => setInfo('')}/>
          <form onSubmit={handleGoogleOtpSubmit} noValidate>
            <OtpInput value={googleOtp} onChange={setGoogleOtp} colors={colors}/>
            <PrimaryBtn type="submit">{t(lang,'otp_btn')}</PrimaryBtn>
            <BackBtn onClick={() => { setStep('google_phone'); setGoogleOtp(''); setError(''); }}/>
          </form>
        </div>
      </div>
  );

  // ── MAIN ──────────────────────────────────────────────────────────────────────
  const tabAct = { flex:1, background:'linear-gradient(135deg,#1a6fe8,#22c55e)', color:'#fff', border:'none', borderRadius:9, padding:'9px 0', fontWeight:700, cursor:'pointer', fontSize:13, fontFamily:"'Sora',sans-serif" };
  const tabIn  = { flex:1, background:'transparent', color:subCol, border:'none', borderRadius:9, padding:'9px 0', fontWeight:600, cursor:'pointer', fontSize:13, fontFamily:"'Sora',sans-serif" };

  return (
      <div style={pageStyle}>
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        <div style={cardStyle}>
          {Header}
          <div style={{ display:'flex', background:dark?'rgba(255,255,255,0.04)':'rgba(0,0,0,0.04)', borderRadius:12, padding:4, marginBottom:24, gap:4 }}>
            <button style={tab==='login'?tabAct:tabIn} onClick={() => { setTab('login'); setFerr({}); setError(''); setInfo(''); }}>{t(lang,'login')}</button>
            <button style={tab==='register'?tabAct:tabIn} onClick={() => { setTab('register'); setFerr({}); setError(''); setInfo(''); }}>{t(lang,'register')}</button>
          </div>
          <ErrBox msg={error}/>
          <InfoBox msg={info} onClose={() => setInfo('')}/>

          {/* ── LOGIN ── */}
          {tab === 'login' && (
              <form onSubmit={handleLogin} noValidate>
                <AuthInput icon="fa-at" type="text" value={lIdentifier}
                           onChange={e => { setLIdentifier(e.target.value); fc('lIdentifier'); }}
                           placeholder={t(lang,'identifier')} autoComplete="username" colors={colors} error={ferr.lIdentifier}/>
                <AuthPwInput id="lp" value={lPassword}
                             onChange={e => { setLPassword(e.target.value); fc('lPassword'); }}
                             placeholder={t(lang,'password')} colors={colors} error={ferr.lPassword}/>
                <PrimaryBtn type="submit">
                  <i className="fa-solid fa-arrow-right-to-bracket"/> {t(lang,'login_btn')}
                </PrimaryBtn>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginTop:14, flexWrap:'wrap', gap:8 }}>
                  <button type="button" onClick={() => { setStep('forgot'); setError(''); setForgotEmail(isValidEmail(lIdentifier) ? lIdentifier : ''); }}
                          style={{ background:'none', border:'none', color:'#60a5fa', cursor:'pointer', fontSize:12, fontWeight:600, fontFamily:"'Sora',sans-serif" }}>
                    {t(lang,'forgot')}
                  </button>
                  <button type="button" onClick={handleGoogle} disabled={loading}
                          style={{ background:dark?'rgba(255,255,255,0.05)':'#f8fafc', border:`1px solid ${colors.border}`, borderRadius:9, padding:'7px 14px', cursor:'pointer', fontSize:12, fontWeight:600, color:colors.textCol, display:'flex', alignItems:'center', gap:7, fontFamily:"'Sora',sans-serif" }}>
                    <GoogleIcon/> {t(lang,'google')}
                  </button>
                </div>
              </form>
          )}

          {/* ── REGISTER ── */}
          {tab === 'register' && (
              <form onSubmit={handleRegisterClick} noValidate>
                <AuthInput icon="fa-user" type="text" value={rFullName}
                           onChange={e => { setRFullName(e.target.value); fc('rFullName'); }}
                           placeholder={t(lang,'fullName')} autoComplete="name" colors={colors} error={ferr.rFullName}/>
                <AuthInput icon="fa-envelope" type="email" value={rEmail}
                           onChange={e => { setREmail(e.target.value); fc('rEmail'); }}
                           placeholder={t(lang,'email')} autoComplete="email" colors={colors} error={ferr.rEmail}/>
                <AuthPwInput id="rp" value={rPassword}
                             onChange={e => { setRPassword(e.target.value); fc('rPassword'); }}
                             placeholder={t(lang,'password')} colors={colors} error={ferr.rPassword}/>
                <AuthPwInput id="rc" value={rConfirm}
                             onChange={e => { setRConfirm(e.target.value); fc('rConfirm'); }}
                             placeholder={t(lang,'confirm')} colors={colors} error={ferr.rConfirm}/>
                <PhoneInput value={rPhone}
                            onChange={v => { setRPhone(v); fc('rPhone'); }}
                            autoComplete="tel" colors={colors} error={ferr.rPhone}/>
                <AuthSelect icon="fa-coins" value={rCurrency}
                            onChange={e => setRCurrency(e.target.value)}
                            options={['UZS','USD','EUR','RUB']} colors={colors}/>
                <PrimaryBtn type="submit">
                  <i className="fa-solid fa-user-plus"/> {t(lang,'reg_btn')}
                </PrimaryBtn>
                <button type="button" onClick={handleGoogle} disabled={loading}
                        style={{ width:'100%', marginTop:12, background:dark?'rgba(255,255,255,0.04)':'#f8fafc', border:`1px solid ${colors.border}`, borderRadius:11, padding:'11px', cursor:'pointer', fontSize:13, fontWeight:600, color:colors.textCol, display:'flex', alignItems:'center', justifyContent:'center', gap:8, fontFamily:"'Sora',sans-serif" }}>
                  <GoogleIcon/> {t(lang,'google')}
                </button>
              </form>
          )}
        </div>
      </div>
  );
}