/**
 * DASHBOARD PAGE
 *
 * Backend endpointlar:
 *   GET /api/accounts
 *     → ApiResponse<List<AccountResponse>>
 *     AccountResponse: { id, name, type, currency, balance, initialBalance, color, archived, createdAt, cardExpiresAt }
 *
 *   GET /api/transactions?page=0&size=8
 *     → ApiResponse<PageResponse<TransactionResponse>>
 *     PageResponse: { content, page, size, totalElements, totalPages, last }
 *     TransactionResponse: { id, accountId, accountName, type, amount, currency, categoryId, categoryName, description, date }
 *
 *   GET /api/stats/summary?dateFrom=YYYY-MM-DD&dateTo=YYYY-MM-DD
 *     → ApiResponse<SummaryResponse>
 *     SummaryResponse: { totalIncome, totalExpense, netBalance, currency, dateFrom, dateTo }
 *     ⚠️ dateFrom va dateTo MAJBURIY parametrlar
 */
import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { accountApi, transactionApi, statsApi, aiApi } from '../api/services';
import { useApp } from '../context/AppContext';

function monthStart() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
}
function monthEnd() {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().slice(0, 10);
}
function fmtNum(n) {
    return Number(n || 0).toLocaleString('uz-UZ', { maximumFractionDigits: 0 });
}

const TYPE_META = {
    CASH:        { icon: 'fa-money-bill-wave', color: '#f59e0b' },
    DEBIT_CARD:  { icon: 'fa-credit-card',      color: '#60a5fa' },
    CREDIT_CARD: { icon: 'fa-credit-card',      color: '#f87171' },
    SAVINGS:     { icon: 'fa-piggy-bank',       color: '#22c55e' },
    WALLET:      { icon: 'fa-wallet',           color: '#8b5cf6' },
};

