/**
 * OtherPages.jsx — Transfers, Debts, Budgets, Statistics, Family, Profile
 *
 * Barcha sahifalar mukammal ishlov beradi va backend endpointlariga to'liq mos keladi.
 * Xavfsizlik: har bir API chaqiruvda JWT token, faqat egasi ma'lumotlariga kirish.
 */
import { useState, useEffect, useCallback, useRef } from 'react';
import { authApi, transferApi, debtApi, budgetApi, statsApi, familyApi, userApi, accountApi, categoryApi, currencyApi, cardApi, aiApi } from '../api/services';
import { useAuth } from '../context/AuthContext';
import { Toast, Loader, ErrBox, FG, FI, FS, IBtn, PgBtn, Modal, ConfirmModal } from './Transactions';

function fmt(n, cur='') { if(n==null)return'—'; return Number(n).toLocaleString('uz-UZ',{maximumFractionDigits:2})+(cur?' '+cur:''); }

/** Karta raqamini maskalash: 9860120105531434 → **** **** **** 1434 */
function maskDesc(desc) {
  if (!desc) return '—';
  return String(desc).replace(/\b(\d{4})[\s-]?(\d{4})[\s-]?(\d{4})[\s-]?(\d{4})\b/g,
      (_, a, b, c, d) => '**** **** **** ' + d
  );
}
function today() { return new Date().toISOString().slice(0,10); }
/** Transfer date: backend returns dateTime (ISO); fallback to date */
function formatTransferDate(t) {
  const raw = t?.dateTime ?? t?.date;
  if (!raw) return '—';
  return String(raw).slice(0, 10);
}
/** Transfer "to" display: account name, or receiver name, or masked card */
function transferToDisplay(t) {
  if (t?.toAccountName) return t.toAccountName;
  if (t?.receiverUserName) return t.receiverUserName;
  if (t?.toCardNumber) {
    const digits = String(t.toCardNumber).replace(/\D/g, '');
    return digits.length >= 4 ? `**** ${digits.slice(-4)}` : 'Karta';
  }
  return '—';
}
function monthStart() { const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-01`; }
function monthEnd() { const d=new Date(); return new Date(d.getFullYear(),d.getMonth()+1,0).toISOString().slice(0,10); }
const cancelBtnStyle = { flex:1,padding:'10px',background:'rgba(255,255,255,0.04)',border:'1px solid rgba(255,255,255,0.07)',borderRadius:9,color:'#64748b',cursor:'pointer',fontFamily:'inherit',fontWeight:600,fontSize:13 };
const saveBtnStyle=(s)=>({flex:2,padding:'10px',background:'linear-gradient(135deg,#1a6fe8,#22c55e)',border:'none',borderRadius:9,color:'#fff',fontWeight:700,fontSize:13,cursor:s?'not-allowed':'pointer',fontFamily:'inherit',opacity:s?0.7:1});

/* ═══════════════════════════════════════════════════════════
   TRANSFERS — Hisoblar orasida pul o'tkazish

   GET    /api/transfers/purposes         → List<PurposeResponse>
   GET    /api/transfers?dateFrom=&dateTo=&page=&size=
          → PageResponse<TransferResponse>
   POST   /api/transfers
     body: { fromAccountId, toAccountId, amount, purpose, description?, date }
     ⚠️  fromAccountId === toAccountId bo'lmasin
     ⚠️  Faqat o'ziga tegishli accountlar ko'rsatiladi (backend ownerId tekshiradi)
     ⚠️  Ikki xil valyutada: exchangeRate avtomatik qo'llaniladi (hozircha 1:1)
     →  fromAccount balans kamayadi, toAccount balans oshadi
   ═══════════════════════════════════════════════════════════ */
export function Transfers() {
  const [items,    setItems]   = useState([]);
  const [accounts, setAccs]    = useState([]);
  const [purposes, setPurps]   = useState([]);
  const [loading,  setLoading] = useState(true);
  const [error,    setError]   = useState(null);
  const [pg,       setPg]      = useState(0);
  const [totalPg,  setTotalPg] = useState(1);
  const [modal,    setModal]   = useState(false);
  const [saving,   setSaving]  = useState(false);
  const [toast,    setToast]   = useState(null);
  const [filter,   setFilter]  = useState({ dateFrom:'', dateTo:'' });

  const EMPTY = { fromAccountId:'', toType:'account', toAccountId:'', toCardNumber:'', amount:'', purpose:'', description:'' };
  const [toType, setToType] = useState('account'); // 'account' | 'card'
  const [cardLookup, setCardLookup] = useState(null); // { cardholderName, cardType } | null
  const [cardLookupLoading, setCardLookupLoading] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [formErr, setFormErr] = useState({});

  const showToast = (msg,ok=true)=>{setToast({msg,ok});setTimeout(()=>setToast(null),3200);};

  const load = useCallback(async()=>{
    setLoading(true); setError(null);
    try {
      const p={page:pg,size:20};
      if(filter.dateFrom)p.dateFrom=filter.dateFrom;
      if(filter.dateTo)p.dateTo=filter.dateTo;
      const res=await transferApi.getAll(p);
      setItems(res?.content||[]);
      setTotalPg(res?.totalPages||1);
    } catch(e){setError(e.message);}
    finally{setLoading(false);}
  },[pg,filter]);

  const [cards, setCards] = useState([]);

  const loadMeta=useCallback(async()=>{
    try{
      const [accs,purps,crds]=await Promise.all([accountApi.getAll(),transferApi.getPurposes(),cardApi.getAll()]);
      setAccs(Array.isArray(accs)?accs:accs?.content||[]);
      setPurps(Array.isArray(purps)?purps:[]);
      setCards(Array.isArray(crds)?crds.filter(c=>!c.archived):(crds?.content||[]).filter(c=>!c.archived));
    }catch{}
  },[]);

  useEffect(()=>{loadMeta();},[loadMeta]);
  useEffect(()=>{load();},[load]);

  // fromAccountId 'card-{id}' formatida bo'lishi mumkin (BankCard)
  const fromIsCard = String(form.fromAccountId).startsWith('card-');
  const fromAccId  = fromIsCard ? String(form.fromAccountId).replace('card-','') : form.fromAccountId;
  const fromAcc    = fromIsCard
      ? cards.find(c=>String(c.id)===String(fromAccId))
      : accounts.find(a=>String(a.id)===String(form.fromAccountId));
  // ⚠️ Qabul qiluvchi: faqat FROM dan boshqa accountlar (o'z accountlari orasida)
  const toAccounts = accounts.filter(a=>String(a.id)!==String(form.fromAccountId));
  function fmtCardInput(v){return v.replace(/\D/g,'').slice(0,16).replace(/(.{4})/g,'$1 ').trim();}

  // Karta raqami 16 ta bo'lganda egasini serverdan olish
  async function handleCardNumberInput(val) {
    const fmt = fmtCardInput(val);
    setForm(f=>({...f, toCardNumber:fmt}));
    setCardLookup(null);
    const raw = fmt.replace(/\s/g,'');
    if(raw.length === 16) {
      setCardLookupLoading(true);
      try {
        const res = await cardApi.lookup(raw);
        setCardLookup(res); // { cardholderName, cardType, cardNumber }
      } catch(e) {
        setCardLookup({ error: e.message || 'Karta topilmadi' });
      } finally {
        setCardLookupLoading(false);
      }
    }
  }
  const toAcc = accounts.find(a=>String(a.id)===String(form.toAccountId));

  function validate(){
    const e={};
    if(!form.fromAccountId) e.fromAccountId="Jo'natuvchi hisobni tanlang";
    else if(fromIsCard && !fromAcc) e.fromAccountId="Karta topilmadi";
    if(toType==='account'){
      if(!form.toAccountId) e.toAccountId="Qabul qiluvchi hisobni tanlang";
      if(form.fromAccountId===form.toAccountId&&form.fromAccountId) e.toAccountId="Bir xil hisob tanlash mumkin emas";
    } else {
      const cn=form.toCardNumber.replace(/\s/g,'');
      if(cn.length!==16||!/^\d+$/.test(cn)) e.toCardNumber="Karta raqami 16 ta raqam bo'lishi kerak";
      else if(!cardLookup && !cardLookupLoading) e.toCardNumber="Karta tekshirilmoqda, iltimos kuting";
      else if(cardLookup && (!cardLookup.cardholderName || cardLookup.error)) e.toCardNumber="Karta tizimda topilmadi";
    }
    if(!form.amount||Number(form.amount)<=0) e.amount="To'g'ri summa kiriting";
    if(!form.purpose) e.purpose="Maqsadni tanlang";
    return e;
  }

  async function handleSave(e){
    e.preventDefault();
    const errs=validate();
    if(Object.keys(errs).length){setFormErr(errs);return;}
    setSaving(true);
    try{
      // Karta topilmagan bo'lsa tashqi transferni bloklash
      if(toType==='card' && (!cardLookup || !cardLookup.cardholderName || cardLookup.error)) {
        showToast("Karta tizimda topilmadi. O'tkazma amalga oshmadi.", false);
        setSaving(false);
        return;
      }
      // fromCardId yoki fromAccountId — bittasini yuborish
      const payload = {
        ...(fromIsCard
                ? { fromCardId: Number(fromAccId) }
                : { fromAccountId: Number(form.fromAccountId) }
        ),
        amount:      Number(form.amount),
        purpose:     form.purpose,
        description: form.description.trim()||undefined,
      };
      if(toType==='account'){
        payload.toAccountId = Number(form.toAccountId);
      } else {
        payload.toCardNumber = form.toCardNumber.replace(/\s/g,'');
      }
      await transferApi.create(payload);
      showToast("O'tkazma amalga oshirildi");
      setModal(false); setForm(EMPTY);
      load(); loadMeta();
    }catch(err){showToast(err.message,false);}
    finally{setSaving(false);}
  }

  const isDiffCur = fromAcc&&toAcc&&fromAcc.currency!==toAcc.currency;

  return (
      <div style={{padding:'clamp(16px,4vw,32px)',maxWidth:1000,margin:'0 auto'}}>
        <style>{`@keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}`}</style>
        {toast&&<Toast {...toast}/>}

        <div style={{display:'flex',alignItems:'flex-start',justifyContent:'space-between',marginBottom:24,gap:12,flexWrap:'wrap'}}>
          <div>
            <h1 style={{fontSize:'clamp(20px,3vw,26px)',fontWeight:800,margin:0}}>O'tkazmalar</h1>
            <p style={{fontSize:12,color:'#1e3a5f',marginTop:4,fontFamily:'monospace'}}>Hisoblar orasida pul o'tkazish</p>
          </div>
          <button onClick={()=>{setForm(EMPTY);setFormErr({});setModal(true);}} style={{padding:'10px 18px',background:'linear-gradient(135deg,#1a6fe8,#22c55e)',border:'none',borderRadius:11,color:'#fff',fontWeight:700,fontSize:13,cursor:'pointer',fontFamily:'inherit',display:'flex',alignItems:'center',gap:7}}>
            <i className="fa-solid fa-shuffle"/> Yangi o'tkazma
          </button>
        </div>

        {/* Filter */}
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(160px,1fr))',gap:8,marginBottom:16}}>
          {[['dateFrom','Dan'],['dateTo','Gacha']].map(([k,ph])=>(
              <div key={k} style={{position:'relative'}}>
                <i className="fa-solid fa-calendar" style={{position:'absolute',left:10,top:'50%',transform:'translateY(-50%)',fontSize:11,color:'#1e3a5f',pointerEvents:'none'}}/>
                <input type="date" value={filter[k]} onChange={e=>setFilter(f=>({...f,[k]:e.target.value}))} placeholder={ph}
                       style={{width:'100%',background:'var(--border-subtle)',border:'1px solid var(--border)',borderRadius:8,padding:'8px 10px 8px 30px',fontFamily:"'Sora',sans-serif",fontSize:12,color:'#94a3b8',outline:'none',boxSizing:'border-box'}}/>
              </div>
          ))}
        </div>

        {error&&<ErrBox msg={error} onRetry={load}/>}
        {loading?<Loader/>:items.length===0?(
            <div style={{textAlign:'center',padding:'70px 24px',color:'#1e3a5f'}}>
              <i className="fa-solid fa-shuffle" style={{fontSize:38,marginBottom:14,display:'block'}}/>
              <div style={{fontSize:15,fontWeight:700,color:'#334155',marginBottom:6}}>O'tkazmalar yo'q</div>
              <div style={{fontSize:12,marginBottom:20}}>Hisoblar orasida pul o'tkazish uchun tugmani bosing</div>
            </div>
        ):(
            <>
              <div style={{background:'var(--bg-sidebar)',border:'1px solid rgba(255,255,255,0.05)',borderRadius:14,overflow:'hidden'}}>
                <div style={{overflowX:'auto'}}>
                  <table style={{width:'100%',borderCollapse:'collapse',minWidth:520}}>
                    <thead><tr style={{borderBottom:'1px solid rgba(255,255,255,0.05)'}}>
                      {['Sana','Qayerdan','Qayerga','Summa','Maqsad'].map(h=>(
                          <th key={h} style={{textAlign:'left',fontSize:9,fontWeight:700,color:'#1e3a5f',textTransform:'uppercase',letterSpacing:'0.7px',padding:'11px 14px',whiteSpace:'nowrap'}}>{h}</th>
                      ))}
                    </tr></thead>
                    <tbody>
                    {items.map(t=>(
                        <tr key={t.id} style={{borderBottom:'1px solid rgba(255,255,255,0.03)',transition:'background 0.13s'}}
                            onMouseEnter={e=>e.currentTarget.style.background='rgba(255,255,255,0.02)'}
                            onMouseLeave={e=>e.currentTarget.style.background='transparent'}>
                          <td style={{padding:'10px 14px',fontSize:11,color:'#475569',fontFamily:'monospace',whiteSpace:'nowrap'}}>{formatTransferDate(t)}</td>
                          <td style={{padding:'10px 14px'}}><span style={{fontSize:12,color:'#f87171',fontWeight:600}}>{t.fromAccountName || '—'}</span><span style={{fontSize:10,color:'#1e3a5f',marginLeft:4}}>{t.fromCurrency}</span></td>
                          <td style={{padding:'10px 14px'}}><span style={{fontSize:12,color:'#4ade80',fontWeight:600}}>{maskDesc(transferToDisplay(t))}</span><span style={{fontSize:10,color:'#1e3a5f',marginLeft:4}}>{t.toCurrency || ''}</span></td>
                          <td style={{padding:'10px 14px',whiteSpace:'nowrap'}}>
                            <span style={{fontSize:13,fontWeight:800,fontFamily:'monospace',color:'#60a5fa'}}>{fmt(t.fromAmount)}</span>
                            {t.fromCurrency!==t.toCurrency&&<span style={{fontSize:10,color:'#1e3a5f',marginLeft:4}}>→ {fmt(t.toAmount)} {t.toCurrency}</span>}
                          </td>
                          <td style={{padding:'10px 14px'}}><span style={{fontSize:11,color:'#475569',background:'rgba(255,255,255,0.04)',padding:'2px 8px',borderRadius:5}}>{t.purposeNameUz||t.purpose||'—'}</span></td>
                        </tr>
                    ))}
                    </tbody>
                  </table>
                </div>
              </div>
              {totalPg>1&&<div style={{display:'flex',justifyContent:'center',gap:8,marginTop:12}}>
                <PgBtn disabled={pg===0} onClick={()=>setPg(p=>p-1)}><i className="fa-solid fa-chevron-left"/></PgBtn>
                <span style={{fontSize:12,color:'#1e3a5f',fontFamily:'monospace'}}>{pg+1}/{totalPg}</span>
                <PgBtn disabled={pg>=totalPg-1} onClick={()=>setPg(p=>p+1)}><i className="fa-solid fa-chevron-right"/></PgBtn>
              </div>}
            </>
        )}

        {modal&&(
            <Modal title="Yangi o'tkazma" onClose={()=>setModal(false)} width={460}>
              <form onSubmit={handleSave}>
                <FG label="Qayerdan *" err={formErr.fromAccountId}>
                  <FS icon="fa-arrow-right-from-bracket" value={form.fromAccountId} onChange={e=>setForm(f=>({...f,fromAccountId:e.target.value,fromType:e.target.selectedOptions[0]?.dataset?.type||'account',toAccountId:''}))}>
                    <option value="">— Hisobni tanlang —</option>
                    {accounts.length>0&&<optgroup label="── Hisoblar ──">
                      {accounts.map(a=><option key={'acc-'+a.id} value={a.id} data-type="account">{a.name} — {fmt(a.balance)} {a.currency}</option>)}
                    </optgroup>}
                    {cards.length>0&&<optgroup label="── Bank kartalar ──">
                      {cards.map(c=><option key={'card-'+c.id} value={'card-'+c.id} data-type="card">{c.name} ({String(c.cardNumber||'').slice(-4)}) — {fmt(c.balance)} {c.currency}</option>)}
                    </optgroup>}
                  </FS>
                </FG>
                {/* Qabul qiluvchi: hisob yoki karta raqami */}
                <div style={{marginBottom:14}}>
                  <label style={{display:'block',fontSize:10,fontWeight:700,color:'var(--text-dim)',marginBottom:6,textTransform:'uppercase',letterSpacing:'0.5px'}}>Qayerga *</label>
                  <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:0,marginBottom:8,borderRadius:9,overflow:'hidden',border:'1px solid var(--border)'}}>
                    <button type="button" onClick={()=>{setToType('account');setForm(f=>({...f,toAccountId:'',toCardNumber:''}));}}
                            style={{padding:'8px 4px',fontSize:11,fontWeight:700,border:'none',cursor:'pointer',fontFamily:'inherit',
                              background:toType==='account'?'linear-gradient(135deg,#1a6fe8,#22c55e)':'rgba(255,255,255,0.03)',
                              color:toType==='account'?'#fff':'#64748b',transition:'all 0.15s'}}>
                      <i className="fa-solid fa-building-columns" style={{marginRight:5}}/>O'z hisobiga
                    </button>
                    <button type="button" onClick={()=>{setToType('card');setForm(f=>({...f,toAccountId:'',toCardNumber:''}));}}
                            style={{padding:'8px 4px',fontSize:11,fontWeight:700,border:'none',cursor:'pointer',fontFamily:'inherit',
                              background:toType==='card'?'linear-gradient(135deg,#8b5cf6,#ec4899)':'rgba(255,255,255,0.03)',
                              color:toType==='card'?'#fff':'#64748b',transition:'all 0.15s'}}>
                      <i className="fa-solid fa-credit-card" style={{marginRight:5}}/>Karta raqamiga
                    </button>
                  </div>
                  {toType==='account' ? (
                      /* Yaxshilangan select */
                      <div style={{position:'relative'}}>
                        <i className="fa-solid fa-arrow-right-to-bracket" style={{position:'absolute',left:12,top:'50%',transform:'translateY(-50%)',fontSize:12,color:'var(--text-dim)',pointerEvents:'none',zIndex:1}}/>
                        <select value={form.toAccountId} onChange={e=>setForm(f=>({...f,toAccountId:e.target.value}))}
                                style={{width:'100%',background:'var(--bg-card, #0d1625)',border:`1px solid ${formErr.toAccountId?'#f87171':'rgba(255,255,255,0.09)'}`,borderRadius:10,padding:'12px 36px 12px 38px',fontFamily:"'Sora',sans-serif",fontSize:13,color:'var(--text-primary)',outline:'none',appearance:'none',cursor:'pointer',boxSizing:'border-box'}}>
                          <option value="">— Hisobni tanlang —</option>
                          {toAccounts.map(a=>(
                              <option key={a.id} value={a.id}>{a.name} · {a.currency} · {fmt(a.balance)}</option>
                          ))}
                        </select>
                        <i className="fa-solid fa-chevron-down" style={{position:'absolute',right:12,top:'50%',transform:'translateY(-50%)',fontSize:10,color:'var(--text-dim)',pointerEvents:'none'}}/>
                      </div>
                  ) : (
                      <div>
                        <FI icon="fa-credit-card" placeholder="1234 5678 9012 3456" value={form.toCardNumber||''}
                            onChange={e=>handleCardNumberInput(e.target.value)} maxLength={19}/>
                        {/* Karta lookup natijasi */}
                        {cardLookupLoading && (
                            <div style={{marginTop:6,fontSize:11,color:'#60a5fa',display:'flex',alignItems:'center',gap:5}}>
                              <i className="fa-solid fa-spinner fa-spin"/>Karta tekshirilmoqda...
                            </div>
                        )}
                        {cardLookup && !cardLookup.error && cardLookup.cardholderName && !cardLookupLoading && (
                            <div style={{marginTop:8,padding:'10px 12px',background:'rgba(34,197,94,0.07)',border:'1px solid rgba(34,197,94,0.2)',borderRadius:9,display:'flex',alignItems:'center',gap:10}}>
                              <i className="fa-solid fa-circle-check" style={{color:'#4ade80',fontSize:14,flexShrink:0}}/>
                              <div>
                                <div style={{fontSize:12,fontWeight:700,color:'var(--text-primary)'}}>{cardLookup.cardholderName}</div>
                                <div style={{fontSize:10,color:'var(--text-dim)',marginTop:1}}>{cardLookup.cardType} karta · Tizimda ro'yxatdan o'tgan</div>
                              </div>
                            </div>
                        )}
                        {/* Karta topilmadi — bazada yo'q (cardholderName null) yoki xato */}
                        {cardLookup && (!cardLookup.cardholderName || cardLookup.error) && !cardLookupLoading && (
                            <div style={{marginTop:8,padding:'10px 12px',background:'rgba(239,68,68,0.07)',border:'1px solid rgba(239,68,68,0.2)',borderRadius:9,display:'flex',alignItems:'center',gap:10}}>
                              <i className="fa-solid fa-circle-xmark" style={{color:'#f87171',fontSize:14,flexShrink:0}}/>
                              <div>
                                <div style={{fontSize:12,fontWeight:700,color:'#f87171'}}>Karta tizimda topilmadi</div>
                                <div style={{fontSize:10,color:'var(--text-dim)',marginTop:1}}>Faqat tizimda ro'yxatdan o'tgan kartaga o'tkazma mumkin</div>
                              </div>
                            </div>
                        )}
                      </div>
                  )}
                  {(formErr.toAccountId||formErr.toCardNumber) && <div style={{fontSize:11,color:'#f87171',marginTop:4}}>{formErr.toAccountId||formErr.toCardNumber}</div>}
                </div>

                {isDiffCur&&(
                    <div style={{padding:'9px 12px',background:'rgba(245,158,11,0.08)',border:'1px solid rgba(245,158,11,0.2)',borderRadius:8,fontSize:12,color:'#fbbf24',marginBottom:12,display:'flex',gap:7}}>
                      <i className="fa-solid fa-arrow-right-arrow-left" style={{flexShrink:0,marginTop:1}}/>
                      <span>Turli valyutalar: <b>{fromAcc?.currency}</b> → <b>{toAcc?.currency}</b>. Valyuta konvertatsiyasi avtomatik qo'llaniladi.</span>
                    </div>
                )}

                <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
                  <FG label={`Summa * (${fromAcc?.currency||''})`} err={formErr.amount}>
                    <FI icon="fa-sack-dollar" type="number" min="0.01" step="0.01" placeholder="0.00" value={form.amount} onChange={e=>setForm(f=>({...f,amount:e.target.value}))}/>
                  </FG>

                </div>

                <FG label="Maqsad *" err={formErr.purpose}>
                  <FS icon="fa-bullseye" value={form.purpose} onChange={e=>setForm(f=>({...f,purpose:e.target.value}))}>
                    <option value="">{purposes.length===0?'Yuklanmoqda...':'— Maqsadni tanlang —'}</option>
                    {purposes.map(p=><option key={p.code||p.id||p.name} value={p.code||p.name}>{p.nameUz||p.name||p.code}</option>)}
                  </FS>
                </FG>
                <FG label="Izoh (ixtiyoriy)">
                  <FI icon="fa-pen-to-square" placeholder="Qo'shimcha ma'lumot..." value={form.description} onChange={e=>setForm(f=>({...f,description:e.target.value}))}/>
                </FG>
                <div style={{display:'flex',gap:10,marginTop:4}}>
                  <button type="button" onClick={()=>setModal(false)} style={cancelBtnStyle}>Bekor</button>
                  <button type="submit" disabled={saving} style={saveBtnStyle(saving)}>{saving?'O\'tkazilmoqda...':'O\'tkazish'}</button>
                </div>
              </form>
            </Modal>
        )}
      </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   DEBTS — Qarzlar va Haqdorliklar

   GET    /api/debts?type=LENT|BORROWED&status=OPEN|CLOSED
   GET    /api/debts/summary → DebtSummaryResponse
   POST   /api/debts   { type, personName, personPhone?, amount, currency, description?, date, dueDate? }
   PUT    /api/debts/{id}
   PATCH  /api/debts/{id}/close  → status = CLOSED

   DebtType: LENT (men berdim) | BORROWED (men oldim)
   DebtStatus: OPEN | CLOSED
   ═══════════════════════════════════════════════════════════ */
export function Debts() {
  const [items,   setItems]   = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState(null);
  const [modal,   setModal]   = useState(null);
  const [closeId, setCloseId] = useState(null);
  const [saving,  setSaving]  = useState(false);
  const [toast,   setToast]   = useState(null);
  const [filterType,  setFilterType]  = useState('');
  const [filterStatus,setFilterStatus]= useState('OPEN');

  const CURRENCIES = ['UZS','USD','EUR','RUB'];
  const EMPTY = { type:'LENT', personName:'', personPhone:'', amount:'', currency:'UZS', description:'', date:today(), dueDate:'' };
  const [form, setForm] = useState(EMPTY);
  const [formErr, setFormErr] = useState({});

  const showToast=(msg,ok=true)=>{setToast({msg,ok});setTimeout(()=>setToast(null),3200);};

  const load=useCallback(async()=>{
    setLoading(true);setError(null);
    try{
      const p={};
      if(filterType)p.type=filterType;
      if(filterStatus)p.status=filterStatus;
      const [list,sum]=await Promise.all([debtApi.getAll(p),debtApi.getSummary()]);
      setItems(Array.isArray(list)?list:list?.content||[]);
      setSummary(sum);
    }catch(e){setError(e.message);}
    finally{setLoading(false);}
  },[filterType,filterStatus]);

  useEffect(()=>{load();},[load]);

  function validate(){
    const e={};
    if(!form.personName.trim())e.personName="Ism kiritilishi shart";
    if(!form.amount||Number(form.amount)<=0)e.amount="To'g'ri summa kiriting";
    if(!form.date)e.date="Sana kiritilishi shart";
    return e;
  }

  async function handleSave(e){
    e.preventDefault();
    const errs=validate();
    if(Object.keys(errs).length){setFormErr(errs);return;}
    setSaving(true);
    try{
      const body={
        type:form.type, personName:form.personName.trim(),
        personPhone:form.personPhone.trim()||undefined,
        amount:Number(form.amount), currency:form.currency,
        description:form.description.trim()||undefined,
        date:form.date, dueDate:form.dueDate||undefined,
      };
      if(modal.mode==='create'){await debtApi.create(body);showToast('Qarz qo\'shildi');}
      else{await debtApi.update(modal.data.id,body);showToast('Yangilandi');}
      setModal(null);load();
    }catch(err){showToast(err.message,false);}
    finally{setSaving(false);}
  }

  async function handleClose(){
    setSaving(true);
    try{
      await debtApi.close(closeId);
      showToast('Qarz yopildi');setCloseId(null);load();
    }catch(err){showToast(err.message,false);}
    finally{setSaving(false);}
  }

  const openCreate=()=>{setForm(EMPTY);setFormErr({});setModal({mode:'create'});};
  const openEdit=(d)=>{
    setForm({type:d.type,personName:d.personName,personPhone:d.personPhone||'',amount:String(d.amount),currency:d.currency,description:d.description||'',date:d.date,dueDate:d.dueDate||''});
    setFormErr({});setModal({mode:'edit',data:d});
  };

  return (
      <div style={{padding:'clamp(16px,4vw,32px)',maxWidth:1000,margin:'0 auto'}}>
        <style>{`@keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}`}</style>
        {toast&&<Toast {...toast}/>}

        <div style={{display:'flex',alignItems:'flex-start',justifyContent:'space-between',marginBottom:24,gap:12,flexWrap:'wrap'}}>
          <div>
            <h1 style={{fontSize:'clamp(20px,3vw,26px)',fontWeight:800,margin:0}}>Qarzlar va Haqdorliklar</h1>
            <p style={{fontSize:12,color:'#1e3a5f',marginTop:4,fontFamily:'monospace'}}>
              {summary&&`${summary.openCount} ta ochiq • ${summary.overdueCount} ta muddati o'tgan`}
            </p>
          </div>
          <button onClick={openCreate} style={{padding:'10px 18px',background:'linear-gradient(135deg,#1a6fe8,#22c55e)',border:'none',borderRadius:11,color:'#fff',fontWeight:700,fontSize:13,cursor:'pointer',fontFamily:'inherit',display:'flex',alignItems:'center',gap:7}}>
            <i className="fa-solid fa-plus"/> Qarz qo'shish
          </button>
        </div>

        {/* Summary */}
        {summary&&(
            <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(170px,1fr))',gap:10,marginBottom:20}}>
              {[
                ...(summary.totalLent?Object.entries(summary.totalLent).map(([cur,amt])=>['Berdim',amt,cur,'#4ade80','rgba(34,197,94,0.08)']):[[' Berdim',0,'UZS','#4ade80','rgba(34,197,94,0.08)']]),
                ...(summary.totalBorrowed?Object.entries(summary.totalBorrowed).map(([cur,amt])=>['Oldim',amt,cur,'#f87171','rgba(239,68,68,0.08)']):[[' Oldim',0,'UZS','#f87171','rgba(239,68,68,0.08)']]),
              ].map(([l,v,c,col,bg],i)=>(
                  <div key={i} style={{background:bg,border:`1px solid ${col}20`,borderRadius:12,padding:'14px 16px'}}>
                    <div style={{fontSize:10,color:'#1e3a5f',marginBottom:6,fontFamily:'monospace'}}>{l} • {c}</div>
                    <div style={{fontSize:20,fontWeight:800,fontFamily:'monospace',color:col}}>{fmt(v)}</div>
                  </div>
              ))}
            </div>
        )}

        {/* Filters */}
        <div style={{display:'flex',gap:8,marginBottom:16,flexWrap:'wrap'}}>
          {[['','Barchasi'],['LENT','Berdim'],['BORROWED','Oldim']].map(([v,l])=>(
              <button key={v} onClick={()=>setFilterType(v)} style={{padding:'6px 13px',borderRadius:8,border:`1px solid ${filterType===v?'rgba(26,111,232,0.4)':'rgba(255,255,255,0.06)'}`,background:filterType===v?'rgba(26,111,232,0.12)':'transparent',color:filterType===v?'#60a5fa':'#334155',fontSize:12,fontWeight:700,cursor:'pointer',fontFamily:'inherit'}}>{l}</button>
          ))}
          <div style={{marginLeft:'auto',display:'flex',gap:6}}>
            {[['OPEN','Ochiq'],['CLOSED','Yopiq'],['','Barchasi']].map(([v,l])=>(
                <button key={v} onClick={()=>setFilterStatus(v)} style={{padding:'6px 11px',borderRadius:8,border:`1px solid ${filterStatus===v?'rgba(34,197,94,0.35)':'rgba(255,255,255,0.06)'}`,background:filterStatus===v?'rgba(34,197,94,0.1)':'transparent',color:filterStatus===v?'#4ade80':'#334155',fontSize:11,fontWeight:700,cursor:'pointer',fontFamily:'inherit'}}>{l}</button>
            ))}
          </div>
        </div>

        {error&&<ErrBox msg={error} onRetry={load}/>}
        {loading?<Loader/>:items.length===0?(
            <div style={{textAlign:'center',padding:'70px 24px',color:'#1e3a5f'}}>
              <i className="fa-solid fa-building-columns" style={{fontSize:38,marginBottom:14,display:'block'}}/>
              <div style={{fontSize:15,fontWeight:700,color:'#334155',marginBottom:6}}>Qarzlar yo'q</div>
            </div>
        ):(
            <div style={{display:'grid',gap:10}}>
              {items.map(d=>(
                  <div key={d.id} style={{background:'var(--bg-sidebar)',border:`1px solid ${d.overdue?'rgba(239,68,68,0.2)':'rgba(255,255,255,0.05)'}`,borderRadius:14,padding:'16px 18px',display:'flex',alignItems:'center',gap:14,flexWrap:'wrap',transition:'background 0.13s'}}
                       onMouseEnter={e=>e.currentTarget.style.background='rgba(255,255,255,0.02)'}
                       onMouseLeave={e=>e.currentTarget.style.background='#07101f'}>
                    <div style={{width:42,height:42,borderRadius:11,background:d.type==='LENT'?'rgba(34,197,94,0.12)':'rgba(239,68,68,0.12)',border:`1px solid ${d.type==='LENT'?'rgba(34,197,94,0.2)':'rgba(239,68,68,0.2)'}`,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
                      <i className={`fa-solid ${d.type==='LENT'?'fa-hand-holding-dollar':'fa-hand-holding-heart'}`} style={{color:d.type==='LENT'?'#4ade80':'#f87171',fontSize:16}}/>
                    </div>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}}>
                        <span style={{fontSize:14,fontWeight:700,color:'#e2e8f0'}}>{d.personName}</span>
                        <span style={{fontSize:10,padding:'2px 8px',borderRadius:5,background:d.status==='OPEN'?'rgba(34,197,94,0.1)':'rgba(100,116,139,0.12)',color:d.status==='OPEN'?'#4ade80':'#64748b',fontFamily:'monospace',fontWeight:700}}>{d.status==='OPEN'?'Ochiq':'Yopiq'}</span>
                        {d.overdue&&<span style={{fontSize:10,padding:'2px 8px',borderRadius:5,background:'rgba(239,68,68,0.12)',color:'#f87171',fontWeight:700}}>Muddati o'tgan</span>}
                      </div>
                      {d.personPhone&&<div style={{fontSize:11,color:'#1e3a5f',marginTop:2}}>{d.personPhone}</div>}
                      {d.description&&<div style={{fontSize:12,color:'#475569',marginTop:2}}>{d.description}</div>}
                      <div style={{fontSize:11,color:'#1e3a5f',marginTop:3,fontFamily:'monospace'}}>
                        {d.date}{d.dueDate&&` • Muddat: ${d.dueDate}`}
                      </div>
                    </div>
                    <div style={{textAlign:'right',flexShrink:0}}>
                      <div style={{fontSize:18,fontWeight:800,fontFamily:'monospace',color:d.type==='LENT'?'#4ade80':'#f87171'}}>
                        {d.type==='LENT'?'+':'-'}{fmt(d.amount)} {d.currency}
                      </div>
                      <div style={{display:'flex',gap:5,marginTop:8,justifyContent:'flex-end'}}>
                        {d.status==='OPEN'&&<button onClick={()=>setCloseId(d.id)} style={{padding:'5px 11px',background:'rgba(34,197,94,0.1)',border:'1px solid rgba(34,197,94,0.25)',borderRadius:7,color:'#4ade80',fontSize:11,fontWeight:700,cursor:'pointer',fontFamily:'inherit'}}>Yopish</button>}
                        <IBtn icon="fa-pen" color="#60a5fa" onClick={()=>openEdit(d)}/>
                      </div>
                    </div>
                  </div>
              ))}
            </div>
        )}

        {modal&&(
            <Modal title={modal.mode==='create'?'Qarz qo\'shish':'Qarzni tahrirlash'} onClose={()=>setModal(null)}>
              <form onSubmit={handleSave}>
                <div style={{display:'flex',gap:6,marginBottom:16}}>
                  {[['LENT','Berdim (haqdorlik)','#4ade80'],['BORROWED','Oldim (qarz)','#f87171']].map(([t,l,c])=>(
                      <button key={t} type="button" onClick={()=>setForm(f=>({...f,type:t}))}
                              style={{flex:1,padding:'9px',borderRadius:9,border:`1px solid ${form.type===t?c:'rgba(255,255,255,0.06)'}`,background:form.type===t?`${c}15`:'transparent',color:form.type===t?c:'#334155',fontWeight:700,fontSize:12,cursor:'pointer',fontFamily:'inherit'}}>{l}</button>
                  ))}
                </div>
                <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
                  <FG label="Shaxs ismi *" err={formErr.personName}><FI icon="fa-user" placeholder="Ism Familiya" value={form.personName} onChange={e=>setForm(f=>({...f,personName:e.target.value}))}/></FG>
                  <FG label="Telefon"><FI icon="fa-phone" type="tel" placeholder="+998..." value={form.personPhone} onChange={e=>setForm(f=>({...f,personPhone:e.target.value}))}/></FG>
                </div>
                <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
                  <FG label="Summa *" err={formErr.amount}><FI icon="fa-sack-dollar" type="number" min="0.01" step="0.01" placeholder="0.00" value={form.amount} onChange={e=>setForm(f=>({...f,amount:e.target.value}))}/></FG>
                  <FG label="Valyuta"><FS icon="fa-coins" value={form.currency} onChange={e=>setForm(f=>({...f,currency:e.target.value}))}>{CURRENCIES.map(c=><option key={c}>{c}</option>)}</FS></FG>
                </div>
                <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
                  <FG label="Sana *" err={formErr.date}><FI icon="fa-calendar" type="date" max={today()} value={form.date} onChange={e=>setForm(f=>({...f,date:e.target.value}))}/></FG>
                  <FG label="Qaytarish muddati"><FI icon="fa-calendar-check" type="date" value={form.dueDate} onChange={e=>setForm(f=>({...f,dueDate:e.target.value}))}/></FG>
                </div>
                <FG label="Izoh"><FI icon="fa-pen-to-square" placeholder="Qo'shimcha ma'lumot..." value={form.description} onChange={e=>setForm(f=>({...f,description:e.target.value}))}/></FG>
                <div style={{display:'flex',gap:10}}><button type="button" onClick={()=>setModal(null)} style={cancelBtnStyle}>Bekor</button><button type="submit" disabled={saving} style={saveBtnStyle(saving)}>{saving?'Saqlanmoqda...':'Saqlash'}</button></div>
              </form>
            </Modal>
        )}

        {closeId&&<ConfirmModal icon="fa-circle-check" color="#4ade80" title="Qarzni yopishni tasdiqlang" desc="Qarz holati CLOSED ga o'tadi. Bu amal qaytarib bo'lmaydi." onCancel={()=>setCloseId(null)} onConfirm={handleClose} saving={saving} confirmLabel="Yopish"/>}
      </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   BUDGETS — Byudjet va Rejalashtirish

   GET    /api/budgets          → List<BudgetResponse>
   GET    /api/budgets/status   → List<BudgetStatusResponse>
     BudgetStatusResponse: { budgetId, categoryId, categoryName, budgetAmount,
       spentAmount, remainingAmount, spentPercent, exceeded, warning }
   POST   /api/budgets  { categoryId, amount, period(MONTHLY|YEARLY), year?, month? }
   PUT    /api/budgets/{id}
   DELETE /api/budgets/{id}
   ═══════════════════════════════════════════════════════════ */
export function Budgets() {
  const [statuses, setStatuses] = useState([]);
  const [cats,     setCats]     = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState(null);
  const [modal,    setModal]    = useState(null);
  const [delId,    setDelId]    = useState(null);
  const [saving,   setSaving]   = useState(false);
  const [toast,    setToast]    = useState(null);

  const now  = new Date();
  const EMPTY = { categoryId:'', amount:'', period:'MONTHLY', year:String(now.getFullYear()), month:String(now.getMonth()+1) };
  const [form, setForm] = useState(EMPTY);
  const [formErr, setFormErr] = useState({});

  const showToast=(msg,ok=true)=>{setToast({msg,ok});setTimeout(()=>setToast(null),3200);};

  const load=useCallback(async()=>{
    setLoading(true);setError(null);
    try{
      const [st,c]=await Promise.all([budgetApi.getStatus(),categoryApi.getAll('EXPENSE')]);
      setStatuses(Array.isArray(st)?st:[]);
      setCats(Array.isArray(c)?c:[]);
    }catch(e){setError(e.message);}
    finally{setLoading(false);}
  },[]);

  useEffect(()=>{load();},[load]);

  function validate(){
    const e={};
    if(!form.categoryId)e.categoryId="Kategoriyani tanlang";
    if(!form.amount||Number(form.amount)<=0)e.amount="Summani kiriting";
    if(form.period==='MONTHLY'&&(!form.year||!form.month))e.month="Yil va oy kiriting";
    return e;
  }

  async function handleSave(ev){
    ev.preventDefault();
    const errs=validate();
    if(Object.keys(errs).length){setFormErr(errs);return;}
    setSaving(true);
    try{
      const body = {
        categoryId: Number(form.categoryId),
        amount:     Number(form.amount),
        period:     form.period,
        year:       Number(form.year) || now.getFullYear(),
        month:      form.period === 'MONTHLY' ? Number(form.month) : undefined,
      };
      if (body.month === undefined && body.period === 'MONTHLY') body.month = now.getMonth() + 1;
      if(modal.mode==='create'){await budgetApi.create(body);showToast('Byudjet yaratildi');}
      else{await budgetApi.update(modal.data.id,body);showToast('Yangilandi');}
      setModal(null);load();
    }catch(err){showToast(err.message,false);}
    finally{setSaving(false);}
  }

  async function handleDelete(){
    setSaving(true);
    try{await budgetApi.delete(delId);showToast("O'chirildi");setDelId(null);load();}
    catch(err){showToast(err.message,false);}
    finally{setSaving(false);}
  }

  const openCreate=()=>{setForm(EMPTY);setFormErr({});setModal({mode:'create'});};
  const openEdit=(s)=>{
    setForm({categoryId:String(s.categoryId),amount:String(s.budgetAmount),period:'MONTHLY',year:String(now.getFullYear()),month:String(now.getMonth()+1)});
    setFormErr({});setModal({mode:'edit',data:s});
  };

  const totalBudget=statuses.reduce((s,b)=>s+Number(b.budgetAmount),0);
  const totalSpent =statuses.reduce((s,b)=>s+Number(b.spentAmount),0);
  const overallPct = totalBudget>0?Math.min((totalSpent/totalBudget)*100,100):0;

  const MONTHS_UZ=['Yanvar','Fevral','Mart','Aprel','May','Iyun','Iyul','Avgust','Sentabr','Oktabr','Noyabr','Dekabr'];

  return (
      <div style={{padding:'clamp(16px,4vw,32px)',maxWidth:1000,margin:'0 auto'}}>
        <style>{`@keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}`}</style>
        {toast&&<Toast {...toast}/>}

        <div style={{display:'flex',alignItems:'flex-start',justifyContent:'space-between',marginBottom:24,gap:12,flexWrap:'wrap'}}>
          <div>
            <h1 style={{fontSize:'clamp(20px,3vw,26px)',fontWeight:800,margin:0}}>Byudjet</h1>
            <p style={{fontSize:12,color:'#1e3a5f',marginTop:4,fontFamily:'monospace'}}>
              {now.getFullYear()} yil {MONTHS_UZ[now.getMonth()]} • Joriy oy
            </p>
          </div>
          <button onClick={openCreate} style={{padding:'10px 18px',background:'linear-gradient(135deg,#1a6fe8,#22c55e)',border:'none',borderRadius:11,color:'#fff',fontWeight:700,fontSize:13,cursor:'pointer',fontFamily:'inherit',display:'flex',alignItems:'center',gap:7}}>
            <i className="fa-solid fa-plus"/> Byudjet qo'shish
          </button>
        </div>

        {/* Overall progress */}
        {statuses.length>0&&(
            <div style={{background:'linear-gradient(135deg,rgba(26,111,232,0.1),rgba(34,197,94,0.06))',border:'1px solid rgba(26,111,232,0.18)',borderRadius:16,padding:'18px 20px',marginBottom:20}}>
              <div style={{display:'flex',justifyContent:'space-between',marginBottom:10,flexWrap:'wrap',gap:8}}>
                <div>
                  <div style={{fontSize:11,color:'#1e3a5f',marginBottom:3,fontFamily:'monospace'}}>Umumiy byudjet holati</div>
                  <div style={{fontSize:20,fontWeight:800,fontFamily:'monospace',color:'#60a5fa'}}>{fmt(totalSpent)} <span style={{fontSize:13,color:'#1e3a5f'}}>/ {fmt(totalBudget)}</span></div>
                </div>
                <div style={{fontSize:24,fontWeight:800,fontFamily:'monospace',color:overallPct>=100?'#f87171':overallPct>=80?'#fbbf24':'#4ade80'}}>{Math.round(overallPct)}%</div>
              </div>
              <div style={{height:8,background:'rgba(255,255,255,0.06)',borderRadius:4,overflow:'hidden'}}>
                <div style={{height:'100%',borderRadius:4,width:`${overallPct}%`,background:overallPct>=100?'#f87171':overallPct>=80?'linear-gradient(90deg,#f59e0b,#f87171)':'linear-gradient(90deg,#1a6fe8,#22c55e)',transition:'width 0.6s ease'}}/>
              </div>
            </div>
        )}

        {error&&<ErrBox msg={error} onRetry={load}/>}
        {loading?<Loader/>:statuses.length===0?(
            <div style={{textAlign:'center',padding:'70px 24px',color:'#1e3a5f'}}>
              <i className="fa-solid fa-chart-line" style={{fontSize:38,marginBottom:14,display:'block'}}/>
              <div style={{fontSize:15,fontWeight:700,color:'#334155',marginBottom:6}}>Byudjetlar yo'q</div>
              <div style={{fontSize:12,marginBottom:20}}>Xarajat kategoriyalari uchun limit belgilang</div>
            </div>
        ):(
            <div style={{display:'grid',gap:10}}>
              {statuses.map(b=>{
                const pct=Math.min(b.spentPercent,100);
                const barColor=b.exceeded?'#f87171':b.warning?'#fbbf24':'#22c55e';
                return (
                    <div key={b.budgetId} style={{background:'var(--bg-sidebar)',border:`1px solid ${b.exceeded?'rgba(239,68,68,0.2)':b.warning?'rgba(245,158,11,0.15)':'rgba(255,255,255,0.05)'}`,borderRadius:14,padding:'16px 18px'}}>
                      <div style={{display:'flex',alignItems:'flex-start',justifyContent:'space-between',marginBottom:12,gap:10}}>
                        <div style={{flex:1}}>
                          <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:4}}>
                            <span style={{fontSize:14,fontWeight:700,color:'#e2e8f0'}}>{b.categoryName}</span>
                            {b.exceeded&&<span style={{fontSize:10,padding:'2px 7px',borderRadius:5,background:'rgba(239,68,68,0.12)',color:'#f87171',fontWeight:700}}>Limit oshdi</span>}
                            {b.warning&&!b.exceeded&&<span style={{fontSize:10,padding:'2px 7px',borderRadius:5,background:'rgba(245,158,11,0.1)',color:'#fbbf24',fontWeight:700}}>80% ishlatildi</span>}
                          </div>
                          <div style={{fontSize:11,color:'#1e3a5f',fontFamily:'monospace'}}>
                            {fmt(b.spentAmount)} / {fmt(b.budgetAmount)} • qoldi: {fmt(b.remainingAmount)}
                          </div>
                        </div>
                        <div style={{display:'flex',alignItems:'center',gap:6,flexShrink:0}}>
                          <span style={{fontSize:18,fontWeight:800,fontFamily:'monospace',color:barColor}}>{b.spentPercent}%</span>
                          <IBtn icon="fa-pen" color="#60a5fa" onClick={()=>openEdit(b)}/>
                          <IBtn icon="fa-trash" color="#f87171" onClick={()=>setDelId(b.budgetId)}/>
                        </div>
                      </div>
                      <div style={{height:6,background:'rgba(255,255,255,0.06)',borderRadius:3,overflow:'hidden'}}>
                        <div style={{height:'100%',borderRadius:3,width:`${pct}%`,background:barColor,transition:'width 0.5s ease'}}/>
                      </div>
                    </div>
                );
              })}
            </div>
        )}

        {modal&&(
            <Modal title={modal.mode==='create'?'Byudjet qo\'shish':'Byudjetni tahrirlash'} onClose={()=>setModal(null)}>
              <form onSubmit={handleSave}>
                <FG label="Kategoriya *" err={formErr.categoryId}>
                  <FS icon="fa-tag" value={form.categoryId} onChange={e=>setForm(f=>({...f,categoryId:e.target.value}))}>
                    <option value="">— Kategoriyani tanlang —</option>
                    {cats.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
                  </FS>
                </FG>
                <FG label="Limit summa *" err={formErr.amount}><FI icon="fa-sack-dollar" type="number" min="0.01" step="0.01" placeholder="Maksimal xarajat summasi" value={form.amount} onChange={e=>setForm(f=>({...f,amount:e.target.value}))}/></FG>
                <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
                  <FG label="Yil" err={formErr.month}><FI icon="fa-calendar" type="number" min="2020" max="2100" value={form.year} onChange={e=>setForm(f=>({...f,year:e.target.value}))}/></FG>
                  <FG label="Oy">
                    <FS icon="fa-calendar-days" value={form.month} onChange={e=>setForm(f=>({...f,month:e.target.value}))}>
                      {MONTHS_UZ.map((m,i)=><option key={i+1} value={i+1}>{m}</option>)}
                    </FS>
                  </FG>
                </div>
                <div style={{display:'flex',gap:10}}><button type="button" onClick={()=>setModal(null)} style={cancelBtnStyle}>Bekor</button><button type="submit" disabled={saving} style={saveBtnStyle(saving)}>{saving?'Saqlanmoqda...':'Saqlash'}</button></div>
              </form>
            </Modal>
        )}
        {delId&&<ConfirmModal icon="fa-trash" color="#f87171" title="O'chirishni tasdiqlang" desc="Byudjet o'chiriladi." onCancel={()=>setDelId(null)} onConfirm={handleDelete} saving={saving} confirmLabel="O'chirish"/>}
      </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   STATISTICS — Ko'rish va Tahlil

   GET /api/stats/summary?dateFrom=&dateTo=&currency=
   GET /api/stats/by-category?type=EXPENSE&dateFrom=&dateTo=
   GET /api/stats/timeline?period=MONTHLY|WEEKLY|DAILY&dateFrom=&dateTo=
   GET /api/stats/calendar?dateFrom=&dateTo=
   GET /api/stats/top-categories?dateFrom=&dateTo=&limit=5
   ═══════════════════════════════════════════════════════════ */
export function Statistics() {
  const now=new Date();
  const [period, setPeriod]=useState('month');
  const [view,   setView  ]=useState('overview'); // overview|category|timeline|calendar
  const [txType, setTxType]=useState('EXPENSE');

  const dateRanges={
    week:  [new Date(now-7*86400000).toISOString().slice(0,10), today()],
    month: [monthStart(),                                         monthEnd()],
    year:  [`${now.getFullYear()}-01-01`,                        `${now.getFullYear()}-12-31`],
  };
  const [dateFrom,dateTo]=dateRanges[period]||dateRanges.month;

  const [summary,   setSummary  ]=useState(null);
  const [catStats,  setCatStats ]=useState([]);
  const [timeline,  setTimeline ]=useState([]);
  const [calendar,  setCalendar ]=useState([]);
  const [forecast,  setForecast ]=useState(null);
  const [topCats,   setTopCats  ]=useState([]);
  const [loading,   setLoading  ]=useState(true);
  const [error,     setError    ]=useState(null);

  const timelinePeriod = period==='year'?'MONTHLY':period==='month'?'WEEKLY':'DAILY';

  const load=useCallback(async()=>{
    setLoading(true);setError(null);
    try{
      const results=await Promise.allSettled([
        statsApi.getSummary({dateFrom,dateTo}),
        statsApi.getByCategory({type:txType,dateFrom,dateTo}),
        statsApi.getTimeline({period:timelinePeriod,dateFrom,dateTo}),
        statsApi.getTopCategories({dateFrom,dateTo,limit:8}),
        statsApi.getCalendar({dateFrom,dateTo}),
        aiApi.getForecast(),
      ]);
      const val=(r)=>r.status==='fulfilled'?r.value:null;
      const [sum,cats,tl,top,cal,fc]=results.map(val);
      setSummary(sum);
      setCatStats(Array.isArray(cats)?cats:[]);
      setTimeline(Array.isArray(tl)?tl:[]);
      setTopCats(Array.isArray(top)?top:(Array.isArray(cats)?cats:[]));
      setCalendar(Array.isArray(cal)?cal:[]);
      setForecast(fc||null);
    }catch(e){setError(e.message);}
    finally{setLoading(false);}
  },[dateFrom,dateTo,txType,timelinePeriod]);

  useEffect(()=>{load();},[load]);

  const PERIOD_LABELS={week:'Haftalik',month:'Oylik',year:'Yillik'};

  return (
      <div style={{padding:'clamp(16px,4vw,32px)',maxWidth:1100,margin:'0 auto'}}>
        <style>{`@keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}`}</style>

        {/* Header controls */}
        <div style={{display:'flex',alignItems:'flex-start',justifyContent:'space-between',marginBottom:20,gap:12,flexWrap:'wrap'}}>
          <div>
            <h1 style={{fontSize:'clamp(20px,3vw,26px)',fontWeight:800,margin:0}}>Statistika va Tahlil</h1>
            <p style={{fontSize:12,color:'#1e3a5f',marginTop:4,fontFamily:'monospace'}}>{dateFrom} — {dateTo}</p>
          </div>
          <div style={{display:'flex',gap:6,flexWrap:'wrap'}}>
            {Object.entries(PERIOD_LABELS).map(([p,l])=>(
                <button key={p} onClick={()=>setPeriod(p)} style={{padding:'7px 13px',borderRadius:8,border:`1px solid ${period===p?'rgba(26,111,232,0.4)':'rgba(255,255,255,0.06)'}`,background:period===p?'rgba(26,111,232,0.12)':'transparent',color:period===p?'#60a5fa':'#334155',fontSize:12,fontWeight:700,cursor:'pointer',fontFamily:'inherit'}}>{l}</button>
            ))}
          </div>
        </div>

        {error&&<ErrBox msg={error} onRetry={load}/>}
        {loading?<Loader/>:(
            <>
              {/* Summary cards */}
              {summary&&(
                  <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(160px,1fr))',gap:10,marginBottom:20}}>
                    {[
                      ['fa-arrow-trend-up',  'Daromad', summary.totalIncome,  '#4ade80','rgba(34,197,94,0.08)'],
                      ['fa-arrow-trend-down','Xarajat', summary.totalExpense, '#f87171','rgba(239,68,68,0.08)'],
                      ['fa-scale-balanced',  'Sof balans',summary.netBalance,Number(summary.netBalance)>=0?'#60a5fa':'#fb923c','rgba(26,111,232,0.08)'],
                    ].map(([ic,lb,val,col,bg])=>(
                        <div key={lb} style={{background:bg,border:`1px solid ${col}22`,borderRadius:13,padding:'14px 16px'}}>
                          <div style={{fontSize:10,color:'#1e3a5f',marginBottom:6,display:'flex',alignItems:'center',gap:6}}>
                            <i className={`fa-solid ${ic}`} style={{color:col,fontSize:11}}/>{lb}
                          </div>
                          <div style={{fontSize:20,fontWeight:800,fontFamily:'monospace',color:col}}>{fmt(val)}</div>
                          <div style={{fontSize:9,color:'#1e3a5f',marginTop:2,fontFamily:'monospace'}}>{summary.currency||'UZS'}</div>
                        </div>
                    ))}
                  </div>
              )}

              {/* View tabs */}
              <div style={{display:'flex',gap:6,marginBottom:16,flexWrap:'wrap'}}>
                {[['overview','Umumiy'],['category','Kategoriya'],['timeline','Grafik'],['calendar','Kalendar']].map(([v,l])=>(
                    <button key={v} onClick={()=>setView(v)} style={{padding:'6px 13px',borderRadius:8,border:`1px solid ${view===v?'rgba(26,111,232,0.4)':'rgba(255,255,255,0.06)'}`,background:view===v?'rgba(26,111,232,0.12)':'transparent',color:view===v?'#60a5fa':'#334155',fontSize:12,fontWeight:700,cursor:'pointer',fontFamily:'inherit'}}>{l}</button>
                ))}
                {(view==='category'||view==='timeline')&&(
                    <div style={{marginLeft:'auto',display:'flex',gap:6}}>
                      {[['EXPENSE','Xarajat','#f87171'],['INCOME','Daromad','#4ade80']].map(([t,l,c])=>(
                          <button key={t} onClick={()=>setTxType(t)} style={{padding:'6px 11px',borderRadius:8,border:`1px solid ${txType===t?`${c}50`:'rgba(255,255,255,0.06)'}`,background:txType===t?`${c}15`:'transparent',color:txType===t?c:'#334155',fontSize:11,fontWeight:700,cursor:'pointer',fontFamily:'inherit'}}>{l}</button>
                      ))}
                    </div>
                )}
              </div>

              {/* Overview: top categories */}
              {view==='overview'&&topCats.length===0&&!loading&&(
                  <div style={{textAlign:'center',padding:'60px 20px',color:'#1e3a5f'}}>
                    <i className="fa-solid fa-chart-bar" style={{fontSize:40,marginBottom:14,display:'block',opacity:0.2}}/>
                    <div style={{fontSize:14,fontWeight:700,color:'#334155'}}>Ma'lumot yo'q</div>
                    <div style={{fontSize:12,marginTop:6}}>Ushbu davr uchun tranzaksiyalar topilmadi</div>
                  </div>
              )}
              {view==='overview'&&topCats.length>0&&(
                  <div style={{background:'var(--bg-sidebar)',border:'1px solid rgba(255,255,255,0.05)',borderRadius:14,padding:'18px 20px'}}>
                    <div style={{fontSize:13,fontWeight:700,color:'#94a3b8',marginBottom:16}}>Top kategoriyalar (xarajat)</div>
                    {topCats.slice(0,8).map((c,i)=>{
                      const pct=Math.min(c.percentage,100);
                      return(
                          <div key={c.categoryId||i} style={{marginBottom:12}}>
                            <div style={{display:'flex',justifyContent:'space-between',marginBottom:5,fontSize:12}}>
                              <span style={{color:'#e2e8f0',fontWeight:600}}>{c.categoryName}</span>
                              <span style={{color:'#f87171',fontFamily:'monospace',fontWeight:700}}>{fmt(c.amount)} <span style={{color:'#1e3a5f',fontSize:10}}>({Math.round(pct)}%)</span></span>
                            </div>
                            <div style={{height:5,background:'rgba(255,255,255,0.05)',borderRadius:3,overflow:'hidden'}}>
                              <div style={{height:'100%',borderRadius:3,width:`${pct}%`,background:`hsl(${220+i*18},70%,55%)`,transition:'width 0.5s ease'}}/>
                            </div>
                          </div>
                      );
                    })}
                  </div>
              )}

              {/* Category breakdown */}
              {view==='category'&&catStats.length===0&&!loading&&(
                  <div style={{textAlign:'center',padding:'60px 20px',color:'#1e3a5f'}}>
                    <i className="fa-solid fa-chart-pie" style={{fontSize:40,marginBottom:14,display:'block',opacity:0.2}}/>
                    <div style={{fontSize:14,fontWeight:700,color:'#334155'}}>Kategoriya ma'lumoti yo'q</div>
                    <div style={{fontSize:12,marginTop:6}}>Ushbu davr uchun {txType==='EXPENSE'?'xarajat':'daromad'} topilmadi</div>
                  </div>
              )}
              {view==='category'&&catStats.length>0&&(
                  <div style={{background:'var(--bg-sidebar)',border:'1px solid rgba(255,255,255,0.05)',borderRadius:14,overflow:'hidden'}}>
                    <table style={{width:'100%',borderCollapse:'collapse'}}>
                      <thead><tr style={{borderBottom:'1px solid rgba(255,255,255,0.05)'}}>
                        {['Kategoriya','Tranzaksiyalar','Summa','Ulushi'].map(h=>(
                            <th key={h} style={{textAlign:'left',fontSize:9,fontWeight:700,color:'#1e3a5f',textTransform:'uppercase',letterSpacing:'0.7px',padding:'11px 16px'}}>{h}</th>
                        ))}
                      </tr></thead>
                      <tbody>
                      {catStats.map((c,i)=>{
                        const col=`hsl(${220+i*20},70%,60%)`;
                        return(
                            <tr key={c.categoryId||i} style={{borderBottom:'1px solid rgba(255,255,255,0.03)'}}
                                onMouseEnter={e=>e.currentTarget.style.background='rgba(255,255,255,0.02)'}
                                onMouseLeave={e=>e.currentTarget.style.background='transparent'}>
                              <td style={{padding:'10px 16px'}}>
                                <div style={{display:'flex',alignItems:'center',gap:10}}>
                                  <div style={{width:4,height:28,borderRadius:2,background:col,flexShrink:0}}/>
                                  <span style={{fontSize:13,fontWeight:600,color:'#e2e8f0'}}>{c.categoryName}</span>
                                </div>
                              </td>
                              <td style={{padding:'10px 16px',fontSize:12,color:'#475569',fontFamily:'monospace'}}>{c.transactionCount} ta</td>
                              <td style={{padding:'10px 16px',fontSize:13,fontWeight:800,fontFamily:'monospace',color:txType==='INCOME'?'#4ade80':'#f87171'}}>{fmt(c.amount)}</td>
                              <td style={{padding:'10px 16px'}}>
                                <div style={{display:'flex',alignItems:'center',gap:8}}>
                                  <div style={{flex:1,height:4,background:'rgba(255,255,255,0.06)',borderRadius:2,maxWidth:80}}>
                                    <div style={{height:'100%',borderRadius:2,width:`${Math.min(c.percentage,100)}%`,background:col}}/>
                                  </div>
                                  <span style={{fontSize:11,color:'#475569',fontFamily:'monospace',minWidth:36}}>{Math.round(c.percentage)}%</span>
                                </div>
                              </td>
                            </tr>
                        );
                      })}
                      </tbody>
                    </table>
                  </div>
              )}

              {/* Timeline chart */}
              {view==='timeline'&&timeline.length===0&&!loading&&(
                  <div style={{textAlign:'center',padding:'60px 20px',color:'#1e3a5f'}}>
                    <i className="fa-solid fa-chart-line" style={{fontSize:40,marginBottom:14,display:'block',opacity:0.2}}/>
                    <div style={{fontSize:14,fontWeight:700,color:'#334155'}}>Grafik ma'lumoti yo'q</div>
                    <div style={{fontSize:12,marginTop:6}}>Ushbu davr uchun ma'lumot topilmadi</div>
                  </div>
              )}
              {view==='timeline'&&timeline.length>0&&(
                  <div style={{background:'var(--bg-sidebar)',border:'1px solid rgba(255,255,255,0.05)',borderRadius:14,padding:'18px 20px'}}>
                    <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:20}}>
                      <div style={{fontSize:13,fontWeight:700,color:'#94a3b8'}}>{txType==='INCOME'?'Daromad':'Xarajat'} dinamikasi</div>
                      <div style={{fontSize:11,color:'#475569',fontFamily:'monospace'}}>{timeline.length} ta davr</div>
                    </div>
                    {(()=>{
                      const CHART_H=180;
                      const vals=timeline.map(t=>txType==='INCOME'?Number(t.income||0):Number(t.expense||0));
                      const maxVal=Math.max(...vals,1);
                      const col=txType==='INCOME'?'#22c55e':'#ef4444';
                      const colBg=txType==='INCOME'?'rgba(34,197,94,0.15)':'rgba(239,68,68,0.15)';
                      return(
                          <div style={{overflowX:'auto'}}>
                            <div style={{minWidth:Math.max(360,timeline.length*52),paddingBottom:8}}>
                              {/* Y axis labels */}
                              <div style={{display:'flex',alignItems:'flex-end',gap:6,height:CHART_H,position:'relative'}}>
                                {/* Grid lines */}
                                {[0,25,50,75,100].map(p=>(
                                    <div key={p} style={{position:'absolute',left:0,right:0,bottom:`${p}%`,borderTop:'1px dashed rgba(255,255,255,0.05)',pointerEvents:'none'}}/>
                                ))}
                                {timeline.map((t,i)=>{
                                  const val=vals[i];
                                  const barH=Math.max(Math.round((val/maxVal)*CHART_H),val>0?4:0);
                                  return(
                                      <div key={i} style={{flex:1,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'flex-end',height:'100%',gap:0,minWidth:40,position:'relative'}}>
                                        {/* Qiymat */}
                                        {val>0&&<div style={{fontSize:9,color:'#94a3b8',fontFamily:'monospace',textAlign:'center',marginBottom:4,whiteSpace:'nowrap',maxWidth:48,overflow:'hidden',textOverflow:'ellipsis'}}>{fmt(val)}</div>}
                                        {/* Bar */}
                                        <div style={{width:'65%',height:barH,background:col,borderRadius:'4px 4px 0 0',transition:'height 0.4s ease',boxShadow:`0 -2px 8px ${col}40`,minHeight:val>0?4:0}}/>
                                      </div>
                                  );
                                })}
                              </div>
                              {/* X labels */}
                              <div style={{display:'flex',gap:6,marginTop:8}}>
                                {timeline.map((t,i)=>(
                                    <div key={i} style={{flex:1,minWidth:40,textAlign:'center',fontSize:9,color:'#475569',fontFamily:'monospace',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>
                                      {t.label||''}
                                    </div>
                                ))}
                              </div>
                            </div>
                          </div>
                      );
                    })()}
                  </div>
              )}

              {/* Calendar view */}
              {view==='calendar'&&<CalendarView days={calendar} loading={loading}/>}

              {/* AI Bashorat Widget — har tab da ko'rinadi */}
              {forecast&&(
                  <div style={{marginTop:16,background:'var(--bg-sidebar)',border:'1px solid rgba(26,111,232,0.15)',borderRadius:14,padding:'16px 20px'}}>
                    <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:12}}>
                      <div style={{width:30,height:30,borderRadius:8,background:'rgba(26,111,232,0.1)',display:'flex',alignItems:'center',justifyContent:'center'}}>
                        <i className="fa-solid fa-chart-line" style={{color:'#60a5fa',fontSize:13}}/>
                      </div>
                      <div>
                        <div style={{fontSize:12,fontWeight:700,color:'var(--text-primary)'}}>🔮 Keyingi oy bashorati</div>
                        <div style={{fontSize:10,color:'var(--text-dim)'}}>Ishonch darajasi: {forecast.confidence}%</div>
                      </div>
                      <div style={{marginLeft:'auto',textAlign:'right'}}>
                        <div style={{fontSize:18,fontWeight:800,fontFamily:'monospace',color:forecast.trend==='up'?'#f87171':forecast.trend==='down'?'#4ade80':'#60a5fa'}}>
                          {fmt(forecast.predicted)}
                        </div>
                        <div style={{fontSize:10,color:'var(--text-dim)'}}>{forecast.trend==='up' ? '📈 O\'sish' : forecast.trend==='down' ? '📉 Kamayish' : '➡️ Barqaror'}</div>
                      </div>
                    </div>
                    {forecast.advice&&forecast.advice.length>0&&(
                        <div style={{borderTop:'1px solid rgba(255,255,255,0.05)',paddingTop:10,display:'flex',flexDirection:'column',gap:5}}>
                          {forecast.advice.map((tip,i)=>(
                              <div key={i} style={{display:'flex',gap:7,fontSize:11,color:'#94a3b8'}}>
                                <span style={{color:'#60a5fa',flexShrink:0}}>💡</span>
                                <span>{tip}</span>
                              </div>
                          ))}
                        </div>
                    )}
                  </div>
              )}
              {/* end forecast */}
            </>
        )}
      </div>
  );
}

