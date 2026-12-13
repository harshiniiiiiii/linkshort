import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity, ArrowDownRight, ArrowUpRight, BarChart3, Check, ChevronDown,
  CircleHelp, Copy, ExternalLink, Eye, KeyRound, Link2, LoaderCircle,
  LogOut, MoreHorizontal, Plus, Search, ShieldCheck, SlidersHorizontal,
  Sparkles, Trash2, X, Zap,
} from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';
const getStoredKey = () => sessionStorage.getItem('linkshort_api_key') || '';

async function apiRequest(path, apiKey, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(apiKey ? { 'x-api-key': apiKey } : {}),
      ...options.headers,
    },
  });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error?.message || `Request failed (${response.status})`);
  return data;
}

function formatNumber(value = 0) { return new Intl.NumberFormat('en-IN').format(value); }
function formatDate(value) {
  if (!value) return 'Never';
  return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(value));
}
function truncate(value, length = 48) { return value?.length > length ? `${value.slice(0, length)}…` : value; }

function LoginScreen({ onConnect }) {
  const [key, setKey] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await apiRequest('/api/v1/dashboard/summary', key.trim());
      sessionStorage.setItem('linkshort_api_key', key.trim());
      onConnect(key.trim());
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <main className="login-shell">
      <div className="login-glow glow-one" /><div className="login-glow glow-two" />
      <div className="login-card">
        <div className="brand-lockup"><div className="brand-mark"><Link2 size={22} /></div><span>linkshort<span className="brand-pro">.pro</span></span></div>
        <div className="eyebrow"><Sparkles size={13} /> LINK INTELLIGENCE PLATFORM</div>
        <h1>Every link.<br /><span>More insight.</span></h1>
        <p className="login-copy">Shorten with intention. Measure what matters. Your link workspace starts here.</p>
        <form onSubmit={submit} className="login-form">
          <label htmlFor="api-key">Workspace API key</label>
          <div className="key-input-wrap"><KeyRound size={17} /><input id="api-key" value={key} onChange={(e) => setKey(e.target.value)} placeholder="lsp_••••••••••••••••" autoComplete="off" /></div>
          {error && <p className="form-error">{error}</p>}
          <button className="primary-btn full-btn" disabled={!key.trim() || busy}>
            {busy ? <LoaderCircle className="spin" size={17} /> : <span>Open dashboard <ArrowUpRight size={16} /></span>}
          </button>
        </form>
        <div className="login-foot"><ShieldCheck size={14} /> Key stays in this browser session only.</div>
        <p className="setup-hint">Need a key? Create one with your admin bootstrap secret using the <a href="/docs" target="_blank" rel="noreferrer">API docs</a>.</p>
      </div>
      <div className="login-bottom">BUILT FOR THE LINKS THAT MOVE YOU <span>·</span> 2026</div>
    </main>
  );
}

function MetricCard({ label, value, detail, icon: Icon, accent }) {
  return (
    <div className={`metric-card ${accent}`}>
      <div className="metric-top"><span>{label}</span><span className="metric-icon"><Icon size={17} /></span></div>
      <div className="metric-value">{formatNumber(value)}</div>
      <div className="metric-detail"><span className="trend-pill"><ArrowUpRight size={12} /> LIVE</span>{detail}</div>
    </div>
  );
}

function ClickChart({ points = [] }) {
  const max = Math.max(1, ...points.map((point) => point.clicks));
  const bars = points.slice(-7);
  return (
    <div className="chart-area">
      {bars.map((point) => {
        const date = new Date(`${point.date}T00:00:00`);
        return <div className="chart-column" key={point.date}>
          <div className="chart-value">{point.clicks ? formatNumber(point.clicks) : ''}</div>
          <div className="bar-track"><div className="bar-fill" style={{ height: `${Math.max(point.clicks ? 8 : 2, (point.clicks / max) * 100)}%` }} /></div>
          <span className="chart-label">{new Intl.DateTimeFormat('en', { weekday: 'short' }).format(date)}</span>
        </div>;
      })}
    </div>
  );
}

