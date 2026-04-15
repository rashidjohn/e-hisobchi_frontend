/**
 * ACCOUNTS PAGE — Hisoblar va Bank Kartalar
 *
 * Backend endpointlar:
 *   GET    /api/accounts                  → List<AccountResponse>
 *   GET    /api/accounts/total-balance    → TotalBalanceResponse { balances: Map<currency,amount> }
 *   POST   /api/accounts                  → AccountResponse
 *     body: { name, type, currency, initialBalance, cardholderName?, color? }
 *     ⚠️ DEBIT_CARD/CREDIT_CARD uchun cardholderName majburiy va user.fullName bilan mos kelishi shart
 *   PUT    /api/accounts/{id}             → AccountResponse
 *     body: { name, type, cardholderName?, color? }
 *   PATCH  /api/accounts/{id}/archive     → void (soft delete)
 *
 * AccountType: CASH | DEBIT_CARD | CREDIT_CARD | SAVINGS | WALLET
 * Xavfsizlik: Har bir request JWT bilan, faqat egasi ko'ra/taxrirlaydi
 */
import { useState, useEffect, useCallback } from 'react';
import { accountApi, userApi } from '../api/services';
import { useAuth } from '../context/AuthContext';

const CURRENCIES = ['UZS','USD','EUR','RUB','GBP','CNY'];
const CARD_TYPES = []; // Bank kartalar BankCards sahifasida boshqariladi

const TYPE_META = {
  CASH:        { label: 'Naqd pul',   icon: 'fa-money-bill-wave', color: '#f59e0b', gradient: 'linear-gradient(135deg,#f59e0b,#d97706)' },
  SAVINGS:     { label: "Jamg'arma", icon: 'fa-piggy-bank',      color: '#22c55e', gradient: 'linear-gradient(135deg,#22c55e,#16a34a)' },
  WALLET:      { label: 'Hamyon',     icon: 'fa-wallet',          color: '#8b5cf6', gradient: 'linear-gradient(135deg,#8b5cf6,#7c3aed)' },
  // DEBIT_CARD va CREDIT_CARD: Bank kartalar sahifasida boshqariladi
};

const COLORS = ['#3b82f6','#ef4444','#22c55e','#f59e0b','#8b5cf6','#06b6d4','#f97316','#ec4899'];

function fmt(n, currency = '') {
  if (n == null) return '—';
  const num = Number(n);
  return num.toLocaleString('uz-UZ', { maximumFractionDigits: 2 }) + (currency ? ' ' + currency : '');
}

