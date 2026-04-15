import { useState, useEffect, useCallback } from 'react';
import { categoryApi } from '../api/services';
import { useApp } from '../context/AppContext';
import { Toast, Loader, ErrBox, FG, FI, FS, IBtn, Modal, ConfirmModal } from './Transactions';

const PRESET_COLORS = [
  '#f87171','#fb923c','#fbbf24','#a3e635','#4ade80','#34d399',
  '#22d3ee','#60a5fa','#818cf8','#c084fc','#f472b6','#94a3b8',
];

export default function Categories() {
  const { t } = useApp();
  const [items, setItems]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]   = useState(null);
  const [modal, setModal]   = useState(null);
  const [delId, setDelId]   = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast]   = useState(null);
  const [filterType, setFilterType] = useState('');

  const EMPTY = { name: '', type: 'EXPENSE', color: '#60a5fa' };
  const [form, setForm] = useState(EMPTY);
  const [formErr, setFormErr] = useState({});

  const showToast = (msg, ok = true) => { setToast({ msg, ok }); setTimeout(() => setToast(null), 3000); };

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const data = await categoryApi.getAll(filterType || undefined);
      setItems(Array.isArray(data) ? data : []);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, [filterType]);

  useEffect(() => { load(); }, [load]);

  function validate() {
    const e = {};
    if (!form.name.trim()) e.name = "Nom kiritilishi shart";
    if (!form.type) e.type = "Turni tanlang";
    return e;
  }

  async function handleSave(ev) {
    ev.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setFormErr(errs); return; }
    setSaving(true);
    try {
      const body = { name: form.name.trim(), type: form.type, color: form.color };
      if (modal.mode === 'create') {
        await categoryApi.create(body);
        showToast("Kategoriya qo'shildi");
      } else {
        await categoryApi.update(modal.data.id, body);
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
      await categoryApi.delete(delId);
      showToast("O'chirildi");
      setDelId(null);
      load();
    } catch (err) { showToast(err.message, false); }
    finally { setSaving(false); }
  }

  const openCreate = () => { setForm(EMPTY); setFormErr({}); setModal({ mode: 'create' }); };
  const openEdit = (c) => {
    setForm({ name: c.name, type: c.type, color: c.color || '#60a5fa' });
    setFormErr({});
    setModal({ mode: 'edit', data: c });
  };

  const cancelBtnStyle = { flex:1,padding:'10px',background:'var(--bg-secondary)',border:'1px solid var(--border)',borderRadius:9,color:'var(--text-muted)',cursor:'pointer',fontFamily:'inherit',fontWeight:600,fontSize:13 };
  const saveBtnStyle = (s) => ({flex:2,padding:'10px',background:'linear-gradient(135deg,#1a6fe8,#22c55e)',border:'none',borderRadius:9,color:'#fff',fontWeight:700,fontSize:13,cursor:s?'not-allowed':'pointer',fontFamily:'inherit',opacity:s?0.7:1});

  const grouped = { INCOME: items.filter(c => c.type === 'INCOME'), EXPENSE: items.filter(c => c.type === 'EXPENSE'), TRANSFER: items.filter(c => c.type === 'TRANSFER') };
  const typeLabels = { INCOME: t('income'), EXPENSE: t('expense'), TRANSFER: "O'tkazma" };
  const typeColors = { INCOME: '#4ade80', EXPENSE: '#f87171', TRANSFER: '#60a5fa' };

  return (
    <div style={{ padding:'clamp(16px,4vw,32px)', maxWidth:900, margin:'0 auto' }}>
      <style>{`@keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}`}</style>
      {toast && <Toast {...toast} />}

      <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', marginBottom:24, gap:12, flexWrap:'wrap' }}>
        <div>
          <h1 style={{ fontSize:'clamp(20px,3vw,26px)', fontWeight:800, margin:0, color:'var(--text-primary)' }}>{t('categories_title')}</h1>
          <p style={{ fontSize:12, color:'var(--text-dim)', marginTop:4, fontFamily:'monospace' }}>{items.length} ta kategoriya</p>
        </div>
        <button onClick={openCreate} style={{ padding:'10px 18px', background:'linear-gradient(135deg,#1a6fe8,#22c55e)', border:'none', borderRadius:11, color:'#fff', fontWeight:700, fontSize:13, cursor:'pointer', fontFamily:'inherit', display:'flex', alignItems:'center', gap:7 }}>
          <i className="fa-solid fa-plus" /> {t('new_category')}
        </button>
      </div>

      {/* Filter */}
      <div style={{ display:'flex', gap:8, marginBottom:20, flexWrap:'wrap' }}>
        {[['', t('all')], ['INCOME', t('income')], ['EXPENSE', t('expense')], ['TRANSFER', "O'tkazma"]].map(([v, l]) => (
          <button key={v} onClick={() => setFilterType(v)}
            style={{ padding:'6px 14px', borderRadius:8, border:`1px solid ${filterType===v?'rgba(26,111,232,0.4)':'var(--border)'}`, background:filterType===v?'rgba(26,111,232,0.12)':'transparent', color:filterType===v?'#60a5fa':'var(--text-muted)', fontSize:12, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>
            {l}
          </button>
        ))}
      </div>

      {error && <ErrBox msg={error} onRetry={load} />}
      {loading ? <Loader /> : items.length === 0 ? (
        <div style={{ textAlign:'center', padding:'70px 24px', color:'var(--text-dim)' }}>
          <i className="fa-solid fa-tag" style={{ fontSize:38, marginBottom:14, display:'block' }} />
          <div style={{ fontSize:15, fontWeight:700, color:'var(--text-muted)', marginBottom:6 }}>Kategoriyalar yo'q</div>
        </div>
      ) : (
        <div style={{ display:'flex', flexDirection:'column', gap:20 }}>
          {Object.entries(grouped).filter(([, arr]) => arr.length > 0 && (!filterType || filterType === Object.keys(grouped).find(k => grouped[k] === arr))).map(([type, cats]) => (
            <div key={type}>
              <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:12 }}>
                <span style={{ fontSize:11, fontWeight:700, color:typeColors[type], letterSpacing:'1.5px', textTransform:'uppercase', fontFamily:'monospace' }}>{typeLabels[type]}</span>
                <span style={{ fontSize:11, color:'var(--text-dim)', fontFamily:'monospace' }}>({cats.length})</span>
              </div>
              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(200px,1fr))', gap:10 }}>
                {cats.map(c => (
                  <div key={c.id} style={{ background:'var(--bg-card)', border:`1px solid var(--border)`, borderRadius:12, padding:'14px 16px', display:'flex', alignItems:'center', gap:12, transition:'all 0.15s' }}
                    onMouseEnter={e => e.currentTarget.style.borderColor = c.color || typeColors[type]}
                    onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border)'}>
                    <div style={{ width:36, height:36, borderRadius:10, background:`${c.color || typeColors[type]}22`, border:`1px solid ${c.color || typeColors[type]}44`, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                      <i className="fa-solid fa-tag" style={{ color: c.color || typeColors[type], fontSize:14 }} />
                    </div>
                    <div style={{ flex:1, minWidth:0 }}>
                      <div style={{ fontSize:13, fontWeight:700, color:'var(--text-primary)', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>{c.name}</div>
                      {c.isDefault && <span style={{ fontSize:9, color:'#fbbf24', fontFamily:'monospace', fontWeight:700 }}>{t('default_category')}</span>}
                    </div>
                    {!c.isDefault && (
                      <div style={{ display:'flex', gap:4, flexShrink:0 }}>
                        <IBtn icon="fa-pen" color="#60a5fa" onClick={() => openEdit(c)} />
                        <IBtn icon="fa-trash" color="#f87171" onClick={() => setDelId(c.id)} />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {modal && (
        <Modal title={modal.mode === 'create' ? t('new_category') : "Kategoriyani tahrirlash"} onClose={() => setModal(null)}>
          <form onSubmit={handleSave}>
            <FG label={`${t('category_name')} *`} err={formErr.name}>
              <FI icon="fa-tag" placeholder="Masalan: Oziq-ovqat" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
            </FG>
            <FG label={`${t('category_type')} *`} err={formErr.type}>
              <FS icon="fa-list" value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value }))}>
                <option value="INCOME">{t('income')}</option>
                <option value="EXPENSE">{t('expense')}</option>
                <option value="TRANSFER">O'tkazma</option>
              </FS>
            </FG>
            <FG label={t('category_color')}>
              <div style={{ display:'flex', gap:8, flexWrap:'wrap', padding:'4px 0' }}>
                {PRESET_COLORS.map(color => (
                  <button key={color} type="button" onClick={() => setForm(f => ({ ...f, color }))}
                    style={{ width:28, height:28, borderRadius:7, background:color, border:form.color===color?'3px solid white':'2px solid transparent', cursor:'pointer', flexShrink:0, transition:'all 0.15s' }} />
                ))}
              </div>
              <div style={{ display:'flex', alignItems:'center', gap:10, marginTop:8 }}>
                <input type="color" value={form.color} onChange={e => setForm(f => ({ ...f, color: e.target.value }))}
                  style={{ width:36, height:36, borderRadius:8, border:'none', cursor:'pointer', background:'none' }} />
                <span style={{ fontSize:12, color:'var(--text-muted)', fontFamily:'monospace' }}>{form.color}</span>
              </div>
            </FG>
            <div style={{ display:'flex', gap:10 }}>
              <button type="button" onClick={() => setModal(null)} style={cancelBtnStyle}>{t('cancel')}</button>
              <button type="submit" disabled={saving} style={saveBtnStyle(saving)}>{saving ? t('saving') : t('save')}</button>
            </div>
          </form>
        </Modal>
      )}

      {delId && <ConfirmModal icon="fa-trash" color="#f87171" title="O'chirishni tasdiqlang" desc="Bu kategoriya o'chiriladi." onCancel={() => setDelId(null)} onConfirm={handleDelete} saving={saving} confirmLabel={t('delete')} />}
    </div>
  );
}
