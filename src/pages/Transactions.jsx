/**
 * TRANSACTIONS PAGE — Daromad va Xarajatlar
 *
 * Backend endpointlar:
 *   GET    /api/transactions?type=&categoryId=&accountId=&dateFrom=&dateTo=&page=&size=
 *          → ApiResponse<PageResponse<TransactionResponse>>
 *   GET    /api/transactions/{id}
 *   POST   /api/transactions   body: { accountId, type(INCOME|EXPENSE), amount, categoryId, description?, date }
 *          → Balans avtomatik yangilanadi: INCOME +, EXPENSE -
 *   PUT    /api/transactions/{id}
 *   DELETE /api/transactions/{id} → Balans tiklanadi
 *
 * Xavfsizlik: TRANSFER type frontend da tanlab bo'lmaydi (backend rad etadi)
 */
import { useState, useEffect, useCallback } from 'react';
import { transactionApi, accountApi, categoryApi, aiApi } from '../api/services';

const MONTHS = ['Yanvar','Fevral','Mart','Aprel','May','Iyun','Iyul','Avgust','Sentabr','Oktabr','Noyabr','Dekabr'];

function fmt(n) {
  if (n == null) return '—';
  return Number(n).toLocaleString('uz-UZ', { maximumFractionDigits: 2 });
}
function today() { return new Date().toISOString().slice(0, 10); }

/** Descriptiondagi 16 raqamli karta raqamini maskalaymiz: **** **** **** 1234 */
function maskDesc(desc) {
  if (!desc) return '—';
  // 16 ta raqam (probel bilan yoki probelsiz) ni topib maskalash
  return desc.replace(/\b(\d{4})[\s-]?(\d{4})[\s-]?(\d{4})[\s-]?(\d{4})\b/g,
      (_, a, b, c, d) => `**** **** **** ${d}`
  );
}
/** Backend returns dateTime (ISO); fallback to date for display */
function formatTxDate(tx) {
  const raw = tx?.dateTime ?? tx?.date;
  if (!raw) return '—';
  return String(raw).slice(0, 10);
}