export default function Dashboard() {
    const { theme } = useApp();
    const navigate = useNavigate();
    const onNavigate = (page) => navigate('/' + page);
    const isDark = theme === 'dark';

    const [accounts,     setAccounts]     = useState([]);
    const [transactions, setTransactions] = useState([]);
    const [stats,        setStats]        = useState(null);
    const [statsErr,     setStatsErr]     = useState(false);
    const [loading,      setLoading]      = useState(true);
    const [error,        setError]        = useState(null);
    const [aiInsight,    setAiInsight]    = useState(null);
    const [aiAlerts,     setAiAlerts]     = useState([]);
    const [aiLoading,    setAiLoading]    = useState(true);

    const loadAll = useCallback(async () => {
        setLoading(true); setError(null); setStatsErr(false);
        try {
            // accounts va transactions parallel yuk — ikkalasi ham muvaffaqiyatli bo'lishi kerak
            const [accs, txPage] = await Promise.all([
                accountApi.getAll(),
                transactionApi.getAll({ page: 0, size: 8 }),
            ]);

            // AccountResponse ro'yxati — to'g'ridan-to'g'ri array
            setAccounts(Array.isArray(accs) ? accs : []);

            // PageResponse<TransactionResponse> → .content field
            const txList = Array.isArray(txPage)
                ? txPage
                : Array.isArray(txPage?.content)
                    ? txPage.content
                    : [];
            setTransactions(txList);

            // Stats alohida try-catch — xato bersa dashboardni bloklamamiz
            try {
                const summary = await statsApi.getSummary({
                    dateFrom: monthStart(),
                    dateTo:   monthEnd(),
                });
                setStats(summary);
            } catch {
                setStatsErr(true);
            }
        } catch (e) {
            setError(e?.message || "Server bilan bog'lanib bo'lmadi");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { loadAll(); }, [loadAll]);

    useEffect(() => {
        setAiLoading(true);
        Promise.allSettled([
            aiApi.getAlerts().then(d => setAiAlerts(Array.isArray(d) ? d : [])),
            aiApi.getMonthlyInsight().then(d => setAiInsight(d)),
        ]).finally(() => setAiLoading(false));
    }, []);

    // Umumiy UZS balans (boshqa valyutalar alohida)
    const uzsTotalBalance = accounts.reduce((s, a) =>
        a.currency === 'UZS' ? s + Number(a.balance || 0) : s, 0);
    const multiCurrency = accounts.some(a => a.currency !== 'UZS');

    const income  = Number(stats?.totalIncome  || 0);
    const expense = Number(stats?.totalExpense || 0);

    const cardBg     = isDark ? '#0d1829' : '#ffffff';
    const cardBorder = isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.08)';

    if (loading) return (
        <div style={{ display:'flex', alignItems:'center', justifyContent:'center', minHeight:'60vh', flexDirection:'column', gap:14 }}>
            <div style={{ width:36, height:36, border:`3px solid ${isDark?'rgba(255,255,255,0.08)':'rgba(0,0,0,0.08)'}`, borderTop:'3px solid #1a6fe8', borderRadius:'50%', animation:'spin 0.7s linear infinite' }} />
            <span style={{ color:'var(--text-muted)', fontSize:13 }}>Yuklanmoqda...</span>
        </div>
    );

    if (error) return (
        <div style={{ padding:'clamp(16px,4vw,32px)', maxWidth:480, margin:'60px auto', textAlign:'center' }}>
            <div style={{ width:56, height:56, borderRadius:16, background:'rgba(248,113,113,0.1)', border:'1px solid rgba(248,113,113,0.2)', display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 16px' }}>
                <i className="fa-solid fa-triangle-exclamation" style={{ fontSize:22, color:'#f87171' }} />
            </div>
            <div style={{ fontSize:15, fontWeight:700, color:'var(--text-primary)', marginBottom:8 }}>Xatolik yuz berdi</div>
            <div style={{ fontSize:13, color:'var(--text-muted)', marginBottom:20 }}>{error}</div>
            <button onClick={loadAll} style={{ padding:'10px 24px', background:'linear-gradient(135deg,#1a6fe8,#22c55e)', border:'none', borderRadius:10, color:'#fff', fontWeight:700, fontSize:13, cursor:'pointer', fontFamily:'inherit' }}>
                <i className="fa-solid fa-rotate-right" style={{ marginRight:8 }}/>Qayta urinish
            </button>
        </div>
    );

    return (
        <div style={{ padding:'clamp(16px,4vw,32px)' }}>

            {/* Header */}
            <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', marginBottom:22, flexWrap:'wrap', gap:12 }}>
                <div>
                    <h1 style={{ fontSize:'clamp(18px,3vw,24px)', fontWeight:800, margin:0, color:'var(--text-primary)' }}>Bosh sahifa</h1>
                    <p style={{ fontSize:12, color:'var(--text-dim)', margin:'4px 0 0' }}>
                        {new Date().toLocaleDateString('uz-UZ', { weekday:'long', day:'numeric', month:'long' })}
                    </p>
                </div>
                <button onClick={() => onNavigate('transactions')} style={{ padding:'9px 18px', background:'linear-gradient(135deg,#1a6fe8,#22c55e)', border:'none', borderRadius:10, color:'#fff', fontWeight:700, fontSize:13, cursor:'pointer', fontFamily:'inherit', display:'flex', alignItems:'center', gap:7 }}>
                    <i className="fa-solid fa-plus" style={{ fontSize:11 }}/>Tranzaksiya
                </button>
            </div>

            {/* Statistika kartlari */}
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(148px,1fr))', gap:12, marginBottom:20 }}>
                <StatCard icon="fa-wallet"          color="#60a5fa" label={multiCurrency?'Balans (UZS)':'Umumiy balans'} value={`${fmtNum(uzsTotalBalance)} UZS`} isDark={isDark} />
                <StatCard icon="fa-arrow-trend-up"  color="#4ade80" label="Daromad (oy)"  value={statsErr ? '—' : `${fmtNum(income)} UZS`}  isDark={isDark} />
                <StatCard icon="fa-arrow-trend-down" color="#f87171" label="Xarajat (oy)" value={statsErr ? '—' : `${fmtNum(expense)} UZS`} isDark={isDark} />
                <StatCard icon="fa-building-columns" color="#a78bfa" label="Hisoblar"     value={accounts.length}                            isDark={isDark} />
            </div>

            {/* AI Ogohlantirishlar */}
            {aiAlerts.length > 0 && (
                <div style={{ marginBottom:16, display:'flex', flexDirection:'column', gap:8 }}>
                    {aiAlerts.map((alert, i) => (
                        <div key={i} style={{
                            padding:'11px 14px',
                            background: alert.type==='HIGH_SPENDING' ? 'rgba(239,68,68,0.07)' : 'rgba(245,158,11,0.07)',
                            border: `1px solid ${alert.type==='HIGH_SPENDING' ? 'rgba(239,68,68,0.2)' : 'rgba(245,158,11,0.2)'}`,
                            borderRadius:10, fontSize:12,
                            color: alert.type==='HIGH_SPENDING' ? '#fca5a5' : '#fbbf24',
                            display:'flex', alignItems:'flex-start', gap:9,
                        }}>
                            <i className={`fa-solid ${alert.type==='HIGH_SPENDING' ? 'fa-triangle-exclamation' : 'fa-bell'}`} style={{ marginTop:1, flexShrink:0 }}/>
                            <span>{alert.message}</span>
                        </div>
                    ))}
                </div>
            )}

            {/* Stats xatosi eslatmasi */}
            {statsErr && (
                <div style={{ marginBottom:16, padding:'10px 14px', background:'rgba(251,191,36,0.07)', border:'1px solid rgba(251,191,36,0.18)', borderRadius:10, fontSize:12, color:'#fbbf24', display:'flex', alignItems:'center', gap:8 }}>
                    <i className="fa-solid fa-circle-info"/>
                    Oylik statistika yuklanmadi
                    <button onClick={loadAll} style={{ marginLeft:'auto', background:'none', border:'none', color:'#fbbf24', fontSize:12, cursor:'pointer', fontFamily:'inherit', textDecoration:'underline' }}>Qayta</button>
                </div>
            )}

            {/* Kontent */}
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(280px,1fr))', gap:20 }}>

                {/* AI Oylik Tahlil — skeleton yoki real kontent */}
                {aiLoading ? (
                    // Skeleton animatsiya
                    <div style={{ background:cardBg, border:'1px solid rgba(26,111,232,0.15)', borderRadius:16, padding:20 }}>
                        <style>{`
              @keyframes shimmer {
                0%   { background-position: -400px 0; }
                100% { background-position: 400px 0; }
              }
              .sk {
                background: linear-gradient(90deg,
                  rgba(255,255,255,0.04) 25%,
                  rgba(255,255,255,0.09) 50%,
                  rgba(255,255,255,0.04) 75%
                );
                background-size: 400px 100%;
                animation: shimmer 1.4s ease infinite;
                border-radius: 6px;
              }
            `}</style>
                        {/* Header skeleton */}
                        <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:16 }}>
                            <div className="sk" style={{ width:34, height:34, borderRadius:9, flexShrink:0 }}/>
                            <div style={{ flex:1 }}>
                                <div className="sk" style={{ height:13, width:'55%', marginBottom:6 }}/>
                                <div className="sk" style={{ height:10, width:'30%' }}/>
                            </div>
                        </div>
                        {/* Summary skeleton */}
                        <div className="sk" style={{ height:36, marginBottom:12, borderRadius:8 }}/>
                        {/* Lines skeleton */}
                        {[80, 65, 72].map((w, i) => (
                            <div key={i} style={{ display:'flex', gap:8, marginBottom:8, alignItems:'center' }}>
                                <div className="sk" style={{ width:14, height:14, borderRadius:3, flexShrink:0 }}/>
                                <div className="sk" style={{ height:11, width:`${w}%` }}/>
                            </div>
                        ))}
                    </div>
                ) : aiInsight && aiInsight.insights && aiInsight.insights.length > 0
                && !String(aiInsight.insights[0]).toLowerCase().includes('groq')
                && !String(aiInsight.insights[0]).toLowerCase().includes('xato') ? (
                    // Real kontent
                    <div style={{ background:cardBg, border:'1px solid rgba(26,111,232,0.2)', borderRadius:16, padding:20, animation:'fadeUp 0.4s ease' }}>
                        <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:14 }}>
                            <div style={{ width:34, height:34, borderRadius:9, background:'rgba(26,111,232,0.1)', border:'1px solid rgba(26,111,232,0.2)', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                                <i className="fa-solid fa-wand-magic-sparkles" style={{ color:'#60a5fa', fontSize:14 }}/>
                            </div>
                            <div>
                                <div style={{ fontSize:13, fontWeight:700, color:'var(--text-primary)' }}>AI Moliyaviy Tahlil</div>
                                <div style={{ fontSize:10, color:'var(--text-dim)', marginTop:1 }}>
                                    Salomatlik: <span style={{ color: aiInsight.score >= 70 ? '#4ade80' : aiInsight.score >= 40 ? '#fbbf24' : '#f87171', fontWeight:700 }}>{aiInsight.score}/100</span>
                                </div>
                            </div>
                        </div>
                        {aiInsight.summary && (
                            <div style={{ fontSize:12, color:'#94a3b8', marginBottom:12, padding:'8px 10px', background:'rgba(26,111,232,0.05)', borderRadius:8 }}>
                                {aiInsight.summary}
                            </div>
                        )}
                        <div style={{ display:'flex', flexDirection:'column', gap:7 }}>
                            {aiInsight.insights.map((tip, i) => (
                                <div key={i} style={{ display:'flex', gap:8, fontSize:12, color:'var(--text-secondary)' }}>
                                    <span style={{ color:'#60a5fa', fontWeight:700, flexShrink:0 }}>{i+1}.</span>
                                    <span>{tip}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                ) : null}

                {/* So'nggi tranzaksiyalar */}
                <div style={{ background:cardBg, border:`1px solid ${cardBorder}`, borderRadius:16, padding:20 }}>
                    <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:16 }}>
                        <h3 style={{ fontSize:14, fontWeight:700, margin:0, color:'var(--text-primary)' }}>So'nggi tranzaksiyalar</h3>
                        <button onClick={() => onNavigate('transactions')} style={{ fontSize:12, color:'#60a5fa', background:'none', border:'none', cursor:'pointer', fontFamily:'inherit', display:'flex', alignItems:'center', gap:4 }}>
                            Barchasi <i className="fa-solid fa-arrow-right" style={{ fontSize:10 }}/>
                        </button>
                    </div>
                    {transactions.length === 0
                        ? <EmptyBox icon="fa-credit-card" text="Tranzaksiyalar yo'q" sub="Birinchi tranzaksiyangizni qo'shing" />
                        : transactions.map(tx => <TxRow key={tx.id} tx={tx} isDark={isDark} />)
                    }
                </div>

                {/* O'ng ustun */}
                <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
                    {/* Hisoblar */}
                    <div style={{ background:cardBg, border:`1px solid ${cardBorder}`, borderRadius:16, padding:20 }}>
                        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:16 }}>
                            <h3 style={{ fontSize:14, fontWeight:700, margin:0, color:'var(--text-primary)' }}>Hisoblar</h3>
                            <button onClick={() => onNavigate('accounts')} style={{ fontSize:12, color:'#60a5fa', background:'none', border:'none', cursor:'pointer', fontFamily:'inherit', display:'flex', alignItems:'center', gap:4 }}>
                                Barchasi <i className="fa-solid fa-arrow-right" style={{ fontSize:10 }}/>
                            </button>
                        </div>
                        {accounts.length === 0
                            ? <EmptyBox icon="fa-wallet" text="Hisob yo'q" sub="Yangi hisob yarating" />
                            : accounts.slice(0, 4).map(acc => <AccountRow key={acc.id} acc={acc} isDark={isDark} />)
                        }
                    </div>

                    {/* Tezkor amallar */}
                    <div style={{ background:cardBg, border:`1px solid ${cardBorder}`, borderRadius:16, padding:20 }}>
                        <div style={{ fontSize:14, fontWeight:700, marginBottom:14, color:'var(--text-primary)' }}>Tezkor amallar</div>
                        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8 }}>
                            {[
                                { fa:'fa-plus',             label:'Daromad',  page:'transactions', color:'#4ade80' },
                                { fa:'fa-minus',            label:'Xarajat',  page:'transactions', color:'#f87171' },
                                { fa:'fa-shuffle',          label:"O'tkazma", page:'transfers',    color:'#60a5fa' },
                                { fa:'fa-building-columns', label:'Qarz',     page:'debts',        color:'#fbbf24' },
                            ].map(qa => <QuickBtn key={qa.label} {...qa} onNavigate={onNavigate} isDark={isDark} />)}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