function CalendarView({days=[],loading=false}){
  if(loading)return<Loader/>;
  if(days.length===0)return(
      <div style={{textAlign:'center',padding:'60px 20px',color:'#475569'}}>
        <i className="fa-solid fa-calendar-days" style={{fontSize:40,marginBottom:14,display:'block',opacity:0.25}}/>
        <div style={{fontSize:14,fontWeight:700,color:'#64748b'}}>Kalendar ma'lumoti yo'q</div>
        <div style={{fontSize:12,marginTop:6}}>Ushbu davr uchun tranzaksiyalar topilmadi</div>
      </div>
  );

  const CELL_H=48;
  const maxExp=Math.max(...days.map(d=>Number(d.expense||0)),1);
  const maxInc=Math.max(...days.map(d=>Number(d.income||0)),1);

  // Hafta kunlari sarlavhasi
  const DOW=['Du','Se','Ch','Pa','Ju','Sh','Ya'];

  return(
      <div style={{background:'var(--bg-sidebar)',border:'1px solid rgba(255,255,255,0.05)',borderRadius:14,padding:'18px 20px'}}>
        {/* Header */}
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:16}}>
          <div style={{fontSize:13,fontWeight:700,color:'#94a3b8'}}>Kunlik ko'rinish</div>
          <div style={{display:'flex',gap:14,fontSize:10,color:'#64748b'}}>
            <span style={{display:'flex',alignItems:'center',gap:4}}><span style={{width:10,height:10,borderRadius:2,background:'rgba(239,68,68,0.7)',display:'inline-block'}}/> Xarajat</span>
            <span style={{display:'flex',alignItems:'center',gap:4}}><span style={{width:10,height:10,borderRadius:2,background:'rgba(34,197,94,0.7)',display:'inline-block'}}/> Daromad</span>
          </div>
        </div>

        <div style={{overflowX:'auto'}}>
          {/* Kunlar grid — har kun: sana + 2 ta bar */}
          <div style={{display:'grid',gridTemplateColumns:`repeat(7,1fr)`,gap:4,minWidth:280}}>
            {/* Hafta sarlavhalari */}
            {DOW.map(d=>(
                <div key={d} style={{textAlign:'center',fontSize:9,fontWeight:700,color:'#475569',paddingBottom:6,fontFamily:'monospace'}}>{d}</div>
            ))}
          </div>
          <div style={{display:'grid',gridTemplateColumns:`repeat(7,1fr)`,gap:3,minWidth:280}}>
            {days.slice(0,35).map((d,i)=>{
              const exp=Number(d.expense||0);
              const inc=Number(d.income||0);
              const dayNum=String(d.date||d.label||'').slice(-2);
              const expH=exp>0?Math.max(Math.round((exp/maxExp)*CELL_H),4):0;
              const incH=inc>0?Math.max(Math.round((inc/maxInc)*CELL_H),4):0;
              const hasData=exp>0||inc>0;
              return(
                  <div key={i}
                       title={`${d.date||d.label||''}: Xarajat ${fmt(exp)}, Daromad ${fmt(inc)}`}
                       style={{
                         borderRadius:6,
                         background:hasData?'rgba(255,255,255,0.04)':'rgba(255,255,255,0.02)',
                         border:`1px solid ${hasData?'rgba(255,255,255,0.08)':'rgba(255,255,255,0.03)'}`,
                         padding:'4px 3px',
                         display:'flex',flexDirection:'column',alignItems:'center',
                         gap:2,minHeight:70,position:'relative',overflow:'hidden',
                       }}>
                    {/* Kun raqami */}
                    <div style={{fontSize:9,fontWeight:700,color:hasData?'#94a3b8':'#334155',fontFamily:'monospace',marginBottom:2}}>{dayNum}</div>
                    {/* Bar area */}
                    <div style={{flex:1,display:'flex',alignItems:'flex-end',gap:2,width:'100%',paddingBottom:2}}>
                      {/* Xarajat bar */}
                      <div style={{flex:1,display:'flex',alignItems:'flex-end',height:CELL_H}}>
                        {expH>0&&<div style={{width:'100%',height:expH,background:'rgba(239,68,68,0.7)',borderRadius:'2px 2px 0 0',transition:'height 0.3s'}}/>}
                      </div>
                      {/* Daromad bar */}
                      <div style={{flex:1,display:'flex',alignItems:'flex-end',height:CELL_H}}>
                        {incH>0&&<div style={{width:'100%',height:incH,background:'rgba(34,197,94,0.7)',borderRadius:'2px 2px 0 0',transition:'height 0.3s'}}/>}
                      </div>
                    </div>
                  </div>
              );
            })}
          </div>
          {days.length>35&&(
              <div style={{marginTop:8,fontSize:11,color:'#475569',textAlign:'right'}}>+{days.length-35} ta kun</div>
          )}
        </div>
      </div>
  );
}

