/**
 * BANK CARDS — /api/cards
 * Create: { name, cardNumber (no spaces), cardholderName, cardType, currency, initialBalance, color }
 * Update: { name, cardType, color }. Lookup at 16 digits → auto-fill cardType, cardholderName.
 */
import { useState, useEffect, useCallback } from 'react';
import { cardApi } from '../api/services';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { Toast, Loader, ErrBox, IBtn, ConfirmModal } from './Transactions';

const BANK_COLORS = ['#ef4444','#f97316','#eab308','#22c55e','#06b6d4','#3b82f6','#8b5cf6','#ec4899'];
const CURRENCIES  = ['UZS','USD','EUR','RUB','GBP','CNY'];
const cancel = { flex:1,padding:'10px',background:'var(--bg-primary)',border:'1px solid var(--border)',borderRadius:9,color:'var(--text-muted)',cursor:'pointer',fontFamily:'inherit',fontWeight:600,fontSize:13 };
const submit = s=>({flex:2,padding:'10px',background:'linear-gradient(135deg,#1a6fe8,#22c55e)',border:'none',borderRadius:9,color:'#fff',fontWeight:700,fontSize:13,cursor:s?'not-allowed':'pointer',fontFamily:'inherit',opacity:s?0.7:1});

/* ── Karta turini raqam asosida aniqlash ─────────────────────────────────── */
function detectCardType(raw) {
  const n = raw.replace(/\D/g,'');
  if (n.length < 4) return null;
  // HUMO: 9860 bilan boshlanadi
  if (/^9860/.test(n))                          return 'HUMO';
  // UZCARD: 8600 yoki 5614 bilan boshlanadi
  if (/^(8600|5614)/.test(n))                   return 'UZCARD';
  // Visa: 4 bilan boshlanadi
  if (/^4/.test(n))                              return 'VISA';
  // Mastercard: 51-55 yoki 2221-2720
  if (/^5[1-5]/.test(n)||/^2[2-7]/.test(n))    return 'MASTERCARD';
  // Amex: 34 yoki 37
  if (/^3[47]/.test(n))                         return 'AMEX';
  return 'OTHER';
}

/* ── Karta logo/meta ─────────────────────────────────────────────────────── */
const CARD_META = {
  VISA:       { label:'Visa',        bg:'#1a1f71', logo: <span style={{fontWeight:900,fontSize:16,color:'#fff',fontFamily:'serif',fontStyle:'italic',letterSpacing:'-0.5px'}}>VISA</span> },
  MASTERCARD: { label:'Mastercard',  bg:'#252525', logo: (
    <span style={{display:'inline-flex',alignItems:'center'}}>
      <span style={{width:16,height:16,borderRadius:'50%',background:'#eb001b',display:'inline-block'}}/>
      <span style={{width:16,height:16,borderRadius:'50%',background:'#f79e1b',display:'inline-block',marginLeft:-7,opacity:0.9}}/>
    </span>
  )},
  UZCARD:     { label:'UzCard',      bg:'#0057a8', logo: <span style={{fontWeight:900,fontSize:11,color:'#fff',letterSpacing:'0.5px'}}>UZ<span style={{color:'#f7a600'}}>CARD</span></span> },
  HUMO:       { label:'Humo',        bg:'#00aa4f', logo: <span style={{fontWeight:900,fontSize:12,color:'#fff',letterSpacing:'1px'}}>HUMO</span> },
  AMEX:       { label:'Amex',        bg:'#2e77bc', logo: <span style={{fontWeight:900,fontSize:11,color:'#fff',letterSpacing:'0.5px'}}>AMEX</span> },
  OTHER:      { label:'Boshqa',      bg:'#475569', logo: <i className="fa-solid fa-credit-card" style={{color:'#fff',fontSize:13}}/> },
};

/* ── Foydali funksiyalar ─────────────────────────────────────────────────── */
function fmtCard(v)       { return v.replace(/\D/g,'').slice(0,16).replace(/(.{4})/g,'$1 ').trim(); }
function maskCard(n='')   {
  const d = n.replace(/\D/g,'');
  if (d.length >= 8) return `${d.slice(0,4)} **** **** ${d.slice(-4)}`;
  if (d.length >= 4) return `${d.slice(0,4)} ****`;
  return n || '????';
}