export default function Transactions() {
  const [items,     setItems]    = useState([]);
  const [accounts,  setAccounts] = useState([]);
  const [categories,setCats]     = useState([]);
  const [loading,   setLoading]  = useState(true);
  const [error,     setError]    = useState(null);
  const [pg,        setPg]       = useState(0);
  const [totalPg,   setTotalPg]  = useState(1);
  const [totalEl,   setTotalEl]  = useState(0);
  const [modal,     setModal]    = useState(null);
  const [delId,     setDelId]    = useState(null);
  const [saving,    setSaving]   = useState(false);
  const [toast,     setToast]    = useState(null);
  const [activeTab, setActiveTab]= useState('ALL'); // ALL | INCOME | EXPENSE

  const [filter, setFilter] = useState({ dateFrom:'', dateTo:'', accountId:'', categoryId:'' });

  const EMPTY = { accountId:'', type:'EXPENSE', amount:'', categoryId:'', description:'', date: today() };
  const [aiSuggestion, setAiSuggestion] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [formErr, setFormErr] = useState({});

  const showToast = (msg, ok = true) => { setToast({ msg, ok }); setTimeout(() => setToast(null), 3200); };

  const loadMeta = useCallback(async () => {
    try {
      const [accs, cats] = await Promise.all([accountApi.getAll(), categoryApi.getAll()]);
      setAccounts(Array.isArray(accs) ? accs : (accs?.content || []));
      setCats(Array.isArray(cats) ? cats : []);
    } catch {}
  }, []);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const params = { page: pg, size: 20 };
      if (activeTab !== 'ALL') params.type = activeTab;
      if (filter.dateFrom) params.dateFrom = filter.dateFrom;
      if (filter.dateTo)   params.dateTo   = filter.dateTo;
      if (filter.accountId)  params.accountId  = filter.accountId;
      if (filter.categoryId) params.categoryId = filter.categoryId;
      const res = await transactionApi.getAll(params);
      setItems(res?.content || []);
      setTotalPg(res?.totalPages || 1);
      setTotalEl(res?.totalElements || 0);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, [pg, activeTab, filter]);

  useEffect(() => { loadMeta(); }, [loadMeta]);
  useEffect(() => { load(); }, [load]);
  useEffect(()=>{
    if(!form.description||form.description.length<3){setAiSuggestion(null);return;}
    const t=setTimeout(async()=>{
      setAiLoading(true);
      try{const res=await aiApi.suggestCategory(form.description,form.type);if(res&&res.confidence>=0.65)setAiSuggestion(res);else setAiSuggestion(null);}
      catch{setAiSuggestion(null);}finally{setAiLoading(false);}
    },600);
    return()=>clearTimeout(t);
  },[form.description,form.type]);

  const filteredCats = categories.filter(c =>
      form.type === 'ALL' || !c.type || c.type === form.type
  );

  function validateForm() {
    const e = {};
    if (!form.accountId) e.accountId = 'Hisobni tanlang';
    if (!form.amount || isNaN(Number(form.amount)) || Number(form.amount) <= 0) e.amount = 'To\'g\'ri summa kiriting';
    if (!form.categoryId) e.categoryId = 'Kategoriyani tanlang';
    if (!form.date) e.date = 'Sanani kiriting';
    return e;
  }

  const openCreate = (type = 'EXPENSE') => {
    setForm({ ...EMPTY, type });
    setFormErr({});
    setModal({ mode:'create' });
  };

  const openEdit = (tx) => {
    setForm({
      accountId: String(tx.accountId),
      type: tx.type,
      amount: String(tx.amount),
      categoryId: String(tx.categoryId || ''),
      description: tx.description || '',
      date: formatTxDate(tx),
    });
    setFormErr({});
    setModal({ mode:'edit', data: tx });
  };

  async function handleSave(e) {
    e.preventDefault();
    const errs = validateForm();
    if (Object.keys(errs).length) { setFormErr(errs); return; }
    setSaving(true);
    try {
      const dateTime = form.date ? (form.date.length <= 10 ? `${form.date}T00:00:00.000Z` : form.date) : undefined;
      if (modal.mode === 'create') {
        const body = {
          accountId:   Number(form.accountId),
          type:        form.type,
          amount:      Number(form.amount),
          categoryId:  Number(form.categoryId),
          description: form.description.trim() || undefined,
          dateTime,
        };
        await transactionApi.create(body);
        showToast('Tranzaksiya yaratildi');
      } else {
        const body = {
          accountId:   Number(form.accountId),
          amount:      Number(form.amount),
          categoryId:  Number(form.categoryId),
          description: form.description.trim() || undefined,
          dateTime,
        };
        await transactionApi.update(modal.data.id, body);
        showToast('Yangilandi');
      }
      setModal(null);
      load();
    } catch (err) { showToast(err.message, false); }
    finally { setSaving(false); }
  }

  async function handleDelete() {
    setSaving(true);
    try {
      await transactionApi.delete(delId);
      showToast("O'chirildi");
      setDelId(null);
      load();
    } catch (err) { showToast(err.message, false); }
    finally { setSaving(false); }
  }

  const incomeTotal  = items.filter(t=>t.type==='INCOME').reduce((s,t)=>s+Number(t.amount),0);
  const expenseTotal = items.filter(t=>t.type==='EXPENSE').reduce((s,t)=>s+Number(t.amount),0);

  return (
      <div style={{ padding:'clamp(16px,4vw,32px)', maxWidth:1100, margin:'0 auto' }}>
        <style>{`@keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}`}</style>

        {toast && <Toast {...toast} />}

        {/* Header */}
        <div style={{ display:'flex',alignItems:'flex-start',justifyContent:'space-between',marginBottom:24,gap:12,flexWrap:'wrap' }}>
          <div>
            <h1 style={{ fontSize:'clamp(20px,3vw,26px)',fontWeight:800,margin:0 }}>Daromad va Xarajatlar</h1>
            <p style={{ fontSize:12,color:'#1e3a5f',marginTop:4,fontFamily:'monospace' }}>Jami {totalEl} ta tranzaksiya</p>
          </div>
          <div style={{ display:'flex',gap:8 }}>
            <button onClick={()=>openCreate('INCOME')} style={{ padding:'9px 15px',background:'rgba(34,197,94,0.12)',border:'1px solid rgba(34,197,94,0.25)',borderRadius:10,color:'#4ade80',fontWeight:700,fontSize:12,cursor:'pointer',fontFamily:'inherit',display:'flex',alignItems:'center',gap:6 }}>
              <i className="fa-solid fa-arrow-trend-up" /> Daromad
            </button>
            <button onClick={()=>openCreate('EXPENSE')} style={{ padding:'9px 15px',background:'rgba(239,68,68,0.1)',border:'1px solid rgba(239,68,68,0.25)',borderRadius:10,color:'#f87171',fontWeight:700,fontSize:12,cursor:'pointer',fontFamily:'inherit',display:'flex',alignItems:'center',gap:6 }}>
              <i className="fa-solid fa-arrow-trend-down" /> Xarajat
            </button>
          </div>
        </div>

        {/* Summary row */}
        <div style={{ display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(160px,1fr))',gap:10,marginBottom:20 }}>
          {[
            ['fa-arrow-trend-up',  'Daromad', incomeTotal,  '#4ade80','rgba(34,197,94,0.08)','rgba(34,197,94,0.15)'],
            ['fa-arrow-trend-down','Xarajat', expenseTotal, '#f87171','rgba(239,68,68,0.08)','rgba(239,68,68,0.15)'],
            ['fa-scale-balanced',  'Balans',  incomeTotal - expenseTotal, incomeTotal-expenseTotal>=0?'#60a5fa':'#fb923c','rgba(26,111,232,0.08)','rgba(26,111,232,0.15)'],
          ].map(([icon, label, val, color, bg]) => (
              <div key={label} style={{ background:bg,border:`1px solid ${color}25`,borderRadius:13,padding:'14px 16px' }}>
                <div style={{ fontSize:10,color:'#1e3a5f',marginBottom:6,display:'flex',alignItems:'center',gap:6 }}>
                  <i className={`fa-solid ${icon}`} style={{ color,fontSize:11 }} />{label}
                </div>
                <div style={{ fontSize:20,fontWeight:800,fontFamily:'monospace',color }}>{fmt(Math.abs(val))}</div>
              </div>
          ))}
        </div>

        {/* Tabs + Filters */}
        <div style={{ background:'var(--bg-sidebar)',border:'1px solid rgba(255,255,255,0.05)',borderRadius:14,padding:'16px 18px',marginBottom:16 }}>
          <div style={{ display:'flex',gap:6,marginBottom:14,flexWrap:'wrap' }}>
            {[['ALL','Barchasi','#60a5fa'],['INCOME','Daromad','#4ade80'],['EXPENSE','Xarajat','#f87171']].map(([t,l,c]) => (
                <button key={t} onClick={()=>{setActiveTab(t);setPg(0);}}
                        style={{ padding:'6px 14px',borderRadius:8,border:`1px solid ${activeTab===t?c:'rgba(255,255,255,0.06)'}`,background:activeTab===t?`${c}18`:'transparent',color:activeTab===t?c:'#334155',fontSize:12,fontWeight:700,cursor:'pointer',fontFamily:'inherit',transition:'all 0.13s' }}>
                  {l}
                </button>
            ))}
          </div>
          <div style={{ display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(140px,1fr))',gap:8 }}>
            <FilterInput icon="fa-calendar-days" type="date" placeholder="Dan" value={filter.dateFrom} onChange={v=>setFilter(f=>({...f,dateFrom:v}))} />
            <FilterInput icon="fa-calendar-days" type="date" placeholder="Gacha" value={filter.dateTo} onChange={v=>setFilter(f=>({...f,dateTo:v}))} />
            <FilterSel icon="fa-wallet" value={filter.accountId} onChange={v=>{setFilter(f=>({...f,accountId:v}));setPg(0);}}>
              <option value="">Barcha hisoblar</option>
              {accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}
            </FilterSel>
            <FilterSel icon="fa-tag" value={filter.categoryId} onChange={v=>{setFilter(f=>({...f,categoryId:v}));setPg(0);}}>
              <option value="">Barcha kategoriyalar</option>
              {categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
            </FilterSel>
          </div>
        </div>

        {error && <ErrBox msg={error} onRetry={load} />}

        {loading ? <Loader /> : items.length === 0 ? (
            <EmptyTx onIncome={()=>openCreate('INCOME')} onExpense={()=>openCreate('EXPENSE')} />
        ) : (
            <>
              <div style={{ background:'var(--bg-sidebar)',border:'1px solid rgba(255,255,255,0.05)',borderRadius:14,overflow:'hidden' }}>
                <div style={{ overflowX:'auto' }}>
                  <table style={{ width:'100%',borderCollapse:'collapse',minWidth:560 }}>
                    <thead>
                    <tr style={{ borderBottom:'1px solid rgba(255,255,255,0.05)' }}>
                      {['Sana','Hisob','Kategoriya','Tavsif','Summa',''].map(h=>(
                          <th key={h} style={{ textAlign:'left',fontSize:9,fontWeight:700,color:'#1e3a5f',textTransform:'uppercase',letterSpacing:'0.7px',padding:'11px 14px',whiteSpace:'nowrap' }}>{h}</th>
                      ))}
                    </tr>
                    </thead>
                    <tbody>
                    {items.map(tx => (
                        <tr key={tx.id} style={{ borderBottom:'1px solid rgba(255,255,255,0.03)',transition:'background 0.13s' }}
                            onMouseEnter={e=>e.currentTarget.style.background='rgba(255,255,255,0.02)'}
                            onMouseLeave={e=>e.currentTarget.style.background='transparent'}>
                          <td style={{ padding:'10px 14px',whiteSpace:'nowrap' }}>
                            <div style={{ fontSize:12,color:'#94a3b8',fontFamily:'monospace' }}>{formatTxDate(tx)}</div>
                          </td>
                          <td style={{ padding:'10px 14px' }}>
                            <div style={{ fontSize:13,color:'#e2e8f0',maxWidth:120,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap' }}>{tx.accountName}</div>
                          </td>
                          <td style={{ padding:'10px 14px' }}>
                            {tx.categoryName ? (
                                <span style={{ fontSize:11,padding:'3px 9px',borderRadius:5,background:'rgba(255,255,255,0.06)',color:'#94a3b8' }}>{tx.categoryName}</span>
                            ) : <span style={{ color:'#1e3a5f',fontSize:12 }}>—</span>}
                          </td>
                          <td style={{ padding:'10px 14px',maxWidth:180 }}>
                            <div style={{ fontSize:12,color:'#475569',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap' }}>{maskDesc(tx.description)}</div>
                          </td>
                          <td style={{ padding:'10px 14px',whiteSpace:'nowrap' }}>
                        <span style={{ fontSize:14,fontWeight:800,fontFamily:'monospace',color:tx.type==='INCOME'?'#4ade80':'#f87171' }}>
                          {tx.type==='INCOME'?'+':'-'}{fmt(tx.amount)}
                          <span style={{ fontSize:10,fontWeight:600,marginLeft:4,color:'#1e3a5f' }}>{tx.currency}</span>
                        </span>
                          </td>
                          <td style={{ padding:'10px 14px' }}>
                            <div style={{ display:'flex',gap:5,justifyContent:'flex-end' }}>
                              {tx.type !== 'TRANSFER' && <>
                                <IBtn icon="fa-pen" color="#60a5fa" onClick={()=>openEdit(tx)} />
                                <IBtn icon="fa-trash" color="#f87171" onClick={()=>setDelId(tx.id)} />
                              </>}
                            </div>
                          </td>
                        </tr>
                    ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {totalPg > 1 && (
                  <div style={{ display:'flex',justifyContent:'center',alignItems:'center',gap:8,marginTop:14 }}>
                    <PgBtn disabled={pg===0} onClick={()=>setPg(p=>p-1)}><i className="fa-solid fa-chevron-left" /></PgBtn>
                    <span style={{ fontSize:12,color:'#1e3a5f',fontFamily:'monospace' }}>{pg+1} / {totalPg}</span>
                    <PgBtn disabled={pg>=totalPg-1} onClick={()=>setPg(p=>p+1)}><i className="fa-solid fa-chevron-right" /></PgBtn>
                  </div>
              )}
            </>
        )}

        {/* Create/Edit Modal */}
        {modal && (
            <Modal title={modal.mode==='create'?(form.type==='INCOME'?'Daromad qo\'shish':'Xarajat qo\'shish'):'Tranzaksiyani tahrirlash'} onClose={()=>setModal(null)}>
              <form onSubmit={handleSave}>
                {modal.mode === 'create' && (
                    <div style={{ display:'flex',gap:6,marginBottom:18 }}>
                      {[['INCOME','Daromad','#4ade80'],['EXPENSE','Xarajat','#f87171']].map(([t,l,c])=>(
                          <button key={t} type="button" onClick={()=>setForm(f=>({...f,type:t,categoryId:''}))}
                                  style={{ flex:1,padding:'9px',borderRadius:9,border:`1px solid ${form.type===t?c:'rgba(255,255,255,0.06)'}`,background:form.type===t?`${c}15`:'transparent',color:form.type===t?c:'#334155',fontWeight:700,fontSize:13,cursor:'pointer',fontFamily:'inherit' }}>
                            <i className={`fa-solid ${t==='INCOME'?'fa-arrow-trend-up':'fa-arrow-trend-down'}`} style={{ marginRight:6 }} />{l}
                          </button>
                      ))}
                    </div>
                )}

                <FG label="Hisob *" err={formErr.accountId}>
                  <FS icon="fa-wallet" value={form.accountId} onChange={e=>setForm(f=>({...f,accountId:e.target.value}))}>
                    <option value="">— Hisobni tanlang —</option>
                    {accounts.map(a=><option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}
                  </FS>
                </FG>

                <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr',gap:12 }}>
                  <FG label="Summa *" err={formErr.amount}>
                    <FI icon="fa-sack-dollar" type="number" min="0.01" step="0.01" placeholder="0.00" value={form.amount} onChange={e=>setForm(f=>({...f,amount:e.target.value}))} />
                  </FG>
                  <FG label="Sana *" err={formErr.date}>
                    <FI icon="fa-calendar" type="date" max={today()} value={form.date} onChange={e=>setForm(f=>({...f,date:e.target.value}))} />
                  </FG>
                </div>

                <FG label="Kategoriya *" err={formErr.categoryId}>
                  <FS icon="fa-tag" value={form.categoryId} onChange={e=>setForm(f=>({...f,categoryId:e.target.value}))}>
                    <option value="">— Kategoriyani tanlang —</option>
                    {categories.filter(c=>!c.type||c.type===form.type).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
                  </FS>
                </FG>

                <FG label={
                  <span style={{display:'flex',alignItems:'center',gap:6}}>
                  Tavsif (ixtiyoriy)
                  <span style={{
                    fontSize:9,fontWeight:700,padding:'2px 6px',
                    background:'rgba(26,111,232,0.12)',
                    border:'1px solid rgba(26,111,232,0.2)',
                    borderRadius:4,color:'#60a5fa',
                    display:'flex',alignItems:'center',gap:3
                  }}>
                    <i className="fa-solid fa-wand-magic-sparkles" style={{fontSize:8}}/>
                    AI avtomatik kategoriya tanlaydi
                  </span>
                </span>
                }>
                  <FI icon="fa-pen-to-square" placeholder="Masalan: Korzinka supermarket, Yandex taksi... (AI kategoriya tanlaydi)" value={form.description} onChange={e=>{setForm(f=>({...f,description:e.target.value}));setAiSuggestion(null);}} />
                  {/* AI hint — description bo'sh bo'lsa */}
                  {!form.description && !aiLoading && !aiSuggestion && (
                      <div style={{marginTop:5,fontSize:10,color:'#475569',display:'flex',alignItems:'center',gap:5}}>
                        <i className="fa-solid fa-lightbulb" style={{color:'#fbbf24',fontSize:10}}/>
                        Tavsif yozsangiz, AI avtomatik kategoriyani taklif qiladi
                      </div>
                  )}
                  {/* AI kategoriya taklifi */}
                  {aiLoading && (
                      <div style={{marginTop:6,fontSize:11,color:'#60a5fa',display:'flex',alignItems:'center',gap:5}}>
                        <i className="fa-solid fa-spinner fa-spin" style={{fontSize:10}}/> AI tahlil qilmoqda...
                      </div>
                  )}
                  {aiSuggestion && !aiLoading && (
                      <div onClick={()=>{
                        // Kategoriyani topib tanlaymiz
                        const cat = categories.find(c=>c.name===aiSuggestion.category);
                        if(cat) setForm(f=>({...f, categoryId: String(cat.id)}));
                        setAiSuggestion(null);
                      }} style={{
                        marginTop:6,padding:'7px 10px',
                        background:'rgba(26,111,232,0.08)',
                        border:'1px solid rgba(26,111,232,0.2)',
                        borderRadius:8,cursor:'pointer',
                        display:'flex',alignItems:'center',gap:8,
                        transition:'background 0.15s'
                      }}
                           onMouseEnter={e=>e.currentTarget.style.background='rgba(26,111,232,0.15)'}
                           onMouseLeave={e=>e.currentTarget.style.background='rgba(26,111,232,0.08)'}
                      >
                        <i className="fa-solid fa-wand-magic-sparkles" style={{color:'#60a5fa',fontSize:12,flexShrink:0}}/>
                        <div style={{flex:1}}>
                          <span style={{fontSize:11,color:'#60a5fa',fontWeight:700}}>AI taklifi: </span>
                          <span style={{fontSize:11,color:'var(--text-primary)',fontWeight:600}}>{aiSuggestion.category}</span>
                          <span style={{fontSize:10,color:'var(--text-dim)',marginLeft:6}}>({Math.round(aiSuggestion.confidence*100)}%)</span>
                        </div>
                        <span style={{fontSize:9,color:'#60a5fa',fontWeight:700}}>TANLASH →</span>
                      </div>
                  )}
                </FG>

                <div style={{ display:'flex',gap:10,marginTop:4 }}>
                  <button type="button" onClick={()=>setModal(null)} style={cancelBtnStyle}>Bekor</button>
                  <button type="submit" disabled={saving} style={saveBtnStyle(saving)}>
                    {saving?'Saqlanmoqda...':modal.mode==='create'?'Saqlash':'Yangilash'}
                  </button>
                </div>
              </form>
            </Modal>
        )}

        {/* Delete confirm */}
        {delId && (
            <ConfirmModal
                icon="fa-trash" color="#f87171"
                title="O'chirishni tasdiqlang"
                desc="Tranzaksiya o'chiriladi va balans tiklanadi. Bu amal qaytarib bo'lmaydi."
                onCancel={()=>setDelId(null)}
                onConfirm={handleDelete}
                saving={saving}
                confirmLabel="O'chirish"
            />
        )}
      </div>
  );
}

/* ─── Shared micro components ─── */
export function Toast({ msg, ok }) {
  return (
      <div style={{ position:'fixed',top:20,right:20,zIndex:99999,background:ok?'#071a10':'#1a0808',border:`1px solid ${ok?'rgba(34,197,94,0.35)':'rgba(239,68,68,0.35)'}`,borderRadius:12,padding:'12px 18px',color:ok?'#86efac':'#fca5a5',fontSize:13,display:'flex',alignItems:'center',gap:8,boxShadow:'0 8px 28px rgba(0,0,0,0.5)',animation:'fadeUp 0.2s ease',maxWidth:320 }}>
        <i className={`fa-solid ${ok?'fa-circle-check':'fa-circle-exclamation'}`} />
        {msg}
      </div>
  );
}
export function Loader() {
  return <div style={{ display:'flex',justifyContent:'center',padding:60 }}><div style={{ width:26,height:26,border:'2.5px solid rgba(255,255,255,0.06)',borderTop:'2.5px solid #1a6fe8',borderRadius:'50%',animation:'spin 0.7s linear infinite' }} /></div>;
}
export function ErrBox({ msg, onRetry }) {
  return (
      <div style={{ display:'flex',alignItems:'center',gap:10,padding:'12px 16px',background:'rgba(239,68,68,0.08)',border:'1px solid rgba(239,68,68,0.2)',borderRadius:10,color:'#f87171',fontSize:13,marginBottom:16 }}>
        <i className="fa-solid fa-triangle-exclamation" /> {msg}
        {onRetry && <button onClick={onRetry} style={{ marginLeft:'auto',background:'none',border:'none',color:'#f87171',cursor:'pointer',fontSize:12,display:'flex',alignItems:'center',gap:5 }}><i className="fa-solid fa-rotate-right" /> Qayta</button>}
      </div>
  );
}
export function FG({ label, err, children }) {
  return (
      <div style={{ marginBottom:14 }}>
        {label && <label style={{ display:'block',fontSize:10,fontWeight:700,color:'#1e3a5f',marginBottom:6,textTransform:'uppercase',letterSpacing:'0.5px' }}>{label}</label>}
        {children}
        {err && <div style={{ fontSize:11,color:'#f87171',marginTop:4 }}><i className="fa-solid fa-circle-exclamation" style={{ marginRight:4 }} />{err}</div>}
      </div>
  );
}
export function FI({ icon, ...p }) {
  return (
      <div style={{ position:'relative' }}>
        {icon && <i className={`fa-solid ${icon}`} style={{ position:'absolute',left:12,top:'50%',transform:'translateY(-50%)',fontSize:12,color:'#1e3a5f',pointerEvents:'none',zIndex:1 }} />}
        <input style={{ width:'100%',background:'rgba(255,255,255,0.04)',border:'1px solid var(--border)',borderRadius:10,padding:`11px 13px 11px ${icon?'36px':'13px'}`,fontFamily:"'Sora',sans-serif",fontSize:13,color:'var(--text-primary)',boxSizing:'border-box',outline:'none',transition:'border-color 0.18s,box-shadow 0.18s' }}
               onFocus={e=>{e.target.style.borderColor='rgba(26,111,232,0.5)';e.target.style.boxShadow='0 0 0 3px rgba(26,111,232,0.1)';}}
               onBlur={e=>{e.target.style.borderColor='var(--border)';e.target.style.boxShadow='none';}}
               {...p} />
      </div>
  );
}
export function FS({ icon, children, ...p }) {
  return (
      <div style={{ position:'relative' }}>
        {icon && <i className={`fa-solid ${icon}`} style={{ position:'absolute',left:12,top:'50%',transform:'translateY(-50%)',fontSize:12,color:'#1e3a5f',pointerEvents:'none',zIndex:1 }} />}
        <select style={{ width:'100%',background:'var(--bg-card)',border:'1px solid var(--border)',borderRadius:10,padding:`11px 36px 11px ${icon?'36px':'13px'}`,fontFamily:"'Sora',sans-serif",fontSize:13,color:'var(--text-primary)',outline:'none',appearance:'none',cursor:'pointer',boxSizing:'border-box' }} {...p}>{children}</select>
        <i className="fa-solid fa-chevron-down" style={{ position:'absolute',right:11,top:'50%',transform:'translateY(-50%)',fontSize:10,color:'#1e3a5f',pointerEvents:'none' }} />
      </div>
  );
}
export function IBtn({ icon, color, onClick, tip }) {
  const [h,setH] = useState(false);
  return (
      <button onClick={onClick} title={tip} onMouseEnter={()=>setH(true)} onMouseLeave={()=>setH(false)}
              style={{ width:28,height:28,background:h?`${color}22`:`${color}11`,border:`1px solid ${h?`${color}44`:'transparent'}`,borderRadius:7,color,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',transition:'all 0.13s',flexShrink:0 }}>
        <i className={`fa-solid ${icon}`} style={{ fontSize:11 }} />
      </button>
  );
}
export function PgBtn({ children, ...p }) {
  return (
      <button style={{ width:30,height:30,background:'rgba(255,255,255,0.04)',border:'1px solid rgba(255,255,255,0.07)',borderRadius:8,color:'#64748b',cursor:p.disabled?'not-allowed':'pointer',display:'flex',alignItems:'center',justifyContent:'center',fontSize:11,transition:'all 0.13s' }} {...p}>{children}</button>
  );
}
export function Modal({ title, onClose, children, width=460 }) {
  return (
      <div style={{ position:'fixed',inset:0,zIndex:9999,background:'rgba(0,0,0,0.78)',backdropFilter:'blur(6px)',display:'flex',alignItems:'center',justifyContent:'center',padding:16 }}
           onClick={e=>e.target===e.currentTarget&&onClose()}>
        <div style={{ background:'var(--bg-card)',border:'1px solid var(--border)',borderRadius:22,padding:'clamp(20px,4vw,28px)',width:'100%',maxWidth:width,maxHeight:'92vh',overflowY:'auto',animation:'fadeUp 0.2s ease' }}>
          <div style={{ display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:20 }}>
            <h2 style={{ fontSize:16,fontWeight:800,margin:0 }}>{title}</h2>
            <button onClick={onClose} style={{ background:'var(--border)',border:'none',color:'var(--text-muted)',width:28,height:28,borderRadius:7,cursor:'pointer',fontSize:13 }}>
              <i className="fa-solid fa-xmark" />
            </button>
          </div>
          {children}
        </div>
      </div>
  );
}
export function ConfirmModal({ icon, color, title, desc, onCancel, onConfirm, saving, confirmLabel='Tasdiqlash' }) {
  return (
      <div style={{ position:'fixed',inset:0,zIndex:10000,background:'rgba(0,0,0,0.78)',backdropFilter:'blur(6px)',display:'flex',alignItems:'center',justifyContent:'center',padding:16 }}
           onClick={e=>e.target===e.currentTarget&&onCancel()}>
        <div style={{ background:'var(--bg-card)',border:`1px solid ${color}22`,borderRadius:20,padding:28,maxWidth:340,width:'100%',textAlign:'center',animation:'fadeUp 0.2s ease' }}>
          <div style={{ width:48,height:48,background:`${color}18`,border:`1px solid ${color}28`,borderRadius:13,display:'flex',alignItems:'center',justifyContent:'center',margin:'0 auto 14px',fontSize:20 }}>
            <i className={`fa-solid ${icon}`} style={{ color }} />
          </div>
          <h3 style={{ fontSize:15,fontWeight:800,margin:'0 0 8px' }}>{title}</h3>
          <p style={{ fontSize:12,color:'#1e3a5f',marginBottom:20,lineHeight:1.6 }}>{desc}</p>
          <div style={{ display:'flex',gap:10 }}>
            <button onClick={onCancel} style={cancelBtnStyle}>Bekor</button>
            <button onClick={onConfirm} disabled={saving} style={{ flex:1,padding:'10px',background:`${color}18`,border:`1px solid ${color}30`,borderRadius:9,color,cursor:'pointer',fontFamily:'inherit',fontWeight:700,fontSize:13 }}>
              {saving?'...' : confirmLabel}
            </button>
          </div>
        </div>
      </div>
  );
}
const cancelBtnStyle = { flex:1,padding:'10px',background:'rgba(255,255,255,0.04)',border:'1px solid rgba(255,255,255,0.07)',borderRadius:9,color:'#64748b',cursor:'pointer',fontFamily:'inherit',fontWeight:600,fontSize:13 };
const saveBtnStyle = (saving) => ({ flex:2,padding:'10px',background:'linear-gradient(135deg,#1a6fe8,#22c55e)',border:'none',borderRadius:9,color:'#fff',fontWeight:700,fontSize:13,cursor:saving?'not-allowed':'pointer',fontFamily:'inherit',opacity:saving?0.7:1 });

function FilterInput({ icon, onChange, ...p }) {
  return (
      <div style={{ position:'relative' }}>
        <i className={`fa-solid ${icon}`} style={{ position:'absolute',left:10,top:'50%',transform:'translateY(-50%)',fontSize:11,color:'#1e3a5f',pointerEvents:'none' }} />
        <input style={{ width:'100%',background:'var(--border-subtle)',border:'1px solid var(--border)',borderRadius:8,padding:'7px 10px 7px 30px',fontFamily:"'Sora',sans-serif",fontSize:12,color:'#94a3b8',outline:'none',boxSizing:'border-box' }}
               onChange={e=>onChange(e.target.value)} {...p} />
      </div>
  );
}
function FilterSel({ icon, onChange, children, ...p }) {
  return (
      <div style={{ position:'relative' }}>
        <i className={`fa-solid ${icon}`} style={{ position:'absolute',left:10,top:'50%',transform:'translateY(-50%)',fontSize:11,color:'#1e3a5f',pointerEvents:'none',zIndex:1 }} />
        <select style={{ width:'100%',background:'var(--bg-sidebar)',border:'1px solid rgba(255,255,255,0.06)',borderRadius:8,padding:'7px 28px 7px 30px',fontFamily:"'Sora',sans-serif",fontSize:12,color:'#94a3b8',outline:'none',appearance:'none',cursor:'pointer',boxSizing:'border-box' }}
                onChange={e=>onChange(e.target.value)} {...p}>{children}</select>
        <i className="fa-solid fa-chevron-down" style={{ position:'absolute',right:9,top:'50%',transform:'translateY(-50%)',fontSize:9,color:'#1e3a5f',pointerEvents:'none' }} />
      </div>
  );
}
function EmptyTx({ onIncome, onExpense }) {
  return (
      <div style={{ textAlign:'center',padding:'70px 24px',color:'#1e3a5f' }}>
        <i className="fa-solid fa-receipt" style={{ fontSize:38,marginBottom:14,display:'block' }} />
        <div style={{ fontSize:16,fontWeight:700,color:'#334155',marginBottom:8 }}>Tranzaksiyalar yo'q</div>
        <div style={{ fontSize:13,marginBottom:24 }}>Birinchi daromad yoki xarajatni kiriting</div>
        <div style={{ display:'flex',gap:10,justifyContent:'center',flexWrap:'wrap' }}>
          <button onClick={onIncome} style={{ padding:'9px 18px',background:'rgba(34,197,94,0.1)',border:'1px solid rgba(34,197,94,0.25)',borderRadius:9,color:'#4ade80',fontWeight:700,fontSize:12,cursor:'pointer',fontFamily:'inherit' }}><i className="fa-solid fa-plus" style={{ marginRight:6 }} />Daromad</button>
          <button onClick={onExpense} style={{ padding:'9px 18px',background:'rgba(239,68,68,0.1)',border:'1px solid rgba(239,68,68,0.25)',borderRadius:9,color:'#f87171',fontWeight:700,fontSize:12,cursor:'pointer',fontFamily:'inherit' }}><i className="fa-solid fa-plus" style={{ marginRight:6 }} />Xarajat</button>
        </div>
      </div>
  );
}