function CreateLinkModal({ onClose, onCreated }) {
  const [url, setUrl] = useState('');
  const [slug, setSlug] = useState('');
  const [expiry, setExpiry] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const apiKey = getStoredKey();

  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const payload = { originalUrl: url.trim() };
      if (slug.trim()) payload.customSlug = slug.trim();
      if (expiry) payload.expiresAt = new Date(expiry).toISOString();
      const result = await apiRequest('/api/v1/links', apiKey, { method: 'POST', body: JSON.stringify(payload) });
      onCreated(result.link);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-card">
        <div className="modal-head"><div><div className="eyebrow">NEW SHORT LINK</div><h2>Create a link</h2></div><button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
        <form onSubmit={submit} className="modal-form">
          <label>Destination URL <span>Required</span></label>
          <input type="url" required placeholder="https://your-long-destination.com/..." value={url} onChange={(e) => setUrl(e.target.value)} />
          <label>Custom alias <span>Optional · 3–32 characters</span></label>
          <div className="alias-input"><span>/r/</span><input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="your-memorable-slug" maxLength={32} /></div>
          <label>Expiry date <span>Optional</span></label>
          <input type="datetime-local" value={expiry} min={new Date(Date.now() + 60000).toISOString().slice(0, 16)} onChange={(e) => setExpiry(e.target.value)} />
          {error && <p className="form-error">{error}</p>}
          <div className="modal-actions"><button type="button" className="secondary-btn" onClick={onClose}>Cancel</button><button className="primary-btn" disabled={!url.trim() || busy}>{busy ? <LoaderCircle className="spin" size={16} /> : <><Plus size={16} /> Create link</>}</button></div>
        </form>
      </div>
    </div>
  );
}

function AnalyticsPanel({ link, apiKey, onClose }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    apiRequest(`/api/v1/links/${link.id}/analytics?days=7`, apiKey)
      .then((result) => { if (active) setData(result); })
      .catch((err) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [link.id, apiKey]);

  return (
    <section className="analytics-panel">
      <div className="section-heading"><div><div className="eyebrow">LINK PERFORMANCE</div><h2>{link.slug}</h2></div><button className="icon-btn" onClick={onClose}><X size={18} /></button></div>
      {error && <p className="form-error">{error}</p>}
      {!data && !error && <div className="loading-line"><LoaderCircle className="spin" size={18} /> Loading analytics…</div>}
      {data && <>
        <div className="analytics-kpis"><div><strong>{formatNumber(data.totalClicks)}</strong><span>Clicks · last 7 days</span></div><div><strong>{formatNumber(data.uniqueVisitors)}</strong><span>Unique visitors*</span></div></div>
        <div className="analytics-grid">
          <div className="mini-block"><h3>Daily clicks</h3><ClickChart points={data.dailyClicks} /></div>
          <div className="mini-block"><h3>Top referrers</h3>{data.topReferrers.length ? data.topReferrers.map((row) => <div className="ref-row" key={row.referrer}><span>{row.referrer}</span><strong>{row.clicks}</strong></div>) : <p className="empty-small">No traffic yet.</p>}</div>
        </div>
        <p className="privacy-note">* Unique visitors are estimated from salted, one-way IP hashes. Raw IP addresses are not stored.</p>
      </>}
    </section>
  );
}