/* ── Input stili ─────────────────────────────────────────────────────────── */
const IS = () => ({
  width:'100%',background:'var(--input-bg)',border:'1px solid var(--border)',
  borderRadius:10,padding:'11px 12px 11px 38px',fontFamily:"'Sora',sans-serif",
  fontSize:13,color:'var(--text-primary)',outline:'none',boxSizing:'border-box'
});
const ICON_S = { position:'absolute',left:12,top:'50%',transform:'translateY(-50%)',fontSize:12,color:'var(--text-dim)',pointerEvents:'none',zIndex:1 };

function FLabel({ children }) {
  return <label style={{display:'block',fontSize:10,fontWeight:700,color:'var(--text-dim)',marginBottom:6,textTransform:'uppercase',letterSpacing:'0.5px'}}>{children}</label>;
}
function FErr({ msg }) {
  return msg ? <div style={{fontSize:11,color:'#f87171',marginTop:4}}>{msg}</div> : null;
}
function FWrap({ label, err, children }) {
  return <div style={{marginBottom:14}}><FLabel>{label}</FLabel>{children}<FErr msg={err}/></div>;
}

/* ══════════════════════════════════════════════════════════════════════════ */
export default function BankCards() {
  const { theme } = useApp();
  const { user } = useAuth();
  const isDark = theme === 'dark';

  const [cards,  setCards]  = useState([]);
  const [loading,setLoading]= useState(true);
  const [error,  setError]  = useState(null);
  const [modal,  setModal]  = useState(null);
  const [archId, setArchId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast,  setToast]  = useState(null);
  const [lookupLoading, setLookupLoading] = useState(false);

  const EMPTY = { name:'', cardNumber:'', cardholderName:'', currency:'UZS', initialBalance:'0', color:'#3b82f6', cardExpiry:'' };
  const [form,    setForm]   = useState(EMPTY);
  const [formErr, setFormErr]= useState({});
  const [cardType,setCardType]= useState(null);
  const [expiryErr, setExpiryErr] = useState('');

  const showToast = (msg,ok=true)=>{ setToast({msg,ok}); setTimeout(()=>setToast(null),3200); };

  const load = useCallback(async()=>{
    setLoading(true); setError(null);
    try { const r=await cardApi.getAll(); setCards(Array.isArray(r)?r:[]); }
    catch(e){ setError(e.message); }
    finally{ setLoading(false); }
  },[]);

  useEffect(()=>{ load(); },[load]);

  /* Karta raqami: ekranda bo'shliq bilan, API ga faqat raqamlar. 16 raqamda lookup → cardType + cardholderName */
  function handleCardNum(val) {
    const fmt = fmtCard(val);
    const raw = fmt.replace(/\s/g, '');
    setForm(f => ({ ...f, cardNumber: fmt }));
    setCardType(detectCardType(fmt));
    if (formErr.cardNumber) setFormErr(f => ({ ...f, cardNumber: undefined }));

    if (raw.length === 16) {
      setLookupLoading(true);
      cardApi.lookup(raw)
        .then((res) => {
          if (res?.cardType) setCardType(res.cardType);
          if (res?.cardholderName) {
            setForm(prev => ({ ...prev, cardholderName: res.cardholderName }));
          }
        })
        .catch(() => { /* keep local detectCardType */ })
        .finally(() => setLookupLoading(false));
    }
  }

  function validate() {
    const e = {};
    if (modal?.mode === 'create') {
      const raw = form.cardNumber.replace(/\s/g, '');
      if (raw.length !== 16) e.cardNumber = '16 ta raqam kiriting';
      else if (!cardType || cardType === 'OTHER') {
        e.cardNumber = "Karta turi aniqlanmadi yoki qo'llab-quvvatlanmaydi";
      }
      // Expiry tekshiruvi
      if (form.cardExpiry && !/^(0[1-9]|1[0-2])\/[0-9]{2}$/.test(form.cardExpiry)) {
        e.cardExpiry = "MM/YY formatida kiriting (masalan: 12/26)";
      }
    }
    if (!form.cardholderName.trim()) e.cardholderName = 'Karta egasi ismi kiriting';
    return e;
  }

  async function handleSave(ev) {
    ev.preventDefault();
    const errs=validate();
    if(Object.keys(errs).length){ setFormErr(errs); return; }
    setSaving(true);
    try {
      if(modal.mode==='create'){
        await cardApi.create({
          name:           form.name.trim() || undefined,
          cardNumber:     form.cardNumber.replace(/\s/g, ''),
          cardholderName: form.cardholderName.trim(),
          cardType:       cardType,
          cardExpiry:     form.cardExpiry || undefined,
          currency:       form.currency,
          initialBalance: Number(form.initialBalance) || 0,
          color:          form.color,
        });
        showToast("Karta qo'shildi");
      } else {
        await cardApi.update(modal.data.id,{
          name:  form.name.trim() || undefined,
          color: form.color,
        });
        showToast('Yangilandi');
      }
      setModal(null); load();
    } catch(err){ showToast(err.message,false); }
    finally{ setSaving(false); }
  }

  async function handleArchive() {
    setSaving(true);
    try{ await cardApi.archive(archId); showToast('Arxivlandi'); setArchId(null); load(); }
    catch(e){ showToast(e.message,false); }
    finally{ setSaving(false); }
  }

  const openCreate = () => {
    setForm({
      ...EMPTY,
      cardholderName: (user?.fullName || '').trim(),
    });
    setFormErr({});
    setCardType(null);
    setModal({ mode: 'create' });
  };
  const openEdit = (c) => {
    setForm({
      name: c.name || '',
      cardNumber: '',
      cardholderName: c.cardholderName || '',
      currency: c.currency || 'UZS',
      initialBalance: '0',
      color: c.color || '#3b82f6',
      cardExpiry: c.cardExpiry || '',
    });
    setFormErr({});
    setCardType(c.cardType || null);
    setModal({ mode: 'edit', data: c });
  };

  const meta = cardType && cardType!=='OTHER' ? CARD_META[cardType] : null;

  return (
    <div style={{padding:'clamp(16px,4vw,32px)',maxWidth:1000,margin:'0 auto'}}>
      <style>{`@keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}`}</style>
      {toast&&<Toast {...toast}/>}

      <div style={{display:'flex',alignItems:'flex-start',justifyContent:'space-between',marginBottom:24,gap:12,flexWrap:'wrap'}}>
        <div>
          <h1 style={{fontSize:'clamp(20px,3vw,26px)',fontWeight:800,margin:0,color:'var(--text-primary)'}}>Bank kartalar</h1>
          <p style={{fontSize:12,color:'var(--text-dim)',marginTop:4,fontFamily:'monospace'}}>{cards.length} ta karta</p>
        </div>
        <button onClick={openCreate} style={{padding:'10px 18px',background:'linear-gradient(135deg,#1a6fe8,#22c55e)',border:'none',borderRadius:11,color:'#fff',fontWeight:700,fontSize:13,cursor:'pointer',fontFamily:'inherit',display:'flex',alignItems:'center',gap:7}}>
          <i className="fa-solid fa-plus"/> Karta qo'shish
        </button>
      </div>

      {error&&<ErrBox msg={error} onRetry={load}/>}
      {loading?<Loader/>:cards.length===0?(
        <div style={{textAlign:'center',padding:'70px 24px',color:'var(--text-dim)'}}>
          <i className="fa-solid fa-credit-card" style={{fontSize:42,marginBottom:16,display:'block'}}/>
          <div style={{fontSize:15,fontWeight:700,color:'var(--text-muted)',marginBottom:8}}>Kartalar yo'q</div>
          <button onClick={openCreate} style={{padding:'9px 20px',background:'rgba(26,111,232,0.12)',border:'1px solid rgba(26,111,232,0.3)',borderRadius:10,color:'#60a5fa',fontWeight:700,fontSize:13,cursor:'pointer',fontFamily:'inherit',marginTop:8}}>
            <i className="fa-solid fa-plus" style={{marginRight:7}}/>Karta qo'shish
          </button>
        </div>
      ):(
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(300px,1fr))',gap:16}}>
          {cards.map(c=><CardWidget key={c.id} card={c} isDark={isDark} onEdit={openEdit} onArchive={setArchId}/>)}
        </div>
      )}

      {/* ── Modal ── */}
      {modal&&(
        <div style={{position:'fixed',inset:0,zIndex:9999,background:'rgba(0,0,0,0.82)',backdropFilter:'blur(6px)',display:'flex',alignItems:'center',justifyContent:'center',padding:16}}
          onClick={e=>e.target===e.currentTarget&&setModal(null)}>
          <div style={{background:'var(--bg-card)',border:'1px solid var(--border)',borderRadius:22,padding:'clamp(20px,4vw,28px)',width:'100%',maxWidth:460,maxHeight:'92vh',overflowY:'auto',animation:'fadeUp 0.2s ease'}}>
            <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:20}}>
              <h2 style={{fontSize:16,fontWeight:800,margin:0,color:'var(--text-primary)'}}>{modal.mode==='create'?"Karta qo'shish":'Kartani tahrirlash'}</h2>
              <button onClick={()=>setModal(null)} style={{background:'var(--border)',border:'none',color:'var(--text-muted)',width:28,height:28,borderRadius:7,cursor:'pointer',fontSize:13}}><i className="fa-solid fa-xmark"/></button>
            </div>

            <form onSubmit={handleSave}>
              {/* Karta nomi */}
              <FWrap label="Karta nomi (ixtiyoriy)">
                <div style={{position:'relative'}}>
                  <i className="fa-solid fa-tag" style={ICON_S}/>
                  <input placeholder="Masalan: Asosiy karta" value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} style={IS()}/>
                </div>
              </FWrap>

              {/* Karta raqami */}
              {modal.mode==='create'&&(
                <div style={{marginBottom:14}}>
                  <FLabel>Karta raqami *</FLabel>
                  <div style={{position:'relative'}}>
                    <i className="fa-solid fa-credit-card" style={ICON_S}/>
                    <input placeholder="1234 5678 9012 3456"
                      value={form.cardNumber}
                      onChange={e=>handleCardNum(e.target.value)}
                      maxLength={19}
                      style={{...IS(), paddingRight: meta?'84px':'12px'}}/>
                    {meta&&(
                      <div style={{position:'absolute',right:8,top:'50%',transform:'translateY(-50%)',background:meta.bg,borderRadius:5,padding:'3px 8px',display:'flex',alignItems:'center',minWidth:52,justifyContent:'center'}}>
                        {meta.logo}
                      </div>
                    )}
                  </div>
                  <FErr msg={formErr.cardNumber}/>
                  {lookupLoading && (
                    <div style={{fontSize:11,color:'#60a5fa',marginTop:4,display:'flex',alignItems:'center',gap:5}}>
                      <i className="fa-solid fa-spinner fa-spin"/>Karta tekshirilmoqda...
                    </div>
                  )}
                  {!lookupLoading && cardType&&cardType!=='OTHER'&&(
                    <div style={{fontSize:11,color:'#4ade80',marginTop:4,display:'flex',alignItems:'center',gap:5}}>
                      <i className="fa-solid fa-check-circle"/>{CARD_META[cardType]?.label} aniqlandi
                    </div>
                  )}
                  <div style={{fontSize:11,color:'var(--text-dim)',marginTop:4}}>
                    Qo'llab-quvvatlanadi: <span style={{color:'#60a5fa'}}>VISA · Mastercard · UzCard · Humo · Amex</span>
                  </div>
                </div>
              )}

              {/* Karta egasi — profile name bilan bir xil bo'lishi shart */}
              {modal.mode==='create' && (
                <FWrap label="Karta egasi (lotin harflarda) *" err={formErr.cardholderName}>
                  <div style={{position:'relative'}}>
                    <i className="fa-solid fa-user" style={ICON_S}/>
                    <input placeholder="IVAN IVANOV" value={form.cardholderName}
                      onChange={e=>setForm(f=>({...f,cardholderName:e.target.value.toUpperCase()}))} style={IS()}/>
                  </div>
                  <div style={{fontSize:11,color:'var(--text-dim)',marginTop:3}}>
                    Profilingizdagi ismingiz bilan mos kelishi kerak
                  </div>
                </FWrap>
              )}

              {/* Muddati va Boshlang'ich balans — create */}
              {modal.mode==='create' && (
                <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10}}>
                  <FWrap label="Muddati (ixtiyoriy)" err={formErr.cardExpiry}>
                    <div style={{position:'relative'}}>
                      <i className="fa-solid fa-calendar" style={ICON_S}/>
                      <input placeholder="MM/YY" value={form.cardExpiry} maxLength={5}
                        onChange={e=>{
                          let v = e.target.value.replace(/[^0-9/]/g,'');
                          if (v.length===2 && form.cardExpiry.length===1) v = v+'/';
                          setForm(f=>({...f,cardExpiry:v}));
                        }} style={IS()}/>
                    </div>
                  </FWrap>
                  <FWrap label="Boshlang'ich balans *">
                    <div style={{position:'relative'}}>
                      <i className="fa-solid fa-coins" style={ICON_S}/>
                      <input type="number" min="0" placeholder="0"
                        value={form.initialBalance}
                        onChange={e=>setForm(f=>({...f,initialBalance:e.target.value}))}
                        style={IS()}/>
                    </div>
                  </FWrap>
                </div>
              )}

              {/* Edit mode: karta turi faqat ko'rsatiladi */}
              {modal.mode==='edit' && modal.data?.cardType && (
                <FWrap label="Karta turi">
                  <div style={{display:'flex',alignItems:'center',gap:10,padding:'10px 14px',
                    background:'var(--bg-primary)',border:'1px solid var(--border)',borderRadius:10}}>
                    {CARD_META[modal.data.cardType] && (
                      <div style={{background:CARD_META[modal.data.cardType].bg,borderRadius:5,
                        padding:'3px 10px',display:'flex',alignItems:'center'}}>
                        {CARD_META[modal.data.cardType].logo}
                      </div>
                    )}
                    <span style={{fontSize:13,fontWeight:700,color:'var(--text-muted)'}}>
                      {CARD_META[modal.data.cardType]?.label || modal.data.cardType}
                    </span>
                    <span style={{fontSize:11,color:'var(--text-dim)',marginLeft:'auto'}}>
                      o'zgartirib bo'lmaydi
                    </span>
                  </div>
                </FWrap>
              )}

              {/* Valyuta (faqat yaratishda) */}
              {modal.mode==='create'&&(
                <FWrap label="Valyuta">
                  <div style={{display:'flex',gap:6,flexWrap:'wrap'}}>
                    {CURRENCIES.map(cur=>(
                      <button key={cur} type="button" onClick={()=>setForm(f=>({...f,currency:cur}))}
                        style={{padding:'5px 12px',borderRadius:7,border:`1px solid ${form.currency===cur?'#3b82f6':'var(--border)'}`,background:form.currency===cur?'rgba(59,130,246,0.15)':'var(--bg-primary)',color:form.currency===cur?'#60a5fa':'var(--text-dim)',fontSize:11,fontWeight:700,cursor:'pointer',fontFamily:'inherit'}}>
                        {cur}
                      </button>
                    ))}
                  </div>
                </FWrap>
              )}

              {/* Rang */}
              <FWrap label="Rang">
                <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
                  {BANK_COLORS.map(col=>(
                    <div key={col} onClick={()=>setForm(f=>({...f,color:col}))}
                      style={{width:28,height:28,borderRadius:7,background:col,cursor:'pointer',border:`2.5px solid ${form.color===col?'white':'transparent'}`,transition:'transform 0.1s',transform:form.color===col?'scale(1.2)':'scale(1)'}}/>
                  ))}
                </div>
              </FWrap>

              <div style={{display:'flex',gap:10,marginTop:4}}>
                <button type="button" onClick={()=>setModal(null)} style={cancel}>Bekor</button>
                <button type="submit" disabled={saving} style={submit(saving)}>{saving?'Saqlanmoqda...':modal.mode==='create'?"Qo'shish":'Saqlash'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {archId&&<ConfirmModal icon="fa-box-archive" color="#f87171" title="Kartani arxivlash" desc="Karta ro'yxatdan olib tashlanadi." onCancel={()=>setArchId(null)} onConfirm={handleArchive} saving={saving} confirmLabel="Arxivlash"/>}
    </div>
  );
}