function StatCard({ icon, color, label, value, isDark }) {
    return (
        <div style={{ background:'var(--bg-card)', border:`1px solid ${isDark?'rgba(255,255,255,0.07)':'rgba(0,0,0,0.08)'}`, borderRadius:14, padding:'clamp(13px,2vw,18px)', position:'relative', overflow:'hidden' }}>
            <i className={`fa-solid ${icon}`} style={{ position:'absolute', top:12, right:12, fontSize:22, color, opacity:0.12 }}/>
            <div style={{ fontSize:10, color:'var(--text-dim)', textTransform:'uppercase', letterSpacing:'0.5px', marginBottom:8 }}>{label}</div>
            <div style={{ fontSize:'clamp(13px,2vw,16px)', fontWeight:800, color, fontFamily:'monospace', wordBreak:'break-all' }}>{value}</div>
        </div>
    );
}

function TxRow({ tx, isDark }) {
    const isIncome = tx.type === 'INCOME';
    const color    = isIncome ? '#4ade80' : '#f87171';
    return (
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'9px 10px', borderRadius:10, background:isDark?'rgba(255,255,255,0.02)':'rgba(0,0,0,0.02)', marginBottom:4 }}>
            <div style={{ display:'flex', alignItems:'center', gap:10, minWidth:0 }}>
                <div style={{ width:34, height:34, borderRadius:9, background:color+'18', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                    <i className={`fa-solid ${isIncome?'fa-arrow-down':'fa-arrow-up'}`} style={{ fontSize:12, color }}/>
                </div>
                <div style={{ minWidth:0 }}>
                    <div style={{ fontSize:13, fontWeight:600, color:'var(--text-primary)', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', maxWidth:160 }}>
                        {tx.description || tx.categoryName || (isIncome ? 'Daromad' : 'Xarajat')}
                    </div>
                    <div style={{ fontSize:11, color:'var(--text-dim)' }}>
                        {(tx.dateTime || tx.date) ? new Date(tx.dateTime || tx.date).toLocaleDateString('uz-UZ') : ''}
                        {tx.accountName ? ` · ${tx.accountName}` : ''}
                    </div>
                </div>
            </div>
            <div style={{ fontSize:13, fontWeight:700, fontFamily:'monospace', color, flexShrink:0, marginLeft:8 }}>
                {isIncome ? '+' : '-'}{fmtNum(tx.amount)}
                <span style={{ fontSize:10, opacity:0.7, marginLeft:3 }}>{tx.currency||'UZS'}</span>
            </div>
        </div>
    );
}

function AccountRow({ acc, isDark }) {
    const meta  = TYPE_META[acc.type] || { icon:'fa-wallet', color:'#94a3b8' };
    return (
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'9px 10px', borderRadius:10, background:isDark?'rgba(255,255,255,0.02)':'rgba(0,0,0,0.02)', marginBottom:4 }}>
            <div style={{ display:'flex', alignItems:'center', gap:10, minWidth:0 }}>
                <div style={{ width:32, height:32, borderRadius:8, background:meta.color+'18', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                    <i className={`fa-solid ${meta.icon}`} style={{ fontSize:13, color:meta.color }}/>
                </div>
                <div style={{ minWidth:0 }}>
                    <div style={{ fontSize:13, fontWeight:600, color:'var(--text-primary)', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', maxWidth:120 }}>{acc.name}</div>
                    <div style={{ fontSize:10, color:'var(--text-dim)' }}>{acc.type}</div>
                </div>
            </div>
            <div style={{ fontSize:13, fontWeight:700, fontFamily:'monospace', color:meta.color, flexShrink:0, marginLeft:8 }}>
                {fmtNum(acc.balance)}
                <span style={{ fontSize:10, opacity:0.7, marginLeft:3 }}>{acc.currency||'UZS'}</span>
            </div>
        </div>
    );
}

function QuickBtn({ fa, label, page, color, onNavigate, isDark }) {
    const [hov, setHov] = useState(false);
    return (
        <button
            onClick={() => onNavigate(page)}
            onMouseEnter={() => setHov(true)}
            onMouseLeave={() => setHov(false)}
            style={{ background:hov?color+'14':isDark?'rgba(255,255,255,0.03)':'rgba(0,0,0,0.03)', border:`1px solid ${hov?color+'40':isDark?'rgba(255,255,255,0.07)':'rgba(0,0,0,0.07)'}`, borderRadius:10, padding:'13px 8px', textAlign:'center', cursor:'pointer', fontSize:13, fontWeight:600, color:hov?color:'var(--text-secondary)', fontFamily:'inherit', transition:'all 0.15s' }}>
            <i className={`fa-solid ${fa}`} style={{ fontSize:18, color, display:'block', marginBottom:6 }}/>
            {label}
        </button>
    );
}

function EmptyBox({ icon, text, sub }) {
    return (
        <div style={{ textAlign:'center', padding:'28px 16px' }}>
            <i className={`fa-solid ${icon}`} style={{ fontSize:28, color:'var(--text-dim)', marginBottom:10, display:'block', opacity:0.35 }}/>
            <div style={{ fontSize:13, fontWeight:600, color:'var(--text-muted)' }}>{text}</div>
            {sub && <div style={{ fontSize:11, color:'var(--text-dim)', marginTop:4 }}>{sub}</div>}
        </div>
    );
}