function LinkRow({ link, onAnalytics, onDelete, onToggle }) {
  const [copied, setCopied] = useState(false);
  const expired = link.expiresAt && new Date(link.expiresAt) <= new Date();
  const status = expired ? 'Expired' : link.isActive ? 'Active' : 'Paused';

  async function copy() {
    try { await navigator.clipboard.writeText(link.shortUrl); setCopied(true); setTimeout(() => setCopied(false), 1500); }
    catch { window.prompt('Copy this short URL:', link.shortUrl); }
  }

  return (
    <tr>
      <td><div className="short-cell"><span className="link-avatar"><Link2 size={15} /></span><div><button className="short-link" onClick={copy}>{link.shortUrl.replace(/^https?:\/\//, '')}</button><span className="cell-sub">{copied ? 'Copied to clipboard' : truncate(link.originalUrl, 46)}</span></div></div></td>
      <td><span className={`status-badge ${status.toLowerCase()}`}><span />{status}</span></td>
      <td className="click-number">{formatNumber(link.totalClicks)}</td>
      <td className="date-cell">{formatDate(link.createdAt)}</td>
      <td><div className="row-actions"><button className="table-action" onClick={() => onAnalytics(link)} title="View analytics"><BarChart3 size={15} /></button><button className="table-action" onClick={() => onToggle(link)} title={link.isActive ? 'Pause link' : 'Activate link'}><SlidersHorizontal size={15} /></button><button className="table-action danger-action" onClick={() => onDelete(link)} title="Delete link"><Trash2 size={15} /></button></div></td>
    </tr>
  );
}

export default function App() {
  const [apiKey, setApiKey] = useState(getStoredKey());
  const [summary, setSummary] = useState(null);
  const [links, setLinks] = useState([]);
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [selectedLink, setSelectedLink] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const loadData = useCallback(async () => {
    if (!apiKey) return;
    setLoading(true); setError('');
    try {
      const [summaryData, linkData] = await Promise.all([
        apiRequest('/api/v1/dashboard/summary?days=7', apiKey),
        apiRequest('/api/v1/links?limit=50', apiKey),
      ]);
      setSummary(summaryData); setLinks(linkData.links);
    } catch (err) {
      setError(err.message);
      if (err.message.toLowerCase().includes('api key')) {
        sessionStorage.removeItem('linkshort_api_key'); setApiKey('');
      }
    } finally { setLoading(false); }
  }, [apiKey]);

  useEffect(() => { loadData(); }, [loadData]);
  useEffect(() => {
    if (!toast) return undefined;
    const id = window.setTimeout(() => setToast(''), 2600);
    return () => window.clearTimeout(id);
  }, [toast]);

  const visibleLinks = useMemo(() => links.filter((link) => `${link.slug} ${link.originalUrl}`.toLowerCase().includes(search.toLowerCase())), [links, search]);

  function connect(key) { setApiKey(key); }
  function logout() { sessionStorage.removeItem('linkshort_api_key'); setApiKey(''); setSummary(null); setLinks([]); setSelectedLink(null); }
  function created(link) { setShowCreate(false); setToast('Your short link is ready.'); setLinks((current) => [{ ...link, totalClicks: 0 }, ...current]); loadData(); }

  async function deleteLink(link) {
    if (!window.confirm(`Delete /${link.slug} and its click history? This cannot be undone.`)) return;
    try {
      await apiRequest(`/api/v1/links/${link.id}`, apiKey, { method: 'DELETE' });
      setLinks((current) => current.filter((item) => item.id !== link.id));
      if (selectedLink?.id === link.id) setSelectedLink(null);
      setToast('Link deleted.'); loadData();
    } catch (err) { setError(err.message); }
  }

  async function toggleLink(link) {
    try {
      const result = await apiRequest(`/api/v1/links/${link.id}`, apiKey, { method: 'PATCH', body: JSON.stringify({ isActive: !link.isActive }) });
      setLinks((current) => current.map((item) => item.id === link.id ? { ...item, isActive: result.link.isActive } : item));
      setToast(result.link.isActive ? 'Link activated.' : 'Link paused.');
      loadData();
    } catch (err) { setError(err.message); }
  }

  if (!apiKey) return <LoginScreen onConnect={connect} />;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-lockup"><div className="brand-mark"><Link2 size={20} /></div><span>linkshort<span className="brand-pro">.pro</span></span></div>
        <div className="workspace-switch"><div className="workspace-icon">L</div><div><strong>My workspace</strong><span>Personal workspace</span></div><ChevronDown size={14} /></div>
        <div className="side-label">WORKSPACE</div>
        <button className="nav-item active"><BarChart3 size={17} /> Overview <span className="nav-dot" /></button>
        <button className="nav-item" onClick={() => document.getElementById('links-section')?.scrollIntoView({ behavior: 'smooth' })}><Link2 size={17} /> All links</button>
        <div className="side-label side-label-bottom">DEVELOPERS</div>
        <a className="nav-item" href="/docs" target="_blank" rel="noreferrer"><CircleHelp size={17} /> API documentation <ExternalLink size={13} className="nav-external" /></a>
        <a className="nav-item" href="/openapi.json" target="_blank" rel="noreferrer"><Activity size={17} /> OpenAPI schema <ExternalLink size={13} className="nav-external" /></a>
        <div className="sidebar-bottom"><div className="sidebar-status"><span className="online-dot" /><div><strong>All systems operational</strong><span>API · Database · Cache</span></div></div><button className="profile-row" onClick={logout}><div className="profile-avatar">L</div><div><strong>API workspace</strong><span>Session connected</span></div><LogOut size={16} /></button></div>
      </aside>

      <main className="main-content">
        <header className="topbar"><div className="breadcrumb">Workspace <span>/</span> <strong>Overview</strong></div><div className="topbar-right"><span className="topbar-date">{new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }).format(new Date())}</span><span className="live-tag"><span /> LIVE DATA</span><button className="icon-btn" title="Sign out" onClick={logout}><LogOut size={17} /></button></div></header>

        <div className="page-wrap">
          <section className="welcome-row"><div><div className="eyebrow"><Sparkles size={13} /> YOUR LINK COMMAND CENTRE</div><h1>Good to see you<span className="heading-period">.</span></h1><p>Here's what's happening across your links.</p></div><button className="primary-btn create-top" onClick={() => setShowCreate(true)}><Plus size={17} /> Create new link</button></section>

          {error && <div className="error-banner"><span>{error}</span><button onClick={() => setError('')}><X size={15} /></button></div>}
          <section className="metrics-grid">
            <MetricCard label="Total links" value={summary?.totalLinks || 0} detail="Across your workspace" icon={Link2} accent="metric-blue" />
            <MetricCard label="Active links" value={summary?.activeLinks || 0} detail="Ready to redirect" icon={Zap} accent="metric-violet" />
            <MetricCard label="Total clicks" value={summary?.totalClicks || 0} detail="Last 7 days" icon={Activity} accent="metric-mint" />
          </section>

          <section className="overview-grid">
            <div className="panel traffic-panel"><div className="panel-heading"><div><div className="eyebrow">PERFORMANCE</div><h2>Traffic overview</h2></div><div className="range-chip">Last 7 days <ChevronDown size={13} /></div></div>{summary ? <ClickChart points={summary.dailyClicks} /> : <div className="chart-placeholder"><LoaderCircle className="spin" size={18} /> Loading traffic…</div>}<div className="chart-footer"><span><span className="legend-dot" /> Clicks per day</span><span>Updated just now</span></div></div>
            <div className="panel quick-panel"><div className="panel-heading"><div><div className="eyebrow">QUICK ACTIONS</div><h2>Make something happen</h2></div><div className="quick-spark"><Sparkles size={16} /></div></div><button className="quick-action" onClick={() => setShowCreate(true)}><div className="quick-icon purple"><Plus size={17} /></div><div><strong>Create a short link</strong><span>Turn a long URL into a clean link</span></div><ArrowUpRight size={16} /></button><a className="quick-action" href="/docs" target="_blank" rel="noreferrer"><div className="quick-icon blue"><KeyRound size={17} /></div><div><strong>Explore the API</strong><span>Build with LinkShort Pro</span></div><ArrowUpRight size={16} /></a><div className="quick-foot"><ShieldCheck size={14} /> Your API key is stored for this session.</div></div>
          </section>

          <section className="panel links-panel" id="links-section"><div className="links-heading"><div><div className="eyebrow">YOUR LIBRARY</div><h2>Recent links <span className="count-pill">{links.length}</span></h2></div><div className="table-tools"><div className="search-box"><Search size={15} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search links..." /></div><button className="secondary-btn refresh-btn" onClick={loadData}><Activity size={14} /> Refresh</button></div></div>
            <div className="table-wrap"><table><thead><tr><th>LINK / DESTINATION</th><th>STATUS</th><th>CLICKS</th><th>CREATED</th><th /></tr></thead><tbody>
              {loading && !links.length ? <tr><td colSpan="5" className="empty-state"><LoaderCircle className="spin" size={20} /> Loading your links…</td></tr> : visibleLinks.length ? visibleLinks.map((link) => <LinkRow key={link.id} link={link} onAnalytics={setSelectedLink} onDelete={deleteLink} onToggle={toggleLink} />) : <tr><td colSpan="5" className="empty-state"><div className="empty-icon"><Link2 size={21} /></div><strong>{search ? 'No matching links' : 'Your link library is empty'}</strong><span>{search ? 'Try a different search term.' : 'Create your first short link to see it here.'}</span>{!search && <button className="primary-btn" onClick={() => setShowCreate(true)}><Plus size={15} /> Create first link</button>}</td></tr>}
            </tbody></table></div>
            <div className="table-bottom"><span>Showing {visibleLinks.length} of {links.length} links</span><span>Click a short URL to copy it</span></div>
          </section>

          {selectedLink && <AnalyticsPanel link={selectedLink} apiKey={apiKey} onClose={() => setSelectedLink(null)} />}
          <footer className="page-footer"><span>LINKSHORT.PRO <span className="footer-sep">/</span> MAKE EVERY CLICK COUNT</span><span>API docs <a href="/docs" target="_blank" rel="noreferrer">Swagger UI <ExternalLink size={11} /></a></span></footer>
        </div>
      </main>
      {showCreate && <CreateLinkModal onClose={() => setShowCreate(false)} onCreated={created} />}
      {toast && <div className="toast"><span><Check size={15} /></span>{toast}</div>}
    </div>
  );
}