/* ── CardWidget ─────────────────────────────────────────────────────────── */
function CardWidget({ card:c, isDark, onEdit, onArchive }) {
  const [hov,setHov]=useState(false);
  const color = c.color||'#3b82f6';
  const meta  = c.cardType ? CARD_META[c.cardType] : null;
  const cardNum = c.cardNumber || '';
  const digits  = cardNum.replace(/\D/g,'');
  const masked  = digits.length <= 4
    ? `**** **** **** ${digits || '????'}`
    : digits.length >= 8
      ? `${digits.slice(0,4)} **** **** ${digits.slice(-4)}`
      : maskCard(cardNum);

  return (
    <div onMouseEnter={()=>setHov(true)} onMouseLeave={()=>setHov(false)}
      style={{borderRadius:18,overflow:'hidden',transition:'all 0.2s',transform:hov?'translateY(-2px)':'none',boxShadow:hov?`0 16px 40px rgba(0,0,0,0.22)`:'none',border:`1px solid ${hov?`${color}50`:isDark?'rgba(255,255,255,0.06)':'rgba(0,0,0,0.07)'}`}}>
      
      {/* Karta vizual */}
      <div style={{background:`linear-gradient(135deg,${color}dd,${color}88)`,padding:'20px 22px',position:'relative',minHeight:140,overflow:'hidden'}}>
        <div style={{position:'absolute',top:0,right:0,width:200,height:200,borderRadius:'50%',background:'rgba(255,255,255,0.06)',transform:'translate(40%,-40%)'}}/>
        <div style={{position:'absolute',bottom:0,left:0,width:130,height:130,borderRadius:'50%',background:'rgba(255,255,255,0.04)',transform:'translate(-30%,40%)'}}/>

        {/* Yuqori qator: nomi + logo */}
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:16}}>
          <div>
            <div style={{fontSize:9,color:'rgba(255,255,255,0.55)',letterSpacing:'1px',textTransform:'uppercase',marginBottom:2}}>KARTA NOMI</div>
            <div style={{fontSize:12,fontWeight:700,color:'rgba(255,255,255,0.9)'}}>{c.name||'—'}</div>
          </div>
          {meta?(
            <div style={{background:'rgba(0,0,0,0.28)',borderRadius:6,padding:'4px 9px',display:'flex',alignItems:'center'}}>
              {meta.logo}
            </div>
          ):(
            <i className="fa-solid fa-credit-card" style={{fontSize:22,color:'rgba(255,255,255,0.3)'}}/>
          )}
        </div>

        {/* Karta raqami + expiry */}
        <div style={{marginBottom:14}}>
          <div style={{fontFamily:'monospace',fontSize:15,fontWeight:700,color:'rgba(255,255,255,0.9)',letterSpacing:'2px',marginBottom:4}}>
            {masked}
          </div>
          {c.cardExpiry && (
            <div style={{fontSize:10,color:'rgba(255,255,255,0.5)',letterSpacing:'1px'}}>
              VALID THRU <span style={{color:'rgba(255,255,255,0.85)',fontWeight:700}}>{c.cardExpiry}</span>
            </div>
          )}
        </div>

        {/* Pastki qator: egasi + balance */}
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-end',flexWrap:'wrap',gap:8}}>
          <div>
            <div style={{fontSize:8,color:'rgba(255,255,255,0.5)',letterSpacing:'1px',marginBottom:2}}>CARDHOLDER</div>
            <div style={{fontSize:12,fontWeight:700,color:'rgba(255,255,255,0.9)',letterSpacing:'0.5px'}}>{c.cardholderName || '—'}</div>
          </div>
          <div style={{textAlign:'right'}}>
            <div style={{fontSize:8,color:'rgba(255,255,255,0.5)',letterSpacing:'1px',marginBottom:2}}>BALANS</div>
            <div style={{fontSize:16,fontWeight:800,color:'#ffffff',fontFamily:'monospace',letterSpacing:'0.5px'}}>
              {Number(c.balance||0).toLocaleString('uz-UZ',{maximumFractionDigits:0})}
              <span style={{fontSize:9,marginLeft:4,opacity:0.7}}>{c.currency||'UZS'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Tugmalar */}
      <div style={{background:'var(--bg-sidebar)',padding:'10px 16px',display:'flex',justifyContent:'flex-end',gap:6,borderTop:'1px solid var(--border)'}}>
        <IBtn icon="fa-pen" color="#60a5fa" onClick={()=>onEdit(c)} tip="Tahrirlash"/>
        <IBtn icon="fa-box-archive" color="#94a3b8" onClick={()=>onArchive(c.id)} tip="Arxivlash"/>
      </div>
    </div>
  );
}