export default function Accounts() {
  const { user } = useAuth();
  const [accounts,  setAccounts]  = useState([]);
  const [totals,    setTotals]    = useState({});
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState(null);
  const [modal,     setModal]     = useState(null); // null | { mode:'create'|'edit', data? }
  const [archiveAccount, setArchiveAccount] = useState(null);
  const [adjustModal, setAdjustModal] = useState(null); // { mode:'deposit'|'withdraw', account }
  const [adjustAmt, setAdjustAmt] = useState('');
  const [adjustNote, setAdjustNote] = useState('');
  const [saving,    setSaving]    = useState(false);
  const [toast,     setToast]     = useState(null);

  const EMPTY_FORM = { name:'', type:'CASH', currency:'UZS', initialBalance:'', cardholderName:'', color:'#3b82f6', cardExpiresAt:'' };
  const [form, setForm] = useState(EMPTY_FORM);
  const [formErr, setFormErr] = useState({});

  const showToast = (msg, ok = true) => { setToast({ msg, ok }); setTimeout(() => setToast(null), 3500); };

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [accs, tot] = await Promise.all([accountApi.getAll(), accountApi.getTotalBalance()]);
      const list = Array.isArray(accs) ? accs : (accs?.content || []);
      setAccounts(list.filter((a) => !a.archived));
      // TotalBalanceResponse: { totalBalance, currency, originalBalances }
      // originalBalances = { USD: n, UZS: n } — har valyutadagi asl balans
      setTotals(tot?.originalBalances || (tot?.balances || {}));
      // Yangi: umumiy convert qilingan balansni ham saqlash mumkin
      // setTotalConverted({ [tot?.currency || 'UZS']: tot?.totalBalance });
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openCreate = () => { setForm(EMPTY_FORM); setFormErr({}); setModal({ mode:'create' }); };
  const openEdit = (a) => {
    setForm({ name: a.name, type: a.type, currency: a.currency, initialBalance: String(a.initialBalance), cardholderName: a.cardholderName || '', color: a.color || '#3b82f6', cardExpiresAt: a.cardExpiresAt || '' });
    setFormErr({});
    setModal({ mode:'edit', data: a });
  };

  const isCard = CARD_TYPES.includes(form.type);

  function validate() {
    const e = {};
    if (!form.name.trim()) e.name = 'Nom kiritilishi shart';
    if (modal?.mode === 'create' && (!form.initialBalance || isNaN(Number(form.initialBalance)))) e.initialBalance = 'Balans kiritilishi shart';
    if (isCard && !form.cardholderName.trim()) e.cardholderName = 'Karta egasining ismi kiritilishi shart';
    return e;
  }

  async function handleSave(e) {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setFormErr(errs); return; }
    setSaving(true);
    try {
      if (modal.mode === 'create') {
        await accountApi.create({
          name: form.name.trim(),
          type: form.type,
          currency: form.currency,
          initialBalance: Number(form.initialBalance),
          cardholderName: isCard ? form.cardholderName.trim() : undefined,
          color: form.color || undefined,
        });
        showToast('Hisob muvaffaqiyatli yaratildi');
      } else {
        await accountApi.update(modal.data.id, {
          name: form.name.trim(),
          type: form.type,
          color: form.color || undefined,
          cardExpiresAt: isCard && form.cardExpiresAt ? form.cardExpiresAt : undefined,
        });
        showToast('Hisob yangilandi');
      }
      setModal(null);
      load();
    } catch (err) {
      showToast(err.message || 'Xatolik yuz berdi', false);
    } finally { setSaving(false); }
  }

  async function handleArchive() {
    if (!archiveAccount) return;
    const balance = Number(archiveAccount.balance);
    if (balance !== 0) {
      showToast('Arxivlash uchun hisob balansi 0 bo\'lishi kerak', false);
      return;
    }
    setSaving(true);
    try {
      await accountApi.archive(archiveAccount.id);
      showToast("Hisob arxivlandi");
      setArchiveAccount(null);
      load();
    } catch (err) { showToast(err.message, false); }
    finally { setSaving(false); }
  }

  async function handleAdjust(e) {
    e.preventDefault();
    if (!adjustAmt || Number(adjustAmt) <= 0) return;
    setSaving(true);
    try {
      const body = { amount: Number(adjustAmt), note: adjustNote.trim() || undefined };
      if (adjustModal.mode === 'deposit') {
        await accountApi.deposit(adjustModal.account.id, body);
        showToast("Pul kiritildi");
      } else {
        await accountApi.withdraw(adjustModal.account.id, body);
        showToast("Pul chiqarildi");
      }
      setAdjustModal(null); setAdjustAmt(''); setAdjustNote('');
      load();
    } catch (err) { showToast(err.message || 'Xatolik', false); }
    finally { setSaving(false); }
  }

  const totalEntries = Object.entries(totals);

  return (
      <div style={{ padding:'clamp(16px,4vw,32px)', maxWidth:1100, margin:'0 auto' }}>
        <style>{`@keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}`}</style>

        {/* Toast */}
        {toast && (
            <div style={{ position:'fixed',top:20,right:20,zIndex:99999,background:toast.ok?'rgba(34,197,94,0.12)':'rgba(239,68,68,0.12)',border:`1px solid ${toast.ok?'rgba(34,197,94,0.35)':'rgba(239,68,68,0.35)'}`,borderRadius:12,padding:'12px 18px',color:toast.ok?'#86efac':'#fca5a5',fontSize:13,display:'flex',alignItems:'center',gap:8,boxShadow:'0 8px 28px rgba(0,0,0,0.5)',animation:'fadeUp 0.2s ease' }}>
              <i className={`fa-solid ${toast.ok?'fa-circle-check':'fa-circle-exclamation'}`} />
              {toast.msg}
            </div>
        )}

        {/* Header */}
        <div style={{ display:'flex',alignItems:'flex-start',justifyContent:'space-between',marginBottom:28,gap:12,flexWrap:'wrap' }}>
          <div>
            <h1 style={{ fontSize:'clamp(20px,3vw,26px)',fontWeight:800,margin:0 }}>Hisoblar va Kartalar</h1>
            <p style={{ fontSize:12,color:'#1e3a5f',marginTop:4,fontFamily:'monospace' }}>{accounts.length} ta faol hisob</p>
          </div>
          <button onClick={openCreate} style={{ padding:'10px 18px',background:'linear-gradient(135deg,#1a6fe8,#22c55e)',border:'none',borderRadius:11,color:'#fff',fontWeight:700,fontSize:13,cursor:'pointer',fontFamily:'inherit',display:'flex',alignItems:'center',gap:7 }}>
            <i className="fa-solid fa-plus" /> Yangi hisob
          </button>
        </div>

        {/* Total balance summary */}
        {totalEntries.length > 0 && (
            <div style={{ display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(160px,1fr))',gap:10,marginBottom:24 }}>
              {totalEntries.map(([cur, bal]) => (
                  <div key={cur} style={{ background:'linear-gradient(135deg,rgba(26,111,232,0.12),rgba(34,197,94,0.08))',border:'1px solid rgba(26,111,232,0.2)',borderRadius:14,padding:'16px 18px' }}>
                    <div style={{ fontSize:10,color:'#1e3a5f',marginBottom:6,textTransform:'uppercase',letterSpacing:'0.5px',fontFamily:'monospace' }}>Asl balans • {cur}</div>
                    <div style={{ fontSize:22,fontWeight:800,fontFamily:'monospace',color:'#60a5fa' }}>{fmt(bal)}</div>
                  </div>
              ))}
            </div>
        )}

        {error && (
            <div style={{ display:'flex',alignItems:'center',gap:10,padding:'12px 16px',background:'rgba(239,68,68,0.08)',border:'1px solid rgba(239,68,68,0.2)',borderRadius:10,color:'#f87171',fontSize:13,marginBottom:20 }}>
              <i className="fa-solid fa-triangle-exclamation" /> {error}
              <button onClick={load} style={{ marginLeft:'auto',background:'none',border:'none',color:'#f87171',cursor:'pointer',fontSize:12 }}><i className="fa-solid fa-rotate-right" /> Qayta</button>
            </div>
        )}

        {loading ? (
            <div style={{ display:'flex',justifyContent:'center',padding:60 }}>
              <div style={{ width:28,height:28,border:'3px solid rgba(255,255,255,0.06)',borderTop:'3px solid #1a6fe8',borderRadius:'50%',animation:'spin 0.7s linear infinite' }} />
            </div>
        ) : accounts.length === 0 ? (
            <div style={{ textAlign:'center',padding:'70px 24px',color:'#1e3a5f' }}>
              <i className="fa-solid fa-wallet" style={{ fontSize:40,marginBottom:14,display:'block' }} />
              <div style={{ fontSize:16,fontWeight:700,color:'#334155',marginBottom:8 }}>Hisoblar yo'q</div>
              <div style={{ fontSize:13,marginBottom:24 }}>Birinchi hisobingizni yarating</div>
              <button onClick={openCreate} style={{ padding:'10px 22px',background:'rgba(26,111,232,0.15)',border:'1px solid rgba(26,111,232,0.3)',borderRadius:10,color:'#60a5fa',fontWeight:700,fontSize:13,cursor:'pointer',fontFamily:'inherit' }}>
                <i className="fa-solid fa-plus" style={{ marginRight:7 }} />Hisob yaratish
              </button>
            </div>
        ) : (
            <div style={{ display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(270px,1fr))',gap:14 }}>
              {accounts.map(a => <AccountCard key={a.id} account={a} onEdit={openEdit} onArchive={(id)=>{const acc=accounts.find(x=>x.id===id);if(acc)setArchiveAccount(acc);}} onDeposit={a=>setAdjustModal({mode:'deposit',account:a})} onWithdraw={a=>setAdjustModal({mode:'withdraw',account:a})} />)}
            </div>
        )}

        {/* Create/Edit Modal */}
        {modal && (
            <div style={{ position:'fixed',inset:0,zIndex:9999,background:'rgba(0,0,0,0.78)',backdropFilter:'blur(6px)',display:'flex',alignItems:'center',justifyContent:'center',padding:16 }}
                 onClick={e => e.target===e.currentTarget && setModal(null)}>
              <div style={{ background:'var(--bg-card)',border:'1px solid var(--border)',borderRadius:22,padding:'clamp(20px,4vw,30px)',width:'100%',maxWidth:460,maxHeight:'92vh',overflowY:'auto',animation:'fadeUp 0.2s ease' }}>
                <div style={{ display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:22 }}>
                  <h2 style={{ fontSize:17,fontWeight:800,margin:0 }}>
                    {modal.mode==='create' ? 'Yangi hisob / karta' : 'Hisobni tahrirlash'}
                  </h2>
                  <button onClick={()=>setModal(null)} style={{ background:'var(--border)',border:'none',color:'var(--text-muted)',width:30,height:30,borderRadius:8,cursor:'pointer',fontSize:14 }}>
                    <i className="fa-solid fa-xmark" />
                  </button>
                </div>

                <form onSubmit={handleSave}>
                  {/* Type selector */}
                  <div style={{ marginBottom:16 }}>
                    <label style={{ display:'block',fontSize:10,fontWeight:700,color:'#1e3a5f',marginBottom:8,textTransform:'uppercase',letterSpacing:'0.5px' }}>Hisob turi</label>
                    <div style={{ display:'grid',gridTemplateColumns:'repeat(5,1fr)',gap:6 }}>
                      {Object.entries(TYPE_META).map(([t, m]) => (
                          <button key={t} type="button" onClick={()=>setForm(f=>({...f,type:t}))}
                                  style={{ padding:'10px 4px',borderRadius:10,border:`1.5px solid ${form.type===t?m.color:'var(--border)'}`,background:form.type===t?`${m.color}18`:'transparent',cursor:'pointer',display:'flex',flexDirection:'column',alignItems:'center',gap:5 }}>
                            <i className={`fa-solid ${m.icon}`} style={{ fontSize:16,color:form.type===t?m.color:'#334155' }} />
                            <span style={{ fontSize:8,color:form.type===t?m.color:'#334155',fontWeight:600,lineHeight:1.3,textAlign:'center',fontFamily:'inherit' }}>{m.label}</span>
                          </button>
                      ))}
                    </div>
                  </div>

                  <FG label="Hisob nomi" err={formErr.name}>
                    <FI icon="fa-tag" placeholder="Masalan: Asosiy karta" value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} />
                  </FG>

                  {/* Card warning */}
                  {isCard && (
                      <div style={{ display:'flex',gap:8,padding:'10px 12px',background:'rgba(245,158,11,0.08)',border:'1px solid rgba(245,158,11,0.2)',borderRadius:9,marginBottom:14,fontSize:12,color:'#fbbf24' }}>
                        <i className="fa-solid fa-shield-halved" style={{ flexShrink:0,marginTop:1 }} />
                        <div>Xavfsizlik: karta egasining ismi sizning ismingiz bilan mos kelishi shart. Bu firibgarlikdan himoya qiladi.</div>
                      </div>
                  )}

                  {isCard && (
                      <FG label="Karta egasining to'liq ismi *" err={formErr.cardholderName}>
                        <FI icon="fa-user-check" placeholder={`Masalan: ${user?.fullName || 'Ism Familiya'}`} value={form.cardholderName} onChange={e=>setForm(f=>({...f,cardholderName:e.target.value}))} />
                        <div style={{ fontSize:11,color:'#1e3a5f',marginTop:4 }}>Kartada yozilganidek kiriting</div>
                      </FG>
                  )}

                  <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr',gap:12 }}>
                    <FG label="Valyuta">
                      <FS icon="fa-coins" value={form.currency} onChange={e=>setForm(f=>({...f,currency:e.target.value}))}>
                        {CURRENCIES.map(c => <option key={c}>{c}</option>)}
                      </FS>
                    </FG>
                    {modal.mode === 'create' && (
                        <FG label="Boshlang'ich balans *" err={formErr.initialBalance}>
                          <FI icon="fa-sack-dollar" type="number" min="0" step="0.01" placeholder="0.00" value={form.initialBalance} onChange={e=>setForm(f=>({...f,initialBalance:e.target.value}))} />
                        </FG>
                    )}
                  </div>

                  {/* Color picker */}
                  <div style={{ marginBottom:16 }}>
                    <label style={{ display:'block',fontSize:10,fontWeight:700,color:'#1e3a5f',marginBottom:8,textTransform:'uppercase',letterSpacing:'0.5px' }}>Rang</label>
                    <div style={{ display:'flex',gap:7,flexWrap:'wrap' }}>
                      {COLORS.map(c => (
                          <div key={c} onClick={()=>setForm(f=>({...f,color:c}))}
                               style={{ width:28,height:28,borderRadius:7,background:c,cursor:'pointer',border:`2.5px solid ${form.color===c?'#fff':'transparent'}`,transition:'transform 0.1s',transform:form.color===c?'scale(1.2)':'scale(1)' }} />
                      ))}
                    </div>
                  </div>

                  <div style={{ display:'flex',gap:10,marginTop:4 }}>
                    <button type="button" onClick={()=>setModal(null)} style={{ flex:1,padding:'11px',background:'rgba(255,255,255,0.04)',border:'1px solid var(--border)',borderRadius:10,color:'#64748b',fontWeight:600,cursor:'pointer',fontFamily:'inherit',fontSize:13 }}>Bekor qilish</button>
                    <button type="submit" disabled={saving} style={{ flex:2,padding:'11px',background:'linear-gradient(135deg,#1a6fe8,#22c55e)',border:'none',borderRadius:10,color:'#fff',fontWeight:700,cursor:saving?'not-allowed':'pointer',fontFamily:'inherit',fontSize:13,opacity:saving?0.7:1 }}>
                      {saving ? 'Saqlanmoqda...' : modal.mode==='create' ? 'Yaratish' : 'Saqlash'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
        )}

        {/* Deposit/Withdraw Modal */}
        {adjustModal && (
            <div style={{ position:'fixed',inset:0,zIndex:9999,background:'rgba(0,0,0,0.78)',backdropFilter:'blur(6px)',display:'flex',alignItems:'center',justifyContent:'center',padding:16 }}
                 onClick={e=>e.target===e.currentTarget&&setAdjustModal(null)}>
              <div style={{ background:'var(--bg-card)',border:`1px solid ${adjustModal.mode==='deposit'?'rgba(34,197,94,0.2)':'rgba(239,68,68,0.2)'}`,borderRadius:22,padding:'clamp(20px,4vw,28px)',width:'100%',maxWidth:380,animation:'fadeUp 0.2s ease' }}>
                <div style={{ display:'flex',alignItems:'center',gap:12,marginBottom:20 }}>
                  <div style={{ width:42,height:42,borderRadius:11,background:adjustModal.mode==='deposit'?'rgba(34,197,94,0.12)':'rgba(239,68,68,0.12)',border:`1px solid ${adjustModal.mode==='deposit'?'rgba(34,197,94,0.25)':'rgba(239,68,68,0.25)'}`,display:'flex',alignItems:'center',justifyContent:'center' }}>
                    <i className={`fa-solid ${adjustModal.mode==='deposit'?'fa-arrow-down':'fa-arrow-up'}`} style={{ color:adjustModal.mode==='deposit'?'#4ade80':'#f87171',fontSize:16 }}/>
                  </div>
                  <div>
                    <h2 style={{ fontSize:16,fontWeight:800,margin:0 }}>{adjustModal.mode==='deposit'?'Pul kiritish':'Pul chiqarish'}</h2>
                    <div style={{ fontSize:12,color:'#1e3a5f',marginTop:2 }}>{adjustModal.account?.name}</div>
                  </div>
                  <button onClick={()=>setAdjustModal(null)} style={{ marginLeft:'auto',background:'var(--border)',border:'none',color:'var(--text-muted)',width:28,height:28,borderRadius:7,cursor:'pointer',fontSize:13 }}><i className="fa-solid fa-xmark"/></button>
                </div>
                <form onSubmit={handleAdjust}>
                  <div style={{ marginBottom:14 }}>
                    <label style={{ display:'block',fontSize:10,fontWeight:700,color:'#1e3a5f',marginBottom:6,textTransform:'uppercase',letterSpacing:'0.5px' }}>Summa ({adjustModal.account?.currency}) *</label>
                    <div style={{ position:'relative' }}>
                      <i className="fa-solid fa-sack-dollar" style={{ position:'absolute',left:12,top:'50%',transform:'translateY(-50%)',fontSize:13,color:'#1e3a5f',pointerEvents:'none' }}/>
                      <input type="number" min="0.01" step="0.01" placeholder="0.00" value={adjustAmt}
                             onChange={e=>setAdjustAmt(e.target.value)}
                             style={{ width:'100%',background:'rgba(255,255,255,0.04)',border:'1px solid var(--border)',borderRadius:10,padding:'11px 13px 11px 38px',fontFamily:"'Sora',sans-serif",fontSize:14,fontWeight:700,color:'var(--text-primary)',boxSizing:'border-box',outline:'none' }}
                             onFocus={e=>{e.target.style.borderColor='rgba(26,111,232,0.5)';}}
                             onBlur={e=>{e.target.style.borderColor='var(--border)';}}
                      />
                    </div>
                  </div>
                  <div style={{ marginBottom:16 }}>
                    <label style={{ display:'block',fontSize:10,fontWeight:700,color:'#1e3a5f',marginBottom:6,textTransform:'uppercase',letterSpacing:'0.5px' }}>Izoh (ixtiyoriy)</label>
                    <div style={{ position:'relative' }}>
                      <i className="fa-solid fa-pen-to-square" style={{ position:'absolute',left:12,top:'50%',transform:'translateY(-50%)',fontSize:12,color:'#1e3a5f',pointerEvents:'none' }}/>
                      <input placeholder="Masalan: Maosh, Tolov..." value={adjustNote}
                             onChange={e=>setAdjustNote(e.target.value)}
                             style={{ width:'100%',background:'rgba(255,255,255,0.04)',border:'1px solid var(--border)',borderRadius:10,padding:'11px 13px 11px 38px',fontFamily:"'Sora',sans-serif",fontSize:13,color:'var(--text-primary)',boxSizing:'border-box',outline:'none' }}
                      />
                    </div>
                  </div>
                  <div style={{ padding:'10px 13px',background:adjustModal.mode==='deposit'?'rgba(34,197,94,0.06)':'rgba(239,68,68,0.06)',border:`1px solid ${adjustModal.mode==='deposit'?'rgba(34,197,94,0.15)':'rgba(239,68,68,0.15)'}`,borderRadius:9,fontSize:12,color:adjustModal.mode==='deposit'?'#86efac':'#fca5a5',marginBottom:16 }}>
                    <i className="fa-solid fa-info-circle" style={{ marginRight:6 }}/>
                    Joriy balans: <b>{adjustModal.account?.balance?.toLocaleString('uz-UZ')} {adjustModal.account?.currency}</b>
                  </div>
                  <div style={{ display:'flex',gap:10 }}>
                    <button type="button" onClick={()=>setAdjustModal(null)} style={{ flex:1,padding:'11px',background:'rgba(255,255,255,0.04)',border:'1px solid var(--border)',borderRadius:10,color:'#64748b',fontWeight:600,cursor:'pointer',fontFamily:'inherit',fontSize:13 }}>Bekor</button>
                    <button type="submit" disabled={saving||!adjustAmt} style={{ flex:2,padding:'11px',background:adjustModal.mode==='deposit'?'rgba(34,197,94,0.18)':'rgba(239,68,68,0.18)',border:`1px solid ${adjustModal.mode==='deposit'?'rgba(34,197,94,0.35)':'rgba(239,68,68,0.35)'}`,borderRadius:10,color:adjustModal.mode==='deposit'?'#4ade80':'#f87171',fontWeight:700,cursor:saving?'not-allowed':'pointer',fontFamily:'inherit',fontSize:13 }}>
                      {saving?'...':(adjustModal.mode==='deposit'?'Kiritish':'Chiqarish')}
                    </button>
                  </div>
                </form>
              </div>
            </div>
        )}

        {/* Archive confirm — only when balance = 0 */}
        {archiveAccount && (
            <div style={{ position:'fixed',inset:0,zIndex:9999,background:'rgba(0,0,0,0.78)',backdropFilter:'blur(6px)',display:'flex',alignItems:'center',justifyContent:'center',padding:16 }}
                 onClick={e=>e.target===e.currentTarget&&setArchiveAccount(null)}>
              <div style={{ background:'var(--bg-card)',border:'1px solid rgba(239,68,68,0.2)',borderRadius:20,padding:28,maxWidth:360,width:'100%',textAlign:'center',animation:'fadeUp 0.2s ease' }}>
                <div style={{ width:52,height:52,background:'rgba(239,68,68,0.12)',border:'1px solid rgba(239,68,68,0.25)',borderRadius:14,display:'flex',alignItems:'center',justifyContent:'center',margin:'0 auto 16px',fontSize:22 }}>
                  <i className="fa-solid fa-box-archive" style={{ color:'#f87171' }} />
                </div>
                <h3 style={{ fontSize:16,fontWeight:800,margin:'0 0 8px' }}>Arxivlashni tasdiqlang</h3>
                <p style={{ fontSize:13,color:'#1e3a5f',marginBottom:22 }}>
                  {Number(archiveAccount.balance) !== 0
                      ? `Hisob balansi 0 bo'lishi kerak (joriy: ${Number(archiveAccount.balance).toLocaleString('uz-UZ')} ${archiveAccount.currency}). Avval balansni 0 qiling.`
                      : "Bu hisob arxivlanadi va ko'rinmaydi. Tranzaksiyalar saqlanib qoladi."}
                </p>
                <div style={{ display:'flex',gap:10 }}>
                  <button onClick={()=>setArchiveAccount(null)} style={{ flex:1,padding:'10px',background:'rgba(255,255,255,0.05)',border:'1px solid var(--border)',borderRadius:9,color:'#64748b',cursor:'pointer',fontFamily:'inherit',fontWeight:600,fontSize:13 }}>Bekor</button>
                  <button onClick={handleArchive} disabled={saving || Number(archiveAccount.balance) !== 0} style={{ flex:1,padding:'10px',background:'rgba(239,68,68,0.15)',border:'1px solid rgba(239,68,68,0.3)',borderRadius:9,color:'#f87171',cursor:Number(archiveAccount.balance)===0?'pointer':'not-allowed',fontFamily:'inherit',fontWeight:700,fontSize:13,opacity:Number(archiveAccount.balance)===0?1:0.6 }}>Arxivlash</button>
                </div>
              </div>
            </div>
        )}
      </div>
  );
}

function AccountCard({ account: a, onEdit, onArchive, onDeposit, onWithdraw }) {
  const m = TYPE_META[a.type] || TYPE_META.CASH;
  const isCard = CARD_TYPES.includes(a.type);
  const [hov, setHov] = useState(false);

  return (
      <div onMouseEnter={()=>setHov(true)} onMouseLeave={()=>setHov(false)}
           style={{ background:'var(--bg-sidebar)',border:`1px solid ${hov?`${a.color||m.color}30`:'var(--border)'}`,borderRadius:18,overflow:'hidden',transition:'all 0.2s',transform:hov?'translateY(-2px)':'none',boxShadow:hov?`0 12px 36px rgba(0,0,0,0.4)`:'none' }}>

        {/* Colored top bar */}
        <div style={{ height:4,background:a.color||m.color }} />

        <div style={{ padding:'18px 20px' }}>
          <div style={{ display:'flex',alignItems:'flex-start',justifyContent:'space-between',marginBottom:16 }}>
            <div style={{ display:'flex',alignItems:'center',gap:11 }}>
              <div style={{ width:40,height:40,borderRadius:11,background:`${a.color||m.color}20`,border:`1px solid ${a.color||m.color}30`,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0 }}>
                <i className={`fa-solid ${m.icon}`} style={{ color:a.color||m.color,fontSize:17 }} />
              </div>
              <div>
                <div style={{ fontSize:14,fontWeight:700,color:'#e2e8f0',marginBottom:2 }}>{a.name}</div>
                <div style={{ fontSize:11,color:'#1e3a5f',fontFamily:'monospace' }}>{m.label}</div>
              </div>
            </div>
            <div style={{ display:'flex',gap:5,flexWrap:'wrap' }}>
              <IBtn icon="fa-arrow-down" color="#4ade80" onClick={()=>onDeposit&&onDeposit(a)} tip="Pul kiritish" />
              <IBtn icon="fa-arrow-up" color="#f87171" onClick={()=>onWithdraw&&onWithdraw(a)} tip="Pul chiqarish" />
              <IBtn icon="fa-pen" color="#60a5fa" onClick={()=>onEdit(a)} tip="Tahrirlash" />
              <IBtn icon="fa-box-archive" color="#94a3b8" onClick={()=>onArchive&&onArchive(a.id)} tip="Arxivlash (balans 0 bo'lishi kerak)" />
            </div>
          </div>

          {/* Balance */}
          <div style={{ marginBottom:isCard&&a.cardholderName?12:0 }}>
            <div style={{ fontSize:10,color:'#1e3a5f',marginBottom:4,textTransform:'uppercase',letterSpacing:'0.5px',fontFamily:'monospace' }}>Joriy balans</div>
            <div style={{ fontSize:'clamp(18px,2.5vw,24px)',fontWeight:800,fontFamily:'monospace',color:Number(a.balance)>=0?'#f1f5f9':'#f87171' }}>
              {fmt(a.balance)} <span style={{ fontSize:12,fontWeight:600,color:'#1e3a5f' }}>{a.currency}</span>
            </div>
            {Number(a.balance) !== Number(a.initialBalance) && (
                <div style={{ fontSize:10,color:'#1e3a5f',marginTop:3,fontFamily:'monospace' }}>
                  Boshlang'ich: {fmt(a.initialBalance)} {a.currency}
                </div>
            )}
          </div>

          {/* Cardholder chip */}
          {isCard && a.cardholderName && (
              <div style={{ display:'flex',alignItems:'center',gap:6,padding:'5px 10px',background:'var(--border-subtle)',border:'1px solid var(--border)',borderRadius:7,marginTop:10 }}>
                <i className="fa-solid fa-user-check" style={{ fontSize:10,color:'#1e3a5f' }} />
                <span style={{ fontSize:11,color:'#475569',fontFamily:'monospace',letterSpacing:'0.5px' }}>{a.cardholderName}</span>
              </div>
          )}
        </div>
      </div>
  );
}

/* ── Micro UI ── */
function FG({ label, err, children }) {
  return (
      <div style={{ marginBottom:14 }}>
        {label && <label style={{ display:'block',fontSize:10,fontWeight:700,color:'#1e3a5f',marginBottom:6,textTransform:'uppercase',letterSpacing:'0.5px' }}>{label}</label>}
        {children}
        {err && <div style={{ fontSize:11,color:'#f87171',marginTop:4 }}><i className="fa-solid fa-circle-exclamation" style={{ marginRight:4 }} />{err}</div>}
      </div>
  );
}
function FI({ icon, ...p }) {
  return (
      <div style={{ position:'relative' }}>
        {icon && <i className={`fa-solid ${icon}`} style={{ position:'absolute',left:12,top:'50%',transform:'translateY(-50%)',fontSize:13,color:'#1e3a5f',pointerEvents:'none',zIndex:1 }} />}
        <input style={{ width:'100%',background:'rgba(255,255,255,0.04)',border:'1px solid var(--border)',borderRadius:10,padding:`11px 13px 11px ${icon?'38px':'13px'}`,fontFamily:"'Sora',sans-serif",fontSize:13,color:'var(--text-primary)',boxSizing:'border-box',outline:'none',transition:'border-color 0.18s,box-shadow 0.18s' }}
               onFocus={e=>{e.target.style.borderColor='rgba(26,111,232,0.5)';e.target.style.boxShadow='0 0 0 3px rgba(26,111,232,0.1)';}}
               onBlur={e=>{e.target.style.borderColor='var(--border)';e.target.style.boxShadow='none';}}
               {...p} />
      </div>
  );
}
function FS({ icon, children, ...p }) {
  return (
      <div style={{ position:'relative' }}>
        {icon && <i className={`fa-solid ${icon}`} style={{ position:'absolute',left:12,top:'50%',transform:'translateY(-50%)',fontSize:13,color:'#1e3a5f',pointerEvents:'none',zIndex:1 }} />}
        <select style={{ width:'100%',background:'var(--bg-card)',border:'1px solid var(--border)',borderRadius:10,padding:`11px 36px 11px ${icon?'38px':'13px'}`,fontFamily:"'Sora',sans-serif",fontSize:13,color:'var(--text-primary)',boxSizing:'border-box',outline:'none',appearance:'none',cursor:'pointer' }} {...p}>{children}</select>
        <i className="fa-solid fa-chevron-down" style={{ position:'absolute',right:12,top:'50%',transform:'translateY(-50%)',fontSize:10,color:'#1e3a5f',pointerEvents:'none' }} />
      </div>
  );
}
function IBtn({ icon, color, onClick, tip }) {
  const [h, setH] = useState(false);
  return (
      <button onClick={onClick} title={tip} onMouseEnter={()=>setH(true)} onMouseLeave={()=>setH(false)}
              style={{ width:28,height:28,background:h?`${color}20`:`${color}10`,border:`1px solid ${h?`${color}40`:'transparent'}`,borderRadius:7,color,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',transition:'all 0.13s' }}>
        <i className={`fa-solid ${icon}`} style={{ fontSize:11 }} />
      </button>
  );
}