/** Build invite link from token (for share/copy) */
function buildFamilyInviteLink(token) {
  if (!token) return '';
  const base = typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
  return `${base}?joinFamilyToken=${encodeURIComponent(token)}`;
}

/* ═══════════════════════════════════════════════════════════
   FAMILY — Oilaviy Moliya
   GET /family/me → { family, owner, members, createdAt }
   ═══════════════════════════════════════════════════════════ */
export function Family() {
  const { user } = useAuth();
  const [family, setFamily]=useState(null);
  const [stats,  setStats] =useState(null);
  const [txs,    setTxs]   =useState([]);
  const [txPage, setTxPage]=useState(0);
  const [totalTxPages, setTotalTxPages]=useState(1);
  const [loading,setLoading]=useState(true);
  const [error,  setError] =useState(null);
  const [modal,  setModal] =useState(null);
  const [joinModal,setJoinModal]=useState(false);
  const [joinToken,setJoinToken]=useState('');
  const [saving, setSaving]=useState(false);
  const [toast,  setToast] =useState(null);
  const [familyName,setFamilyName]=useState('');
  const [leaveConfirm,setLeaveConfirm]=useState(false);
  const [dissolveConfirm,setDissolveConfirm]=useState(false);
  const [editNameValue,setEditNameValue]=useState('');
  const [removeUserId,setRemoveUserId]=useState(null);

  const showToast=(msg,ok=true)=>{setToast({msg,ok});setTimeout(()=>setToast(null),3200);};

  const load=useCallback(async()=>{
    setLoading(true);setError(null);
    try{
      const f=await familyApi.get();
      const normalized = f?.family
          ? { ...f.family, owner: f.owner, members: f.members ?? f.family.members, createdAt: f.createdAt ?? f.family.createdAt }
          : f;
      if (normalized?.inviteToken && !normalized.inviteLink) {
        normalized.inviteLink = buildFamilyInviteLink(normalized.inviteToken);
      }
      setFamily(normalized || null);
      if(normalized){
        const[st,t]=await Promise.all([familyApi.getStats(),familyApi.getTransactions({page:0,size:10})]);
        setStats(st);
        setTxs(t?.content||[]);
        setTotalTxPages(t?.totalPages ?? 1);
        setTxPage(0);
      }
    }catch(e){
      if(e.status===404||e.message?.includes('topilmadi'))setFamily(null);
      else setError(e.message);
    }finally{setLoading(false);}
  },[]);

  useEffect(()=>{load();},[load]);

  const isOwner = family && user && family.members?.some(m => (m.role === 'OWNER' || m.role === 'owner') && (String(m.userId) === String(user.id) || String(m.id) === String(user.id)));
  const currentUserId = user?.id;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('token') || params.get('joinFamilyToken');
    if (token) {
      setJoinToken(token);
      setJoinModal(true);
      const clean = new URL(window.location.href);
      clean.searchParams.delete('token');
      clean.searchParams.delete('joinFamilyToken');
      window.history.replaceState({}, '', clean.pathname + (clean.search || ''));
    }
  }, []);

  async function handleCreate(e){
    e.preventDefault();
    if(!familyName.trim())return;
    setSaving(true);
    try{
      const res = await familyApi.create({ name: familyName.trim() });
      showToast('Oila yaratildi');
      setModal(null);
      if (res?.inviteToken && !res.inviteLink) res.inviteLink = buildFamilyInviteLink(res.inviteToken);
      setFamily(res);
      load();
    }
    catch(err){
      const msg = err.message||'';
      if(msg.includes('already')||msg.includes('a\'zo')||msg.includes('member')){
        showToast("Siz allaqachon bir oilaga a'zosiz. Avval undan chiqing.",false);
      } else {
        showToast(msg||'Xatolik',false);
      }
    }
    finally{setSaving(false);}
  }

  async function handleJoin(e){
    e.preventDefault();
    if(!joinToken.trim())return;
    setSaving(true);
    try{await familyApi.join(joinToken.trim());showToast("Oilaga qo'shildingiz");setJoinModal(false);load();}
    catch(err){
      const msg = err.message||'';
      if(msg.includes('already')||msg.includes('a\'zo')||msg.includes('member')){
        showToast("Siz allaqachon bir oilaga a'zosiz. Avval undan chiqing.",false);
      } else if(msg.includes('token')||msg.includes('invite')||msg.includes('taklif')){
        showToast("Noto'g'ri yoki muddati o'tgan taklif havola.",false);
      } else {
        showToast(msg||'Xatolik',false);
      }
    }
    finally{setSaving(false);}
  }

  async function handleGenerateInvite(){
    setSaving(true);
    try{
      const res = await familyApi.generateInvite();
      const newToken = res?.inviteToken ?? res;
      setFamily(prev => prev ? {
        ...prev,
        inviteToken: newToken,
        inviteLink: buildFamilyInviteLink(newToken),
      } : prev);
      showToast('Yangi havola yaratildi');
    }
    catch(err){showToast(err.message,false);}
    finally{setSaving(false);}
  }

  async function handleUpdateName(e){
    e.preventDefault();
    if(!editNameValue.trim())return;
    setSaving(true);
    try{
      await familyApi.update({ name: editNameValue.trim() });
      showToast('Oila nomi yangilandi');
      setModal(null);
      load();
    } catch(err){ showToast(err.message,false); }
    finally{setSaving(false);}
  }

  async function handleDissolve(){
    setSaving(true);
    try{
      await familyApi.dissolve();
      showToast('Oila o\'chirildi');
      setDissolveConfirm(false);
      load();
    } catch(err){ showToast(err.message,false); }
    finally{setSaving(false);}
  }

  async function handleRemoveMember(){
    if(!removeUserId)return;
    setSaving(true);
    try{
      await familyApi.removeMember(removeUserId);
      showToast('A\'zo olib tashlandi');
      setRemoveUserId(null);
      load();
    } catch(err){ showToast(err.message,false); }
    finally{setSaving(false);}
  }

  async function loadMoreTransactions(){
    const nextPage = txPage + 1;
    if (nextPage >= totalTxPages) return;
    try {
      const t = await familyApi.getTransactions({ page: nextPage, size: 10 });
      setTxs(prev => [...prev, ...(t?.content || [])]);
      setTxPage(nextPage);
    } catch {}
  }

  async function handleLeave(){
    setSaving(true);
    try{await familyApi.leave();showToast('Oiladan chiqdingiz');setLeaveConfirm(false);load();}
    catch(err){showToast(err.message,false);}
    finally{setSaving(false);}
  }

  return(
      <div style={{padding:'clamp(16px,4vw,32px)',maxWidth:900,margin:'0 auto'}}>
        <style>{`@keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}`}</style>
        {toast&&<Toast {...toast}/>}

        <div style={{display:'flex',alignItems:'flex-start',justifyContent:'space-between',marginBottom:24,gap:12,flexWrap:'wrap'}}>
          <div>
            <h1 style={{fontSize:'clamp(20px,3vw,26px)',fontWeight:800,margin:0}}>Oilaviy Moliya</h1>
            <p style={{fontSize:12,color:'#1e3a5f',marginTop:4}}>Oila a'zolari bilan birgalikda boshqarish</p>
          </div>
        </div>

        {error&&<ErrBox msg={error} onRetry={load}/>}
        {loading?<Loader/>:!family?(
            <div style={{textAlign:'center',padding:'70px 24px'}}>
              <i className="fa-solid fa-people-roof" style={{fontSize:42,marginBottom:16,display:'block',color:'#1e3a5f'}}/>
              <div style={{fontSize:17,fontWeight:800,color:'#334155',marginBottom:8}}>Siz hech qanday oilaga a'zo emassiz</div>
              <div style={{fontSize:13,color:'#1e3a5f',marginBottom:28}}>Yangi oila yaring yoki mavjud oilaga qo'shiling</div>
              <div style={{display:'flex',gap:12,justifyContent:'center',flexWrap:'wrap'}}>
                <button onClick={()=>setModal('create')} style={{padding:'11px 22px',background:'linear-gradient(135deg,#1a6fe8,#22c55e)',border:'none',borderRadius:11,color:'#fff',fontWeight:700,fontSize:13,cursor:'pointer',fontFamily:'inherit',display:'flex',alignItems:'center',gap:7}}>
                  <i className="fa-solid fa-plus"/> Oila yaratish
                </button>
                <button onClick={()=>setJoinModal(true)} style={{padding:'11px 22px',background:'rgba(255,255,255,0.04)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:11,color:'#94a3b8',fontWeight:700,fontSize:13,cursor:'pointer',fontFamily:'inherit',display:'flex',alignItems:'center',gap:7}}>
                  <i className="fa-solid fa-door-open"/> Oilaga qo'shilish
                </button>
              </div>
            </div>
        ):(
            <>
              {/* Family card */}
              <div style={{background:'linear-gradient(135deg,rgba(26,111,232,0.1),rgba(34,197,94,0.07))',border:'1px solid rgba(26,111,232,0.2)',borderRadius:18,padding:'20px 22px',marginBottom:18}}>
                <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:12}}>
                  <div style={{display:'flex',alignItems:'center',gap:13}}>
                    <div style={{width:48,height:48,borderRadius:13,background:'rgba(26,111,232,0.15)',border:'1px solid rgba(26,111,232,0.25)',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
                      <i className="fa-solid fa-people-roof" style={{color:'#60a5fa',fontSize:20}}/>
                    </div>
                    <div>
                      <div style={{fontSize:18,fontWeight:800,color:'var(--text-primary)'}}>{family.name}</div>
                      <div style={{fontSize:12,color:'#1e3a5f',marginTop:2}}>{family.memberCount} ta a'zo</div>
                    </div>
                  </div>
                  <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
                    {isOwner&&<button onClick={handleGenerateInvite} disabled={saving} style={{padding:'8px 14px',background:'rgba(26,111,232,0.12)',border:'1px solid rgba(26,111,232,0.25)',borderRadius:9,color:'#60a5fa',fontWeight:700,fontSize:12,cursor:'pointer',fontFamily:'inherit',display:'flex',alignItems:'center',gap:6}}>
                      <i className="fa-solid fa-link"/> Taklif havola
                    </button>}
                    {isOwner&&<button onClick={()=>{setEditNameValue(family.name||'');setModal('editName');}} style={{padding:'8px 14px',background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:9,color:'#94a3b8',fontWeight:700,fontSize:12,cursor:'pointer',fontFamily:'inherit',display:'flex',alignItems:'center',gap:6}}>
                      <i className="fa-solid fa-pen"/> Nomi
                    </button>}
                    {isOwner&&<button onClick={()=>setDissolveConfirm(true)} style={{padding:'8px 14px',background:'rgba(239,68,68,0.08)',border:'1px solid rgba(239,68,68,0.2)',borderRadius:9,color:'#f87171',fontWeight:700,fontSize:12,cursor:'pointer',fontFamily:'inherit',display:'flex',alignItems:'center',gap:6}}>
                      <i className="fa-solid fa-trash"/> Oilani o'chirish
                    </button>}
                    <button onClick={()=>setLeaveConfirm(true)} style={{padding:'8px 14px',background:'rgba(239,68,68,0.08)',border:'1px solid rgba(239,68,68,0.2)',borderRadius:9,color:'#f87171',fontWeight:700,fontSize:12,cursor:'pointer',fontFamily:'inherit',display:'flex',alignItems:'center',gap:6}}>
                      <i className="fa-solid fa-right-from-bracket"/> Chiqish
                    </button>
                  </div>
                </div>
                {(family.inviteLink || (family.inviteToken && buildFamilyInviteLink(family.inviteToken))) && (
                    <div style={{marginTop:14,padding:'10px 13px',background:'rgba(0,0,0,0.2)',borderRadius:9,border:'1px solid rgba(255,255,255,0.06)',display:'flex',alignItems:'center',gap:8}}>
                      <span style={{fontSize:11,color:'#475569',fontFamily:'monospace',flex:1,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{family.inviteLink || buildFamilyInviteLink(family.inviteToken)}</span>
                      <button onClick={()=>{const link=family.inviteLink||buildFamilyInviteLink(family.inviteToken);navigator.clipboard?.writeText(link);showToast('Nusxalandi');}}
                              style={{background:'rgba(26,111,232,0.12)',border:'1px solid rgba(26,111,232,0.2)',borderRadius:6,padding:'4px 10px',color:'#60a5fa',fontSize:11,cursor:'pointer',fontFamily:'inherit',fontWeight:700,flexShrink:0}}>Nusxa</button>
                    </div>
                )}
              </div>

              {/* Stats — totalBalance (BigDecimal), currency, totalExpenseThisMonth, totalIncomeThisMonth */}
              {stats&&(
                  <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))',gap:10,marginBottom:16}}>
                    {/* totalBalance endi BigDecimal + currency field — Map emas */}
                    <StatCard icon="fa-wallet" label={`Umumiy balans (${stats.currency||'UZS'})`}
                              val={fmt(
                                  // Eski format: Map { UZS: 1000 } → yangi: BigDecimal 1000
                                  typeof stats.totalBalance === 'object' && stats.totalBalance !== null && !Array.isArray(stats.totalBalance)
                                      ? Object.values(stats.totalBalance).reduce((a,b)=>Number(a)+Number(b),0)
                                      : stats.totalBalance
                              )}
                              color="#60a5fa"/>
                    <StatCard icon="fa-arrow-trend-down" label="Bu oy xarajat" val={fmt(stats.totalExpenseThisMonth)} color="#f87171"/>
                    <StatCard icon="fa-arrow-trend-up"  label="Bu oy daromad" val={fmt(stats.totalIncomeThisMonth)} color="#4ade80"/>
                  </div>
              )}

              {/* Members */}
              {family.members&&(
                  <div style={{background:'var(--bg-sidebar)',border:'1px solid rgba(255,255,255,0.05)',borderRadius:14,padding:'16px 18px',marginBottom:16}}>
                    <div style={{fontSize:13,fontWeight:700,color:'#94a3b8',marginBottom:12}}>A'zolar</div>
                    {family.members.map(m=>{
                      const mid = m.userId ?? m.id;
                      const memberIsOwner = (m.role==='OWNER'||m.role==='owner');
                      const isSelf = currentUserId != null && String(mid)===String(currentUserId);
                      const canRemove = isOwner && !memberIsOwner && !isSelf;
                      return (
                          <div key={mid} style={{display:'flex',alignItems:'center',gap:11,padding:'8px 0',borderBottom:'1px solid rgba(255,255,255,0.04)'}}>
                            <div style={{width:34,height:34,borderRadius:9,background:'linear-gradient(135deg,#1a6fe8,#22c55e)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:13,fontWeight:800,flexShrink:0}}>
                              {(m.fullName||'?')[0].toUpperCase()}
                            </div>
                            <div style={{flex:1}}>
                              <div style={{fontSize:13,fontWeight:600,color:'#e2e8f0'}}>{m.fullName}</div>
                              <div style={{fontSize:11,color:'#1e3a5f'}}>{m.email}</div>
                            </div>
                            <span style={{fontSize:10,padding:'2px 8px',borderRadius:5,background:memberIsOwner?'rgba(245,158,11,0.12)':'rgba(255,255,255,0.06)',color:memberIsOwner?'#fbbf24':'#64748b',fontWeight:700,fontFamily:'monospace'}}>{m.role}</span>
                            {canRemove&&<button type="button" onClick={()=>setRemoveUserId(mid)} disabled={saving} style={{padding:'4px 10px',background:'rgba(239,68,68,0.1)',border:'1px solid rgba(239,68,68,0.2)',borderRadius:6,color:'#f87171',fontSize:11,cursor:'pointer',fontFamily:'inherit',fontWeight:600}}>Olib tashlash</button>}
                          </div>
                      );
                    })}
                  </div>
              )}

              {/* Recent transactions */}
              {txs.length>0&&(
                  <div style={{background:'var(--bg-sidebar)',border:'1px solid rgba(255,255,255,0.05)',borderRadius:14,padding:'16px 18px'}}>
                    <div style={{fontSize:13,fontWeight:700,color:'#94a3b8',marginBottom:12}}>So'nggi tranzaksiyalar</div>
                    {txs.map((t,i)=>(
                        <div key={t.id||i} style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'8px 0',borderBottom:'1px solid rgba(255,255,255,0.03)',flexWrap:'wrap',gap:8}}>
                          <div>
                            <span style={{fontSize:13,color:'#e2e8f0',fontWeight:600}}>{t.memberName}</span>
                            <span style={{fontSize:11,color:'#1e3a5f',marginLeft:8}}>{maskDesc(t.categoryName||t.type)}</span>
                          </div>
                          <span style={{fontSize:13,fontWeight:800,fontFamily:'monospace',color:t.type==='INCOME'?'#4ade80':'#f87171'}}>
                    {t.type==='INCOME'?'+':'-'}{fmt(t.amount)} {t.currency}
                  </span>
                        </div>
                    ))}
                    {totalTxPages > 1 && txPage < totalTxPages - 1 && (
                        <button type="button" onClick={loadMoreTransactions} style={{marginTop:10,padding:'8px 14px',background:'rgba(255,255,255,0.04)',border:'1px solid var(--border)',borderRadius:8,color:'#94a3b8',fontSize:12,cursor:'pointer',fontFamily:'inherit',fontWeight:600}}>Ko'proq</button>
                    )}
                  </div>
              )}
            </>
        )}

        {/* Create family modal */}
        {modal==='create'&&(
            <Modal title="Oila yaratish" onClose={()=>setModal(null)}>
              <form onSubmit={handleCreate}>
                <FG label="Oila nomi *"><FI icon="fa-people-roof" placeholder="Masalan: Karimovlar oilasi" value={familyName} onChange={e=>setFamilyName(e.target.value)}/></FG>
                <div style={{display:'flex',gap:10}}><button type="button" onClick={()=>setModal(null)} style={cancelBtnStyle}>Bekor</button><button type="submit" disabled={saving} style={saveBtnStyle(saving)}>{saving?'Yaratilmoqda...':'Yaratish'}</button></div>
              </form>
            </Modal>
        )}

        {/* Join family modal */}
        {joinModal&&(
            <Modal title="Oilaga qo'shilish" onClose={()=>setJoinModal(false)}>
              <form onSubmit={handleJoin}>
                <FG label="Taklif token *"><FI icon="fa-link" placeholder="Invite token yoki havoladan token" value={joinToken} onChange={e=>setJoinToken(e.target.value)}/></FG>
                <div style={{display:'flex',gap:10}}><button type="button" onClick={()=>setJoinModal(false)} style={cancelBtnStyle}>Bekor</button><button type="submit" disabled={saving} style={saveBtnStyle(saving)}>{saving?'Qo\'shilmoqda...':'Qo\'shilish'}</button></div>
              </form>
            </Modal>
        )}

        {leaveConfirm&&<ConfirmModal icon="fa-right-from-bracket" color="#f87171" title="Oiladan chiqishni tasdiqlang" desc="Siz oiladan chiqasiz. Qaytib kirish uchun taklif kerak bo'ladi." onCancel={()=>setLeaveConfirm(false)} onConfirm={handleLeave} saving={saving} confirmLabel="Chiqish"/>}

        {modal==='editName'&&(
            <Modal title="Oila nomini o'zgartirish" onClose={()=>setModal(null)}>
              <form onSubmit={handleUpdateName}>
                <FG label="Oila nomi *"><FI icon="fa-people-roof" placeholder="Oila nomi" value={editNameValue} onChange={e=>setEditNameValue(e.target.value)}/></FG>
                <div style={{display:'flex',gap:10}}><button type="button" onClick={()=>setModal(null)} style={cancelBtnStyle}>Bekor</button><button type="submit" disabled={saving} style={saveBtnStyle(saving)}>{saving?'Saqlanmoqda...':'Saqlash'}</button></div>
              </form>
            </Modal>
        )}

        {dissolveConfirm&&<ConfirmModal icon="fa-trash" color="#f87171" title="Oilani o'chirishni tasdiqlang" desc="Oila butunlay o'chiriladi. Barcha a'zolar chiqariladi. Bu amalni qaytarib bo'lmaydi." onCancel={()=>setDissolveConfirm(false)} onConfirm={handleDissolve} saving={saving} confirmLabel="O'chirish"/>}

        {removeUserId&&<ConfirmModal icon="fa-user-minus" color="#f87171" title="A'zoni olib tashlash" desc="Bu a'zo oiladan chiqariladi." onCancel={()=>setRemoveUserId(null)} onConfirm={handleRemoveMember} saving={saving} confirmLabel="Olib tashlash"/>}
      </div>
  );
}

function StatCard({icon,label,val,color}){
  return(
      <div style={{background:`${color}08`,border:`1px solid ${color}18`,borderRadius:12,padding:'14px 16px'}}>
        <div style={{fontSize:10,color:'#1e3a5f',marginBottom:6,display:'flex',alignItems:'center',gap:5}}>
          <i className={`fa-solid ${icon}`} style={{color,fontSize:10}}/>{label}
        </div>
        <div style={{fontSize:18,fontWeight:800,fontFamily:'monospace',color}}>{val}</div>
      </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   PROFILE — Foydalanuvchi profili
   PUT    /api/users/me                        { fullName, phoneNumber, defaultCurrency }
   PATCH  /api/users/me/password               { currentPassword, newPassword }
   POST   /api/users/me/email/change           { newEmail }
   POST   /api/users/me/email/verify           { otp }
   POST   /api/users/me/phone/change           { newPhone }
   POST   /api/users/me/phone/verify           { otp }
   DELETE /api/users/me?password=...
   ═══════════════════════════════════════════════════════════ */
export function Profile(){
  const {user,updateUser,logout}=useAuth();
  const [tab,setTab]=useState('info'); // info | password | security | danger
  const [loading,setLoading]=useState(false);
  const [toast,setToast]=useState(null);
  const [form,setForm]=useState({fullName:user?.fullName||'',phoneNumber:user?.phoneNumber||'',defaultCurrency:user?.defaultCurrency||'UZS'});
  const [pwForm,setPwForm]=useState({currentPassword:'',newPassword:'',confirm:''});
  const [pwErr,setPwErr]=useState({});
  const showToast=(msg,ok=true)=>{setToast({msg,ok});setTimeout(()=>setToast(null),3200);};
  const CURRENCIES=['UZS','USD','EUR','RUB'];
  const initials=(user?.fullName||'U').split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase();

  async function handleSave(e){
    e.preventDefault();
    setLoading(true);
    try{
      const res=await userApi.updateMe({fullName:form.fullName.trim(),phoneNumber:form.phoneNumber.trim()||undefined,defaultCurrency:form.defaultCurrency});
      if(updateUser)updateUser({...user,...res,...form});
      showToast('Profil yangilandi');
    }catch(err){showToast(err.message,false);}
    finally{setLoading(false);}
  }

  async function handleChangePw(e){
    e.preventDefault();
    const errs={};
    if(!pwForm.currentPassword)errs.currentPassword='Joriy parolni kiriting';
    if(pwForm.newPassword.length<6)errs.newPassword='Kamida 6 ta belgi';
    if(pwForm.newPassword!==pwForm.confirm)errs.confirm='Parollar mos emas';
    if(Object.keys(errs).length){setPwErr(errs);return;}
    setLoading(true);
    try{
      await userApi.changePassword({currentPassword:pwForm.currentPassword,newPassword:pwForm.newPassword,confirmPassword:pwForm.confirm});
      showToast('Parol o\'zgartirildi');
      setPwForm({currentPassword:'',newPassword:'',confirm:''});setPwErr({});
    }catch(err){showToast(err.message,false);}
    finally{setLoading(false);}
  }

  return(
      <div style={{padding:'clamp(16px,4vw,32px)',maxWidth:560,margin:'0 auto'}}>
        <style>{`@keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}`}</style>
        {toast&&<Toast {...toast}/>}

        {/* User card */}
        <div style={{background:'linear-gradient(135deg,rgba(26,111,232,0.1),rgba(34,197,94,0.07))',border:'1px solid rgba(26,111,232,0.18)',borderRadius:18,padding:'22px 24px',marginBottom:22,display:'flex',alignItems:'center',gap:16}}>
          <div style={{width:56,height:56,borderRadius:15,background:'linear-gradient(135deg,#1a6fe8,#22c55e)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:20,fontWeight:800,color:'#fff',flexShrink:0}}>{initials}</div>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:18,fontWeight:800,color:'var(--text-primary)'}}>{user?.fullName}</div>
            <div style={{fontSize:12,color:'#1e3a5f',marginTop:2}}>{user?.email}</div>
            {user?.roles&&<div style={{marginTop:6,display:'flex',gap:5,flexWrap:'wrap'}}>
              {[...user.roles].map(r=><span key={r} style={{fontSize:9,padding:'2px 8px',borderRadius:5,background:'rgba(26,111,232,0.12)',color:'#60a5fa',fontWeight:700,fontFamily:'monospace'}}>{r}</span>)}
            </div>}
          </div>
        </div>

        {/* Tabs */}
        <div style={{display:'flex',gap:6,marginBottom:20,flexWrap:'wrap'}}>
          {[['info','Profil'],['verify','Tasdiqlash'],['password','Parol'],['security','Xavfsizlik'],['danger','Xavfli']].map(([t,l])=>(
              <button key={t} onClick={()=>setTab(t)} style={{flex:1,minWidth:60,padding:'9px 6px',borderRadius:9,border:`1px solid ${tab===t?(t==='danger'?'rgba(239,68,68,0.4)':t==='verify'?'rgba(34,197,94,0.4)':'rgba(26,111,232,0.4)'):'rgba(255,255,255,0.06)'}`,background:tab===t?(t==='danger'?'rgba(239,68,68,0.12)':t==='verify'?'rgba(34,197,94,0.12)':'rgba(26,111,232,0.12)'):'transparent',color:tab===t?(t==='danger'?'#f87171':t==='verify'?'#4ade80':'#60a5fa'):'#334155',fontWeight:700,fontSize:11,cursor:'pointer',fontFamily:'inherit'}}>{l}</button>
          ))}
        </div>

        {tab==='info'&&(
            <form onSubmit={handleSave} style={{background:'var(--bg-sidebar)',border:'1px solid rgba(255,255,255,0.06)',borderRadius:16,padding:'20px 22px'}}>
              <FG label="To'liq ism *"><FI icon="fa-user" value={form.fullName} onChange={e=>setForm(f=>({...f,fullName:e.target.value}))}/></FG>
              <FG label="Telefon"><FI icon="fa-phone" type="tel" placeholder="+998..." value={form.phoneNumber} onChange={e=>setForm(f=>({...f,phoneNumber:e.target.value}))}/></FG>
              <FG label="Asosiy valyuta">
                <FS icon="fa-coins" value={form.defaultCurrency} onChange={e=>setForm(f=>({...f,defaultCurrency:e.target.value}))}>
                  {CURRENCIES.map(c=><option key={c}>{c}</option>)}
                </FS>
              </FG>
              <div style={{display:'flex',gap:10}}>
                <button type="submit" disabled={loading} style={{...saveBtnStyle(loading),flex:'none',width:'100%'}}>
                  {loading?'Saqlanmoqda...':'Saqlash'}
                </button>
              </div>
            </form>
        )}

        {tab==='password'&&(
            <form onSubmit={handleChangePw} style={{background:'var(--bg-sidebar)',border:'1px solid rgba(255,255,255,0.06)',borderRadius:16,padding:'20px 22px'}}>
              <FG label="Joriy parol *" err={pwErr.currentPassword}><FI icon="fa-lock" type="password" placeholder="••••••••" value={pwForm.currentPassword} onChange={e=>setPwForm(f=>({...f,currentPassword:e.target.value}))}/></FG>
              <FG label="Yangi parol * (kamida 6 ta belgi)" err={pwErr.newPassword}><FI icon="fa-key" type="password" placeholder="Yangi parol" value={pwForm.newPassword} onChange={e=>setPwForm(f=>({...f,newPassword:e.target.value}))}/></FG>
              <FG label="Parolni tasdiqlang *" err={pwErr.confirm}><FI icon="fa-lock" type="password" placeholder="Qayta kiriting" value={pwForm.confirm} onChange={e=>setPwForm(f=>({...f,confirm:e.target.value}))}/></FG>
              <button type="submit" disabled={loading} style={{...saveBtnStyle(loading),flex:'none',width:'100%'}}>
                {loading?'O\'zgartirilmoqda...':'Parolni o\'zgartirish'}
              </button>
            </form>
        )}

        {tab==='verify'&&<VerifyTab user={user} updateUser={updateUser}/>}
        {tab==='security'&&<SecurityTab/>}
        {tab==='danger'&&<DangerTab user={user} logout={logout}/>}

        <div style={{marginTop:16}}>
          <button onClick={logout} style={{width:'100%',padding:'11px',background:'rgba(239,68,68,0.06)',border:'1px solid rgba(239,68,68,0.15)',borderRadius:11,color:'#f87171',fontWeight:700,fontSize:13,cursor:'pointer',fontFamily:'inherit',display:'flex',alignItems:'center',justifyContent:'center',gap:8}}>
            <i className="fa-solid fa-right-from-bracket"/> Tizimdan chiqish
          </button>
        </div>
      </div>
  );
}

/* ── VerifyTab: Email va telefon tasdiqlash ──────────────────────────── */
function VerifyTab({ user, updateUser }) {
  const [activeTab, setActiveTab] = useState('email'); // 'email' | 'phone'
  const [step, setStep] = useState(1); // 1=send OTP, 2=enter OTP
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);
  const showToast = (msg, ok=true) => { setToast({msg,ok}); setTimeout(()=>setToast(null),3200); };

  const emailVerified = user?.emailVerified;
  const phoneVerified = user?.phoneVerified;

  async function handleSendOtp() {
    setLoading(true);
    try {
      if (activeTab==='email') await authApi.sendEmailVerification();
      else await authApi.sendPhoneVerification();
      showToast("Tasdiqlash kodi yuborildi");
      setStep(2); setOtp('');
    } catch(e) { showToast(e.message, false); }
    finally { setLoading(false); }
  }

  async function handleVerify(e) {
    e.preventDefault();
    if (!otp.trim()) return;
    setLoading(true);
    try {
      if (activeTab==='email') await authApi.verifyEmail(otp.trim());
      else await authApi.verifyPhone(otp.trim());
      showToast(activeTab==='email' ? "Email tasdiqlandi!" : "Telefon tasdiqlandi!", true);
      if (updateUser) {
        updateUser(activeTab==='email' ? { ...user, emailVerified:true } : { ...user, phoneVerified:true });
      }
      setStep(1); setOtp('');
    } catch(e) { showToast(e.message, false); }
    finally { setLoading(false); }
  }

  const isCurrentVerified = activeTab==='email' ? emailVerified : phoneVerified;
  const hasContact = activeTab==='email' ? !!user?.email : !!user?.phoneNumber;

  return (
      <div style={{background:'var(--bg-sidebar)',border:'1px solid rgba(255,255,255,0.06)',borderRadius:16,padding:'20px 22px'}}>
        {toast && <Toast {...toast}/>}

        {/* Status kartlari */}
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10,marginBottom:20}}>
          {[
            { key:'email', label:'Email', value:user?.email||'—', verified:emailVerified, icon:'fa-envelope' },
            { key:'phone', label:'Telefon', value:user?.phoneNumber||'—', verified:phoneVerified, icon:'fa-phone' },
          ].map(item=>(
              <div key={item.key} onClick={()=>{setActiveTab(item.key);setStep(1);setOtp('');}}
                   style={{padding:'14px',borderRadius:12,border:`1.5px solid ${activeTab===item.key?(item.verified?'rgba(34,197,94,0.4)':'rgba(26,111,232,0.4)'):'rgba(255,255,255,0.06)'}`,background:activeTab===item.key?'rgba(26,111,232,0.06)':'transparent',cursor:'pointer',transition:'all 0.15s'}}>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:6}}>
                  <i className={`fa-solid ${item.icon}`} style={{fontSize:13,color:activeTab===item.key?'#60a5fa':'#334155'}}/>
                  <span style={{fontSize:9,fontWeight:700,padding:'2px 7px',borderRadius:4,background:item.verified?'rgba(34,197,94,0.12)':'rgba(245,158,11,0.12)',color:item.verified?'#4ade80':'#fbbf24',fontFamily:'monospace'}}>
                {item.verified?'✓ TASDIQLANGAN':'⚠ TASDIQLANMAGAN'}
              </span>
                </div>
                <div style={{fontSize:10,color:'var(--text-dim)',marginBottom:2}}>{item.label}</div>
                <div style={{fontSize:12,fontWeight:600,color:'var(--text-primary)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{item.value}</div>
              </div>
          ))}
        </div>

        {/* Tasdiqlash panel */}
        {isCurrentVerified ? (
            <div style={{textAlign:'center',padding:'20px',color:'#4ade80'}}>
              <i className="fa-solid fa-circle-check" style={{fontSize:32,marginBottom:10,display:'block'}}/>
              <div style={{fontSize:13,fontWeight:700}}>{activeTab==='email'?'Email':'Telefon'} allaqachon tasdiqlangan</div>
            </div>
        ) : !hasContact ? (
            <div style={{textAlign:'center',padding:'20px',color:'#fbbf24'}}>
              <i className="fa-solid fa-triangle-exclamation" style={{fontSize:28,marginBottom:10,display:'block'}}/>
              <div style={{fontSize:12,color:'var(--text-dim)'}}>
                {activeTab==='email'?'Email':'Telefon raqam'} profilga qo'shilmagan. Avval "Profil" bo'limidan qo'shing.
              </div>
            </div>
        ) : step===1 ? (
            <div style={{textAlign:'center'}}>
              <div style={{fontSize:12,color:'var(--text-dim)',marginBottom:14,lineHeight:1.6}}>
                <strong style={{color:'var(--text-primary)'}}>{activeTab==='email'?user?.email:user?.phoneNumber}</strong> ga
                tasdiqlash kodi yuboriladi
              </div>
              <button onClick={handleSendOtp} disabled={loading}
                      style={{width:'100%',padding:'12px',background:'linear-gradient(135deg,#1a6fe8,#22c55e)',border:'none',borderRadius:11,color:'#fff',fontWeight:700,fontSize:13,cursor:loading?'not-allowed':'pointer',fontFamily:'inherit',opacity:loading?0.7:1}}>
                {loading?'Yuborilmoqda...':'Tasdiqlash kodi yuborish'}
              </button>
            </div>
        ) : (
            <form onSubmit={handleVerify}>
              <div style={{fontSize:12,color:'var(--text-dim)',marginBottom:12,textAlign:'center'}}>
                <strong style={{color:'var(--text-primary)'}}>{activeTab==='email'?user?.email:user?.phoneNumber}</strong> ga
                yuborilgan 6 raqamli kodni kiriting
              </div>
              <FG label="Tasdiqlash kodi *">
                <FI icon="fa-shield-halved" placeholder="123456" value={otp}
                    onChange={e=>setOtp(e.target.value.replace(/\D/g,'').slice(0,6))}
                    maxLength={6} inputMode="numeric"/>
              </FG>
              <div style={{display:'flex',gap:8}}>
                <button type="button" onClick={()=>{setStep(1);setOtp('');}} disabled={loading}
                        style={{flex:1,padding:'11px',background:'rgba(255,255,255,0.04)',border:'1px solid rgba(255,255,255,0.07)',borderRadius:9,color:'#64748b',cursor:'pointer',fontFamily:'inherit',fontWeight:600,fontSize:13}}>
                  Orqaga
                </button>
                <button type="submit" disabled={loading||otp.length<6}
                        style={{flex:2,padding:'11px',background:'linear-gradient(135deg,#1a6fe8,#22c55e)',border:'none',borderRadius:9,color:'#fff',fontWeight:700,fontSize:13,cursor:(loading||otp.length<6)?'not-allowed':'pointer',fontFamily:'inherit',opacity:(loading||otp.length<6)?0.7:1}}>
                  {loading?'Tekshirilmoqda...':'Tasdiqlash'}
                </button>
              </div>
              <button type="button" onClick={handleSendOtp} disabled={loading}
                      style={{width:'100%',marginTop:8,padding:'8px',background:'transparent',border:'none',color:'#60a5fa',fontSize:11,cursor:'pointer',fontFamily:'inherit'}}>
                <i className="fa-solid fa-rotate" style={{marginRight:5}}/>Kodni qayta yuborish
              </button>
            </form>
        )}
      </div>
  );
}

function SecurityTab() {
  // api is imported at top of file
  const [emailPhoneTab, setEmailPhoneTab] = useState('email');
  const [step,setStep] = useState(1); // 1=enter new, 2=verify otp
  const [val,setVal] = useState('');
  const [otp,setOtp] = useState('');
  const [loading,setLoading] = useState(false);
  const [toast,setToast] = useState(null);
  const showToast=(msg,ok=true)=>{setToast({msg,ok});setTimeout(()=>setToast(null),3000);};

  async function handleSendOtp(e){
    e.preventDefault();
    if(!val.trim())return;
    setLoading(true);
    try{
      if(emailPhoneTab==='email') await userApi.requestEmailChange(val.trim());
      else await userApi.requestPhoneChange(val.trim());
      showToast("OTP kodi yuborildi");
      setStep(2);
    }catch(err){showToast(err.message,false);}
    finally{setLoading(false);}
  }

  async function handleVerify(e){
    e.preventDefault();
    if(!otp.trim())return;
    setLoading(true);
    try{
      if(emailPhoneTab==='email') await userApi.verifyEmailChange(otp.trim());
      else await userApi.verifyPhoneChange(otp.trim());
      showToast(emailPhoneTab==='email'?"Email o'zgartirildi":"Telefon o'zgartirildi");
      setStep(1); setVal(''); setOtp('');
    }catch(err){showToast(err.message,false);}
    finally{setLoading(false);}
  }

  return(
      <div style={{background:'var(--bg-sidebar)',border:'1px solid rgba(255,255,255,0.06)',borderRadius:16,padding:'20px 22px'}}>
        {toast&&<Toast {...toast}/>}
        <div style={{fontSize:13,fontWeight:700,color:'#94a3b8',marginBottom:16}}>Kontakt ma'lumotlarini o'zgartirish</div>
        <div style={{display:'flex',gap:6,marginBottom:18}}>
          {[['email','Email'],['phone','Telefon']].map(([t,l])=>(
              <button key={t} onClick={()=>{setEmailPhoneTab(t);setStep(1);setVal('');setOtp('');}}
                      style={{flex:1,padding:'8px',borderRadius:8,border:`1px solid ${emailPhoneTab===t?'rgba(26,111,232,0.4)':'rgba(255,255,255,0.06)'}`,background:emailPhoneTab===t?'rgba(26,111,232,0.12)':'transparent',color:emailPhoneTab===t?'#60a5fa':'#334155',fontWeight:700,fontSize:12,cursor:'pointer',fontFamily:'inherit'}}>{l}</button>
          ))}
        </div>
        {step===1&&(
            <form onSubmit={handleSendOtp}>
              <FG label={emailPhoneTab==='email'?'Yangi email *':'Yangi telefon *'}>
                <FI icon={emailPhoneTab==='email'?'fa-envelope':'fa-phone'}
                    type={emailPhoneTab==='email'?'email':'tel'}
                    placeholder={emailPhoneTab==='email'?'yangi@email.com':'+998901234567'}
                    value={val} onChange={e=>setVal(e.target.value)}/>
              </FG>
              <button type="submit" disabled={loading||!val.trim()} style={{width:'100%',padding:'11px',background:'linear-gradient(135deg,#1a6fe8,#22c55e)',border:'none',borderRadius:10,color:'#fff',fontWeight:700,fontSize:13,cursor:loading?'not-allowed':'pointer',fontFamily:'inherit',opacity:loading||!val.trim()?0.7:1}}>
                {loading?'Yuborilmoqda...':'OTP kodi yuborish'}
              </button>
            </form>
        )}
        {step===2&&(
            <form onSubmit={handleVerify}>
              <div style={{padding:'10px 13px',background:'rgba(34,197,94,0.07)',border:'1px solid rgba(34,197,94,0.2)',borderRadius:9,fontSize:12,color:'#86efac',marginBottom:14}}>
                <i className="fa-solid fa-envelope" style={{marginRight:6}}/>
                OTP kodi <b>{val}</b> ga yuborildi
              </div>
              <FG label="OTP kodi *">
                <FI icon="fa-key" placeholder="000000" value={otp} onChange={e=>setOtp(e.target.value)} maxLength={6}/>
              </FG>
              <div style={{display:'flex',gap:10}}>
                <button type="button" onClick={()=>{setStep(1);setOtp('');}} style={{flex:1,padding:'10px',background:'rgba(255,255,255,0.04)',border:'1px solid rgba(255,255,255,0.07)',borderRadius:9,color:'#64748b',cursor:'pointer',fontFamily:'inherit',fontWeight:600,fontSize:13}}>Orqaga</button>
                <button type="submit" disabled={loading} style={{flex:2,padding:'10px',background:'linear-gradient(135deg,#1a6fe8,#22c55e)',border:'none',borderRadius:9,color:'#fff',fontWeight:700,fontSize:13,cursor:'pointer',fontFamily:'inherit'}}>Tasdiqlash</button>
              </div>
            </form>
        )}
      </div>
  );
}

function DangerTab({user,logout}){
  const [password,setPassword]=useState('');
  const [confirm,setConfirm]=useState(false);
  const [loading,setLoading]=useState(false);
  const [toast,setToast]=useState(null);
  const showToast=(msg,ok=true)=>{setToast({msg,ok});setTimeout(()=>setToast(null),3000);};

  async function handleDelete(){
    if(!password.trim())return;
    setLoading(true);
    try{
      await userApi.deleteAccount(password);
      logout();
    }catch(err){showToast(err.message,false);setConfirm(false);}
    finally{setLoading(false);}
  }

  return(
      <div style={{background:'rgba(239,68,68,0.04)',border:'1px solid rgba(239,68,68,0.15)',borderRadius:16,padding:'20px 22px'}}>
        {toast&&<Toast {...toast}/>}
        <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:14}}>
          <div style={{width:36,height:36,borderRadius:9,background:'rgba(239,68,68,0.12)',border:'1px solid rgba(239,68,68,0.25)',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
            <i className="fa-solid fa-triangle-exclamation" style={{color:'#f87171',fontSize:15}}/>
          </div>
          <div>
            <div style={{fontSize:14,fontWeight:700,color:'#f87171'}}>Hisobni o'chirish</div>
            <div style={{fontSize:11,color:'#1e3a5f',marginTop:2}}>Bu amal qaytarib bo'lmaydi. Barcha ma'lumotlar o'chadi.</div>
          </div>
        </div>
        {!confirm?(
            <button onClick={()=>setConfirm(true)} style={{width:'100%',padding:'10px',background:'rgba(239,68,68,0.08)',border:'1px solid rgba(239,68,68,0.2)',borderRadius:9,color:'#f87171',fontWeight:700,fontSize:13,cursor:'pointer',fontFamily:'inherit'}}>
              Hisobni o'chirish
            </button>
        ):(
            <div>
              <FG label="Parolingizni kiriting">
                <FI icon="fa-lock" type="password" placeholder="••••••••" value={password} onChange={e=>setPassword(e.target.value)}/>
              </FG>
              <div style={{display:'flex',gap:10}}>
                <button onClick={()=>{setConfirm(false);setPassword('');}} style={{flex:1,padding:'10px',background:'rgba(255,255,255,0.04)',border:'1px solid rgba(255,255,255,0.07)',borderRadius:9,color:'#64748b',cursor:'pointer',fontFamily:'inherit',fontWeight:600,fontSize:13}}>Bekor</button>
                <button onClick={handleDelete} disabled={loading||!password.trim()} style={{flex:1,padding:'10px',background:'rgba(239,68,68,0.15)',border:'1px solid rgba(239,68,68,0.3)',borderRadius:9,color:'#f87171',cursor:'pointer',fontFamily:'inherit',fontWeight:700,fontSize:13}}>
                  {loading?'...':"O'chirish"}
                </button>
              </div>
            </div>
        )}
      </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   CURRENCY RATES — /api/currency-rates
   GET /currency-rates → data: [{ id, currency, rate, rateDate, updatedAt }]
   ═══════════════════════════════════════════════════════════ */
export function CurrencyRates() {
  const [rates,   setRates]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState(null);
  const [lastUpd, setLastUpd] = useState(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res = await currencyApi.getAll();
      const list = Array.isArray(res) ? res : [];
      setRates(list);
      const first = list[0];
      if (first && (first.updatedAt || first.rateDate)) setLastUpd(first.updatedAt || first.rateDate);
    } catch(e) { setError(e.message); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const BASE_CURRENCY = 'UZS';
  const fmtRate = (n) => Number(n).toLocaleString('uz-UZ', { maximumFractionDigits: 2 });
  const fmtDate = (d) => d ? new Date(d).toLocaleString('uz-UZ', { dateStyle:'medium', timeStyle:'short' }) : '—';

  const CURRENCY_META = {
    USD: { flag:'🇺🇸', name:'AQSH dollari',  color:'#22c55e' },
    EUR: { flag:'🇪🇺', name:'Yevro',          color:'#3b82f6' },
    RUB: { flag:'🇷🇺', name:'Rus rubli',      color:'#ef4444' },
    GBP: { flag:'🇬🇧', name:'Britaniya funti',color:'#8b5cf6' },
    CNY: { flag:'🇨🇳', name:'Xitoy yuani',    color:'#f59e0b' },
    JPY: { flag:'🇯🇵', name:'Yapon iyenasi',  color:'#ec4899' },
    KZT: { flag:'🇰🇿', name:'Qozog\'iston tengesi', color:'#06b6d4' },
    TRY: { flag:'🇹🇷', name:'Turk lirasi',   color:'#f97316' },
  };

  return (
      <div style={{ padding:'clamp(16px,4vw,32px)', maxWidth:800, margin:'0 auto' }}>
        <style>{`@keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}`}</style>

        <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', marginBottom:24, gap:12, flexWrap:'wrap' }}>
          <div>
            <h1 style={{ fontSize:'clamp(20px,3vw,26px)', fontWeight:800, margin:0, color:'var(--text-primary)' }}>Valyuta kurslari</h1>
            {lastUpd && (
                <p style={{ fontSize:11, color:'var(--text-dim)', marginTop:4, fontFamily:'monospace' }}>
                  <i className="fa-solid fa-clock" style={{ marginRight:5 }}/>Yangilangan: {fmtDate(lastUpd)}
                </p>
            )}
          </div>
          <button onClick={load} style={{ padding:'9px 16px', background:'rgba(26,111,232,0.1)', border:'1px solid rgba(26,111,232,0.25)', borderRadius:10, color:'#60a5fa', fontWeight:700, fontSize:12, cursor:'pointer', fontFamily:'inherit', display:'flex', alignItems:'center', gap:7 }}>
            <i className="fa-solid fa-rotate-right" /> Yangilash
          </button>
        </div>

        {error && <ErrBox msg={error} onRetry={load} />}

        {loading ? <Loader /> : rates.length === 0 ? (
            <div style={{ textAlign:'center', padding:'60px 20px', color:'var(--text-dim)' }}>
              <i className="fa-solid fa-coins" style={{ fontSize:38, marginBottom:14, display:'block' }}/>
              <div style={{ fontSize:14, fontWeight:700, color:'var(--text-muted)' }}>Kurslar topilmadi</div>
            </div>
        ) : (
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(220px,1fr))', gap:10 }}>
              {rates.map((r, i) => {
                const meta = CURRENCY_META[r.currency] || { flag:'💱', name:r.currency, color:'#64748b' };
                return (
                    <div key={r.id || r.currency || i}
                         style={{ background:'var(--bg-card)', border:'1px solid var(--border)', borderRadius:14, padding:'16px 18px', position:'relative', overflow:'hidden', animation:'fadeUp 0.2s ease', animationDelay:`${i*0.04}s`, animationFillMode:'both' }}>
                      <div style={{ position:'absolute', top:0, left:0, right:0, height:3, background:meta.color }}/>
                      <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:12 }}>
                        <span style={{ fontSize:24 }}>{meta.flag}</span>
                        <div>
                          <div style={{ fontSize:14, fontWeight:800, color:'var(--text-primary)' }}>{r.currency}</div>
                          <div style={{ fontSize:10, color:'var(--text-dim)' }}>{meta.name}</div>
                        </div>
                      </div>
                      <div style={{ fontSize:11, color:'var(--text-dim)', marginBottom:4 }}>
                        1 {r.currency} = {BASE_CURRENCY}
                      </div>
                      <div style={{ fontSize:22, fontWeight:800, fontFamily:'monospace', color:meta.color }}>
                        {fmtRate(r.rate)}
                      </div>
                      {r.updatedAt && (
                          <div style={{ fontSize:9, color:'var(--text-dim)', marginTop:8, fontFamily:'monospace' }}>
                            {fmtDate(r.updatedAt)}
                          </div>
                      )}
                    </div>
                );
              })}
            </div>
        )}

        <div style={{ marginTop:20, padding:'12px 16px', background:'rgba(26,111,232,0.05)', border:'1px solid rgba(26,111,232,0.12)', borderRadius:10, fontSize:11, color:'var(--text-dim)', display:'flex', alignItems:'center', gap:8 }}>
          <i className="fa-solid fa-info-circle" style={{ color:'#60a5fa' }}/>
          Kurslar CBU (Markaziy bank) ma'lumotlari asosida avtomatik yangilanadi.
        </div>
      </div>
  );
}