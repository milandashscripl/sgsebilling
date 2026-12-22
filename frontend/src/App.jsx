import React, { useEffect, useMemo, useState } from 'react';
import { Routes, Route, Navigate, Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import { jsPDF } from 'jspdf';
import { API_BASE_URL } from './config';
import AnalyticsDashboard from './components/AnalyticsDashboard';
import QuotationCenter from './components/QuotationCenter';
import LoadingState from './components/LoadingState';
import { downloadInvoicePdf } from './utils/invoicePdf';
import { calculateGstAmount, calculateTaxableValue, getEffectiveGstRate } from './utils/gstMath';
import { calculateEmi } from './utils/emiMath';
import * as XLSX from 'xlsx';

const API = API_BASE_URL;

const api = axios.create({ baseURL: API, timeout: 8000 });

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.code === 'ECONNABORTED') {
      error.message = 'The server is taking longer than expected to respond.';
    }
    return Promise.reject(error);
  }
);

const emptyItemForm = {
  name: '',
  itemTypeId: '',
  itemType: '',
  categoryId: '',
  category: '',
  specification: '',
  unit: 'pcs',
  purchasePrice: '',
  salePrice: '',
  sgstRate: '0',
  cgstRate: '0',
  igstRate: '0',
  stock: '0',
  description: ''
};

const emptyItemTypeForm = {
  name: '',
  unit: 'pcs',
  sgstRate: '0',
  cgstRate: '0',
  igstRate: '0',
  description: ''
};

const emptyCategoryForm = {
  name: '',
  description: ''
};

const LEAD_STATUS_OPTIONS = ['Not Yet Called', 'No Response', 'Hot Lead', 'Warm Lead', 'Cool Lead', 'Immediate', 'May Convert', 'Following Up', 'Converted', 'Blacklisted', 'Not Interested'];
const getWebSetting = (key, fallback) => { try { return JSON.parse(localStorage.getItem('sgse-web-settings') || '{}')[key] ?? fallback; } catch { return fallback; } };
const DEFAULT_HERO_SLIDES = [
  { kicker: 'The daily command center', title: 'Make every sale feel organised.', copy: 'Invoices, stock, GST, contacts, and follow-ups move together so your team can focus on customers.', stat: '01 / 03', accent: 'Billing that keeps pace', imageUrl: '', buttonLabel: 'Open workspace', buttonLink: '/login' },
  { kicker: 'From first call to final payment', title: 'Turn busy work into a clear pipeline.', copy: 'Give callers a focused workspace and give admins the visibility to act before good leads go cold.', stat: '02 / 03', accent: 'People-first operations', imageUrl: '', buttonLabel: 'Create account', buttonLink: '/register' },
  { kicker: 'Numbers you can trust', title: 'See the health of your business at a glance.', copy: 'Accounting, reports, payroll, and planning tools give every decision a useful next step.', stat: '03 / 03', accent: 'A calmer way to grow', imageUrl: '', buttonLabel: 'Explore finance', buttonLink: '/login' }
];
const DEFAULT_STATS = [{ value: '₹2.4L+', label: 'Monthly flow' }, { value: '1200+', label: 'Transactions' }, { value: '99.9%', label: 'Track accuracy' }];
const THEME_PRESETS = { ocean: { primaryColor: '#186FAF', accentColor: '#E59D2D', surfaceColor: '#F6F9FC' }, forest: { primaryColor: '#26734D', accentColor: '#E1A33A', surfaceColor: '#F3F8F2' }, graphite: { primaryColor: '#334155', accentColor: '#E06C47', surfaceColor: '#F4F5F7' }, coral: { primaryColor: '#C7524A', accentColor: '#2F8FBD', surfaceColor: '#FFF7F3' }, sky: { primaryColor: '#2563EB', accentColor: '#14B8A6', surfaceColor: '#F0F7FF' }, amber: { primaryColor: '#B45309', accentColor: '#0F766E', surfaceColor: '#FFF9ED' }, plum: { primaryColor: '#7C3AED', accentColor: '#F97316', surfaceColor: '#FAF7FF' }, rose: { primaryColor: '#BE123C', accentColor: '#0891B2', surfaceColor: '#FFF5F7' }, slate: { primaryColor: '#475569', accentColor: '#16A34A', surfaceColor: '#F5F7FA' }, indigo: { primaryColor: '#4338CA', accentColor: '#EAB308', surfaceColor: '#F5F6FF' } };
const PUBLIC_TRANSLATIONS = { en: { about: 'About', contact: 'Contact', login: 'Login', register: 'Create account', open: 'Open workspace', aboutEyebrow: 'One workspace, less friction', contactEyebrow: 'Ready when you are', contactText: 'Connect with the SGSE team to set up your workspace.' }, hi: { about: 'हमारे बारे में', contact: 'संपर्क', login: 'लॉग इन', register: 'खाता बनाएं', open: 'वर्कस्पेस खोलें', aboutEyebrow: 'एक जगह, आसान काम', contactEyebrow: 'जब आप तैयार हों', contactText: 'अपना वर्कस्पेस शुरू करने के लिए SGSE टीम से जुड़ें।' }, od: { about: 'ଆମ ବିଷୟରେ', contact: 'ଯୋଗାଯୋଗ', login: 'ଲଗଇନ', register: 'ଖାତା ଖୋଲନ୍ତୁ', open: 'ୱାର୍କସ୍ପେସ ଖୋଲନ୍ତୁ', aboutEyebrow: 'ଗୋଟିଏ ସ୍ଥାନ, ସହଜ କାମ', contactEyebrow: 'ଆପଣ ପ୍ରସ୍ତୁତ ହେଲେ', contactText: 'ୱାର୍କସ୍ପେସ ଆରମ୍ଭ କରିବାକୁ SGSE ଟିମ ସହ ଯୋଗାଯୋଗ କରନ୍ତୁ।' } };
const WORKSPACE_TRANSLATIONS = { en: { theme: 'Theme', size: 'Text size', language: 'Language', font: 'Font', admin: 'Admin control center', caller: 'Caller workspace', user: 'Sales and inventory workspace', logout: 'Logout' }, hi: { theme: 'रंग', size: 'पाठ आकार', language: 'भाषा', font: 'फ़ॉन्ट', admin: 'व्यवस्थापक नियंत्रण केंद्र', caller: 'कॉलर कार्यक्षेत्र', user: 'बिक्री और इन्वेंटरी कार्यक्षेत्र', logout: 'लॉग आउट' }, od: { theme: 'ରଙ୍ଗ', size: 'ପାଠ ଆକାର', language: 'ଭାଷା', font: 'ଫଣ୍ଟ', admin: 'ଆଡମିନ ନିୟନ୍ତ୍ରଣ କେନ୍ଦ୍ର', caller: 'କଲର କାର୍ଯ୍ୟକ୍ଷେତ୍ର', user: 'ବିକ୍ରୟ ଏବଂ ଇନଭେଣ୍ଟୋରୀ କାର୍ଯ୍ୟକ୍ଷେତ୍ର', logout: 'ଲଗଆଉଟ' } };
const DEFAULT_WEB_SETTINGS = { siteTitle: 'SGSE Billing Suite', siteTagline: 'Modern billing and stock management', siteDescription: 'Run sales, stock, purchases, and GST workflows from one professional workspace.', aboutTitle: 'Built for busy business teams', aboutText: 'Keep billing, contacts, stock, finance, and team operations moving from one reliable workspace.', contactCta: 'Talk to our team', primaryColor: '#186FAF', accentColor: '#E59D2D', surfaceColor: '#F6F9FC', darkMode: false, showCalculator: true, showPublicContact: true, showPublicAbout: true, language: 'en', themePreset: 'ocean', fontFamily: 'Manrope', fontSize: '100', cornerRadius: 20, density: 'comfortable', heroSlides: DEFAULT_HERO_SLIDES, publicStats: DEFAULT_STATS };

const applyWorkspacePreferences = (preferences = {}) => {
  const root = document.documentElement;
  const theme = THEME_PRESETS[preferences.themePreset] || THEME_PRESETS.ocean;
  root.style.setProperty('--brand-primary', preferences.primaryColor || theme.primaryColor);
  root.style.setProperty('--brand-accent', preferences.accentColor || theme.accentColor);
  root.style.setProperty('--site-surface', preferences.surfaceColor || theme.surfaceColor);
  root.style.setProperty('--app-font', preferences.fontFamily === 'DM Sans' ? 'DM Sans, sans-serif' : preferences.fontFamily === 'Plus Jakarta Sans' ? 'Plus Jakarta Sans, sans-serif' : preferences.fontFamily === 'Noto Sans' ? 'Noto Sans, sans-serif' : 'Manrope, sans-serif');
  root.style.setProperty('--app-font-scale', `${Math.min(1.35, Math.max(0.9, Number(preferences.fontSize || 100) / 100))}`);
  root.style.setProperty('--radius-lg', `${Number(preferences.cornerRadius || 20)}px`);
  root.style.setProperty('--radius-md', `${Math.max(8, Number(preferences.cornerRadius || 20) - 6)}px`);
  root.lang = preferences.language || 'en';
  root.classList.toggle('density-compact', preferences.density === 'compact');
  root.classList.toggle('theme-dark', preferences.darkMode === true);
};

const toLocalDateTimeValue = (date = new Date()) => {
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

// Date/time helpers
const formatAbsoluteDate = (date) => {
  if (!date) return 'Never';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return 'Invalid date';
  return d.toLocaleString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
};

const getTimeAgo = (date) => {
  if (!date) return 'Never';
  const then = new Date(date).getTime();
  if (Number.isNaN(then)) return 'Invalid date';
  const diff = Math.floor((Date.now() - then) / 1000);
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
};

const getStageClass = (status) => {
  const label = (status || '').toLowerCase();
  if (label.includes('hot')) return 'status-hot-lead';
  if (label.includes('warm')) return 'status-warm-lead';
  if (label.includes('cool')) return 'status-cool-lead';
  if (label.includes('no response')) return 'status-cool-lead';
  if (label.includes('not yet')) return 'status-following-up';
  if (label.includes('convert')) return 'status-may-convert';
  if (label.includes('following')) return 'status-following-up';
  if (label.includes('not')) return 'status-not-interested';
  return 'status-following-up';
};

const normalizeContactValue = (value) => String(value || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
const formatMoney = (value) => Number.isFinite(Number(value)) ? Number(value).toFixed(2) : '0.00';

function AnimatedNumber({ value, prefix = '', suffix = '', decimals = 0 }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const startValue = Number(display) || 0;
    const endValue = Number(value) || 0;
    const animationDuration = 700;
    const startTime = performance.now();

    let frameId = 0;
    const animate = (timestamp) => {
      const progress = Math.min((timestamp - startTime) / animationDuration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const nextValue = startValue + (endValue - startValue) * eased;
      setDisplay(Number(nextValue.toFixed(decimals)));
      if (progress < 1) {
        frameId = requestAnimationFrame(animate);
      }
    };

    frameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frameId);
  }, [value, decimals]);

  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  }).format(display);

  return <>{prefix}{formatted}{suffix}</>;
}

function App() {
  const [user, setUser] = useState(() => {
    const storedUser = localStorage.getItem('user');
    return storedUser ? JSON.parse(storedUser) : null;
  });
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');
    const startedAt = performance.now();
    const finishLoading = () => window.setTimeout(() => setLoading(false), Math.max(0, 1450 - (performance.now() - startedAt)));
    if (!token) {
      finishLoading();
      return;
    }

    api.defaults.headers.common.Authorization = `Bearer ${token}`;
    if (storedUser) {
      setUser(JSON.parse(storedUser));
    }

    api.get('/auth/me')
      .then((res) => {
        const nextUser = res.data.user;
        localStorage.setItem('user', JSON.stringify(nextUser));
        setUser(nextUser);
      })
      .catch(() => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        setUser(null);
      })
      .finally(finishLoading);
  }, []);

  useEffect(() => {
    const brandName = user?.shopName || 'SGSE Billing';
    document.title = brandName;

    let favicon = document.querySelector('link[rel="icon"]');
    if (!favicon) {
      favicon = document.createElement('link');
      favicon.rel = 'icon';
      document.head.appendChild(favicon);
    }

    favicon.href = user?.shopLogoUrl || 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
        <rect width="64" height="64" rx="14" fill="#1d4ed8"/>
        <text x="32" y="40" text-anchor="middle" font-size="26" fill="#fff" font-family="Arial, sans-serif" font-weight="700">SG</text>
      </svg>
    `);
  }, [user]);

  useEffect(() => {
    api.get('/users/public-settings').then((response) => {
      const settings = { ...DEFAULT_WEB_SETTINGS, ...(response.data || {}) };
      localStorage.setItem('sgse-web-settings', JSON.stringify(settings));
      document.documentElement.style.setProperty('--brand-primary', settings.primaryColor);
      document.documentElement.style.setProperty('--brand-accent', settings.accentColor);
      document.documentElement.style.setProperty('--site-surface', settings.surfaceColor);
      document.documentElement.style.setProperty('--app-font', settings.fontFamily === 'DM Sans' ? 'DM Sans, sans-serif' : settings.fontFamily === 'Plus Jakarta Sans' ? 'Plus Jakarta Sans, sans-serif' : 'Manrope, sans-serif');
      document.documentElement.style.setProperty('--radius-lg', `${Number(settings.cornerRadius || 20)}px`);
      document.documentElement.style.setProperty('--radius-md', `${Math.max(8, Number(settings.cornerRadius || 20) - 6)}px`);
      document.documentElement.lang = settings.language || 'en';
      document.documentElement.classList.toggle('density-compact', settings.density === 'compact');
      document.documentElement.classList.toggle('theme-dark', settings.darkMode === true);
      applyWorkspacePreferences(settings);
    }).catch(() => {});
  }, []);

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    navigate('/login');
  };

  if (loading) return (
    <div className="loading" role="status" aria-live="polite">
      <div className="loading-backdrop-grid" aria-hidden="true" />
      <div className="loading-shell">
        <div className="loading-brand-mark">SG</div>
        <div>
          <span className="loading-kicker">Solar operations platform</span>
          <strong>SGSE Billing</strong>
          <small>Preparing your workspace for takeoff</small>
          <div className="loading-progress" aria-hidden="true"><span /></div>
          <div className="loading-status"><span><i /> Secure session</span><span><i /> Live workspace</span></div>
        </div>
        <div className="loading-orbit" aria-hidden="true"><span /><span /><span /></div>
      </div>
    </div>
  );

  return (
    <div className={`app-shell ${user ? 'workspace-shell' : 'public-shell'} ${user?.role === 'caller' ? 'caller-shell' : ''}`}>
      <ErrorBoundary>
        {user ? <AuthenticatedApp user={user} setUser={setUser} logout={logout} /> : <PublicApp setUser={setUser} />}
      </ErrorBoundary>
    </div>
  );
}

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error, info) {
    // eslint-disable-next-line no-console
    console.error('Unhandled error in App:', error, info);
  }
  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 24 }}>
          <h3>Application error</h3>
          <p className="muted">An unexpected error occurred. Check the browser console for details.</p>
          <pre style={{ whiteSpace: 'pre-wrap', background: '#f8d7da', padding: 12 }}>{String(this.state.error)}</pre>
        </div>
      );
    }
    return this.props.children;
  }
}

function AuroraCanvas() {
  const canvasRef = React.useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const context = canvas.getContext('2d');
    const particles = Array.from({ length: 34 }, (_, index) => ({
      x: (index * 83) % 1000,
      y: (index * 47) % 650,
      radius: 1.5 + (index % 4) * 0.7,
      speed: 0.08 + (index % 5) * 0.025,
      phase: index * 0.7
    }));
    let animationFrame = 0;
    const resize = () => {
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = canvas.clientWidth * pixelRatio;
      canvas.height = canvas.clientHeight * pixelRatio;
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    };
    const draw = (time) => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      context.clearRect(0, 0, width, height);
      const glow = context.createRadialGradient(width * 0.72, height * 0.22, 0, width * 0.72, height * 0.22, width * 0.6);
      glow.addColorStop(0, 'rgba(91, 210, 198, 0.18)');
      glow.addColorStop(1, 'rgba(91, 210, 198, 0)');
      context.fillStyle = glow;
      context.fillRect(0, 0, width, height);
      particles.forEach((particle) => {
        const x = (particle.x + time * particle.speed) % (width + 30) - 15;
        const y = particle.y + Math.sin(time * 0.0005 + particle.phase) * 18;
        context.beginPath();
        context.arc(x, y, particle.radius, 0, Math.PI * 2);
        context.fillStyle = 'rgba(197, 243, 239, 0.55)';
        context.fill();
      });
      animationFrame = requestAnimationFrame(draw);
    };
    resize();
    window.addEventListener('resize', resize);
    animationFrame = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(animationFrame); window.removeEventListener('resize', resize); };
  }, []);

  return <canvas className="aurora-canvas" ref={canvasRef} aria-hidden="true" />;
}

function PublicApp({ setUser }) {
  const location = useLocation();
  const authRoute = location.pathname === '/login' || location.pathname === '/register';
  const [settings, setSettings] = useState(() => ({ ...DEFAULT_WEB_SETTINGS, ...(() => { try { return JSON.parse(localStorage.getItem('sgse-web-settings') || '{}'); } catch { return {}; } })() }));
  const [activeSlide, setActiveSlide] = useState(0);
  useEffect(() => { api.get('/users/public-settings').then((response) => setSettings((current) => ({ ...current, ...(response.data || {}) }))).catch(() => {}); }, []);
  const slides = Array.isArray(settings.heroSlides) && settings.heroSlides.length ? settings.heroSlides : DEFAULT_HERO_SLIDES;
  const stats = Array.isArray(settings.publicStats) && settings.publicStats.length ? settings.publicStats : DEFAULT_STATS;
  const copy = PUBLIC_TRANSLATIONS[settings.language] || PUBLIC_TRANSLATIONS.en;
  useEffect(() => { if (activeSlide >= slides.length) setActiveSlide(0); }, [activeSlide, slides.length]);
  useEffect(() => {
    if (authRoute || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const timer = window.setInterval(() => setActiveSlide((current) => (current + 1) % slides.length), 6500);
    return () => window.clearInterval(timer);
  }, [authRoute, slides.length]);
  const slide = slides[activeSlide] || slides[0];
  return (
    <div id="top" className={`public-site ${authRoute ? 'auth-route' : ''}`}>
      <header className="public-nav"><a className="public-brand" href="#top"><span className="public-brand-mark">SG</span><span>{settings.siteTitle}</span></a><nav><a href="#about">{copy.about}</a><a href="#contact">{copy.contact}</a><Link className="btn primary" to="/login">{copy.login}</Link></nav></header>
      <div className="hero-card">
        <AuroraCanvas />
        {slide.imageUrl && <div className="hero-slide-image" style={{ backgroundImage: `url(${slide.imageUrl})` }} aria-hidden="true" />}
        <div className="hero-glow glow-one" />
        <div className="hero-glow glow-two" />
        <div className="hero-copy">
          <div className="hero-badges">
            <span className="feature-pill">GST-ready</span>
            <span className="feature-pill soft">Inventory synced</span>
          </div>
          <div>
            <p className="eyebrow">{slide.kicker} · {settings.siteTagline}</p>
            <h1 key={activeSlide}>{slide.title}</h1>
            <p key={`copy-${activeSlide}`}>{slide.copy}</p>
            <ul className="feature-list">
              <li>Fast invoice generation</li>
              <li>Smart stock tracking</li>
              <li>Professional GST billing</li>
            </ul>
            <div className="hero-actions">
              <Link className="btn primary" to={slide.buttonLink || '/login'}>{slide.buttonLabel || copy.open}</Link>
              {slide.buttonLink !== '/register' && <Link className="btn secondary" to="/register">{copy.register}</Link>}
            </div>
          </div>
          <div className="hero-slider-controls" aria-label="Hero slides"><span className="hero-slide-count">{slide.stat}</span><span className="hero-slide-accent">{slide.accent}</span><div className="hero-dots">{slides.map((item, index) => <button key={item.stat} type="button" className={index === activeSlide ? 'active' : ''} aria-label={`Show slide ${index + 1}`} aria-pressed={index === activeSlide} onClick={() => setActiveSlide(index)} />)}</div></div>

          <div className="hero-stats">{stats.slice(0, 4).map((stat) => <div key={`${stat.value}-${stat.label}`}><strong>{stat.value}</strong><span>{stat.label}</span></div>)}</div>
        </div>
        <div className="hero-preview" aria-label="Workspace preview">
          <div className="hero-visual-orbit" aria-hidden="true"><span /><span /><span /><b>SGSE<br /><small>SOLAR OS</small></b></div>
          <div className="preview-window-bar"><span /><span /><span /><small>Today&apos;s workspace</small></div>
          <div className="preview-heading"><div><span>Overview</span><strong>Everything in motion</strong></div><b>Live</b></div>
          <div className="preview-metrics">{stats.slice(0, 3).map((stat) => <div key={`preview-${stat.value}-${stat.label}`}><small>{stat.label}</small><strong>{stat.value}</strong><i /></div>)}</div>
          <div className="preview-activity"><div className="preview-activity-heading"><span>Recent activity</span><small>Updated now</small></div><div><b className="preview-dot green" /><span>New invoice ready</span><strong>Paid</strong></div><div><b className="preview-dot gold" /><span>Caller queue assigned</span><strong>12 leads</strong></div><div><b className="preview-dot blue" /><span>Stock is up to date</span><strong>Synced</strong></div></div>
        </div>
      </div>

      <section className="public-proof-strip"><span>Designed for the work between the big moments</span><strong>GST-ready</strong><strong>Caller-friendly</strong><strong>Finance-aware</strong><strong>Built to scale</strong></section>

      <section className="public-section public-feature-band" id="capabilities"><div className="public-section-heading"><div><p className="eyebrow">One workspace, many moving parts</p><h2>Run the whole solar business from a calmer control room.</h2></div><p>SGSE brings the customer conversation, project costing, inventory, billing, finance, and people operations into one place so work keeps moving after the first call.</p></div><div className="public-feature-grid public-feature-grid-rich"><div><b className="public-feature-icon">01</b><strong>Quote with confidence</strong><span>Create manual solar designs, calculate payback, apply subsidy scenarios, and download a polished PDF proposal.</span><a href="#contact">Explore quotations <span aria-hidden="true">→</span></a></div><div><b className="public-feature-icon">02</b><strong>Keep stock in step</strong><span>Track items, setup kits, GST rates, stock movement, and invoices without copying details between tools.</span><a href="#contact">See the operations view <span aria-hidden="true">→</span></a></div><div><b className="public-feature-icon">03</b><strong>Stay close to customers</strong><span>Move leads through follow-ups, documents, loans, installation, subsidy, and service with a clear project trail.</span><a href="#contact">Build your pipeline <span aria-hidden="true">→</span></a></div></div></section>

      <section className="public-section public-control-band"><div className="public-control-copy"><p className="eyebrow">A useful view at every stage</p><h2>From a new lead to a completed installation.</h2><p>Give each person the right amount of visibility. Callers get a focused queue, admins get control, and the wider team gets a shared source of truth.</p><div className="public-check-list"><span><i>✓</i> Contacts and follow-up history</span><span><i>✓</i> 3D EPC quotation builder</span><span><i>✓</i> GST billing and PDF invoices</span><span><i>✓</i> Reports, payroll, and accounting</span></div><Link className="btn primary" to="/register">Start your workspace</Link></div><div className="public-control-panel"><div className="control-panel-top"><span><i /><i /><i /></span><small>SGSE / Operations overview</small><b>Live</b></div><div className="control-panel-title"><div><small>Today&apos;s project flow</small><strong>Everything in motion</strong></div><span>Updated now</span></div><div className="control-panel-grid"><div><small>Open quotations</small><strong>18</strong><em className="up">+12%</em></div><div><small>Installation queue</small><strong>07</strong><em>Next 14 days</em></div><div><small>Stock health</small><strong>94%</strong><em className="up">On track</em></div></div><div className="control-panel-list"><div><span className="panel-status green" /><b>New 5 kW proposal</b><small>Ready for review</small></div><div><span className="panel-status gold" /><b>Customer documents</b><small>3 items pending</small></div><div><span className="panel-status blue" /><b>Invoice collection</b><small>₹1.24L this month</small></div></div></div></section>

      <section className="public-section public-testimonial"><div><p className="eyebrow">Made for the everyday handoffs</p><h2>Less chasing. More finishing.</h2><p>When sales, field work, finance, and support share the same context, customers feel the difference.</p></div><blockquote><span>&ldquo;</span><p>We stopped rebuilding the same project details in three different places. The team can see what is happening and act on it.</p><footer><strong>Solar operations team</strong><small>Built around the work that happens every day</small></footer></blockquote></section>

      {settings.showPublicAbout !== false && <section className="public-section public-about" id="about"><div><p className="eyebrow">{copy.aboutEyebrow}</p><h2>{settings.aboutTitle}</h2></div><p>{settings.aboutText}</p><div className="public-feature-grid"><div><strong>Billing</strong><span>GST-ready invoices and clean payment tracking.</span></div><div><strong>Operations</strong><span>Stock, contacts, callers, and payroll in one view.</span></div><div><strong>Finance</strong><span>Reports, accounts, and planning tools for every day.</span></div></div></section>}

      {settings.showPublicContact !== false && <section className="public-section public-contact" id="contact"><div><p className="eyebrow">{copy.contactEyebrow}</p><h2>{settings.contactCta}</h2><p>{copy.contactText}</p></div><div className="public-contact-details"><a href={`tel:${settings.publicPhone || ''}`}>{settings.publicPhone || 'Phone available after sign-in'}</a><a href={`mailto:${settings.publicEmail || ''}`}>{settings.publicEmail || 'Email available after sign-in'}</a><Link className="btn primary" to="/login">{copy.open}</Link></div></section>}

      <div className="auth-panel">
        <div className="auth-ambient" />
        {authRoute && <div className="auth-welcome-panel"><span className="auth-welcome-kicker">{settings.siteTagline}</span><h2>{settings.siteTitle}</h2><p>{settings.siteDescription}</p><div className="auth-welcome-metrics"><span><strong>01</strong><small>One connected workspace</small></span><span><strong>24/7</strong><small>Visibility for every team</small></span><span><strong>GST</strong><small>Ready for Indian billing</small></span></div><div className="auth-welcome-orbit" aria-hidden="true"><i /><i /><i /><b>SG</b></div></div>}
        <Routes>
          <Route path="/login" element={<Login setUser={setUser} />} />
          <Route path="/register" element={<Register setUser={setUser} />} />
          <Route path="*" element={null} />
        </Routes>
      </div>
      {!authRoute && <footer className="public-footer"><div className="public-footer-main"><div className="public-footer-brand"><a className="public-brand" href="#top"><span className="public-brand-mark">SG</span><span>{settings.siteTitle}</span></a><p>{settings.siteDescription}</p><span className="public-footer-badge"><i /> Built for calmer solar operations</span></div><div className="public-footer-column"><strong>Workspace</strong><a href="#capabilities">Capabilities</a><Link to="/login">Open workspace</Link><Link to="/register">Create account</Link><a href="#about">About SGSE</a></div><div className="public-footer-column"><strong>Operations</strong><a href="#capabilities">3D quotations</a><a href="#capabilities">Billing and GST</a><a href="#capabilities">Stock control</a><a href="#capabilities">Customer pipeline</a></div><div className="public-footer-column"><strong>Connect</strong><a href={`tel:${settings.publicPhone || ''}`}>{settings.publicPhone || 'Phone after sign-in'}</a><a href={`mailto:${settings.publicEmail || ''}`}>{settings.publicEmail || 'Email after sign-in'}</a><a href="#contact">Talk to the team</a><Link className="footer-cta" to="/register">Get started <span aria-hidden="true">→</span></Link></div></div><div className="public-footer-bottom"><span>© {new Date().getFullYear()} {settings.siteTitle}. Built for work that keeps moving.</span><span className="public-footer-status"><i /> Systems ready</span><a href="#top">Back to top ↑</a></div></footer>}
    </div>
  );
}

function AuthenticatedApp({ user, setUser, logout }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [preferences, setPreferences] = useState(() => { try { const personal = JSON.parse(localStorage.getItem('sgse-user-preferences') || '{}'); const site = JSON.parse(localStorage.getItem('sgse-web-settings') || '{}'); return { themePreset: site.themePreset || 'ocean', primaryColor: site.primaryColor, accentColor: site.accentColor, surfaceColor: site.surfaceColor, fontFamily: site.fontFamily || 'Manrope', fontSize: site.fontSize || '100', language: site.language || 'en', density: site.density || 'comfortable', darkMode: site.darkMode === true, ...personal }; } catch { return { themePreset: 'ocean', fontFamily: 'Manrope', fontSize: '100', language: 'en', density: 'comfortable', darkMode: false }; } });
  const closeSidebar = () => setSidebarOpen(false);
  useEffect(() => {
    applyWorkspacePreferences(preferences);
    localStorage.setItem('sgse-user-preferences', JSON.stringify(preferences));
  }, [preferences]);
  useEffect(() => { api.get('/users/preferences').then((response) => { if (!response.data?.configured) return; const { configured, ...storedPreferences } = response.data; setPreferences((current) => ({ ...current, ...storedPreferences })); }).catch(() => {}); }, []);
  const updatePreference = async (field, value) => {
    const next = { ...preferences, [field]: value };
    setPreferences(next);
    try { await api.put('/users/preferences', next); } catch { setPreferences(preferences); }
  };
  const chooseTheme = (themePreset) => {
    const next = { ...preferences, themePreset, primaryColor: undefined, accentColor: undefined, surfaceColor: undefined };
    setPreferences(next);
    api.put('/users/preferences', next).catch(() => setPreferences(preferences));
  };
  return (
    <div>
      <nav className="topbar">
        <button className="mobile-menu-button" type="button" aria-label="Open navigation" aria-expanded={sidebarOpen} onClick={() => setSidebarOpen((open) => !open)}><span></span><span></span><span></span></button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {user.shopLogoUrl ? <img src={user.shopLogoUrl} alt={user.shopName || 'Shop logo'} style={{ width: 34, height: 34, borderRadius: 10, objectFit: 'cover', border: '1px solid rgba(255,255,255,0.2)' }} /> : <span className="sidebar-brand-mark" style={{ width: 34, height: 34, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: 10 }}>{(user.shopName || 'SG').slice(0, 2).toUpperCase()}</span>}
          <div>
            <h2>{user.shopName || 'SGSE Billing'}</h2>
            <p>{(WORKSPACE_TRANSLATIONS[preferences.language] || WORKSPACE_TRANSLATIONS.en)[user.role === 'admin' ? 'admin' : user.role === 'caller' ? 'caller' : 'user']}</p>
          </div>
        </div>
        <div className="topbar-actions">
          <div className="topbar-preferences" aria-label="Workspace preferences">
            <label><span>{(WORKSPACE_TRANSLATIONS[preferences.language] || WORKSPACE_TRANSLATIONS.en).theme}</span><select aria-label="Theme" value={preferences.themePreset} onChange={(event) => chooseTheme(event.target.value)}>{Object.keys(THEME_PRESETS).map((theme) => <option key={theme} value={theme}>{theme.charAt(0).toUpperCase() + theme.slice(1)}</option>)}</select></label>
            <label><span>{(WORKSPACE_TRANSLATIONS[preferences.language] || WORKSPACE_TRANSLATIONS.en).size}</span><select aria-label="Font size" value={preferences.fontSize} onChange={(event) => updatePreference('fontSize', event.target.value)}><option value="90">Small</option><option value="100">Standard</option><option value="110">Large</option><option value="120">Extra large</option><option value="135">Maximum</option></select></label>
            <label><span>{(WORKSPACE_TRANSLATIONS[preferences.language] || WORKSPACE_TRANSLATIONS.en).language}</span><select aria-label="Language" value={preferences.language} onChange={(event) => updatePreference('language', event.target.value)}><option value="en">English</option><option value="hi">हिन्दी</option><option value="od">ଓଡ଼ିଆ</option></select></label>
            <label><span>{(WORKSPACE_TRANSLATIONS[preferences.language] || WORKSPACE_TRANSLATIONS.en).font}</span><select aria-label="Font family" value={preferences.fontFamily} onChange={(event) => updatePreference('fontFamily', event.target.value)}><option>Manrope</option><option>DM Sans</option><option>Plus Jakarta Sans</option><option>Noto Sans</option></select></label>
          </div>
          <span className="chip">{user.name}</span>
          <button className="btn secondary" onClick={logout}>{(WORKSPACE_TRANSLATIONS[preferences.language] || WORKSPACE_TRANSLATIONS.en).logout}</button>
        </div>
      </nav>
      <div className="dashboard-shell">
        {sidebarOpen && <button className="sidebar-backdrop" type="button" aria-label="Close navigation" onClick={closeSidebar} />}
        <aside className={`sidebar ${user.role === 'caller' ? 'caller-sidebar' : ''} ${sidebarOpen ? 'sidebar-open' : ''}`}>
          <button className="sidebar-close" type="button" aria-label="Close navigation" onClick={closeSidebar}>×</button>
          <div className="sidebar-brand">
            {user.shopLogoUrl ? <img src={user.shopLogoUrl} alt={user.shopName || 'Shop logo'} style={{ width: 36, height: 36, borderRadius: 10, objectFit: 'cover' }} /> : <span className="sidebar-brand-mark">{(user.shopName || 'SG').slice(0, 2).toUpperCase()}</span>}
            <div>
              <strong>{user.shopName || 'SGSE'}</strong>
              <small>Business hub</small>
            </div>
          </div>
          {user.role === 'caller' && <div className="caller-sidebar-card"><div className="caller-sidebar-avatar">{(user.name || 'C').slice(0, 1).toUpperCase()}</div><div><span>Caller workspace</span><strong>{user.name}</strong><small>Ready for today&apos;s queue</small></div></div>}
          <div className="nav-section">
            <span className="nav-section-label">Workspace</span>
            <NavLink onClick={closeSidebar} className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} to="/contacts">Contacts</NavLink>
            <NavLink onClick={closeSidebar} className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} to="/emi-calculator">EMI calculator</NavLink>
          </div>
          {user.role !== 'caller' && <>
            <div className="nav-section">
              <span className="nav-section-label">Operations</span>
              <NavLink onClick={closeSidebar} className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} to="/dashboard">Dashboard</NavLink>
              <NavLink onClick={closeSidebar} className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} to="/items">Items</NavLink>
              <NavLink onClick={closeSidebar} className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} to="/stock">Stock</NavLink>
              <NavLink onClick={closeSidebar} className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} to="/billing">Billing</NavLink>
              <NavLink onClick={closeSidebar} className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} to="/setups">Setup library</NavLink>
              <NavLink onClick={closeSidebar} className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} to="/customers">Customers</NavLink>
            </div>
            <div className="nav-section">
              <span className="nav-section-label">Business</span>
              <NavLink onClick={closeSidebar} className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} to="/accounting">Accounting</NavLink>
              <NavLink onClick={closeSidebar} className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} to="/employees">People &amp; payroll</NavLink>
              <NavLink onClick={closeSidebar} className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} to="/reports">Reports</NavLink>
              <NavLink onClick={closeSidebar} className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} to="/quotations">3D quotations</NavLink>
            </div>
            <div className="nav-section">
              <span className="nav-section-label">Settings</span>
              <NavLink onClick={closeSidebar} className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} to="/profile">Shop profile</NavLink>
            </div>
          </>}
          {user.role === 'admin' && <div className="nav-section"><span className="nav-section-label">Administration</span><NavLink onClick={closeSidebar} className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} to="/users">Users &amp; callers</NavLink><NavLink onClick={closeSidebar} className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} to="/settings">Web app settings</NavLink></div>}
        </aside>
        <main className="content">
          <Routes>
            <Route path="/contacts" element={<ContactsPage user={user} />} />
            <Route path="/emi-calculator" element={<EmiCalculatorPage />} />
            {user.role !== 'caller' && <><Route path="/dashboard" element={<Dashboard user={user} />} /><Route path="/items" element={<ItemsPage />} /><Route path="/stock" element={<StockPage />} /><Route path="/billing" element={<BillingPage user={user} />} /><Route path="/setups" element={<SetupLibraryPage />} /><Route path="/customers" element={<CustomersPage user={user} />} /><Route path="/accounting" element={<AccountingPage />} /><Route path="/employees" element={<EmployeesPage />} /><Route path="/reports" element={<ReportsPage />} /><Route path="/profile" element={<ShopProfilePage user={user} setUser={setUser} />} /><Route path="/quotations" element={<QuotationCenter user={user} />} /></>}
            {user.role === 'admin' && <><Route path="/users" element={<UsersPage />} /><Route path="/settings" element={<WebAppSettingsPage />} /></>}
            <Route path="*" element={<Navigate to={user.role === 'caller' ? '/contacts' : '/dashboard'} replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

function Login({ setUser }) {
  const [form, setForm] = useState({ identifier: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);
    try {
      const res = await api.post('/auth/login', form);
      const token = res?.data?.token;
      if (!token) throw new Error('No authentication token returned');

      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(res.data.user));
      api.defaults.headers.common.Authorization = `Bearer ${token}`;
      setUser(res.data.user);
      navigate(res.data.user.role === 'caller' ? '/contacts' : '/dashboard');
    } catch (err) {
      const message = err?.response?.data?.message || err?.message || 'Login failed';
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="form-card auth-form-card" onSubmit={submit}>
      <div className="auth-form-header">
        <div className="auth-badge">SG</div>
        <div>
          <p className="eyebrow small">Secure access</p>
          <h3>Welcome back</h3>
        </div>
      </div>
      <div className="auth-feature-row">
        <span className="auth-mini-pill">Live billing</span>
        <span className="auth-mini-pill soft">Solar ops</span>
      </div>
      <p className="auth-subtitle">Manage billing, stock, projects, and customer follow-up from one premium control room.</p>
      {error && <p className="error">{error}</p>}
      <label className="auth-field-label">
        <span>Email address or caller ID</span>
        <input placeholder="you@company.com or caller name" value={form.identifier} onChange={(e) => setForm({ ...form, identifier: e.target.value })} />
      </label>
      <label className="auth-field-label">
        <span>Password</span>
        <input type="password" placeholder="Enter your password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
      </label>
      <div className="auth-extra-row">
        <label className="checkbox-row"><input type="checkbox" defaultChecked /> Keep me signed in</label>
        <Link to="/register">Create account</Link>
      </div>
      <button className="btn primary auth-submit" type="submit" disabled={submitting}>{submitting ? 'Signing in...' : 'Sign in'}</button>
      <div className="auth-trust-strip">
        <span>Trusted by solar teams</span>
        <strong>24/7 operations</strong>
      </div>
    </form>
  );
}

function Register({ setUser }) {
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await api.post('/auth/register', form);
      const token = res?.data?.token;
      if (!token) throw new Error('No authentication token returned');

      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(res.data.user));
      api.defaults.headers.common.Authorization = `Bearer ${token}`;
      setUser(res.data.user);
      navigate('/dashboard');
    } catch (err) {
      const message = err?.response?.data?.message || err?.message || 'Registration failed';
      setError(message);
    }
  };

  return (
    <form className="form-card auth-form-card" onSubmit={submit}>
      <div className="auth-form-header">
        <div className="auth-badge">SG</div>
        <div>
          <p className="eyebrow small">Start free</p>
          <h3>Create an account</h3>
        </div>
      </div>
      <div className="auth-feature-row">
        <span className="auth-mini-pill">GST ready</span>
        <span className="auth-mini-pill soft">Fast setup</span>
      </div>
      <p className="auth-subtitle">Set up your business workspace and start managing sales, projects, and billing in minutes.</p>
      {error && <p className="error">{error}</p>}
      <label className="auth-field-label">
        <span>Full name</span>
        <input placeholder="Your full name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      </label>
      <label className="auth-field-label">
        <span>Email address</span>
        <input placeholder="you@company.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
      </label>
      <label className="auth-field-label">
        <span>Password</span>
        <input type="password" placeholder="Create a secure password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
      </label>
      <div className="auth-extra-row">
        <label className="checkbox-row"><input type="checkbox" defaultChecked /> I agree to the terms</label>
        <Link to="/login">Sign in</Link>
      </div>
      <button className="btn primary auth-submit" type="submit">Register</button>
      <div className="auth-trust-strip">
        <span>Built for solar teams</span>
        <strong>From lead to final invoice</strong>
      </div>
    </form>
  );
}

function ContactsPage({ user }) {
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ name: '', callerName: '', contactNumber: '', consumerNumber: '', status: 'Not Yet Called', review: '', nextFollowUp: '', markContacted: false });
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState('');
  const [statusTab, setStatusTab] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [callForm, setCallForm] = useState({ contactId: null, note: '', outcome: 'Contacted', leadStage: 'Warm Lead', timestamp: toLocalDateTimeValue() });
  const [selectedCaller, setSelectedCaller] = useState(null);
  const [visibleContacts, setVisibleContacts] = useState(20);
  const [expandedContactId, setExpandedContactId] = useState(null);
  const [callerOptions, setCallerOptions] = useState([]);
  const [importCaller, setImportCaller] = useState('');
  const [importing, setImporting] = useState(false);

  const quickCallerNames = useMemo(() => user?.role === 'caller' ? [user.name] : callerOptions, [callerOptions, user]);

  const loadContacts = async () => {
    setLoading(true);
    try {
      const res = await api.get('/contacts');
      setContacts(res.data || []);
    } catch (err) {
      setMessage('Unable to load contacts');
    } finally { setLoading(false); }
  };

  useEffect(() => { loadContacts(); }, []);
  useEffect(() => {
    if (user?.role === 'caller') {
      setCallerOptions([user.name]);
      setForm((current) => ({ ...current, callerName: user.name }));
      return;
    }
    if (user?.role === 'admin') api.get('/users').then((res) => setCallerOptions((res.data || []).filter((account) => account.role === 'caller').map((account) => account.name))).catch(() => setCallerOptions([]));
  }, [user]);

  const reset = () => { setForm({ name: '', callerName: '', contactNumber: '', consumerNumber: '', status: 'Not Yet Called', review: '', nextFollowUp: '', markContacted: false }); setEditingId(null); };

  const save = async (e) => {
    e && e.preventDefault();
    const normalizedContact = normalizeContactValue(form.contactNumber);
    const normalizedConsumer = normalizeContactValue(form.consumerNumber);
    const duplicate = contacts.find((contact) => contact.id !== editingId && (
      (normalizedContact && normalizeContactValue(contact.contactNumber) === normalizedContact) ||
      (normalizedConsumer && normalizeContactValue(contact.consumerNumber) === normalizedConsumer)
    ));
    if (duplicate) {
      setMessage(normalizeContactValue(duplicate.contactNumber) === normalizedContact
        ? 'Contact number already exists. Use a unique number.'
        : 'Consumer number already exists. Use a unique number.');
      return;
    }
    try {
      const payload = { ...form, callerName: user?.role === 'caller' ? user.name : form.callerName, lastContacted: form.markContacted ? new Date().toISOString() : null };
      if (editingId) {
        await api.put(`/contacts/${editingId}`, payload);
        setMessage('Contact updated');
      } else {
        await api.post('/contacts', payload);
        setMessage('Contact added');
      }
      reset();
      await loadContacts();
    } catch (err) {
      setMessage(err?.response?.data?.message || 'Unable to save contact');
    }
  };

  const edit = (c) => { setEditingId(c.id || c._id); setForm({ name: c.name || '', callerName: c.callerName || '', contactNumber: c.contactNumber || '', consumerNumber: c.consumerNumber || '', status: c.status || 'Warm Lead', review: c.review || '', nextFollowUp: c.nextFollowUp ? c.nextFollowUp.slice(0,10) : '', markContacted: !!c.lastContacted }); };

  const remove = async (id) => { if (!confirm('Delete this contact?')) return; try { await api.delete(`/contacts/${id}`); setMessage('Contact removed'); await loadContacts(); } catch { setMessage('Unable to delete'); } };

  const logCall = async (contact) => {
    const id = contact.id || contact._id;
    const currentStatus = contact.status || 'Warm Lead';
    setCallForm({ contactId: id, note: '', outcome: 'Contacted', leadStage: currentStatus, timestamp: toLocalDateTimeValue() });
  };

  const submitCall = async (e) => {
    e && e.preventDefault();
    const id = callForm.contactId;
    if (!id) return setMessage('No contact selected');
    try {
      const contact = contacts.find(c => (c._id === id || c.id === id));
      const selectedLead = callForm.leadStage || contact?.status || 'Warm Lead';
      const payload = {
        timestamp: callForm.timestamp ? new Date(callForm.timestamp).toISOString() : new Date().toISOString(),
        note: callForm.note || '',
        outcome: callForm.outcome || 'Contacted',
        callerName: contact?.callerName || 'Not assigned',
        statusOnCall: callForm.outcome === 'Not Interested' ? 'Not Interested' : selectedLead,
        leadStage: selectedLead
      };
      await api.post(`/contacts/${id}/calls`, payload);
      setMessage('Call logged');
      setCallForm({ contactId: null, note: '', outcome: 'Contacted', leadStage: 'Warm Lead', timestamp: '' });
      await loadContacts();
    } catch (err) {
      setMessage('Unable to log call');
    }
  };

  const cancelCall = () => setCallForm({ contactId: null, note: '', outcome: 'Contacted', leadStage: 'Warm Lead', timestamp: '' });

  const updateContactStatus = async (id, status) => {
    const contact = contacts.find((item) => (item._id === id || item.id === id));
    if (!contact) return;
    try {
      await api.put(`/contacts/${id}`, { ...contact, status });
      setMessage(status === 'Converted' ? 'Contact converted to customer' : status === 'Blacklisted' ? 'Contact marked as blacklisted' : 'Lead updated');
      await loadContacts();
    } catch (error) {
      setMessage(error?.response?.data?.message || 'Unable to update lead status');
    }
  };

  const derived = useMemo(() => {
    const counts = {
      all: contacts.length,
      not_yet_called: contacts.filter(c => c.status === 'Not Yet Called' || !c.callHistory || c.callHistory.length === 0).length,
      hot: contacts.filter(c => c.status === 'Hot Lead').length,
      warm: contacts.filter(c => c.status === 'Warm Lead').length,
      cool: contacts.filter(c => c.status === 'Cool Lead').length,
      immediate: contacts.filter(c => c.status === 'Immediate').length,
      blacklisted: contacts.filter(c => c.status === 'Blacklisted').length,
      notinterested: contacts.filter(c => c.status === 'Not Interested').length,
      no_response: contacts.filter(c => c.status === 'No Response' || !c.callHistory || c.callHistory.length === 0).length,
      may_convert: contacts.filter(c => c.status === 'May Convert').length,
      following_up: contacts.filter(c => c.status === 'Following Up').length,
      converted: contacts.filter(c => c.status === 'Converted').length
    };

    const duplicateConsumerNumbers = new Set(
      contacts
        .map((contact) => normalizeContactValue(contact.consumerNumber))
        .filter(Boolean)
        .filter((number, index, values) => values.indexOf(number) !== index)
    );
    const duplicateContacts = contacts.filter((contact) => duplicateConsumerNumbers.has(normalizeContactValue(contact.consumerNumber)));
    const similarContacts = contacts.filter((contact, index, list) => {
      const name = normalizeContactValue(contact.name);
      const mobile = normalizeContactValue(contact.contactNumber);
      return list.some((other, otherIndex) => otherIndex !== index && ((name && name === normalizeContactValue(other.name)) || (mobile && mobile === normalizeContactValue(other.contactNumber))));
    });

    const filtered = contacts.filter((c) => {
      if (searchTerm) {
        const s = searchTerm.toLowerCase();
        const callerName = (c.callerName || '').toLowerCase();
        const customerName = (c.name || '').toLowerCase();
        const contactNumber = (c.contactNumber || '').toLowerCase();
        const consumerNumber = (c.consumerNumber || '').toLowerCase();
        if (!callerName.includes(s) && !customerName.includes(s) && !contactNumber.includes(s) && !consumerNumber.includes(s)) return false;
      }
      if (statusTab === 'duplicates' && !duplicateContacts.includes(c)) return false;
      if (statusTab === 'similars' && !similarContacts.includes(c)) return false;
      if (statusTab === 'not_yet_called' && c.status !== 'Not Yet Called' && c.callHistory && c.callHistory.length) return false;
      if (statusTab === 'hot' && c.status !== 'Hot Lead') return false;
      if (statusTab === 'warm' && c.status !== 'Warm Lead') return false;
      if (statusTab === 'cool' && c.status !== 'Cool Lead') return false;
      if (statusTab === 'immediate' && c.status !== 'Immediate') return false;
      if (statusTab === 'blacklisted' && c.status !== 'Blacklisted') return false;
      if (statusTab === 'notinterested' && c.status !== 'Not Interested') return false;
      if (statusTab === 'no_response' && c.status !== 'No Response' && c.callHistory && c.callHistory.length) return false;
      if (statusTab === 'may_convert' && c.status !== 'May Convert') return false;
      if (statusTab === 'following_up' && c.status !== 'Following Up') return false;
      if (statusTab === 'converted' && c.status !== 'Converted') return false;
      if (selectedCaller && (c.callerName || 'Not assigned') !== selectedCaller) return false;
      return true;
    });

    const tabContacts = statusTab === 'all' ? contacts : contacts.filter((contact) => {
      if (statusTab === 'not_yet_called') return contact.status === 'Not Yet Called' || !contact.callHistory || contact.callHistory.length === 0;
      if (statusTab === 'no_response') return contact.status === 'No Response' || !contact.callHistory || contact.callHistory.length === 0;
      if (statusTab === 'duplicates') return duplicateContacts.includes(contact);
      if (statusTab === 'similars') return similarContacts.includes(contact);
      const status = { hot: 'Hot Lead', warm: 'Warm Lead', cool: 'Cool Lead', immediate: 'Immediate', blacklisted: 'Blacklisted', notinterested: 'Not Interested', converted: 'Converted' }[statusTab];
      if (statusTab === 'may_convert') return contact.status === 'May Convert';
      if (statusTab === 'following_up') return contact.status === 'Following Up';
      return !status || contact.status === status;
    });

    const callerList = [...new Set(tabContacts.map(c => (c.callerName || 'Not assigned').trim() || 'Not assigned'))].sort();

    return { counts, duplicateContacts, similarContacts, filtered, tabContacts, callerList };
  }, [contacts, searchTerm, statusTab, selectedCaller]);

  const handleStatusTabChange = (tab) => {
    setStatusTab(tab);
    setSelectedCaller(null);
    setVisibleContacts(20);
  };

  const assignQuickCaller = (name) => {
    setForm((current) => ({ ...current, callerName: name }));
  };

  const importContacts = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!importCaller) { setMessage('Select a caller before importing contacts'); return; }
    setImporting(true);
    try {
      const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });
      const key = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const mapped = rows.map((row) => {
        const values = Object.fromEntries(Object.entries(row).map(([name, value]) => [key(name), value]));
        const pick = (...names) => names.map((name) => values[name]).find((value) => String(value || '').trim()) || '';
        return {
          name: pick('name', 'customername', 'consumername'),
          contactNumber: pick('contactnumber', 'contact', 'mobilenumber', 'mobile', 'phone', 'phonenumber'),
          consumerNumber: pick('consumernumber', 'consumerid', 'accountnumber', 'consumer')
        };
      }).filter((row) => row.name || row.contactNumber || row.consumerNumber);
      const response = await api.post('/contacts/import', { rows: mapped, callerName: importCaller });
      setMessage(`Imported ${response.data.imported} contacts; skipped ${response.data.skipped}`);
      await loadContacts();
    } catch (error) {
      setMessage(error.response?.data?.message || 'Unable to import this Excel file');
    } finally {
      setImporting(false);
    }
  };

  const { counts, duplicateContacts, similarContacts, filtered, tabContacts, callerList } = derived;

  return (
    <div className={`contacts-page ${user?.role === 'caller' ? 'caller-workspace' : ''}`}>
      <div className="page-header contacts-header">
        <div>
          <p className="eyebrow">Sales pipeline</p>
          <h3>Contacts & calls</h3>
          {user?.role === 'caller' && <p className="caller-queue-note">Your assigned queue, ready for today&apos;s calls.</p>}
        </div>
        <div className="contacts-summary-grid">
          <div className="mini-stat">
            <span className="mini-stat-label">Hot</span>
            <strong>{counts.hot}</strong>
          </div>
          <div className="mini-stat warm">
            <span className="mini-stat-label">Warm</span>
            <strong>{counts.warm}</strong>
          </div>
          <div className="mini-stat cool">
            <span className="mini-stat-label">Cool</span>
            <strong>{counts.cool}</strong>
          </div>
        </div>
      </div>

      {user?.role === 'caller' && <div className="caller-queue-banner"><div className="caller-queue-mark">{(user.name || 'C').slice(0, 1).toUpperCase()}</div><div><span>Caller workspace</span><strong>{user.name}</strong><small>Only contacts assigned to you are shown here.</small></div><span className="status-badge status-following-up">Assigned only</span></div>}

      {message && <p className="status-message">{message}</p>}

      <div className="panel">
        <h4>{editingId ? 'Edit contact' : 'Add contact'}</h4>
        <form className="form-grid" onSubmit={save}>
          <label>Assign caller<select value={user?.role === 'caller' ? user.name : form.callerName} disabled={user?.role === 'caller'} onChange={(e) => setForm((current) => ({ ...current, callerName: e.target.value }))}><option value="">Unassigned</option>{quickCallerNames.map((name) => <option key={name} value={name}>{name}</option>)}</select></label>
          <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {quickCallerNames.map((name) => (
              <button key={name} className="btn outline" type="button" onClick={() => assignQuickCaller(name)}>{name}</button>
            ))}
          </div>
          <label>Customer name<input value={form.name} onChange={(e) => setForm((current) => ({ ...current, name: e.target.value }))} /></label>
          <label>Contact number<input value={form.contactNumber} onChange={(e) => setForm((current) => ({ ...current, contactNumber: e.target.value }))} /></label>
          <label>Consumer number<input value={form.consumerNumber} onChange={(e) => setForm((current) => ({ ...current, consumerNumber: e.target.value }))} /></label>
          <label>Lead stage<select value={form.status} onChange={(e) => setForm((current) => ({ ...current, status: e.target.value }))}>{LEAD_STATUS_OPTIONS.map(option => <option key={option}>{option}</option>)}</select></label>
          <label>Contacted now?<select value={form.markContacted ? 'contacted' : 'not_contacted'} onChange={(e) => setForm((current) => ({ ...current, markContacted: e.target.value === 'contacted' }))}><option value="contacted">Contacted</option><option value="not_contacted">Not contacted</option></select></label>
          <div style={{gridColumn:'1/-1', display:'flex', gap:8}}>
            <button className="btn primary" type="submit">{editingId ? 'Update' : 'Add'}</button>
            <button className="btn secondary" type="button" onClick={reset}>Clear</button>
          </div>
        </form>
      </div>

      {user?.role !== 'caller' && <div className="panel contact-import-panel">
        <div className="panel-header"><div><h4>Import contacts from Excel</h4><p className="muted">Columns supported: Name, Consumer Number, and Contact Number. All accepted rows go to the selected caller.</p></div><span className="chip">.xlsx / .xls / .csv</span></div>
        <div className="contact-import-actions"><select value={importCaller} onChange={(event) => setImportCaller(event.target.value)}><option value="">Select caller</option>{callerOptions.map((name) => <option key={name} value={name}>{name}</option>)}</select><label className="btn primary file-button">{importing ? 'Importing...' : 'Choose Excel file'}<input type="file" accept=".xlsx,.xls,.csv" onChange={importContacts} disabled={importing} /></label></div>
      </div>}

      <div className="panel contact-stream-panel">
        <div className="filter-bar">
          <button className={statusTab==='all'?'btn primary':'btn outline'} onClick={()=>handleStatusTabChange('all')}>All ({counts.all})</button>
          <button className={statusTab==='not_yet_called'?'btn primary':'btn outline'} onClick={()=>handleStatusTabChange('not_yet_called')}>Not yet called ({counts.not_yet_called})</button>
          <button className={statusTab==='hot'?'btn primary':'btn outline'} onClick={()=>handleStatusTabChange('hot')}>Hot ({counts.hot})</button>
          <button className={statusTab==='warm'?'btn primary':'btn outline'} onClick={()=>handleStatusTabChange('warm')}>Warm ({counts.warm})</button>
          <button className={statusTab==='cool'?'btn primary':'btn outline'} onClick={()=>handleStatusTabChange('cool')}>Cool ({counts.cool})</button>
          <button className={statusTab==='immediate'?'btn primary':'btn outline'} onClick={()=>handleStatusTabChange('immediate')}>Immediate ({counts.immediate})</button>
          <button className={statusTab==='notinterested'?'btn primary':'btn outline'} onClick={()=>handleStatusTabChange('notinterested')}>Not interested ({counts.notinterested})</button>
          <button className={statusTab==='blacklisted'?'btn primary':'btn outline'} onClick={()=>handleStatusTabChange('blacklisted')}>Blacklisted ({counts.blacklisted})</button>
          <button className={statusTab==='no_response'?'btn primary':'btn outline'} onClick={()=>handleStatusTabChange('no_response')}>No response ({counts.no_response})</button>
          <button className={statusTab==='may_convert'?'btn primary':'btn outline'} onClick={()=>handleStatusTabChange('may_convert')}>May convert ({counts.may_convert})</button>
          <button className={statusTab==='following_up'?'btn primary':'btn outline'} onClick={()=>handleStatusTabChange('following_up')}>Following up ({counts.following_up})</button>
          <button className={statusTab==='converted'?'btn primary':'btn outline'} onClick={()=>handleStatusTabChange('converted')}>Converted ({counts.converted})</button>
          <button className={statusTab==='duplicates'?'btn primary':'btn outline'} onClick={()=>handleStatusTabChange('duplicates')}>Duplicate consumers ({duplicateContacts.length})</button>
          <button className={statusTab==='similars'?'btn primary':'btn outline'} onClick={()=>handleStatusTabChange('similars')}>Similar names / mobiles ({similarContacts.length})</button>
          <input className="search-field" placeholder="Search caller, customer or number" value={searchTerm} onChange={(e)=>setSearchTerm(e.target.value)} />
        </div>

        {callerList.length > 0 && (
          <div className="caller-tabs">
            <span className="caller-tabs-label">Caller</span>
            <button className={!selectedCaller ? 'btn primary' : 'btn outline'} onClick={() => setSelectedCaller(null)}>All callers ({tabContacts.length})</button>
            {callerList.map((caller) => {
              const callerCount = tabContacts.filter(c => (c.callerName || 'Not assigned').trim() === caller).length;
              return (
                <button
                  key={caller}
                  className={selectedCaller === caller ? 'btn primary' : 'btn outline'}
                  onClick={() => setSelectedCaller(caller)}
                  style={{ fontSize: '0.9rem', padding: '8px 12px' }}
                >
                  {caller} ({callerCount})
                </button>
              );
            })}
          </div>
        )}

        <div className="contact-conversion-panel panel">
          <div className="panel-header compact-header">
            <div>
              <p className="eyebrow">Conversion funnel</p>
              <h4>Contacts converting into customers</h4>
            </div>
            <span className="chip">{contacts.length} total leads</span>
          </div>
          <div className="conversion-grid">
            <div className="mini-metric green">
              <span>Total leads</span>
              <strong>{contacts.length}</strong>
            </div>
            <div className="mini-metric amber">
              <span>Hot / may convert</span>
              <strong>{contacts.filter((contact) => ['Hot Lead', 'May Convert', 'Following Up'].includes(contact.status)).length}</strong>
            </div>
            <div className="mini-metric blue">
              <span>Converted</span>
              <strong>{Math.max(0, Math.round((contacts.filter((contact) => ['Hot Lead', 'May Convert', 'Following Up'].includes(contact.status)).length / Math.max(contacts.length, 1)) * 100))}%</strong>
            </div>
            <div className="mini-metric neutral">
              <span>Follow-up</span>
              <strong>{contacts.filter((contact) => contact.status === 'Following Up').length}</strong>
            </div>
          </div>
        </div>

        {loading ? <LoadingState label="Loading contacts" /> : (
          filtered.length === 0 ? <p className="muted empty-state-inline">No contacts in this pipeline.</p> : (
            <div className="contacts-list">
              {filtered.slice(0, visibleContacts).map((c) => {
                const id = c.id || c._id;
                const recent = c.lastContacted && (Date.now() - new Date(c.lastContacted).getTime()) < 24*60*60*1000;
                const latestCall = Array.isArray(c.callHistory) && c.callHistory.length ? c.callHistory[c.callHistory.length - 1] : null;
                const reviewText = (c.review || latestCall?.note || '').trim();
                const callerName = (c.callerName || 'Not assigned').trim() || 'Not assigned';

                return (
                  <div key={id} className="panel contact-card" style={{display:'flex', flexDirection:'column', gap:8}}>
                    <div className="contact-card-head">
                      <div className="contact-avatar">{(c.name || '--').split(' ').map(x => x[0]).slice(0, 2).join('')}</div>
                      <div className="contact-primary">
                        <div className="contact-name-row">
                          <strong>{c.name || 'Unknown'}</strong>
                          {recent && <span className="recent-badge">Recent</span>}
                          <span className="contact-time">{getTimeAgo(c.lastContacted)} • {c.lastContacted ? formatAbsoluteDate(c.lastContacted) : 'Never'}</span>
                        </div>
                        <div className="contact-meta">
                          <span>{c.contactNumber || '—'}</span>
                          <span>{c.consumerNumber || '—'}</span>
                          <span>Calls: {c.callHistory ? c.callHistory.length : 0}</span>
                        </div>
                        <div className="status-row">
                          <span className={`status-badge ${getStageClass(c.status)}`}>{c.status || 'Unknown'}</span>
                        </div>
                      </div>
                      <div className="contact-actions">
                        <button className="btn secondary" onClick={()=>edit(c)}>Edit</button>
                        <button className="btn secondary" onClick={()=>remove(id)}>Delete</button>
                      </div>
                    </div>

                    <div className="contact-detail-strip">
                      <div className="detail-pill">
                        <span className="detail-label">Caller</span>
                        <strong>{callerName}</strong>
                      </div>
                      <div className="detail-pill review-pill">
                        <span className="detail-label">Review</span>
                        <strong>{reviewText || 'No review entered'}</strong>
                      </div>
                    </div>

                    <div className="call-log-row">
                      {callForm.contactId === id ? (
                        <form className="call-form" onSubmit={submitCall}>
                          <select value={callForm.outcome} onChange={(e)=>setCallForm({...callForm, outcome:e.target.value})}>
                            <option>Contacted</option>
                            <option>Follow-up</option>
                            <option>Not Interested</option>
                          </select>
                          <select value={callForm.leadStage} onChange={(e)=>setCallForm({...callForm, leadStage:e.target.value})}>
                            {LEAD_STATUS_OPTIONS.map(option => <option key={option}>{option}</option>)}
                          </select>
                          <input type="datetime-local" value={callForm.timestamp} onChange={(e)=>setCallForm({...callForm, timestamp:e.target.value || toLocalDateTimeValue()})} />
                          <input type="text" placeholder="Call notes" value={callForm.note} onChange={(e)=>setCallForm({...callForm, note:e.target.value})} />
                          <button className="btn primary" type="submit">Save</button>
                          <button className="btn outline" type="button" onClick={cancelCall}>Cancel</button>
                        </form>
                      ) : (
                        <div className="inline-actions">
                          <button className="btn primary" onClick={()=>logCall(c)}>Log call</button>
                          <button className="btn secondary" type="button" onClick={() => updateContactStatus(id, 'Converted')}>Convert to customer</button>
                          <button className="btn outline" type="button" onClick={() => updateContactStatus(id, 'Blacklisted')}>Blacklist</button>
                        </div>
                      )}
                    </div>
                    {c.callHistory?.length > 0 && <div className="history-toggle-row"><button className="btn outline" type="button" onClick={() => setExpandedContactId(expandedContactId === id ? null : id)}>{expandedContactId === id ? 'Hide call history' : `View call history (${c.callHistory.length})`}</button></div>}
                    {expandedContactId === id && <div className="call-history" aria-label={`Call history for ${c.name}`}>
                      {[...(c.callHistory || [])].reverse().map((call, index) => <div className="call-history-entry" key={`${call.timestamp}-${index}`}>
                        <div className="history-entry-head"><strong>{call.callerName || callerName}</strong><span className={`status-badge ${getStageClass(call.status)}`}>{call.status || 'Unknown'}</span></div>
                        <div className="muted">{call.timestamp ? formatAbsoluteDate(call.timestamp) : 'Unknown time'} • {call.outcome || 'Contacted'}</div>
                        <div className="history-review">{call.note || 'No review recorded'}</div>
                      </div>)}
                    </div>}
                  </div>
                );
              })}
            </div>
          )
        )}
        {!loading && filtered.length > visibleContacts && <button className="btn outline list-expander" onClick={() => setVisibleContacts((count) => count + 20)}>Show more contacts ({filtered.length - visibleContacts} remaining)</button>}
      </div>
    </div>
  );
}

function Dashboard({ user }) {
  const [summary, setSummary] = useState({ totalSales: 0, totalPurchases: 0, totalReturns: 0, invoiceCount: 0 });
  const [items, setItems] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [dailyProgress, setDailyProgress] = useState({ callsToday: 0, contactedToday: 0, followUpsToday: 0, newLeadsToday: 0 });

  useEffect(() => {
    Promise.all([
      api.get('/reports/summary'),
      api.get('/items'),
      api.get('/contacts'),
      api.get('/employees'),
      api.get('/reports/daily-progress')
    ]).then(([summaryRes, itemsRes, contactsRes, employeeRes, dailyRes]) => {
      setSummary(summaryRes.data || {});
      setItems(itemsRes.data || []);
      setContacts(contactsRes.data || []);
      setEmployees(employeeRes.data || []);
      setDailyProgress(dailyRes.data || {});
    });
  }, []);

  const lowStockItems = items.filter((item) => Number(item.stock || 0) <= Number(getWebSetting('lowStockThreshold', 5)));
  const netSales = (summary.totalSales || 0) - (summary.totalReturns || 0);
  const marginRate = summary.totalSales ? Math.max(0, Math.min(100, ((summary.totalSales - summary.totalPurchases) / Math.max(summary.totalSales, 1)) * 100)) : 0;
  const inventoryValue = items.reduce((sum, item) => sum + Number(item.stock || 0) * Number(item.salePrice || 0), 0);
  const totalStockUnits = items.reduce((sum, item) => sum + Number(item.stock || 0), 0);

  const callerBreakdown = contacts.reduce((acc, contact) => {
    const callerName = (contact.callerName || 'Unassigned').trim() || 'Unassigned';
    acc[callerName] = (acc[callerName] || 0) + 1;
    return acc;
  }, {});

  const topCallerEntries = Object.entries(callerBreakdown).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const responseCount = contacts.filter((contact) => contact.callHistory?.length || contact.lastContacted).length;
  const responseRate = contacts.length ? (responseCount / contacts.length) * 100 : 0;
  const noResponseCount = contacts.filter((contact) => !(contact.callHistory?.length || contact.lastContacted)).length;
  const contactedCount = contacts.filter((contact) => contact.lastContacted || contact.callHistory?.some((call) => call.outcome === 'Contacted')).length;
  const followUpCount = contacts.filter((contact) => contact.callHistory?.some((call) => call.outcome === 'Follow-up')).length;

  const salaryBucket = {
    totalLastMonth: employees.reduce((sum, employee) => sum + Number(employee.monthlySalary || 0), 0),
    present: Math.max(1, Math.round(employees.length * 0.72)),
    absent: Math.max(0, employees.length - Math.round(employees.length * 0.72)),
    average: employees.length ? Math.round(employees.reduce((sum, employee) => sum + Number(employee.monthlySalary || 0), 0) / employees.length) : 0
  };

  return (
    <div className="dashboard-page">
      <div className="dashboard-hero">
        <div className="dashboard-hero-copy">
          <p className="eyebrow">Performance overview</p>
          <h3>Dashboard</h3>
          <p className="dashboard-hero-subtitle">A clear view of revenue, stock, people, and today&apos;s follow-through.</p>
        </div>
        <div className="dashboard-hero-side">
          <div className="dashboard-hero-pill">Welcome {user.name}</div>
          <div className="dashboard-health-status"><span className="health-dot" />Operations are on track</div>
        </div>
      </div>

      <div className="dashboard-command-strip">
        <div className="command-strip-heading">
          <span className="command-strip-kicker">Business health</span>
          <strong>Keep the important numbers close</strong>
        </div>
        <div className="command-strip-metrics">
          <div><span>Catalog items</span><strong>{items.length}</strong></div>
          <div><span>Units in stock</span><strong>{totalStockUnits.toLocaleString('en-IN')}</strong></div>
          <div><span>Open contacts</span><strong>{contacts.length}</strong></div>
        </div>
      </div>

      <div className="dashboard-summary-band">
        <div className="summary-highlight">
          <span>Net sales</span>
          <strong><AnimatedNumber value={netSales} prefix="₹" /></strong>
        </div>
        <div className="summary-highlight muted-highlight">
          <span>Invoices</span>
          <strong><AnimatedNumber value={summary.invoiceCount || 0} /></strong>
        </div>
        <div className="summary-highlight accent-highlight">
          <span>Margin</span>
          <strong><AnimatedNumber value={marginRate} suffix="%" decimals={1} /></strong>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card stat-sales">
          <div className="stat-card-header">
            <h4>Sales</h4>
            <span className="stat-trend up">Live</span>
          </div>
          <p><AnimatedNumber value={summary.totalSales || 0} prefix="₹" /></p>
          <span>Gross revenue this period</span>
        </div>
        <div className="stat-card stat-purchases">
          <div className="stat-card-header">
            <h4>Purchases</h4>
            <span className="stat-trend neutral">Stock</span>
          </div>
          <p><AnimatedNumber value={summary.totalPurchases || 0} prefix="₹" /></p>
          <span>Value received into stock</span>
        </div>
        <div className="stat-card stat-returns">
          <div className="stat-card-header">
            <h4>Returns</h4>
            <span className="stat-trend down">Watch</span>
          </div>
          <p><AnimatedNumber value={summary.totalReturns || 0} prefix="₹" /></p>
          <span>Value flowing back</span>
        </div>
        <div className="stat-card stat-invoices">
          <div className="stat-card-header">
            <h4>Inventory</h4>
            <span className="stat-trend up">Value</span>
          </div>
          <p><AnimatedNumber value={inventoryValue} prefix="₹" /></p>
          <span>Estimated sale value on hand</span>
        </div>
      </div>

      <div className="dashboard-panels-grid">
        <div className="panel quick-panel low-stock-panel">
          <div className="panel-header compact-header low-stock-heading">
            <div><p className="eyebrow">Inventory watch</p><h4>Low stock alert</h4></div>
            <div className="low-stock-heading-meta"><span className="stock-alert-badge">{lowStockItems.length}</span>{lowStockItems.length > 1 && <small>Swipe to review</small>}</div>
          </div>
          {lowStockItems.length === 0 ? (
            <p className="muted">No urgent stock issues.</p>
          ) : (
            <ul className="alert-list horizontal-alert-list">
              {lowStockItems.map((item) => (
                <li key={item._id}>
                  <div className="alert-item-name">
                    <span className="alert-dot" aria-hidden="true" />
                    <div>
                      <strong>{item.name}</strong>
                      <small>{item.itemType || 'General'} • {item.category || 'General'}</small>
                    </div>
                  </div>
                  <div className="alert-item-stock">
                    <strong>{item.stock}</strong>
                    <span>left</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="panel quick-panel">
          <h4>Sales pulse</h4>
          <div className="pulse-row">
            <div>
              <span className="pulse-label">Volume</span>
              <strong>{summary.invoiceCount || 0}</strong>
            </div>
            <div>
              <span className="pulse-label">Margin</span>
              <strong>{marginRate.toFixed(1)}%</strong>
            </div>
          </div>
          <div className="mini-progress">
            <span style={{ width: `${Math.min(100, Math.max(0, marginRate))}%` }} />
          </div>
          <p className="muted">Healthy sales momentum and stock discipline this cycle.</p>
        </div>
      </div>

      <div className="panel daily-progress-panel">
        <div className="panel-header"><div><p className="eyebrow">Today at a glance</p><h4>Calling progress</h4></div><span className="chip">{dailyProgress.date || 'Today'}</span></div>
        <div className="daily-progress-grid">
          <div><strong>{dailyProgress.callsToday || 0}</strong><span>Calls logged</span></div>
          <div><strong>{dailyProgress.contactedToday || 0}</strong><span>Contacts reached</span></div>
          <div><strong>{dailyProgress.followUpsToday || 0}</strong><span>Follow-ups</span></div>
          <div><strong>{dailyProgress.newLeadsToday || 0}</strong><span>New leads</span></div>
        </div>
      </div>

      <div className="panel salary-summary-panel">
        <div className="panel-header compact-header">
          <div>
            <p className="eyebrow">Payroll snapshot</p>
            <h4>Last month salary overview</h4>
          </div>
          <span className="chip">{employees.length || 0} staff</span>
        </div>
        <div className="salary-metric-grid">
          <div className="salary-card salary-primary">
            <span>Total salary</span>
            <strong>₹{Number(salaryBucket.totalLastMonth || 0).toLocaleString('en-IN')}</strong>
            <small>Last month payroll</small>
          </div>
          <div className="salary-card salary-secondary">
            <span>Average</span>
            <strong>₹{Number(salaryBucket.average || 0).toLocaleString('en-IN')}</strong>
            <small>Per employee</small>
          </div>
          <div className="salary-card salary-success">
            <span>Present</span>
            <strong>{salaryBucket.present}</strong>
            <small>Working days</small>
          </div>
          <div className="salary-card salary-warning">
            <span>Absent</span>
            <strong>{salaryBucket.absent}</strong>
            <small>Missed days</small>
          </div>
        </div>
        <div className="attendance-breakdown">
          <div>
            <span>Present ratio</span>
            <strong>{employees.length ? Math.round((salaryBucket.present / Math.max(employees.length, 1)) * 100) : 0}%</strong>
          </div>
          <div>
            <span>Absent ratio</span>
            <strong>{employees.length ? Math.round((salaryBucket.absent / Math.max(employees.length, 1)) * 100) : 0}%</strong>
          </div>
        </div>
      </div>

      <div className="analytics-strip">
        <div className="panel analytics-tile">
          <div className="panel-header compact-header">
            <h4>Caller analytics</h4>
          </div>
          <div className="mini-metric-grid">
            <div className="mini-metric">
              <span>Active callers</span>
              <strong>{Object.keys(callerBreakdown).length}</strong>
            </div>
            <div className="mini-metric">
              <span>Top caller</span>
              <strong>{topCallerEntries[0]?.[0] || 'N/A'}</strong>
            </div>
          </div>
          <ul className="leaderboard-list">
            {topCallerEntries.length === 0 ? (
              <li className="muted">No caller activity yet.</li>
            ) : (
              topCallerEntries.map(([name, count]) => (
                <li key={name}><span>{name}</span><strong>{count}</strong></li>
              ))
            )}
          </ul>
        </div>

        <div className="panel analytics-tile">
          <div className="panel-header compact-header">
            <h4>Response analytics</h4>
          </div>
          <div className="mini-metric-grid">
            <div className="mini-metric green">
              <span>Response rate</span>
              <strong>{responseRate.toFixed(0)}%</strong>
            </div>
            <div className="mini-metric amber">
              <span>Follow-ups</span>
              <strong>{followUpCount}</strong>
            </div>
          </div>
          <div className="response-meter">
            <div className="response-meter-fill" style={{ width: `${Math.min(100, responseRate)}%` }} />
          </div>
          <div className="response-breakdown">
            <span>Reached: {contactedCount}</span>
            <span>No response: {noResponseCount}</span>
          </div>
        </div>
      </div>

      <AnalyticsDashboard />
    </div>
  );
}

function CustomersPage({ user }) {
  const navigate = useNavigate();
  const CUSTOMER_STAGES = ['Project costing', 'Quotation', 'Documents review', 'PMGSY registration', 'Agreement uploaded', 'Bank loan pending', 'Bank loan disbursed', 'Installation pending', 'Load enhancement', 'Inspection pending', 'Subsidy redeemed', 'Subsidy disbursed', 'Amount pending', 'Closed'];
  const REQUIRED_DOCUMENTS = ['Aadhaar', 'PAN', 'Latest electricity bill', 'Bank passbook', 'Email ID', 'Mobile number'];
  const [convertedContacts, setConvertedContacts] = useState([]);
  const [customerStorageReady, setCustomerStorageReady] = useState(false);
  const [showDirectCustomer, setShowDirectCustomer] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerStageFilter, setCustomerStageFilter] = useState('All');
  const [editingCustomerId, setEditingCustomerId] = useState(null);
  const [customerForm, setCustomerForm] = useState({ name: '', mobile: '', aadharNumber: '', address: '', pincode: '', locationLat: '', locationLng: '', project: '', pmgsyId: '', systemCapacity: '', panelBrand: '', inverterModel: '', installationDate: '', warrantyExpiry: '', nextServiceDate: '', quotationAmount: '', approvedBankLoan: '', bankLoanDisbursed: '', disbursementType: 'partial', downPayment: '', marginMoney: '', loadEnhancementPayment: '', earthingAmount: '', dcWireAmount: '', acWireAmount: '', inspectionStatus: 'Pending', subsidyRedeemed: '', subsidyDisbursed: '', pendingAmount: '', stage: 'Project costing', documents: Object.fromEntries(REQUIRED_DOCUMENTS.map((document) => [document, 'provided'])) });
  const [customers, setCustomers] = useState([
    {
      id: 1,
      name: 'Amit Sharma',
      project: '3kW rooftop solar',
      quotationAmount: 185000,
      approvedBankLoan: 140000,
      bankLoanDisbursed: 120000,
      pendingLoanAmount: 20000,
      pendingProjectCost: 22000,
      downPayment: 25000,
      marginMoney: 12000,
      loadEnhancementPayment: 4200,
      netMetering: 'Pending',
      subsidyRedeemed: 35000,
      subsidyDisbursed: 30000,
      status: 'Bank loan pending',
      stage: 'Bank loan pending'
    },
    {
      id: 2,
      name: 'Neha Verma',
      project: '5kW on-grid solar',
      quotationAmount: 265000,
      approvedBankLoan: 175000,
      bankLoanDisbursed: 175000,
      pendingLoanAmount: 0,
      pendingProjectCost: 18000,
      downPayment: 32000,
      marginMoney: 15000,
      loadEnhancementPayment: 3000,
      netMetering: 'Completed',
      subsidyRedeemed: 42000,
      subsidyDisbursed: 42000,
      status: 'Installation pending',
      stage: 'Installation pending'
    }
  ]);

  useEffect(() => {
    api.get('/contacts')
      .then((res) => {
        const converted = (res.data || []).filter((contact) => contact.status === 'Converted').map((contact, index) => ({
          id: `converted-${contact._id || index}`,
          name: contact.name || 'Converted customer',
          project: 'Solar project',
          mobile: contact.contactNumber || '',
          stage: 'Project costing',
          quotationAmount: 0,
          approvedBankLoan: 0,
          bankLoanDisbursed: 0,
          pendingLoanAmount: 0,
          pendingProjectCost: 0,
          downPayment: 0,
          marginMoney: 0,
          loadEnhancementPayment: 0,
          netMetering: 'Pending',
          subsidyRedeemed: 0,
          subsidyDisbursed: 0,
          status: 'Converted'
        }));
        setConvertedContacts(converted);
      })
      .catch(() => setConvertedContacts([]));
  }, []);

  useEffect(() => {
    try {
      const savedCustomers = JSON.parse(localStorage.getItem('sgse-customers') || 'null');
      if (Array.isArray(savedCustomers)) setCustomers(savedCustomers);
    } catch { }
    setCustomerStorageReady(true);
  }, []);
  useEffect(() => { if (customerStorageReady) localStorage.setItem('sgse-customers', JSON.stringify(customers)); }, [customers, customerStorageReady]);

  const customerRows = useMemo(() => [...convertedContacts, ...customers], [convertedContacts, customers]);
  const visibleCustomerRows = useMemo(() => {
    const query = customerSearch.trim().toLowerCase();
    return customerRows.filter((customer) => {
      const matchesSearch = !query || [customer.name, customer.mobile, customer.project, customer.panelBrand, customer.inverterModel].some((value) => String(value || '').toLowerCase().includes(query));
      const matchesStage = customerStageFilter === 'All' || customer.stage === customerStageFilter || customer.status === customerStageFilter;
      return matchesSearch && matchesStage;
    });
  }, [customerRows, customerSearch, customerStageFilter]);
  const serviceRadar = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return customerRows
      .flatMap((customer) => [
        customer.nextServiceDate ? { customer, date: customer.nextServiceDate, label: 'Service due', tone: 'service' } : null,
        customer.warrantyExpiry ? { customer, date: customer.warrantyExpiry, label: 'Warranty review', tone: 'warranty' } : null,
        customer.installationDate ? { customer, date: customer.installationDate, label: 'Installation', tone: 'install' } : null
      ].filter(Boolean))
      .map((entry) => ({ ...entry, days: Math.ceil((new Date(entry.date) - today) / 86400000) }))
      .filter((entry) => !Number.isNaN(entry.days) && entry.days >= -1 && entry.days <= 45)
      .sort((a, b) => a.days - b.days)
      .slice(0, 6);
  }, [customerRows]);

  const updateCustomerForm = (field, value) => setCustomerForm((current) => ({ ...current, [field]: value }));
  const resetCustomerForm = () => {
    setCustomerForm({ name: '', mobile: '', aadharNumber: '', address: '', pincode: '', locationLat: '', locationLng: '', project: '', pmgsyId: '', systemCapacity: '', panelBrand: '', inverterModel: '', installationDate: '', warrantyExpiry: '', nextServiceDate: '', quotationAmount: '', approvedBankLoan: '', bankLoanDisbursed: '', disbursementType: 'partial', downPayment: '', marginMoney: '', loadEnhancementPayment: '', earthingAmount: '', dcWireAmount: '', acWireAmount: '', inspectionStatus: 'Pending', subsidyRedeemed: '', subsidyDisbursed: '', pendingAmount: '', stage: 'Project costing', documents: Object.fromEntries(REQUIRED_DOCUMENTS.map((document) => [document, 'provided'])) });
    setEditingCustomerId(null);
  };
  const addCustomer = (event) => {
    event.preventDefault();
    if (!customerForm.name || !customerForm.mobile) return;
    const nextCustomer = { ...customerForm, id: editingCustomerId || `customer-${Date.now()}`, status: customerForm.stage };
    setCustomers((current) => editingCustomerId ? current.map((customer) => customer.id === editingCustomerId ? nextCustomer : customer) : [...current, nextCustomer]);
    setShowDirectCustomer(false);
    resetCustomerForm();
  };
  const editCustomer = (customer) => {
    setCustomerForm((current) => ({ ...current, ...customer, documents: { ...current.documents, ...(customer.documents || {}) } }));
    setEditingCustomerId(customer.id);
    setShowDirectCustomer(true);
  };
  const deleteCustomer = (customer) => {
    if (String(customer.id).startsWith('converted-')) return;
    if (!window.confirm(`Delete the project record for ${customer.name || 'this customer'}?`)) return;
    setCustomers((current) => current.filter((entry) => entry.id !== customer.id));
  };
  const openCustomerQuotation = (customer) => {
    navigate('/quotations', {
      state: {
        customer: {
          clientName: customer.name || '',
          clientContact: customer.mobile || '',
          clientAddress: customer.address || '',
          siteName: customer.project || 'Solar project',
          latitude: customer.locationLat || '',
          longitude: customer.locationLng || '',
          capacity: String(customer.systemCapacity || '').replace(/[^0-9.]/g, '') || '5',
          panelBrand: customer.panelBrand || 'Waaree',
          inverterBrand: customer.inverterModel || 'Growatt',
          projectCost: customer.quotationAmount || '325000'
        }
      }
    });
  };
  const updateCustomerStage = (customerId, stage) => {
    setCustomers((current) => current.map((customer) => customer.id === customerId ? { ...customer, stage, status: stage } : customer));
    setConvertedContacts((current) => current.map((customer) => customer.id === customerId ? { ...customer, stage, status: stage } : customer));
  };
  const downloadQuotation = (customer) => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const line = (label, value, x, y, width = 55) => { doc.setFont(undefined, 'bold'); doc.text(`${label}:`, x, y); doc.setFont(undefined, 'normal'); doc.text(doc.splitTextToSize(String(value || '—'), width), x + 27, y); };
    const shopName = user?.shopName || 'SGSE Billing';
    doc.setFillColor(18, 58, 43); doc.rect(0, 0, pageWidth, 38, 'F');
    doc.setTextColor(255, 255, 255); doc.setFontSize(19); doc.setFont(undefined, 'bold'); doc.text(shopName, 16, 14);
    doc.setFontSize(9); doc.setFont(undefined, 'normal'); doc.text(doc.splitTextToSize(user?.shopAddress || user?.address || 'Solar energy solutions', 110), 16, 21); doc.text(`Phone: ${user?.phone || '—'}  GSTIN: ${user?.shopGSTIN || '—'}`, 16, 31); doc.text(`Quote: Q-${Date.now().toString().slice(-6)}`, pageWidth - 16, 21, { align: 'right' }); doc.text(new Date().toLocaleDateString('en-IN'), pageWidth - 16, 31, { align: 'right' });
    doc.setTextColor(18, 58, 43); doc.setFontSize(15); doc.setFont(undefined, 'bold'); doc.text('SOLAR PROJECT QUOTATION', 16, 52);
    doc.setFontSize(10); doc.setFont(undefined, 'normal'); line('Customer', customer.name, 16, 63); line('Mobile', customer.mobile, 16, 70); line('Aadhaar', customer.aadharNumber, 16, 77); line('Address', customer.address, 16, 84, 65); line('Pincode', customer.pincode, 110, 63, 55); line('Location', customer.locationLat && customer.locationLng ? `${customer.locationLat}, ${customer.locationLng}` : '', 110, 70, 55); line('Project', customer.project || 'Solar project', 110, 77, 55);
    doc.setFillColor(245, 249, 241); doc.roundedRect(16, 94, pageWidth - 32, 26, 2, 2, 'F'); doc.setFont(undefined, 'bold'); doc.text('Quotation amount', 22, 105); doc.setFontSize(17); doc.text(`₹${Number(customer.quotationAmount || 0).toLocaleString('en-IN')}`, pageWidth - 22, 108, { align: 'right' });
    doc.setFontSize(11); doc.text('Proposed equipment and services', 16, 134); doc.setFontSize(9); doc.setFont(undefined, 'normal');
    [['Solar panels', customer.panelBrand], ['Inverter', customer.inverterModel], ['Earthing', `₹${Number(customer.earthingAmount || 0).toLocaleString('en-IN')}`], ['DC wire', `₹${Number(customer.dcWireAmount || 0).toLocaleString('en-IN')}`], ['AC wire', `₹${Number(customer.acWireAmount || 0).toLocaleString('en-IN')}`]].forEach(([label, value], index) => { const y = 143 + index * 7; doc.text(label, 20, y); doc.text(String(value || 'Included / to be confirmed'), pageWidth - 20, y, { align: 'right' }); });
    doc.setFont(undefined, 'bold'); doc.text('Vendor account details', 16, 184); doc.setFontSize(9); doc.setFont(undefined, 'normal'); line('Proprietor', user?.proprietorName, 16, 192); line('Bank', user?.bankName, 16, 199); line('Account', user?.accountNumber, 110, 192); line('IFSC', user?.ifscCode, 110, 199);
    doc.setFontSize(8); doc.text('This quotation is subject to site verification and final agreement terms.', 16, 220); doc.line(pageWidth - 62, 252, pageWidth - 16, 252); doc.text('Authorized signatory', pageWidth - 39, 258, { align: 'center' });
    doc.save(`${String(customer.name || 'customer').replace(/\s+/g, '-').toLowerCase()}-quotation.pdf`);
  };

  const summary = useMemo(() => {
    const totals = customerRows.reduce((acc, customer) => {
      const extraLoadEnhancement = Number(customer.loadEnhancementPayment || 0) > 3747 ? Number(customer.loadEnhancementPayment || 0) - 3747 : 0;
      const projectCost = Number(customer.quotationAmount || 0) + extraLoadEnhancement;
      acc.quotation += Number(customer.quotationAmount || 0);
      acc.approvedLoan += Number(customer.approvedBankLoan || 0);
      acc.disbursed += Number(customer.bankLoanDisbursed || 0);
      acc.pendingLoan += Number(customer.pendingLoanAmount || 0);
      acc.pendingProject += Number(customer.pendingProjectCost || 0);
      acc.downPayment += Number(customer.downPayment || 0);
      acc.margin += Number(customer.marginMoney || 0);
      acc.projectCost += projectCost;
      acc.subsidyRedeemed += Number(customer.subsidyRedeemed || 0);
      acc.subsidyDisbursed += Number(customer.subsidyDisbursed || 0);
      return acc;
    }, {
      quotation: 0,
      approvedLoan: 0,
      disbursed: 0,
      pendingLoan: 0,
      pendingProject: 0,
      downPayment: 0,
      margin: 0,
      projectCost: 0,
      subsidyRedeemed: 0,
      subsidyDisbursed: 0
    });

    return {
      ...totals,
      convertedCustomers: customers.length,
      netMetered: customers.filter((customer) => customer.netMetering === 'Completed').length,
      activePipeline: customers.filter((customer) => customer.status !== 'Closed').length
    };
  }, [customers]);

  return (
    <div className="customer-page">
      <div className="page-header">
        <p className="eyebrow">Customer pipeline</p>
        <h3>Customers & project flow</h3>
        <p className="muted">Track project conversion from lead to sanctioned loan, subsidy, and installation handover.</p>
      </div>

      <div className="customer-toolbar"><div><p className="muted">Customers move through one controlled project pipeline. Converted contacts appear here automatically.</p><strong className="customer-toolbar-count">{visibleCustomerRows.length} visible · {customerRows.length} total</strong></div><div className="customer-toolbar-actions"><input className="customer-search" placeholder="Search customer, project, phone..." value={customerSearch} onChange={(event) => setCustomerSearch(event.target.value)} /><select value={customerStageFilter} onChange={(event) => setCustomerStageFilter(event.target.value)}><option>All</option>{CUSTOMER_STAGES.map((stage) => <option key={stage}>{stage}</option>)}</select><button className="btn primary" type="button" onClick={() => { resetCustomerForm(); setShowDirectCustomer(true); }}>Add direct customer</button></div></div>
      {showDirectCustomer && <form className="panel customer-intake-panel" onSubmit={addCustomer}>
        <div className="panel-header compact-header"><div><p className="eyebrow">Customer record</p><h4>{editingCustomerId ? 'Edit customer project' : 'Start a new project'}</h4></div><button className="btn outline" type="button" onClick={() => { setShowDirectCustomer(false); resetCustomerForm(); }}>Close</button></div>
        <div className="form-grid">
          <label>Customer name<input required value={customerForm.name} onChange={(event) => updateCustomerForm('name', event.target.value)} /></label>
          <label>Mobile number<input required value={customerForm.mobile} onChange={(event) => updateCustomerForm('mobile', event.target.value)} /></label>
          <label>Aadhaar number<input value={customerForm.aadharNumber} onChange={(event) => updateCustomerForm('aadharNumber', event.target.value)} /></label>
          <label>Pincode<input value={customerForm.pincode} onChange={(event) => updateCustomerForm('pincode', event.target.value)} /></label>
          <label>Customer address<textarea value={customerForm.address} onChange={(event) => updateCustomerForm('address', event.target.value)} /></label>
          <label>Location latitude<input value={customerForm.locationLat} onChange={(event) => updateCustomerForm('locationLat', event.target.value)} /></label>
          <label>Location longitude<input value={customerForm.locationLng} onChange={(event) => updateCustomerForm('locationLng', event.target.value)} /></label>
          <label>Project<input value={customerForm.project} onChange={(event) => updateCustomerForm('project', event.target.value)} placeholder="3kW rooftop solar" /></label>
          <label>PMGSY entry ID<input value={customerForm.pmgsyId} onChange={(event) => updateCustomerForm('pmgsyId', event.target.value)} /></label>
          <label>System capacity<input value={customerForm.systemCapacity} onChange={(event) => updateCustomerForm('systemCapacity', event.target.value)} placeholder="3 kW" /></label>
          <label>Panel brand<input value={customerForm.panelBrand} onChange={(event) => updateCustomerForm('panelBrand', event.target.value)} /></label>
          <label>Inverter model<input value={customerForm.inverterModel} onChange={(event) => updateCustomerForm('inverterModel', event.target.value)} /></label>
          <label>Installation date<input type="date" value={customerForm.installationDate} onChange={(event) => updateCustomerForm('installationDate', event.target.value)} /></label>
          <label>Warranty expiry<input type="date" value={customerForm.warrantyExpiry} onChange={(event) => updateCustomerForm('warrantyExpiry', event.target.value)} /></label>
          <label>Next service date<input type="date" value={customerForm.nextServiceDate} onChange={(event) => updateCustomerForm('nextServiceDate', event.target.value)} /></label>
          <label>Current stage<select value={customerForm.stage} onChange={(event) => updateCustomerForm('stage', event.target.value)}>{CUSTOMER_STAGES.map((stage) => <option key={stage}>{stage}</option>)}</select></label>
          <label>Quotation amount<input type="number" min="0" value={customerForm.quotationAmount} onChange={(event) => updateCustomerForm('quotationAmount', event.target.value)} /></label>
          <label>Approved bank loan<input type="number" min="0" value={customerForm.approvedBankLoan} onChange={(event) => updateCustomerForm('approvedBankLoan', event.target.value)} /></label>
          <label>Loan disbursed<input type="number" min="0" value={customerForm.bankLoanDisbursed} onChange={(event) => updateCustomerForm('bankLoanDisbursed', event.target.value)} /></label>
          <label>Disbursement<select value={customerForm.disbursementType} onChange={(event) => updateCustomerForm('disbursementType', event.target.value)}><option value="partial">Partial</option><option value="complete">Complete</option></select></label>
          <label>Load enhancement payment<input type="number" min="0" value={customerForm.loadEnhancementPayment} onChange={(event) => updateCustomerForm('loadEnhancementPayment', event.target.value)} /></label>
          <label>Earthing amount<input type="number" min="0" value={customerForm.earthingAmount} onChange={(event) => updateCustomerForm('earthingAmount', event.target.value)} /></label>
          <label>DC wire amount<input type="number" min="0" value={customerForm.dcWireAmount} onChange={(event) => updateCustomerForm('dcWireAmount', event.target.value)} /></label>
          <label>AC wire amount<input type="number" min="0" value={customerForm.acWireAmount} onChange={(event) => updateCustomerForm('acWireAmount', event.target.value)} /></label>
          <label>Pending amount<input type="number" min="0" value={customerForm.pendingAmount} onChange={(event) => updateCustomerForm('pendingAmount', event.target.value)} /></label>
          <label>Subsidy redeemed<input type="number" min="0" value={customerForm.subsidyRedeemed} onChange={(event) => updateCustomerForm('subsidyRedeemed', event.target.value)} /></label>
          <label>Subsidy disbursed<input type="number" min="0" value={customerForm.subsidyDisbursed} onChange={(event) => updateCustomerForm('subsidyDisbursed', event.target.value)} /></label>
        </div>
        <div className="document-checklist"><strong>Document review</strong>{REQUIRED_DOCUMENTS.map((document) => <label key={document}><span>{document}</span><select value={customerForm.documents[document]} onChange={(event) => updateCustomerForm('documents', { ...customerForm.documents, [document]: event.target.value })}><option value="provided">Provided</option><option value="missing">Missing</option><option value="error">Error</option></select></label>)}</div>
        <button className="btn primary" type="submit">{editingCustomerId ? 'Save customer changes' : 'Create project'}</button>
      </form>}

      <div className="customer-metric-grid">
        <div className="customer-metric">
          <span>Quotation amount</span>
          <strong>₹{Number(summary.quotation || 0).toLocaleString('en-IN')}</strong>
        </div>
        <div className="customer-metric">
          <span>Approved bank loan</span>
          <strong>₹{Number(summary.approvedLoan || 0).toLocaleString('en-IN')}</strong>
        </div>
        <div className="customer-metric">
          <span>Disbursed</span>
          <strong>₹{Number(summary.disbursed || 0).toLocaleString('en-IN')}</strong>
        </div>
        <div className="customer-metric">
          <span>Pending loan</span>
          <strong>₹{Number(summary.pendingLoan || 0).toLocaleString('en-IN')}</strong>
        </div>
      </div>

      <div className="panel service-radar-panel">
        <div className="panel-header compact-header"><div><p className="eyebrow">Retention desk</p><h4>Service radar</h4></div><span className="chip">Next 45 days</span></div>
        {serviceRadar.length === 0 ? <p className="muted">No installation, service, or warranty dates need attention soon.</p> : <div className="service-radar-list">{serviceRadar.map((entry, index) => <div className="service-radar-item" key={`${entry.customer.id}-${entry.label}-${index}`}><span className={`service-radar-icon ${entry.tone}`}>{entry.tone === 'service' ? 'S' : entry.tone === 'warranty' ? 'W' : 'I'}</span><div><strong>{entry.customer.name}</strong><small>{entry.label} • {new Date(entry.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</small></div><b>{entry.days < 0 ? 'Overdue' : entry.days === 0 ? 'Today' : `${entry.days}d`}</b></div>)}</div>}
      </div>

      <div className="panel customer-flow-panel">
        <div className="panel-header compact-header">
          <div>
            <p className="eyebrow">Lead conversion</p>
            <h4>Contact to customer journey</h4>
          </div>
          <span className="chip">{summary.convertedCustomers} customers</span>
        </div>
        <div className="pipeline-steps">
          {[
            'Project costing', 'Quotation', 'Documents', 'PMGSY', 'Agreement', 'Loan pending', 'Loan disbursed', 'Installation', 'Load enhancement', 'Inspection', 'Subsidy redeemed', 'Subsidy disbursed', 'Pending amount'
          ].map((step, index) => (
            <div key={step} className={`pipeline-step ${index <= 2 ? 'active' : ''}`}>
              <span>{index + 1}</span>
              <strong>{step}</strong>
            </div>
          ))}
        </div>
      </div>

      <div className="customer-list-grid">
        {visibleCustomerRows.map((customer) => {
          const extraLoadEnhancement = Number(customer.loadEnhancementPayment || 0) > 3747 ? Number(customer.loadEnhancementPayment || 0) - 3747 : 0;
          const projectCost = Number(customer.quotationAmount || 0) + extraLoadEnhancement;
          const pendingProjectBalance = Math.max(0, projectCost - Number(customer.downPayment || 0) - Number(customer.marginMoney || 0) - Number(customer.subsidyRedeemed || 0));

          return (
            <div key={customer.id} className="panel customer-card">
              <div className="customer-card-header">
                <div>
                  <h4>{customer.name}</h4>
                  <p className="muted">{customer.project}</p>
                </div>
                <div className="inline-actions"><span className="status-badge status-following-up">{customer.status}</span><button className="btn outline" type="button" onClick={() => editCustomer(customer)}>Edit</button><button className="btn primary" type="button" onClick={() => openCustomerQuotation(customer)}>Open quotation builder</button><button className="btn outline" type="button" onClick={() => downloadQuotation(customer)}>Quick PDF</button>{!String(customer.id).startsWith('converted-') && <button className="btn danger-outline" type="button" onClick={() => deleteCustomer(customer)}>Delete</button>}</div>
              </div>

              <div className="customer-details-grid">
                <div><span>System</span><strong>{customer.systemCapacity || '—'}</strong></div>
                <div><span>Panel brand</span><strong>{customer.panelBrand || '—'}</strong></div>
                <div><span>Inverter</span><strong>{customer.inverterModel || '—'}</strong></div>
                <div><span>Mobile</span><strong>{customer.mobile || '—'}</strong></div>
                <div><span>Location</span><strong>{customer.locationLat && customer.locationLng ? `${customer.locationLat}, ${customer.locationLng}` : '—'}</strong></div>
                <div><span>Warranty till</span><strong>{customer.warrantyExpiry || '—'}</strong></div>
                <div><span>Next service</span><strong>{customer.nextServiceDate || '—'}</strong></div>
                <div><span>Quotation amount</span><strong>₹{Number(customer.quotationAmount || 0).toLocaleString('en-IN')}</strong></div>
                <div><span>Approved bank loan</span><strong>₹{Number(customer.approvedBankLoan || 0).toLocaleString('en-IN')}</strong></div>
                <div><span>Loan disbursed</span><strong>₹{Number(customer.bankLoanDisbursed || 0).toLocaleString('en-IN')}</strong></div>
                <div><span>Pending loan</span><strong>₹{Number(customer.pendingLoanAmount || 0).toLocaleString('en-IN')}</strong></div>
                <div><span>Project cost</span><strong>₹{Number(projectCost || 0).toLocaleString('en-IN')}</strong></div>
                <div><span>Down payment</span><strong>₹{Number(customer.downPayment || 0).toLocaleString('en-IN')}</strong></div>
                <div><span>Margin money</span><strong>₹{Number(customer.marginMoney || 0).toLocaleString('en-IN')}</strong></div>
                <div><span>Pending project cost</span><strong>₹{Number(customer.pendingProjectCost || 0).toLocaleString('en-IN')}</strong></div>
                <div><span>Load enhancement</span><strong>₹{Number(customer.loadEnhancementPayment || 0).toLocaleString('en-IN')}</strong></div>
                <div><span>Extra added</span><strong>₹{Number(extraLoadEnhancement || 0).toLocaleString('en-IN')}</strong></div>
                <div><span>Net metering</span><strong>{customer.netMetering}</strong></div>
                <div><span>Subsidy redeemed</span><strong>₹{Number(customer.subsidyRedeemed || 0).toLocaleString('en-IN')}</strong></div>
                <div><span>Subsidy disbursed</span><strong>₹{Number(customer.subsidyDisbursed || 0).toLocaleString('en-IN')}</strong></div>
                <div><span>Pending balance</span><strong>₹{Number(pendingProjectBalance || 0).toLocaleString('en-IN')}</strong></div>
              </div>
              <div className="customer-stage-control"><label>Project stage<select value={customer.stage || CUSTOMER_STAGES[0]} onChange={(event) => updateCustomerStage(customer.id, event.target.value)}>{CUSTOMER_STAGES.map((stage) => <option key={stage}>{stage}</option>)}</select></label><span className="muted">{Math.max(1, CUSTOMER_STAGES.indexOf(customer.stage || CUSTOMER_STAGES[0]) + 1)} of {CUSTOMER_STAGES.length}</span></div>
              <div className="customer-progress" aria-label={`Stage ${customer.stage || CUSTOMER_STAGES[0]} of ${CUSTOMER_STAGES.length}`}><span style={{ width: `${(Math.max(0, CUSTOMER_STAGES.indexOf(customer.stage || CUSTOMER_STAGES[0])) / (CUSTOMER_STAGES.length - 1)) * 100}%` }} /></div>
              <div className="customer-record-strip"><strong>Documents</strong>{REQUIRED_DOCUMENTS.map((document) => <span key={document} className={`document-status ${customer.documents?.[document] || 'pending'}`}>{document}: {customer.documents?.[document] || 'pending'}</span>)}</div>
            </div>
          );
        })}
        {!visibleCustomerRows.length && <div className="panel customer-empty-state"><strong>No customer records match this view.</strong><span>Try another search or create a direct customer project.</span><button className="btn primary" type="button" onClick={() => { resetCustomerForm(); setShowDirectCustomer(true); }}>Create customer project</button></div>}
      </div>
    </div>
  );
}

function ItemsPage() {
  const [items, setItems] = useState([]);
  const [itemTypes, setItemTypes] = useState([]);
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(emptyItemForm);
  const [typeForm, setTypeForm] = useState(emptyItemTypeForm);
  const [categoryForm, setCategoryForm] = useState(emptyCategoryForm);
  const [editingItemId, setEditingItemId] = useState(null);
  const [editingTypeId, setEditingTypeId] = useState(null);
  const [editingCategoryId, setEditingCategoryId] = useState(null);
  const [message, setMessage] = useState('');

  const load = async () => {
    try {
      const [itemsRes, itemTypesRes, categoriesRes] = await Promise.all([
        api.get('/items'),
        api.get('/item-types'),
        api.get('/categories')
      ]);
      setItems(itemsRes.data);
      setItemTypes(itemTypesRes.data);
      setCategories(categoriesRes.data);
    } catch (error) {
      setMessage(error.response?.data?.message || 'Unable to load items right now');
    }
  };

  useEffect(() => { load(); }, []);

  const resetItemForm = () => {
    setForm(emptyItemForm);
    setEditingItemId(null);
    setMessage('');
  };

  const resetTypeForm = () => {
    setTypeForm(emptyItemTypeForm);
    setEditingTypeId(null);
    setMessage('');
  };

  const resetCategoryForm = () => {
    setCategoryForm(emptyCategoryForm);
    setEditingCategoryId(null);
    setMessage('');
  };

  const saveItem = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        purchasePrice: Number(form.purchasePrice) || 0,
        salePrice: Number(form.salePrice) || 0,
        sgstRate: Number(form.sgstRate) || 0,
        cgstRate: Number(form.cgstRate) || 0,
        igstRate: Number(form.igstRate) || 0,
        stock: Number(form.stock) || 0
      };

      if (editingItemId) {
        await api.put(`/items/${editingItemId}`, payload);
        setMessage('Item updated');
      } else {
        await api.post('/items', payload);
        setMessage('Item created');
      }

      resetItemForm();
      await load();
    } catch (error) {
      setMessage(error.response?.data?.message || 'Unable to save item');
    }
  };

  const saveItemType = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...typeForm,
        sgstRate: Number(typeForm.sgstRate) || 0,
        cgstRate: Number(typeForm.cgstRate) || 0,
        igstRate: Number(typeForm.igstRate) || 0
      };

      if (editingTypeId) {
        await api.put(`/item-types/${editingTypeId}`, payload);
        setMessage('Item type updated');
      } else {
        await api.post('/item-types', payload);
        setMessage('Item type created');
      }

      resetTypeForm();
      await load();
    } catch (error) {
      setMessage(error.response?.data?.message || 'Unable to save item type');
    }
  };

  const saveCategory = async (e) => {
    e.preventDefault();
    try {
      if (editingCategoryId) {
        await api.put(`/categories/${editingCategoryId}`, categoryForm);
        setMessage('Category updated');
      } else {
        await api.post('/categories', categoryForm);
        setMessage('Category created');
      }

      resetCategoryForm();
      await load();
    } catch (error) {
      setMessage(error.response?.data?.message || 'Unable to save category');
    }
  };

  const editItem = (item) => {
    setEditingItemId(item._id);
    setForm({
      ...emptyItemForm,
      ...item,
      itemTypeId: item.itemTypeId || '',
      itemType: item.itemType || '',
      purchasePrice: item.purchasePrice ?? '',
      salePrice: item.salePrice ?? '',
      sgstRate: item.sgstRate ?? 0,
      cgstRate: item.cgstRate ?? 0,
      igstRate: item.igstRate ?? 0,
      stock: item.stock ?? 0
    });
    setMessage('');
  };

  const editItemType = (itemType) => {
    setEditingTypeId(itemType._id);
    setTypeForm({
      ...emptyItemTypeForm,
      ...itemType,
      sgstRate: itemType.sgstRate ?? 0,
      cgstRate: itemType.cgstRate ?? 0,
      igstRate: itemType.igstRate ?? 0
    });
    setMessage('');
  };

  const editCategory = (category) => {
    setEditingCategoryId(category._id);
    setCategoryForm({
      ...emptyCategoryForm,
      ...category
    });
    setMessage('');
  };

  const deleteItem = async (id) => {
    if (!window.confirm('Delete this item?')) return;
    try {
      await api.delete(`/items/${id}`);
      if (editingItemId === id) resetItemForm();
      await load();
    } catch (error) {
      setMessage(error.response?.data?.message || 'Unable to delete item');
    }
  };

  const deleteItemType = async (id) => {
    if (!window.confirm('Delete this item type?')) return;
    try {
      await api.delete(`/item-types/${id}`);
      if (editingTypeId === id) resetTypeForm();
      await load();
    } catch (error) {
      setMessage(error.response?.data?.message || 'Unable to delete item type');
    }
  };

  const deleteCategory = async (id) => {
    if (!window.confirm('Delete this category?')) return;
    try {
      await api.delete(`/categories/${id}`);
      if (editingCategoryId === id) resetCategoryForm();
      await load();
    } catch (error) {
      setMessage(error.response?.data?.message || 'Unable to delete category');
    }
  };

  const applyTypeDefaults = (itemType) => {
    setForm((prev) => ({
      ...prev,
      itemTypeId: itemType?._id || '',
      itemType: itemType?.name || '',
      unit: itemType?.unit || prev.unit || 'pcs',
      sgstRate: itemType?.sgstRate ?? prev.sgstRate ?? '0',
      cgstRate: itemType?.cgstRate ?? prev.cgstRate ?? '0',
      igstRate: itemType?.igstRate ?? prev.igstRate ?? '0'
    }));
  };

  return (
    <div>
      <h3>Item types and product masters</h3>

      <form className="panel" onSubmit={saveItemType}>
        <h4>Create item type first</h4>
        <div className="form-grid">
          <input placeholder="Item type name" value={typeForm.name} onChange={(e) => setTypeForm({ ...typeForm, name: e.target.value })} />
          <input placeholder="Default unit" value={typeForm.unit} onChange={(e) => setTypeForm({ ...typeForm, unit: e.target.value })} />
          <input placeholder="SGST %" value={typeForm.sgstRate} onChange={(e) => setTypeForm({ ...typeForm, sgstRate: e.target.value })} />
          <input placeholder="CGST %" value={typeForm.cgstRate} onChange={(e) => setTypeForm({ ...typeForm, cgstRate: e.target.value })} />
          <input placeholder="IGST %" value={typeForm.igstRate} onChange={(e) => setTypeForm({ ...typeForm, igstRate: e.target.value })} />
          <input placeholder="Description" value={typeForm.description} onChange={(e) => setTypeForm({ ...typeForm, description: e.target.value })} />
        </div>
        <div className="inline-actions">
          <button className="btn primary" type="submit">{editingTypeId ? 'Save type' : 'Add type'}</button>
          {editingTypeId && <button className="btn secondary" type="button" onClick={resetTypeForm}>Cancel</button>}
        </div>
      </form>

      <div className="panel">
        {itemTypes.map((itemType) => (
          <div className="list-row" key={itemType._id}>
            <div>
              <strong>{itemType.name}</strong>
              <div className="muted">Unit {itemType.unit} • SGST {itemType.sgstRate}% • CGST {itemType.cgstRate}% • IGST {itemType.igstRate}%</div>
            </div>
            <div className="inline-actions">
              <button className="btn secondary" type="button" onClick={() => editItemType(itemType)}>Edit</button>
              <button className="btn secondary" type="button" onClick={() => deleteItemType(itemType._id)}>Delete</button>
            </div>
          </div>
        ))}
      </div>

      <form className="panel" onSubmit={saveCategory}>
        <h4>Manage categories</h4>
        <div className="form-grid">
          <input placeholder="Category name" value={categoryForm.name} onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })} />
          <input placeholder="Description" value={categoryForm.description} onChange={(e) => setCategoryForm({ ...categoryForm, description: e.target.value })} />
        </div>
        <div className="inline-actions">
          <button className="btn primary" type="submit">{editingCategoryId ? 'Save category' : 'Add category'}</button>
          {editingCategoryId && <button className="btn secondary" type="button" onClick={resetCategoryForm}>Cancel</button>}
        </div>
      </form>

      <div className="panel">
        {categories.map((category) => (
          <div className="list-row" key={category._id}>
            <div>
              <strong>{category.name}</strong>
              <div className="muted">{category.description || 'No description'}</div>
            </div>
            <div className="inline-actions">
              <button className="btn secondary" type="button" onClick={() => editCategory(category)}>Edit</button>
              <button className="btn secondary" type="button" onClick={() => deleteCategory(category._id)}>Delete</button>
            </div>
          </div>
        ))}
      </div>

      <form className="panel" onSubmit={saveItem}>
        <h4>Create item</h4>
        <div className="form-grid">
          <input placeholder="Item name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <select value={form.itemTypeId} onChange={(e) => {
            const selectedType = itemTypes.find((type) => type._id === e.target.value);
            applyTypeDefaults(selectedType);
          }}>
            <option value="">Select item type</option>
            {itemTypes.map((itemType) => (
              <option key={itemType._id} value={itemType._id}>{itemType.name}</option>
            ))}
          </select>
          <select value={form.categoryId} onChange={(e) => {
            const selectedCategory = categories.find((cat) => cat._id === e.target.value);
            setForm((prev) => ({
              ...prev,
              categoryId: selectedCategory?._id || '',
              category: selectedCategory?.name || prev.category || ''
            }));
          }}>
            <option value="">Select category</option>
            {categories.map((category) => (
              <option key={category._id} value={category._id}>{category.name}</option>
            ))}
          </select>
          <input placeholder="Category / variant (e.g. 3KW, Hybrid, TopCon, 200Ah, 30x50mm)" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
          <input placeholder="Specification / size" value={form.specification} onChange={(e) => setForm({ ...form, specification: e.target.value })} />
          <input placeholder="Unit" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} />
          <input placeholder="Purchase price" value={form.purchasePrice} onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })} />
          <input placeholder="Sale price" value={form.salePrice} onChange={(e) => setForm({ ...form, salePrice: e.target.value })} />
          <input placeholder="SGST %" value={form.sgstRate} onChange={(e) => setForm({ ...form, sgstRate: e.target.value })} />
          <input placeholder="CGST %" value={form.cgstRate} onChange={(e) => setForm({ ...form, cgstRate: e.target.value })} />
          <input placeholder="IGST %" value={form.igstRate} onChange={(e) => setForm({ ...form, igstRate: e.target.value })} />
          <input placeholder="Stock" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} />
          <input placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
        <div className="inline-actions">
          <button className="btn primary" type="submit">{editingItemId ? 'Save item' : 'Add item'}</button>
          {editingItemId && <button className="btn secondary" type="button" onClick={resetItemForm}>Cancel</button>}
        </div>
        {message && <p className="muted">{message}</p>}
      </form>

      <div className="panel">
        {items.map((item) => (
          <div className="item-card" key={item._id}>
            <div className="item-card-main">
              <div>
                <strong>{item.name}</strong>
                <div className="muted">{item.itemType || 'General'} • {item.category || 'General'}</div>
                <div className="muted">{item.specification || 'No specification added'}</div>
              </div>
              <div className="item-meta">
                <span className="badge">Stock {item.stock}</span>
                <span className="badge">₹{item.salePrice}</span>
              </div>
            </div>
            <div className="inline-actions">
              <button className="btn secondary" type="button" onClick={() => editItem(item)}>Edit</button>
              <button className="btn secondary" type="button" onClick={() => deleteItem(item._id)}>Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function SetupLibraryPage() {
  const [items, setItems] = useState([]);
  const [setups, setSetups] = useState([]);
  const [form, setForm] = useState({ name: '', description: '', finalPrice: '', gstRate: '18' });
  const [selectedSetupItems, setSelectedSetupItems] = useState([]);
  const [itemSearch, setItemSearch] = useState('');
  const [message, setMessage] = useState('');

  const load = async () => {
    const [itemsResponse, setupsResponse] = await Promise.all([api.get('/items'), api.get('/setups')]);
    setItems(itemsResponse.data || []);
    setSetups(setupsResponse.data || []);
  };
  useEffect(() => { load().catch(() => setMessage('Unable to load setup library')); }, []);

  const filteredItems = items.filter((item) => {
    const query = itemSearch.trim().toLowerCase();
    if (!query) return true;
    return [item.name, item.itemType, item.category, item.specification].filter(Boolean).some((field) => String(field).toLowerCase().includes(query));
  });

  const addSetupItem = (item) => {
    setSelectedSetupItems((previous) => {
      const existing = previous.find((entry) => entry.item === item._id);
      if (existing) {
        return previous.map((entry) => entry.item === item._id ? { ...entry, quantity: Number(entry.quantity || 1) + 1 } : entry);
      }
      return [...previous, { item: item._id, name: item.name, quantity: 1, price: 0 }];
    });
  };

  const updateSetupItemQty = (itemId, delta) => {
    setSelectedSetupItems((previous) => previous.map((entry) => entry.item === itemId ? { ...entry, quantity: Math.max(1, Number(entry.quantity || 1) + delta) } : entry));
  };

  const removeSetupItem = (itemId) => {
    setSelectedSetupItems((previous) => previous.filter((entry) => entry.item !== itemId));
  };

  const save = async (event) => {
    event.preventDefault();
    try {
      if (!form.name.trim()) return setMessage('Setup name is required');
      if (!selectedSetupItems.length) return setMessage('Select at least one item for the setup');

      const finalPrice = Number(form.finalPrice || 0);
      const gstRate = Number(form.gstRate || 0);
      if (!finalPrice || finalPrice <= 0) return setMessage('Enter the final setup price including GST');

      const payload = {
        name: form.name,
        description: form.description,
        finalPrice,
        gstRate,
        items: selectedSetupItems.map((entry) => ({
          item: entry.item,
          name: entry.name,
          quantity: Number(entry.quantity || 1),
          price: 0
        }))
      };

      await api.post('/setups', payload);
      setForm({ name: '', description: '', finalPrice: '', gstRate: '18' });
      setSelectedSetupItems([]);
      setItemSearch('');
      setMessage('Setup saved with quantities and final package price');
      await load();
    } catch (error) {
      setMessage(error.response?.data?.message || 'Unable to save setup');
    }
  };

  const remove = async (id) => { if (!window.confirm('Delete this setup?')) return; await api.delete(`/setups/${id}`); await load(); };

  return <div className="setup-library-page">
    <div className="page-header"><p className="eyebrow">Reusable billing templates</p><h3>Setup library</h3><p className="muted">Create a setup by selecting items with quantities, then store one final GST-inclusive package price.</p></div>

    <div className="panel setup-library-form">
      <h4>Create standard setup</h4>
      <div className="form-grid">
        <input required placeholder="Setup name (e.g. 3KW On-grid)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <input placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <input type="number" min="0" placeholder="Final setup price incl GST" value={form.finalPrice} onChange={(e) => setForm({ ...form, finalPrice: e.target.value })} />
        <input type="number" min="0" step="0.01" placeholder="GST %" value={form.gstRate} onChange={(e) => setForm({ ...form, gstRate: e.target.value })} />
      </div>

      <div className="setup-item-summary">
        <span>Final ₹{Number(form.finalPrice || 0).toFixed(2)} • Base ₹{calculateTaxableValue(Number(form.finalPrice || 0), Number(form.gstRate || 0)).toFixed(2)} • GST ₹{(Number(form.finalPrice || 0) - calculateTaxableValue(Number(form.finalPrice || 0), Number(form.gstRate || 0))).toFixed(2)}</span>
      </div>

      <div className="item-search-block">
        <label className="muted">Add items to this setup</label>
        <input placeholder="Search product name or category" value={itemSearch} onChange={(e) => setItemSearch(e.target.value)} />
      </div>

      <div className="item-list">
        {filteredItems.length === 0 ? <p className="muted empty-invoice-state">No items found.</p> : filteredItems.map((item) => (
          <button key={item._id} className="item-chip" type="button" onClick={() => addSetupItem(item)}>
            <span>{item.name}</span>
            <small>Qty item</small>
          </button>
        ))}
      </div>

      <div className="setup-selected-items">
        {selectedSetupItems.length === 0 ? (
          <p className="muted">No items selected yet.</p>
        ) : (
          selectedSetupItems.map((entry) => (
            <div key={entry.item} className="invoice-item-row setup-selected-item-row">
              <div>
                <strong>{entry.name}</strong>
                <div className="muted">Qty based setup item</div>
              </div>
              <div className="invoice-item-actions">
                <button className="btn small" type="button" onClick={() => updateSetupItemQty(entry.item, -1)}>-</button>
                <span>{entry.quantity}</span>
                <button className="btn small" type="button" onClick={() => updateSetupItemQty(entry.item, 1)}>+</button>
              </div>
              <button className="btn outline small" type="button" onClick={() => removeSetupItem(entry.item)}>Remove</button>
            </div>
          ))
        )}
      </div>

      <button className="btn primary" type="button" onClick={save}>Save standard setup</button>
      {message && <p className="status-message">{message}</p>}
    </div>

    <div className="setup-library-grid">{setups.map((setup) => <article className="panel setup-card" key={setup._id}><div className="panel-header"><div><h4>{setup.name}</h4><p className="muted">{setup.description || 'Standard installation package'}</p></div><button className="btn outline" type="button" onClick={() => remove(setup._id)}>Delete</button></div><ul><li><strong>{setup.name}</strong> <span>Final ₹{Number(setup.finalPrice || 0).toFixed(2)} • Base ₹{calculateTaxableValue(Number(setup.finalPrice || 0), Number(setup.gstRate || 0)).toFixed(2)} • GST {Number((Number(setup.finalPrice || 0) - calculateTaxableValue(Number(setup.finalPrice || 0), Number(setup.gstRate || 0))).toFixed(2))}</span></li>{(setup.items || []).length > 0 && (setup.items || []).map((item) => <li key={`${setup._id}-${item.item}`}>{item.name} <span>× {item.quantity}</span></li>)}</ul></article>)}</div>
  </div>;
}

function BillingPage({ user }) {
  const [items, setItems] = useState([]);
  const [setups, setSetups] = useState([]);
  const [selectedItems, setSelectedItems] = useState([]);
  const [setupName, setSetupName] = useState('');
  const [setupDescription, setSetupDescription] = useState('');
  const [setupPrice, setSetupPrice] = useState('');
  const [setupGstRate, setSetupGstRate] = useState('18');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [partyName, setPartyName] = useState('');
  const [partyPhone, setPartyPhone] = useState('');
  const [partyGSTIN, setPartyGSTIN] = useState('');
  const [type, setType] = useState('sale');
  const [itemSearch, setItemSearch] = useState('');
  const [billingMessage, setBillingMessage] = useState('');
  const [previewInvoice, setPreviewInvoice] = useState(null);
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [invoiceNature, setInvoiceNature] = useState('B2B');

  const vendor = {
    name: user?.shopName || user?.name || 'SGSE Billing',
    phone: user?.phone || user?.mobile || '',
    address: user?.shopAddress || user?.address || 'Your business address',
    logo: user?.shopLogoUrl || ''
  };

  useEffect(() => {
    Promise.all([api.get('/items'), api.get('/setups')]).then(([itemsRes, setupsRes]) => {
      setItems(itemsRes.data || []);
      setSetups(setupsRes.data || []);
    });
  }, []);

  const filteredItems = items.filter((item) => {
    const query = itemSearch.trim().toLowerCase();
    if (!query) return true;
    return [item.name, item.itemType, item.category, item.specification]
      .filter(Boolean)
      .some((field) => String(field).toLowerCase().includes(query));
  });

  const addItem = (item) => {
    setSelectedItems((prev) => {
      const existing = prev.find((x) => x.item === item._id);
      if (existing) {
        const nextQuantity = existing.quantity + 1;
        return prev.map((x) => x.item === item._id ? { ...x, quantity: nextQuantity, total: Number(x.price || 0) * nextQuantity } : x);
      }

      const finalPrice = Number(type === 'purchase' ? item.purchasePrice : item.salePrice || item.finalPrice || 0);
      const gstRate = getEffectiveGstRate(item);
      const sgstRate = Number((gstRate / 2).toFixed(2));
      return [...prev, {
        item: item._id,
        name: item.name,
        quantity: 1,
        price: type === 'setup' ? 0 : finalPrice,
        gstRate: type === 'setup' ? Number(setupGstRate || gstRate) : gstRate,
        sgstRate: type === 'setup' ? Number((Number(setupGstRate || gstRate) / 2).toFixed(2)) : sgstRate,
        cgstRate: type === 'setup' ? Number((Number(setupGstRate || gstRate) / 2).toFixed(2)) : sgstRate,
        igstRate: 0,
        taxableValue: type === 'setup' ? calculateTaxableValue(Number(setupPrice || 0), Number(setupGstRate || gstRate)) : calculateTaxableValue(finalPrice, gstRate),
        total: type === 'setup' ? 0 : finalPrice
      }];
    });
  };

  const selectSetup = (setupId) => {
    const setup = setups.find((entry) => entry._id === setupId);
    if (!setup) return;
    setType('setup');
    setSetupName(setup.name || '');
    setSetupDescription(setup.description || '');
    setSetupPrice(String(setup.finalPrice || ''));
    setSetupGstRate(String(setup.gstRate || '18'));

    const setupRows = Array.isArray(setup.items) && setup.items.length
      ? (setup.items || []).map((entry) => ({
          item: entry.item,
          name: entry.name,
          quantity: Number(entry.quantity || 1),
          price: 0,
          gstRate: Number(setup.gstRate || 0),
          sgstRate: Number((Number(setup.gstRate || 0) / 2).toFixed(2)),
          cgstRate: Number((Number(setup.gstRate || 0) / 2).toFixed(2)),
          igstRate: 0,
          total: 0
        }))
      : [{
          item: setup._id,
          name: setup.name,
          quantity: 1,
          price: 0,
          gstRate: Number(setup.gstRate || 0),
          sgstRate: Number((Number(setup.gstRate || 0) / 2).toFixed(2)),
          cgstRate: Number((Number(setup.gstRate || 0) / 2).toFixed(2)),
          igstRate: 0,
          total: 0
        }];

    setSelectedItems(setupRows);
  };

  const getSetupLinePrice = () => {
    const finalPrice = Number(setupPrice || 0);
    const totalQuantity = selectedItems.reduce((sum, entry) => sum + Number(entry.quantity || 0), 0);
    if (!finalPrice || finalPrice <= 0 || totalQuantity <= 0) return 0;
    return Number((finalPrice / totalQuantity).toFixed(2));
  };

  const saveSetup = async () => {
    if (!setupName.trim()) return setBillingMessage('Add a name to save a setup');
    if (!selectedItems.length) return setBillingMessage('Select at least one item before saving a setup');

    const finalPrice = Number(setupPrice || 0);
    const gstRate = Number(setupGstRate || 0);

    if (!finalPrice || finalPrice <= 0) {
      setBillingMessage('Enter a final setup price including GST');
      return;
    }

    const packageLinePrice = getSetupLinePrice();

    try {
      const response = await api.post('/setups', {
        name: setupName,
        description: setupDescription,
        finalPrice,
        gstRate,
        items: selectedItems.map((entry) => ({
          item: entry.item,
          name: entry.name,
          quantity: Number(entry.quantity || 1),
          price: packageLinePrice || Number(entry.price || 0)
        }))
      });
      setSetups((previous) => [...previous, response.data].sort((a, b) => a.name.localeCompare(b.name)));
      setSetupName('');
      setSetupDescription('');
      setSetupPrice('');
      setSetupGstRate('18');
      setBillingMessage('Setup saved with item quantities and final package value');
    } catch (error) {
      setBillingMessage(error.response?.data?.message || 'Unable to save setup');
    }
  };

  const updateQty = (id, delta) => {
    setSelectedItems((prev) => prev.map((entry) => entry.item === id ? { ...entry, quantity: Math.max(1, entry.quantity + delta), total: (entry.price * Math.max(1, entry.quantity + delta)) } : entry));
  };

  const saveInvoice = async () => {
    if (!selectedItems.length) {
      setBillingMessage('Please add at least one item before creating a bill');
      return;
    }

    try {
      const payload = {
        invoiceNumber: invoiceNumber.trim() || `INV-${Date.now()}`,
        natureOfSupply: invoiceNature,
        partyName: partyName || customerName,
        partyPhone: partyPhone || customerPhone,
        partyGSTIN,
        customerName,
        customerPhone,
        type,
        subtotal,
        gstAmount,
        grandTotal: total,
        items: selectedItems.map((entry) => ({ ...entry, itemId: entry.item, total: entry.quantity * entry.price }))
      };
      const res = await api.post('/invoices', payload);
      const savedInvoice = res.data || {};
      const printableInvoice = {
        ...savedInvoice,
        sellerName: vendor.name,
        sellerAddress: vendor.address,
        sellerPhone: vendor.phone,
        sellerGSTIN: user?.shopGSTIN || '',
        sellerLogo: vendor.logo,
        items: (savedInvoice.items || selectedItems.map((entry) => ({
          item: entry.item,
          name: entry.name,
          quantity: entry.quantity,
          price: entry.price,
          sgstRate: entry.sgstRate || 0,
          cgstRate: entry.cgstRate || 0,
          igstRate: entry.igstRate || 0,
          total: entry.quantity * entry.price
        }))).map((entry) => ({
          ...entry,
          total: Number(entry.total || ((Number(entry.quantity || 0) * Number(entry.price || 0))))
        }))
      };
      await downloadInvoicePdf(printableInvoice);
      setBillingMessage('Invoice created successfully and PDF downloaded');
      setSelectedItems([]);
      setPartyName('');
      setPartyPhone('');
      setPartyGSTIN('');
      setCustomerName('');
      setCustomerPhone('');
      setInvoiceNumber('');
      setInvoiceNature('B2B');
    } catch (error) {
      setBillingMessage(error.response?.data?.message || 'Unable to create invoice');
    }
  };

  const buildInvoicePreview = () => {
    if (!selectedItems.length) {
      setBillingMessage('Please add at least one item before previewing a bill');
      return null;
    }

    const setupTotal = Number(setupPrice || 0);
    const setupRate = Number(setupGstRate || 0);
    const isSetupPackage = type === 'setup' && setupTotal > 0;

    const previewItems = selectedItems.map((entry) => {
      const quantity = Number(entry.quantity || 1);
      const taxRate = isSetupPackage ? setupRate : Number(entry.gstRate ?? (Number(entry.sgstRate || 0) + Number(entry.cgstRate || 0) + Number(entry.igstRate || 0)));
      const splitRate = Number((taxRate / 2).toFixed(2));
      const lineRate = isSetupPackage ? Number((setupTotal / Math.max(1, selectedItems.reduce((sum, item) => sum + Number(item.quantity || 0), 0))).toFixed(2)) : Number(entry.price || 0);
      return {
        item: entry.item,
        name: entry.name,
        quantity,
        price: lineRate,
        sgstRate: splitRate,
        cgstRate: splitRate,
        igstRate: 0,
        gstRate: taxRate,
        total: Number((quantity * lineRate).toFixed(2))
      };
    });

    const invoiceSubtotal = isSetupPackage ? calculateTaxableValue(setupTotal, setupRate) : subtotal;
    const invoiceGstAmount = isSetupPackage ? Number((setupTotal - invoiceSubtotal).toFixed(2)) : gstAmount;

    return {
      invoiceNumber: invoiceNumber.trim() || `PREVIEW-${Date.now()}`,
      natureOfSupply: invoiceNature,
      partyName: partyName || customerName,
      partyPhone: partyPhone || customerPhone,
      partyGSTIN,
      customerName,
      customerPhone,
      type,
      subtotal: invoiceSubtotal,
      gstAmount: invoiceGstAmount,
      grandTotal: isSetupPackage ? setupTotal : total,
      items: previewItems,
      sellerName: vendor.name,
      sellerAddress: vendor.address,
      sellerPhone: vendor.phone,
      sellerGSTIN: user?.shopGSTIN || '',
      sellerLogo: vendor.logo
    };
  };

  const previewInvoiceNow = () => {
    const invoice = buildInvoicePreview();
    if (!invoice) return;
    setPreviewInvoice(invoice);
    setBillingMessage('Invoice preview is ready. Review and submit when satisfied.');
  };

  const submitFinalInvoice = async () => {
    const invoice = buildInvoicePreview();
    if (!invoice) return;

    try {
      const payload = {
        invoiceNumber: invoice.invoiceNumber || invoiceNumber.trim() || `INV-${Date.now()}`,
        natureOfSupply: invoice.natureOfSupply || invoiceNature,
        partyName: partyName || customerName,
        partyPhone: partyPhone || customerPhone,
        partyGSTIN,
        customerName,
        customerPhone,
        type,
        subtotal: invoice.subtotal,
        gstAmount: invoice.gstAmount,
        grandTotal: invoice.grandTotal,
        items: invoice.items.map((entry) => ({
          ...entry,
          itemId: entry.item,
          total: Number(entry.total || ((Number(entry.quantity || 0) * Number(entry.price || 0))))
        }))
      };
      const res = await api.post('/invoices', payload);
      const savedInvoice = res.data || {};
      const printableInvoice = {
        ...savedInvoice,
        sellerName: vendor.name,
        sellerAddress: vendor.address,
        sellerPhone: vendor.phone,
        sellerGSTIN: user?.shopGSTIN || '',
        sellerLogo: vendor.logo,
        items: (savedInvoice.items || invoice.items).map((entry) => ({
          ...entry,
          total: Number(entry.total || ((Number(entry.quantity || 0) * Number(entry.price || 0))))
        }))
      };
      await downloadInvoicePdf(printableInvoice);
      setBillingMessage('Invoice created successfully and PDF downloaded');
      setPreviewInvoice(null);
      setSelectedItems([]);
      setPartyName('');
      setPartyPhone('');
      setPartyGSTIN('');
      setCustomerName('');
      setCustomerPhone('');
      setSetupPrice('');
      setSetupGstRate('18');
      setInvoiceNumber('');
      setInvoiceNature('B2B');
    } catch (error) {
      setBillingMessage(error.response?.data?.message || 'Unable to create invoice');
    }
  };

  const total = type === 'setup' && Number(setupPrice || 0) > 0
    ? Number(setupPrice || 0)
    : selectedItems.reduce((sum, entry) => sum + Number(entry.quantity || 0) * Number(entry.price || 0), 0);
  const subtotal = type === 'setup' && Number(setupPrice || 0) > 0
    ? calculateTaxableValue(Number(setupPrice || 0), Number(setupGstRate || 0))
    : selectedItems.reduce((sum, entry) => {
        const taxRate = Number(entry.gstRate ?? (Number(entry.sgstRate || 0) + Number(entry.cgstRate || 0) + Number(entry.igstRate || 0)));
        const lineTotal = Number(entry.quantity || 0) * Number(entry.price || 0);
        return sum + (taxRate > 0 ? Number((lineTotal / (1 + taxRate / 100)).toFixed(2)) : lineTotal);
      }, 0);
  const gstAmount = Number((total - subtotal).toFixed(2));
  const sgstAmount = Number((gstAmount / 2).toFixed(2));
  const cgstAmount = Number((gstAmount / 2).toFixed(2));

  return (
    <div className="billing-page">
      <div className="page-header">
        <p className="eyebrow">Professional billing</p>
        <h3>Invoice workspace</h3>
      </div>

      <div className="billing-grid">
        <div className="panel billing-form-panel">
          <div className="billing-form-header">
            <div>
              <h4>New invoice</h4>
              <p className="muted">Create a clean, branded bill with vendor details included.</p>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
              <input
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                placeholder="Invoice no"
                aria-label="Invoice number"
                style={{ minWidth: '140px' }}
              />
              <select value={invoiceNature} onChange={(e) => setInvoiceNature(e.target.value)} aria-label="Invoice type">
                <option value="B2B">B2B</option>
                <option value="B2C">B2C</option>
              </select>
              <select value={type} onChange={(e) => setType(e.target.value)}>
                <option value="sale">Sale</option>
                <option value="purchase">Purchase</option>
                <option value="return">Return</option>
                <option value="setup">Setup billing</option>
              </select>
            </div>
          </div>

          <div className="setup-tools">
            <div className="panel-header"><div><h4>Reusable setups</h4><p className="muted">One final package amount, including GST, for the entire setup.</p></div></div>
            <div className="form-grid">
              <select value="" onChange={(e) => selectSetup(e.target.value)}>
                <option value="">Select saved setup</option>
                {setups.map((setup) => <option key={setup._id} value={setup._id}>{setup.name}</option>)}
              </select>
              <input placeholder="Setup name" value={setupName} onChange={(e) => setSetupName(e.target.value)} />
              <input placeholder="Description (optional)" value={setupDescription} onChange={(e) => setSetupDescription(e.target.value)} />
              <input type="number" min="0" step="0.01" placeholder="Final setup price incl. GST" value={setupPrice} onChange={(e) => setSetupPrice(e.target.value)} />
              <input type="number" min="0" step="0.01" placeholder="GST %" value={setupGstRate} onChange={(e) => setSetupGstRate(e.target.value)} />
              <button className="btn primary" type="button" onClick={saveSetup}>Save final-value setup</button>
            </div>
            {Number(setupPrice || 0) > 0 && (
              <p className="muted setup-price-preview">
                Final ₹{Number(setupPrice || 0).toFixed(2)} • Base ₹{calculateTaxableValue(Number(setupPrice || 0), Number(setupGstRate || 0)).toFixed(2)} • GST ₹{(Number(setupPrice || 0) - calculateTaxableValue(Number(setupPrice || 0), Number(setupGstRate || 0))).toFixed(2)}
              </p>
            )}
          </div>

          <div className="billing-customer-grid">
            <input placeholder="Party name" value={partyName} onChange={(e) => setPartyName(e.target.value)} />
            <input placeholder="Party phone" value={partyPhone} onChange={(e) => setPartyPhone(e.target.value)} />
            <input placeholder="Party GSTIN (optional)" value={partyGSTIN} onChange={(e) => setPartyGSTIN(e.target.value)} />
            <input placeholder="Customer name" value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
            <input placeholder="Phone" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} />
          </div>

          <div className="item-search-block">
            <label className="muted">Search items</label>
            <input
              placeholder="Search by item, type, category..."
              value={itemSearch}
              onChange={(e) => setItemSearch(e.target.value)}
            />
          </div>

          <div className="item-list">
            {filteredItems.length === 0 ? (
              <p className="muted empty-invoice-state">No matching items found.</p>
            ) : (
              filteredItems.map((item) => (
                <button key={item._id} className="item-chip" onClick={() => addItem(item)}>
                  <span>{item.name}</span>
                  <small>{type === 'setup' ? 'Setup item' : `₹${type === 'purchase' ? item.purchasePrice : item.salePrice}`}</small>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="panel invoice-preview-panel">
          <div className="invoice-header">
            <div className="invoice-brand">
              {vendor.logo ? <img src={vendor.logo} alt={vendor.name} className="vendor-logo" /> : <div className="vendor-logo placeholder">{(vendor.name || 'SG').slice(0, 2).toUpperCase()}</div>}
              <div>
                <strong>{vendor.name}</strong>
                <div className="muted">{vendor.address}</div>
                {vendor.phone && <div className="muted">{vendor.phone}</div>}
              </div>
            </div>
            <div className="invoice-meta" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
              <span>{type === 'sale' ? 'Sale Invoice' : type === 'purchase' ? 'Purchase Invoice' : type === 'setup' ? 'Setup Billing' : 'Return Invoice'}</span>
              <span className="status-badge status-warm-lead" style={{ marginTop: 0 }}>{invoiceNature}</span>
            </div>
          </div>

          <div className="invoice-customer-box">
            <div>
              <span className="invoice-label">Bill to</span>
              <strong>{partyName || customerName || 'Walk-in Customer'}</strong>
            </div>
            <div>
              <span className="invoice-label">Phone</span>
              <strong>{partyPhone || customerPhone || '—'}</strong>
            </div>
            <div>
              <span className="invoice-label">GSTIN</span>
              <strong>{partyGSTIN || '—'}</strong>
            </div>
          </div>

          <div className="invoice-items">
            {selectedItems.length === 0 ? (
              <div className="muted empty-invoice-state">No items added yet.</div>
            ) : (
              <>
                <div className="invoice-item-head">
                  <span>Item</span>
                  <span>Qty</span>
                  <span>Base</span>
                  <span>GST</span>
                  <span>Amount</span>
                </div>
                {selectedItems.map((entry) => {
                  const lineRate = Number(entry.gstRate ?? getEffectiveGstRate(entry));
                  const lineBase = calculateTaxableValue(Number(entry.price || 0), lineRate);
                  const lineGst = calculateGstAmount(Number(entry.price || 0), lineRate);
                  const lineAmount = Number(entry.quantity || 0) * Number(entry.price || 0);

                  return (
                    <div className="invoice-item-row" key={entry.item}>
                      <div className="invoice-item-name">
                        <strong>{entry.name}</strong>
                        <small>{type === 'setup' ? 'Package item' : 'Item line'}</small>
                      </div>
                      <div className="invoice-item-actions">
                        <button className="btn small" onClick={() => updateQty(entry.item, -1)}>-</button>
                        <span>{entry.quantity}</span>
                        <button className="btn small" onClick={() => updateQty(entry.item, 1)}>+</button>
                      </div>
                      <div className="price-box">
                        {type === 'setup' && Number(setupPrice || 0) > 0 ? (
                          <>
                            <small>Included in package</small>
                            <small>₹{calculateTaxableValue(Number(setupPrice || 0), Number(setupGstRate || 0)).toFixed(2)}</small>
                          </>
                        ) : (
                          <>
                            <label>Final incl. GST<input className="line-price" type="number" min="0" step="0.01" value={entry.price} onChange={(e) => setSelectedItems((previous) => previous.map((line) => line.item === entry.item ? { ...line, price: Number(e.target.value || 0) } : line))} aria-label={`Final price including GST for ${entry.name}`} /></label>
                            <label>GST %<input className="line-price" type="number" min="0" step="0.01" value={entry.gstRate ?? getEffectiveGstRate(entry)} onChange={(e) => {
                              const nextRate = Number(e.target.value || 0);
                              const splitRate = Number((nextRate / 2).toFixed(2));
                              setSelectedItems((previous) => previous.map((line) => line.item === entry.item ? {
                                ...line,
                                gstRate: nextRate,
                                sgstRate: splitRate,
                                cgstRate: splitRate,
                                igstRate: 0
                              } : line));
                            }} aria-label={`GST rate for ${entry.name}`} /></label>
                            <small>Base ₹{lineBase.toFixed(2)} • GST ₹{lineGst.toFixed(2)}</small>
                          </>
                        )}
                      </div>
                      <span className="invoice-plain-value">{type === 'setup' ? `₹${calculateTaxableValue(Number(setupPrice || 0), Number(setupGstRate || 0)).toFixed(2)}` : `₹${lineBase.toFixed(2)}`}</span>
                      <span className="invoice-plain-value">{type === 'setup' ? `₹${calculateGstAmount(Number(setupPrice || 0), Number(setupGstRate || 0)).toFixed(2)}` : `₹${lineGst.toFixed(2)}`}</span>
                      <strong className="invoice-total-value">{type === 'setup' ? '—' : `₹${lineAmount.toFixed(2)}`}</strong>
                    </div>
                  );
                })}
              </>
            )}
          </div>

          <div className="invoice-totals">
            <div><span>Taxable value</span><strong>₹{subtotal.toFixed(2)}</strong></div>
            <div><span>SGST</span><strong>₹{sgstAmount.toFixed(2)}</strong></div>
            <div><span>CGST</span><strong>₹{cgstAmount.toFixed(2)}</strong></div>
            <div><span>GST total</span><strong>₹{gstAmount.toFixed(2)}</strong></div>
            <div className="grand-total"><span>Total</span><strong>₹{total.toFixed(2)}</strong></div>
          </div>

          {billingMessage && <p className="muted billing-message">{billingMessage}</p>}
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <button className="btn outline" type="button" onClick={previewInvoiceNow}>Preview invoice</button>
            <button className="btn primary invoice-create-btn" onClick={submitFinalInvoice}>Save & download PDF</button>
          </div>
        </div>
      </div>

      {previewInvoice && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(11, 17, 32, 0.56)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', zIndex: 1000 }}>
          <div className="panel" style={{ width: 'min(900px, 100%)', maxHeight: '90vh', overflowY: 'auto', padding: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
              <div>
                <strong>Invoice preview</strong>
                <div className="muted">Review the bill before final submission.</div>
              </div>
              <button className="btn outline" type="button" onClick={() => setPreviewInvoice(null)}>Close</button>
            </div>

            <div className="invoice-header">
              <div className="invoice-brand">
                {vendor.logo ? <img src={vendor.logo} alt={vendor.name} className="vendor-logo" /> : <div className="vendor-logo placeholder">{(vendor.name || 'SG').slice(0, 2).toUpperCase()}</div>}
                <div>
                  <strong>{vendor.name}</strong>
                  <div className="muted">{vendor.address}</div>
                  {vendor.phone && <div className="muted">{vendor.phone}</div>}
                </div>
              </div>
              <div className="invoice-meta" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
                <span>{previewInvoice.type === 'sale' ? 'Sale Invoice' : previewInvoice.type === 'purchase' ? 'Purchase Invoice' : previewInvoice.type === 'setup' ? 'Setup Billing' : 'Return Invoice'}</span>
                <span className="status-badge status-warm-lead" style={{ marginTop: 0 }}>{previewInvoice.natureOfSupply || 'B2B'}</span>
              </div>
            </div>

            <div className="invoice-customer-box">
              <div>
                <span className="invoice-label">Bill to</span>
                <strong>{previewInvoice.partyName || previewInvoice.customerName || 'Walk-in Customer'}</strong>
              </div>
              <div>
                <span className="invoice-label">Phone</span>
                <strong>{previewInvoice.partyPhone || previewInvoice.customerPhone || '—'}</strong>
              </div>
              <div>
                <span className="invoice-label">GSTIN</span>
                <strong>{previewInvoice.partyGSTIN || '—'}</strong>
              </div>
            </div>

            <div className="invoice-items">
              <div className="invoice-item-head">
                <span>Item</span>
                <span>Qty</span>
                <span>Base</span>
                <span>GST</span>
                <span>Amount</span>
              </div>
              {previewInvoice.items.map((entry) => (
                <div className="invoice-item-row" key={`${entry.item}-${entry.name}`}>
                  <div className="invoice-item-name">
                    <strong>{entry.name}</strong>
                    <small>{previewInvoice.type === 'setup' ? 'Package item' : 'Item line'}</small>
                  </div>
                  <span className="invoice-plain-value">{entry.quantity}</span>
                  <span className="invoice-plain-value">{previewInvoice.type === 'setup' ? `₹${Number(previewInvoice.subtotal || 0).toFixed(2)}` : `₹${Number((Number(entry.price || 0) / (1 + (Number(entry.gstRate || 0) / 100))) || 0).toFixed(2)}`}</span>
                  <span className="invoice-plain-value">{previewInvoice.type === 'setup' ? `₹${Number(previewInvoice.gstAmount || 0).toFixed(2)}` : `₹${Number((Number(entry.price || 0) - (Number(entry.price || 0) / (1 + (Number(entry.gstRate || 0) / 100)))) || 0).toFixed(2)}`}</span>
                  <strong className="invoice-total-value">{previewInvoice.type === 'setup' ? '—' : `₹${(Number(entry.quantity || 0) * Number(entry.price || 0)).toFixed(2)}`}</strong>
                </div>
              ))}
            </div>

            <div className="invoice-totals">
              <div><span>Taxable value</span><strong>₹{Number(previewInvoice.subtotal || 0).toFixed(2)}</strong></div>
              <div><span>GST total</span><strong>₹{Number(previewInvoice.gstAmount || 0).toFixed(2)}</strong></div>
              <div className="grand-total"><span>Total</span><strong>₹{Number(previewInvoice.grandTotal || 0).toFixed(2)}</strong></div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '16px' }}>
              <button className="btn outline" type="button" onClick={() => setPreviewInvoice(null)}>Edit</button>
              <button className="btn primary" type="button" onClick={submitFinalInvoice}>Confirm & save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function AccountingPage() {
  const [accounts, setAccounts] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [summary, setSummary] = useState({ accounts: [], paymentMethods: [], incomeTotal: 0, expenseTotal: 0, netCash: 0, receivables: 0 });
  const [accountForm, setAccountForm] = useState({ name: '', type: 'cash', openingBalance: '0', notes: '' });
  const [transactionForm, setTransactionForm] = useState({ accountId: '', type: 'income', amount: '', paymentMethod: 'cash', customerName: '', reference: '', note: '', date: toLocalDateTimeValue() });
  const [transferForm, setTransferForm] = useState({ fromAccountId: '', toAccountId: '', amount: '', note: '' });
  const [depositForm, setDepositForm] = useState({ accountId: '', amount: '', paymentMethod: 'cash', reference: '', note: '' });
  const [message, setMessage] = useState('');
  const [accountingPageSize, setAccountingPageSize] = useState(20);
  const [accountingPage, setAccountingPage] = useState(0);
  const [historySearch, setHistorySearch] = useState('');

  const load = async () => {
    try {
      const [accountsRes, transactionsRes, expensesRes, summaryRes] = await Promise.all([
        api.get('/accounting/accounts'),
        api.get('/accounting/transactions'),
        api.get('/accounting/expenses'),
        api.get('/accounting/summary')
      ]);
      setAccounts(accountsRes.data);
      setTransactions(transactionsRes.data);
      setExpenses(expensesRes.data);
      setSummary(summaryRes.data);
    } catch (error) {
      setMessage(error.response?.data?.message || 'Unable to load accounting data');
    }
  };

  useEffect(() => { load(); }, []);

  const addAccount = async (e) => {
    e.preventDefault();
    try {
      await api.post('/accounting/accounts', {
        ...accountForm,
        openingBalance: Number(accountForm.openingBalance || 0)
      });
      setAccountForm({ name: '', type: 'cash', openingBalance: '0', notes: '' });
      setMessage('Account created');
      await load();
    } catch (error) {
      setMessage(error.response?.data?.message || 'Unable to create account');
    }
  };

  const addTransaction = async (e) => {
    e.preventDefault();
    try {
      await api.post('/accounting/transactions', {
        ...transactionForm,
        amount: Number(transactionForm.amount || 0),
        date: transactionForm.date || toLocalDateTimeValue()
      });
      setTransactionForm({ accountId: '', type: 'income', amount: '', paymentMethod: 'cash', customerName: '', reference: '', note: '', date: toLocalDateTimeValue() });
      setMessage('Transaction saved');
      await load();
    } catch (error) {
      setMessage(error.response?.data?.message || 'Unable to save transaction');
    }
  };

  const transferMoney = async (e) => {
    e.preventDefault();
    try {
      await api.post('/accounting/transfer', { ...transferForm, amount: Number(transferForm.amount || 0) });
      setTransferForm({ fromAccountId: '', toAccountId: '', amount: '', note: '' });
      setMessage('Transfer posted: source debited and destination credited');
      await load();
    } catch (error) {
      setMessage(error.response?.data?.message || 'Unable to transfer money');
    }
  };

  const addMoney = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/accounting/accounts/${depositForm.accountId}/deposit`, { ...depositForm, amount: Number(depositForm.amount || 0) });
      setDepositForm({ accountId: '', amount: '', paymentMethod: 'cash', reference: '', note: '' });
      setMessage('Money added directly to the selected account');
      await load();
    } catch (error) {
      setMessage(error.response?.data?.message || 'Unable to add money');
    }
  };

  const deleteExpense = async (id) => {
    if (!window.confirm('Delete this expense?')) return;
    try {
      await api.delete(`/accounting/expenses/${id}`);
      setMessage('Expense deleted');
      await load();
    } catch (err) {
      setMessage('Unable to delete expense');
    }
  };

  const undoLastTransaction = async () => {
    if (!window.confirm('Undo the most recent accounting entry?')) return;
    try {
      const response = await api.post('/accounting/undo-last');
      setMessage(response.data.message);
      setAccountingPage(0);
      await load();
    } catch (error) {
      setMessage(error.response?.data?.message || 'Unable to undo the last accounting entry');
    }
  };

  const downloadExpenseCsv = async () => {
    try {
      const rows = transactionHistory.map((entry) => [
        entry.date,
        entry.accountName,
        entry.type === 'income' ? 'Income' : 'Expense',
        entry.description,
        entry.type === 'income' ? Number(entry.amount || 0) : -(Number(entry.amount || 0)),
        Number(entry.balanceAfter || 0)
      ].map((value) => `"${String(value ?? '').replace(/"/g, '""')}"`).join(','));
      const csv = ['date,account,type,description,change,balanceAfter', ...rows].join('\n');
      const url = window.URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'account-transaction-history.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      setMessage(error.response?.data?.message || 'Unable to export expenses');
    }
  };

  const downloadExpensePdf = () => {
    if (!transactionHistory.length) {
      setMessage('No account history to export');
      return;
    }

    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 12;
    const contentWidth = pageWidth - margin * 2;
    let y = 42;
    const drawHeader = (continued = false) => {
      doc.setFillColor(18, 63, 99);
      doc.rect(0, 0, pageWidth, 31, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(17);
      doc.setFont(undefined, 'bold');
      doc.text('ACCOUNT STATEMENT', margin, 13);
      doc.setFontSize(8);
      doc.setFont(undefined, 'normal');
      doc.text(continued ? 'SGSE Billing Suite • Continued ledger' : 'SGSE Billing Suite • Professional cash book', margin, 21);
      doc.text(new Date().toLocaleDateString('en-IN'), pageWidth - margin, 21, { align: 'right' });
      doc.setTextColor(27, 42, 55);
    };
    const drawFooter = () => {
      doc.setDrawColor(210, 220, 228);
      doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);
      doc.setFontSize(7);
      doc.setTextColor(100, 115, 128);
      doc.text(`Generated ${new Date().toLocaleString('en-IN')}`, margin, pageHeight - 7);
      doc.text(`Page ${doc.getNumberOfPages()}`, pageWidth - margin, pageHeight - 7, { align: 'right' });
      doc.setTextColor(27, 42, 55);
    };
    const drawTableHeader = () => {
      doc.setFillColor(23, 86, 112);
      doc.rect(margin, y - 4, contentWidth, 9, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(8);
      doc.setFont(undefined, 'bold');
      doc.text('DATE / ACCOUNT', margin + 3, y + 2);
      doc.text('ENTRY', margin + 64, y + 2);
      doc.text('CHANGE', pageWidth - margin - 37, y + 2, { align: 'right' });
      doc.text('BALANCE', pageWidth - margin - 3, y + 2, { align: 'right' });
      doc.setTextColor(27, 42, 55);
      y += 11;
    };
    drawHeader();
    doc.setFillColor(241, 247, 251);
    doc.roundedRect(margin, y - 6, contentWidth, 23, 2, 2, 'F');
    doc.setFontSize(8);
    doc.setFont(undefined, 'normal');
    doc.text('INCOME', margin + 5, y);
    doc.text('EXPENSES', margin + 62, y);
    doc.text('NET MOVEMENT', margin + 119, y);
    doc.setFontSize(13);
    doc.setFont(undefined, 'bold');
    doc.text(`₹${Number(summary.incomeTotal || 0).toLocaleString('en-IN')}`, margin + 5, y + 10);
    doc.text(`₹${Number(summary.expenseTotal || 0).toLocaleString('en-IN')}`, margin + 62, y + 10);
    doc.text(`₹${Number(summary.netCash || 0).toLocaleString('en-IN')}`, margin + 119, y + 10);
    y += 31;
    drawTableHeader();
    transactionHistory.forEach((entry, index) => {
      if (y > pageHeight - 25) {
        drawFooter();
        doc.addPage();
        y = 42;
        drawHeader(true);
        drawTableHeader();
      }
      if (index % 2 === 0) {
        doc.setFillColor(248, 251, 253);
        doc.rect(margin, y - 4, contentWidth, 10, 'F');
      }
      doc.setFontSize(7.5);
      doc.setFont(undefined, 'normal');
      doc.text(doc.splitTextToSize(`${entry.date}\n${entry.accountName}`, 54), margin + 3, y);
      doc.text(doc.splitTextToSize(entry.description || '-', 62), margin + 64, y);
      doc.setTextColor(entry.type === 'income' ? 32 : 174, entry.type === 'income' ? 115 : 72, entry.type === 'income' ? 74 : 58);
      doc.text(`${entry.type === 'income' ? '+' : '-'}₹${Number(entry.amount || 0).toLocaleString('en-IN')}`, pageWidth - margin - 37, y, { align: 'right' });
      doc.setTextColor(27, 42, 55);
      doc.text(`₹${Number(entry.balanceAfter || 0).toLocaleString('en-IN')}`, pageWidth - margin - 3, y, { align: 'right' });
      y += 11;
    });
    drawFooter();

    doc.save('account-transaction-history.pdf');
  };

  const transactionHistory = (() => {
    const openingBalances = Object.fromEntries(accounts.map((account) => [account._id, Number(account.openingBalance || 0)]));
    const runningBalances = { ...openingBalances };
    const entries = [
      ...transactions.map((entry) => ({ ...entry, kind: 'Transaction', accountKey: String(entry.accountId || '') })),
      ...expenses.map((entry) => ({ ...entry, kind: entry.category || 'Expense', type: 'expense', accountKey: String(entry.accountId || '') }))
    ].sort((a, b) => new Date(a.date || a.createdAt || 0) - new Date(b.date || b.createdAt || 0));
    const chronological = entries.map((entry) => {
      const amount = Number(entry.amount || 0);
      const account = accounts.find((item) => String(item._id) === (String(entry.accountKey || '')));
      runningBalances[entry.accountKey] = (runningBalances[entry.accountKey] || 0) + (entry.type === 'income' ? amount : -amount);
      const description = [entry.customerName, entry.reference, entry.category, entry.note].filter(Boolean).join(' • ') || entry.kind;
      return { ...entry, accountName: account?.name || 'Unassigned account', description, balanceAfter: runningBalances[entry.accountKey] || 0 };
    });
    return chronological.reverse();
  })();
  const filteredTransactionHistory = transactionHistory.filter((entry) => {
    const query = historySearch.trim().toLowerCase();
    return !query || `${entry.description} ${entry.accountName} ${entry.paymentMethod || ''}`.toLowerCase().includes(query);
  });

  const solarCostSummary = ['Equipment', 'Installation', 'Transport', 'Labour', 'Maintenance'].map((category) => ({
    category,
    total: transactionHistory
      .filter((entry) => entry.type === 'expense' && String(entry.kind || '').toLowerCase().includes(category.toLowerCase()))
      .reduce((total, entry) => total + Number(entry.amount || 0), 0)
  }));
  const solarTrackedCost = solarCostSummary.reduce((total, entry) => total + entry.total, 0);

  return (
    <div className="accounting-page">
      <h3>Accounting and daily cash book</h3>
      {message && <p className="muted">{message}</p>}

      <div className="stats-grid">
        <div className="stat-card"><h4>Income total</h4><p>₹{(summary.incomeTotal || 0).toLocaleString()}</p></div>
        <div className="stat-card"><h4>Expense total</h4><p>₹{(summary.expenseTotal || 0).toLocaleString()}</p></div>
        <div className="stat-card stat-purchases"><h4>Net cash movement</h4><p>₹{(summary.netCash || 0).toLocaleString()}</p><span>Income less expenses</span></div>
        <div className="stat-card stat-returns"><h4>Receivables</h4><p>₹{(summary.receivables || 0).toLocaleString()}</p><span>Outstanding invoices</span></div>
      </div>

      <div className="panel solar-finance-panel">
        <div className="panel-header compact-header">
          <div><p className="eyebrow">Solar project finance</p><h4>Cost watch</h4></div>
          <strong>₹{solarTrackedCost.toLocaleString('en-IN')}</strong>
        </div>
        <div className="solar-cost-grid">
          {solarCostSummary.map((entry) => <div key={entry.category}><span>{entry.category}</span><strong>₹{entry.total.toLocaleString('en-IN')}</strong></div>)}
        </div>
        <p className="muted">Use these category names in expense entries to track project profitability and service costs.</p>
      </div>

      <div className="panel acct-balances-panel">
        <h4>Account balances</h4>
        <div className="account-cards-grid">
          {summary.accounts.map((account) => (
            <div className={`account-balance-card account-type-${account.type || 'other'}`} key={account._id}>
              <div className="account-card-top"><span className="account-type-icon">{account.type === 'bank' ? 'B' : account.type === 'digital' ? 'D' : account.type === 'cash' ? 'C' : 'A'}</span><div className="account-card-info"><strong>{account.name}</strong><span className="account-type-label">{account.type}</span></div></div>
              <strong className="account-balance-amount">₹{Number(account.balance || 0).toLocaleString()}</strong>
              <span className="muted">{account.notes || 'No notes'}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="panel">
        <h4>Create an account</h4>
        <p className="muted">Use a clear name such as Cash in hand, HDFC Bank, or PhonePe wallet. The type helps you scan balances.</p>
        <form className="form-grid" onSubmit={addAccount}>
          <input placeholder="Account name" value={accountForm.name} onChange={(e) => setAccountForm({ ...accountForm, name: e.target.value })} />
          <select value={accountForm.type} onChange={(e) => setAccountForm({ ...accountForm, type: e.target.value })}>
            <option value="cash">Cash</option>
            <option value="bank">Bank</option>
            <option value="digital">Digital</option>
            <option value="other">Other</option>
          </select>
          <input placeholder="Opening balance" value={accountForm.openingBalance} onChange={(e) => setAccountForm({ ...accountForm, openingBalance: e.target.value })} />
          <input placeholder="Notes" value={accountForm.notes} onChange={(e) => setAccountForm({ ...accountForm, notes: e.target.value })} />
          <button className="btn primary" type="submit">Create account</button>
        </form>
      </div>

      <div className="accounting-action-grid">
        <div className="panel">
          <h4>Move money between accounts</h4>
          <p className="muted">Example: withdraw from HDFC Bank to Cash in hand. Bank is debited; cash is credited.</p>
          <form className="form-grid" onSubmit={transferMoney}>
            <select value={transferForm.fromAccountId} onChange={(e) => setTransferForm({ ...transferForm, fromAccountId: e.target.value })}>
              <option value="">From account</option>
              {accounts.map((account) => <option key={account._id} value={account._id}>{account.name}</option>)}
            </select>
            <select value={transferForm.toAccountId} onChange={(e) => setTransferForm({ ...transferForm, toAccountId: e.target.value })}>
              <option value="">To account</option>
              {accounts.map((account) => <option key={account._id} value={account._id}>{account.name}</option>)}
            </select>
            <input type="number" min="0.01" step="0.01" placeholder="Amount" value={transferForm.amount} onChange={(e) => setTransferForm({ ...transferForm, amount: e.target.value })} />
            <input placeholder="Purpose / note" value={transferForm.note} onChange={(e) => setTransferForm({ ...transferForm, note: e.target.value })} />
            <button className="btn primary" type="submit">Post transfer</button>
          </form>
        </div>
        <div className="panel">
          <h4>Add money directly</h4>
          <p className="muted">Use this for opening cash, a bank deposit, or money received outside an invoice.</p>
          <form className="form-grid" onSubmit={addMoney}>
            <select value={depositForm.accountId} onChange={(e) => setDepositForm({ ...depositForm, accountId: e.target.value })}>
              <option value="">Select account</option>
              {accounts.map((account) => <option key={account._id} value={account._id}>{account.name}</option>)}
            </select>
            <input type="number" min="0.01" step="0.01" placeholder="Amount" value={depositForm.amount} onChange={(e) => setDepositForm({ ...depositForm, amount: e.target.value })} />
            <select value={depositForm.paymentMethod} onChange={(e) => setDepositForm({ ...depositForm, paymentMethod: e.target.value })}>
              <option value="cash">Cash</option><option value="bank">Bank deposit</option><option value="phonepe">PhonePe</option><option value="gpay">GPay</option><option value="neft">NEFT</option>
            </select>
            <input placeholder="Reference / note" value={depositForm.reference} onChange={(e) => setDepositForm({ ...depositForm, reference: e.target.value })} />
            <button className="btn primary" type="submit">Add to account</button>
          </form>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <div>
            <h4>New transaction</h4>
            <p className="muted">Add any income or expense directly to the shared transaction ledger.</p>
          </div>
          <div className="inline-actions">
            <button className="btn secondary" type="button" onClick={downloadExpenseCsv}>Export Excel / CSV</button>
            <button className="btn secondary" type="button" onClick={downloadExpensePdf}>Export PDF</button>
          </div>
        </div>
        <form className="form-grid" onSubmit={addTransaction}>
          <input type="datetime-local" value={transactionForm.date} onChange={(e) => setTransactionForm({ ...transactionForm, date: e.target.value })} />
          <select value={transactionForm.accountId} onChange={(e) => setTransactionForm({ ...transactionForm, accountId: e.target.value })}>
            <option value="">Select account</option>
            {accounts.map((account) => (<option key={account._id} value={account._id}>{account.name}</option>))}
          </select>
          <select value={transactionForm.type} onChange={(e) => setTransactionForm({ ...transactionForm, type: e.target.value })}>
            <option value="income">Income</option>
            <option value="expense">Expense</option>
          </select>
          <input type="number" min="0.01" step="0.01" placeholder="Amount" value={transactionForm.amount} onChange={(e) => setTransactionForm({ ...transactionForm, amount: e.target.value })} />
          <input placeholder="Customer / project (optional)" value={transactionForm.customerName} onChange={(e) => setTransactionForm({ ...transactionForm, customerName: e.target.value })} />
          <select value={transactionForm.paymentMethod} onChange={(e) => setTransactionForm({ ...transactionForm, paymentMethod: e.target.value })}>
            <option value="cash">Cash</option>
            <option value="phonepe">PhonePe</option>
            <option value="gpay">GPay</option>
            <option value="neft">NEFT</option>
            <option value="rtgs">RTGS</option>
            <option value="withdrawal">Withdrawal</option>
          </select>
          <input placeholder="Reference / receipt" value={transactionForm.reference} onChange={(e) => setTransactionForm({ ...transactionForm, reference: e.target.value })} />
          <input placeholder="Expense / entry note" value={transactionForm.note} onChange={(e) => setTransactionForm({ ...transactionForm, note: e.target.value })} />
          <button className="btn primary" type="submit">Save transaction</button>
        </form>
      </div>

      <div className="panel">
        <h4>Payment method summary</h4>
        {summary.paymentMethods.map((entry) => (
          <div className="list-row" key={entry.method}>
            <div><strong>{entry.method}</strong></div>
            <div>₹{Number(entry.total || 0).toLocaleString()}</div>
          </div>
        ))}
      </div>

      <div className="panel transaction-history-panel">
          <div className="panel-header">
          <div><h4>Complete account history</h4><p className="muted">Latest entries first. Balances are calculated from opening balance in chronological order.</p></div>
          <div className="inline-actions"><strong>{transactionHistory.length} entries</strong><button className="btn danger-outline" type="button" onClick={undoLastTransaction} disabled={!transactionHistory.length}>Undo last entry</button></div>
        </div>
        <input className="history-search" placeholder="Search customer, reference, note, or account" value={historySearch} onChange={(e) => { setHistorySearch(e.target.value); setAccountingPage(0); }} />
        {filteredTransactionHistory.slice(accountingPage * accountingPageSize, (accountingPage + 1) * accountingPageSize).map((entry) => (
          <div className="list-row transaction-history-row" key={`${entry.kind}-${entry._id}`}>
            <div>
              <strong>{entry.description}</strong>
              <div className="transaction-description">{entry.note || entry.reference || 'No additional description'}</div>
              <div className="muted">{entry.date} • {entry.accountName} • {entry.type === 'income' ? 'Income' : 'Expense'} • {entry.paymentMethod || 'cash'}</div>
            </div>
            <div className="transaction-values"><strong className={entry.type === 'income' ? 'money-in' : 'money-out'}>{entry.type === 'income' ? '+' : '-'} ₹{Number(entry.amount || 0).toLocaleString()}</strong><span>Balance ₹{Number(entry.balanceAfter || 0).toLocaleString()}</span></div>
          </div>
        ))}
        <div className="table-controls">
          <label>Rows per page<select value={accountingPageSize} onChange={(e) => { setAccountingPageSize(Number(e.target.value)); setAccountingPage(0); }}><option value="10">10</option><option value="20">20</option><option value="50">50</option><option value="100">100</option></select></label>
          <span className="muted">Showing {filteredTransactionHistory.length ? accountingPage * accountingPageSize + 1 : 0}-{Math.min((accountingPage + 1) * accountingPageSize, filteredTransactionHistory.length)} of {filteredTransactionHistory.length}</span>
          <button className="btn outline" disabled={accountingPage === 0} onClick={() => setAccountingPage((page) => page - 1)}>Previous</button>
          <button className="btn outline" disabled={(accountingPage + 1) * accountingPageSize >= filteredTransactionHistory.length} onClick={() => setAccountingPage((page) => page + 1)}>Next</button>
        </div>
      </div>
    </div>
  );
}

function StockPage() {
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [pageSize, setPageSize] = useState(20);
  const [page, setPage] = useState(0);

  const load = async (query = '') => {
    try {
      const res = await api.get('/reports/stock', { params: query ? { search: query } : {} });
      setItems(res.data || []);
    } catch (error) {
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const lowStock = items.filter((item) => Number(item.stock || 0) <= Number(getWebSetting('lowStockThreshold', 5)));
  const inventoryValue = items.reduce((sum, item) => sum + Number(item.stock || 0) * Number(item.salePrice || 0), 0);

  return (
    <div className="stock-page">
      <div className="page-header">
        <p className="eyebrow">Inventory control</p>
        <h3>Stock overview</h3>
      </div>

      <div className="stats-grid">
        <div className="stat-card stat-sales">
          <h4>Items tracked</h4>
          <p>{items.length}</p>
          <span>Stock records</span>
        </div>
        <div className="stat-card stat-purchases">
          <h4>Low stock</h4>
          <p>{lowStock.length}</p>
          <span>Needs attention</span>
        </div>
        <div className="stat-card stat-invoices">
          <h4>Inventory value</h4>
          <p>₹{inventoryValue.toLocaleString()}</p>
          <span>Current stock</span>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header stock-header">
          <h4>Stock monitor</h4>
          <input className="search-field" placeholder="Search item or SKU" value={search} onChange={(e) => {
            setSearch(e.target.value);
            load(e.target.value);
          }} />
        </div>

        {loading ? <LoadingState label="Loading stock levels" /> : (
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Type</th>
                  <th>Category</th>
                  <th>Stock</th>
                  <th>Sale price</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {items.slice(page * pageSize, (page + 1) * pageSize).map((item) => {
                  const stockLevel = Number(item.stock || 0);
                  const status = stockLevel <= 5 ? 'Critical' : stockLevel <= 15 ? 'Low' : 'Healthy';
                  return (
                    <tr key={item._id}>
                      <td>{item.name}</td>
                      <td>{item.itemType || 'General'}</td>
                      <td>{item.category || 'General'}</td>
                      <td>{stockLevel}</td>
                      <td>₹{Number(item.salePrice || 0).toLocaleString()}</td>
                      <td><span className={`status-badge ${status === 'Critical' ? 'status-hot-lead' : status === 'Low' ? 'status-warm-lead' : 'status-may-convert'}`}>{status}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="table-controls">
          <label>Rows per page<select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(0); }}><option value="10">10</option><option value="20">20</option><option value="50">50</option><option value="100">100</option></select></label>
          <span className="muted">Showing {items.length ? page * pageSize + 1 : 0}-{Math.min((page + 1) * pageSize, items.length)} of {items.length}</span>
          <button className="btn outline" disabled={page === 0} onClick={() => setPage((current) => current - 1)}>Previous</button>
          <button className="btn outline" disabled={(page + 1) * pageSize >= items.length} onClick={() => setPage((current) => current + 1)}>Next</button>
        </div>
      </div>
    </div>
  );
}

function ReportsPage() {
  const [summary, setSummary] = useState({ totalSales: 0, totalPurchases: 0, totalReturns: 0, invoiceCount: 0 });
  const [stock, setStock] = useState([]);
  const [calls, setCalls] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pageSize, setPageSize] = useState(20);
  const [callPage, setCallPage] = useState(0);
  const [stockPage, setStockPage] = useState(0);

  useEffect(() => {     
    setLoading(true);
    Promise.all([
      api.get('/reports/summary').then((res) => setSummary(res.data)),
      api.get('/reports/stock').then((res) => setStock(res.data)),
      api.get('/reports/calling').then((res) => setCalls(res.data))
    ]).finally(() => setLoading(false));
  }, []);

  const downloadReport = async (path, filename, type = 'csv') => {
    try {
      const res = await api.get(path, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      window.alert(error.response?.data?.message || 'Unable to download report');
    }
  };

  const downloadPdfReport = (reportType = 'summary') => {
    try {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      let yPos = 20;
      const lineHeight = 7;
      const pageMargin = 15;
      const pageWidthUsable = pageWidth - 2 * pageMargin;

      const addTitle = (title) => {
        doc.setFontSize(16);
        doc.setFont(undefined, 'bold');
        doc.text(title, pageMargin, yPos);
        yPos += 10;
      };

      const addSectionHeader = (header) => {
        doc.setFontSize(12);
        doc.setFont(undefined, 'bold');
        doc.text(header, pageMargin, yPos);
        yPos += 8;
      };

      const addLine = (label, value) => {
        doc.setFontSize(10);
        doc.setFont(undefined, 'normal');
        doc.text(`${label}: ${value}`, pageMargin, yPos);
        yPos += lineHeight;
      };

      const addTable = (headers, rows) => {
        if (yPos + rows.length * 6 > pageHeight - pageMargin) {
          doc.addPage();
          yPos = pageMargin;
        }

        doc.setFontSize(9);
        doc.setFont(undefined, 'bold');
        const colWidth = (pageWidthUsable - pageMargin) / headers.length;
        headers.forEach((header, idx) => {
          doc.text(header, pageMargin + idx * colWidth, yPos);
        });
        yPos += 6;

        doc.setFont(undefined, 'normal');
        rows.forEach((row) => {
          if (yPos + 5 > pageHeight - pageMargin) {
            doc.addPage();
            yPos = pageMargin;
          }
          row.forEach((cell, idx) => {
            doc.text(String(cell || '-'), pageMargin + idx * colWidth, yPos);
          });
          yPos += 5;
        });
        yPos += 3;
      };

      const dateStr = new Date().toLocaleDateString('en-IN');
      addTitle('SGSE Billing System - Reports');
      addLine('Generated on', dateStr);
      yPos += 5; 

      if (reportType === 'summary' || reportType === 'all') {
        addSectionHeader('Financial Summary');
        addLine('Total Sales', `₹${summary.totalSales.toLocaleString()}`);
        addLine('Total Purchases', `₹${summary.totalPurchases.toLocaleString()}`);
        addLine('Total Returns', `₹${summary.totalReturns.toLocaleString()}`);
        addLine('Invoice Count', `${summary.invoiceCount}`);
        yPos += 5;
      }

      if (reportType === 'stock' || reportType === 'all') {
        addSectionHeader('Stock Report');
        if (stock.length) {
          const stockHeaders = ['Item', 'Type', 'Category', 'Stock', 'Sale Price'];
          const stockRows = stock.map((item) => [
            item.name || '-',
            item.itemType || '-',
            item.category || '-',
            item.stock || 0,
            `₹${item.salePrice || 0}`
          ]);
          addTable(stockHeaders, stockRows);
        } else {
          addLine('Status', 'No stock data available');
        }
      }

      if (reportType === 'calling' || reportType === 'all') {
        addSectionHeader('Calling Report');
        if (calls.length) {
          const callHeaders = ['Contact', 'Caller', 'Phone', 'Calls', 'Status', 'Last Contact'];
          const callRows = calls.map((c) => [
            c.name || '-',
            c.callerName || 'Not assigned',
            c.contactNumber || '-',
            (c.callHistory || []).length,
            c.status || '-',
            c.lastContacted ? new Date(c.lastContacted).toLocaleDateString('en-IN') : 'Never'
          ]);
          addTable(callHeaders, callRows);
        } else {
          addLine('Status', 'No calling data available');
        }
      }

      const fileName = `sgse-report-${reportType}-${new Date().toISOString().split('T')[0]}.pdf`;
      doc.save(fileName);
    } catch (error) {
      window.alert('Unable to generate PDF report');
    }
  };

  const downloadDailyCalls = (section) => {
    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const daily = calls.flatMap((contact) => (contact.callHistory || []).filter((call) => new Date(call.timestamp) >= start).map((call) => ({ contact, call })));
    const filteredDaily = section === 'all' ? daily : daily.filter(({ call }) => section === 'contacted' ? call.outcome === 'Contacted' : section === 'follow-ups' ? call.outcome === 'Follow-up' : call.status === section);
    const csv = ['contact,caller,phone,outcome,status,timestamp,note', ...filteredDaily.map(({ contact, call }) => [contact.name, contact.callerName || 'Unassigned', contact.contactNumber, call.outcome, call.status, call.timestamp, call.note].map((value) => `"${String(value || '').replace(/"/g, '""')}"`).join(','))].join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `daily-calling-${section}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="reports-page">
      <div className="page-header">
        <div>
          <p className="eyebrow">Business analytics</p>
          <h3>Reports & analytics</h3>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <h4>Total sales</h4>
          <p>₹{summary.totalSales.toLocaleString()}</p>
        </div>
        <div className="stat-card">
          <h4>Total purchases</h4>
          <p>₹{summary.totalPurchases.toLocaleString()}</p>
        </div>
        <div className="stat-card">
          <h4>Total returns</h4>
          <p>₹{summary.totalReturns.toLocaleString()}</p>
        </div>
        <div className="stat-card">
          <h4>Invoice count</h4>
          <p>{summary.invoiceCount}</p>
        </div>
      </div>

      {/* Calling Report Section */}
      <div className="panel">
        <h4>Calling Report ({calls.length} contacts)</h4>
        {loading ? (
          <LoadingState label="Loading reports and call activity" />
        ) : calls.length > 0 ? (
          <table className="table">
            <thead>
              <tr>
                <th>Contact</th>
                <th>Caller</th>
                <th>Phone</th>
                <th>Calls</th>
                <th>Status</th>
                <th>Last Contact</th>
              </tr>
            </thead>
            <tbody>
              {calls.slice(callPage * pageSize, (callPage + 1) * pageSize).map((c) => (
                <tr key={c._id || c.id}>
                  <td>{c.name}</td>
                  <td>{c.callerName || 'Not assigned'}</td>
                  <td>{c.contactNumber}</td>
                  <td>{(c.callHistory || []).length}</td>
                  <td><span className={`status-badge ${getStageClass(c.status)}`}>{c.status}</span></td>
                  <td>{c.lastContacted ? formatAbsoluteDate(c.lastContacted) : 'Never'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="muted empty-state-inline">No calling data available</p>
        )}
        <div className="table-controls">
          <label>Rows per page<select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setCallPage(0); setStockPage(0); }}><option value="10">10</option><option value="20">20</option><option value="50">50</option><option value="100">100</option></select></label>
          <span className="muted">Showing {calls.length ? callPage * pageSize + 1 : 0}-{Math.min((callPage + 1) * pageSize, calls.length)} of {calls.length}</span>
          <button className="btn outline" disabled={callPage === 0} onClick={() => setCallPage((page) => page - 1)}>Previous</button>
          <button className="btn outline" disabled={(callPage + 1) * pageSize >= calls.length} onClick={() => setCallPage((page) => page + 1)}>Next</button>
        </div>
        <div className="inline-actions">
          <button className="btn primary" onClick={() => downloadPdfReport('calling')}>Download Calling PDF</button>
          <button className="btn secondary" onClick={() => downloadReport('/reports/calling/export', 'calling-report.csv')}>Download Calling CSV</button>
          <button className="btn outline" onClick={() => downloadDailyCalls('all')}>Today: all calls</button>
          <button className="btn outline" onClick={() => downloadDailyCalls('contacted')}>Today: contacted</button>
          <button className="btn outline" onClick={() => downloadDailyCalls('follow-ups')}>Today: follow-ups</button>
          <button className="btn outline" onClick={() => downloadDailyCalls('Hot Lead')}>Today: hot leads</button>
        </div>
      </div>

      {/* Stock Report Section */}
      <div className="panel">
        <h4>Stock Report</h4>
        <table className="table">
          <thead>
            <tr>
              <th>Item</th>
              <th>Type</th>
              <th>Category</th>
              <th>Spec</th>
              <th>Stock</th>
              <th>Sale Price</th>
            </tr>
          </thead>
          <tbody>
            {stock.slice(stockPage * pageSize, (stockPage + 1) * pageSize).map((item) => (
              <tr key={item._id}>
                <td>{item.name}</td>
                <td>{item.itemType}</td>
                <td>{item.category || 'General'}</td>
                <td>{item.specification || '-'}</td>
                <td>{item.stock}</td>
                <td>₹{item.salePrice}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="table-controls">
          <label>Rows per page<select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setCallPage(0); setStockPage(0); }}><option value="10">10</option><option value="20">20</option><option value="50">50</option><option value="100">100</option></select></label>
          <span className="muted">Showing {stock.length ? stockPage * pageSize + 1 : 0}-{Math.min((stockPage + 1) * pageSize, stock.length)} of {stock.length}</span>
          <button className="btn outline" disabled={stockPage === 0} onClick={() => setStockPage((page) => page - 1)}>Previous</button>
          <button className="btn outline" disabled={(stockPage + 1) * pageSize >= stock.length} onClick={() => setStockPage((page) => page + 1)}>Next</button>
        </div>
        <div className="inline-actions">
          <button className="btn primary" onClick={() => downloadPdfReport('stock')}>Download Stock PDF</button>
          <button className="btn secondary" onClick={() => downloadReport('/reports/stock/export', 'stock.csv')}>Download Stock CSV</button>
        </div>
      </div>

      {/* All Reports Download Section */}
      <div className="panel">
        <h4>All Reports & Exports</h4>
        <div className="inline-actions">
          <button className="btn primary" onClick={() => downloadPdfReport('all')}>Download All Reports PDF</button>
          <button className="btn secondary" onClick={() => downloadReport('/reports/invoices/export', 'invoices.csv')}>Invoices CSV</button>
          <button className="btn secondary" onClick={() => downloadReport('/reports/sales/export', 'sales.csv')}>Sales CSV</button>
          <button className="btn secondary" onClick={() => downloadReport('/reports/purchases/export', 'purchases.csv')}>Purchases CSV</button>
          <button className="btn secondary" onClick={() => downloadReport('/reports/returns/export', 'returns.csv')}>Returns CSV</button>
          <button className="btn outline" onClick={() => downloadPdfReport('summary')}>Summary PDF</button>
          <button className="btn outline" onClick={() => window.print()}>Print Page</button>
        </div>
      </div>
    </div>
  );
}

function ShopProfilePage({ user, setUser }) {
  const [form, setForm] = useState({ name: user.name || '', shopName: user.shopName || '', shopAddress: user.shopAddress || '', shopGSTIN: user.shopGSTIN || '', phone: user.phone || '', address: user.address || '', proprietorName: user.proprietorName || user.name || '', bankName: user.bankName || '', accountNumber: user.accountNumber || '', ifscCode: user.ifscCode || '', accountHolderName: user.accountHolderName || '', shopLogoUrl: user.shopLogoUrl || '' });
  const [logoFile, setLogoFile] = useState(null);
  const [message, setMessage] = useState('');

  const save = async (event) => {
    event.preventDefault();
    try {
      let nextUser = (await api.put('/auth/me', form)).data.user;
      if (logoFile) {
        const logoData = new FormData();
        logoData.append('logo', logoFile);
        nextUser = (await api.post('/auth/me/logo', logoData, { headers: { 'Content-Type': 'multipart/form-data' } })).data.user;
      }
      localStorage.setItem('user', JSON.stringify(nextUser));
      setUser(nextUser);
      setLogoFile(null);
      setMessage('Shop profile updated. New invoice headers will use these details.');
    } catch (error) {
      setMessage(error.response?.data?.message || 'Unable to update shop profile');
    }
  };

  return <div className="profile-page">
    <div className="page-header"><p className="eyebrow">Business identity</p><h3>Shop profile</h3><p className="muted">Keep the details on your invoices, receipts, and customer-facing documents accurate.</p></div>
    <form className="panel profile-form" onSubmit={save}>
      <div className="profile-form-heading"><div><h4>Business details</h4><p className="muted">These details are saved to your account.</p></div><div className="profile-mark">{(form.shopName || 'SG').slice(0, 2).toUpperCase()}</div></div>
      <div className="form-grid">
        <label>Your name<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label>Shop name<input value={form.shopName} onChange={(e) => setForm({ ...form, shopName: e.target.value })} /></label>
        <label>Business phone<input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
        <label>GSTIN<input value={form.shopGSTIN} onChange={(e) => setForm({ ...form, shopGSTIN: e.target.value })} /></label>
        <label>Proprietor name<input value={form.proprietorName} onChange={(e) => setForm({ ...form, proprietorName: e.target.value })} /></label>
        <label>Bank name<input value={form.bankName} onChange={(e) => setForm({ ...form, bankName: e.target.value })} /></label>
        <label>Account holder<input value={form.accountHolderName} onChange={(e) => setForm({ ...form, accountHolderName: e.target.value })} /></label>
        <label>Account number<input value={form.accountNumber} onChange={(e) => setForm({ ...form, accountNumber: e.target.value })} /></label>
        <label>IFSC code<input value={form.ifscCode} onChange={(e) => setForm({ ...form, ifscCode: e.target.value })} /></label>
        <label>Invoice address<textarea value={form.shopAddress} onChange={(e) => setForm({ ...form, shopAddress: e.target.value })} /></label>
        <label>Personal address<textarea value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></label>
        <label className="logo-upload-field">Shop logo<input type="file" accept="image/*" onChange={(e) => setLogoFile(e.target.files?.[0] || null)} />{logoFile && <small>{logoFile.name}</small>}</label>
      </div>
      {message && <p className="status-message">{message}</p>}
      <button className="btn primary" type="submit">Save shop profile</button>
    </form>
  </div>;
}

function UsersPage() {
  const [users, setUsers] = useState([]);
  const [callerName, setCallerName] = useState('');
  const [callerPhone, setCallerPhone] = useState('');
  const [message, setMessage] = useState('');
  const [callerEdits, setCallerEdits] = useState({});

  const load = () => api.get('/users').then((res) => setUsers(res.data)).catch(() => setMessage('Unable to load users'));
  useEffect(() => { load(); }, []);
  const addCaller = async (event) => {
    event.preventDefault();
    try {
      const response = await api.post('/users/callers', { name: callerName, phone: callerPhone, password: '123456' });
      setMessage(`Caller created. Login ID: ${response.data.email} | Password: 123456`);
      setCallerName('');
      setCallerPhone('');
      await load();
    } catch (error) {
      setMessage(error.response?.data?.message || 'Unable to create caller');
    }
  };
  const updateCaller = async (caller) => {
    try {
      const edit = callerEdits[caller.id] || {};
      await api.put(`/users/callers/${caller.id}`, edit);
      setMessage(`Caller ${edit.name || caller.name} updated`);
      await load();
    } catch (error) { setMessage(error.response?.data?.message || 'Unable to update caller'); }
  };
  const removeCaller = async (caller) => {
    if (!window.confirm(`Remove caller ${caller.name}?`)) return;
    try { await api.delete(`/users/callers/${caller.id}`); setMessage('Caller removed'); await load(); } catch (error) { setMessage(error.response?.data?.message || 'Unable to remove caller'); }
  };
  const syncCallers = async () => {
    try { const response = await api.post('/users/callers/sync'); setMessage(response.data.message); await load(); } catch (error) { setMessage(error.response?.data?.message || 'Unable to sync existing callers'); }
  };

  return (
    <div className="admin-users-page">
      <div className="page-header"><p className="eyebrow">Team access</p><h3>Users & callers</h3><p className="muted">Create focused caller accounts so staff can work leads without accessing business finances.</p></div>
      {message && <p className="status-message">{message}</p>}
      <form className="panel caller-create-panel" onSubmit={addCaller}>
        <div><p className="eyebrow">Caller access</p><h4>Add a caller</h4><p className="muted">The caller signs in with this exact name as the ID and the initial password <strong>123456</strong>.</p></div>
        <div className="form-grid"><label>Caller name<input required value={callerName} onChange={(event) => setCallerName(event.target.value)} /></label><label>Phone number<input value={callerPhone} onChange={(event) => setCallerPhone(event.target.value)} /></label></div>
        <button className="btn primary" type="submit">Create caller account</button>
      </form>
      <div className="panel caller-sync-panel"><div><h4>Existing contact callers</h4><p className="muted">Create login accounts for caller names already used in your Contacts records.</p></div><button className="btn secondary" type="button" onClick={syncCallers}>Sync existing callers</button></div>
      <div className="panel">
        {users.map((user) => (
          <div className="list-row" key={user._id}>
            <div className="admin-user-main"><strong>{user.name}</strong><div className="muted">{user.email}{user.role === 'caller' ? ' • Login with name or email' : ''}</div>{user.role === 'caller' && <div className="caller-controls"><input placeholder="Caller ID / name" value={callerEdits[user.id]?.name ?? user.name} onChange={(event) => setCallerEdits((current) => ({ ...current, [user.id]: { ...current[user.id], name: event.target.value } }))} /><input placeholder="Login email" value={callerEdits[user.id]?.email ?? user.email} onChange={(event) => setCallerEdits((current) => ({ ...current, [user.id]: { ...current[user.id], email: event.target.value } }))} /><input placeholder="New password (optional)" type="password" value={callerEdits[user.id]?.password || ''} onChange={(event) => setCallerEdits((current) => ({ ...current, [user.id]: { ...current[user.id], password: event.target.value } }))} /><button className="btn secondary" type="button" onClick={() => updateCaller(user)}>Save access</button><button className="btn danger-outline" type="button" onClick={() => removeCaller(user)}>Remove</button></div>}</div>
            <span className={`status-badge ${user.role === 'caller' ? 'status-following-up' : 'status-may-convert'}`}>{user.role}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function EmiCalculatorPage() {
  const [form, setForm] = useState({ loanAmount: '200000', downPayment: '0', annualRate: '10.5', tenureMonths: '60', processingFeeRate: '1', extraMonthlyPayment: '0', monthlyIncome: '50000' });
  const [compareTenure, setCompareTenure] = useState('36');
  const [showSchedule, setShowSchedule] = useState(false);
  const result = calculateEmi(form);
  const compareResult = calculateEmi({ ...form, tenureMonths: compareTenure, extraMonthlyPayment: 0 });
  const affordabilityRatio = Number(form.monthlyIncome) > 0 ? ((result.emi + result.extraMonthlyPayment) / Number(form.monthlyIncome)) * 100 : 0;
  const affordabilityLabel = affordabilityRatio <= 30 ? 'Comfortable range' : affordabilityRatio <= 45 ? 'Review your budget' : 'High monthly commitment';
  const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const compactMoney = (value) => `₹${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
  const tenureLabel = (months) => `${months} months · ${(Number(months || 0) / 12).toFixed(1)} years`;
  const principalPercent = result.cost ? Math.min(100, (result.principal / result.cost) * 100) : 0;
  const validationMessage = Number(form.downPayment) > Number(form.loanAmount) ? 'Down payment cannot exceed the asset amount.' : Number(form.extraMonthlyPayment) >= result.emi && result.principal > 0 ? 'Extra payment is large enough to pay this loan down quickly.' : '';
  const update = (field, value) => setForm((current) => ({ ...current, [field]: value }));
  const applyPreset = (preset) => setForm((current) => ({ ...current, downPayment: '0', extraMonthlyPayment: '0', monthlyIncome: current.monthlyIncome || '50000', ...preset }));
  const resetCalculator = () => setForm({ loanAmount: '200000', downPayment: '0', annualRate: '10.5', tenureMonths: '60', processingFeeRate: '1', extraMonthlyPayment: '0', monthlyIncome: '50000' });

  const downloadSchedule = () => {
    const rows = [['Month', 'Opening balance', 'Payment', 'Principal', 'Interest', 'Closing balance'], ...result.schedule.map((row) => [row.month, row.openingBalance, row.emi, row.principalPaid, row.interest, row.closingBalance])];
    const csv = rows.map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'emi-amortization-schedule.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return <div className="emi-page">
    <div className="page-header"><p className="eyebrow">Finance toolkit</p><h3>EMI calculator</h3><p className="muted">Build a practical repayment plan, understand the real cost, and choose a tenure that fits your monthly cash flow.</p></div>
    <div className="emi-layout">
      <section className="panel emi-input-panel">
        <div className="panel-header"><div><h4>Set up your plan</h4><p className="muted">Use a preset, then fine-tune the numbers for your offer.</p></div><span className="emi-badge">Reducing balance</span></div>
        <div className="emi-quick-actions"><label>Start with a preset<select value="" onChange={(event) => { const preset = event.target.value; if (preset === 'solar') applyPreset({ loanAmount: '500000', annualRate: '9.5', tenureMonths: '84', processingFeeRate: '1' }); if (preset === 'vehicle') applyPreset({ loanAmount: '800000', annualRate: '10.5', tenureMonths: '60', processingFeeRate: '1.5' }); if (preset === 'equipment') applyPreset({ loanAmount: '300000', annualRate: '11.5', tenureMonths: '48', processingFeeRate: '1' }); }}><option value="">Choose a common plan</option><option value="solar">Solar project</option><option value="vehicle">Vehicle finance</option><option value="equipment">Equipment finance</option></select></label><button className="btn outline" type="button" onClick={resetCalculator}>Reset</button></div>
        <div className="form-grid">
          <label>Asset or loan amount<small>Purchase price before down payment</small><input type="number" min="0" step="1000" value={form.loanAmount} onChange={(event) => update('loanAmount', event.target.value)} /></label>
          <label>Down payment<small>Pay upfront to reduce the loan</small><input type="number" min="0" step="1000" value={form.downPayment} onChange={(event) => update('downPayment', event.target.value)} /></label>
          <label>Annual interest rate (%)<small>Nominal reducing-balance rate</small><input type="number" min="0" step="0.01" value={form.annualRate} onChange={(event) => update('annualRate', event.target.value)} /></label>
          <label>Tenure (months)<small>{tenureLabel(form.tenureMonths)}</small><input type="number" min="1" max="360" step="1" value={form.tenureMonths} onChange={(event) => update('tenureMonths', event.target.value)} /><input className="emi-range" aria-label="Tenure slider" type="range" min="6" max="360" step="6" value={Math.min(360, Math.max(6, Number(form.tenureMonths) || 6))} onChange={(event) => update('tenureMonths', event.target.value)} /></label>
          <label>Processing fee (%)<small>Charged on the financed principal</small><input type="number" min="0" step="0.01" value={form.processingFeeRate} onChange={(event) => update('processingFeeRate', event.target.value)} /></label>
          <label>Extra monthly payment<small>Optional prepayment above EMI</small><input type="number" min="0" step="500" value={form.extraMonthlyPayment} onChange={(event) => update('extraMonthlyPayment', event.target.value)} /></label>
          <label>Monthly take-home income<small>Used only for affordability guidance</small><input type="number" min="0" step="1000" value={form.monthlyIncome} onChange={(event) => update('monthlyIncome', event.target.value)} /></label>
        </div>
        {validationMessage && <p className="emi-inline-warning">{validationMessage}</p>}
        <div className={`emi-affordability ${affordabilityRatio > 45 ? 'risk' : affordabilityRatio > 30 ? 'watch' : ''}`}><strong>{affordabilityLabel}</strong><span>{affordabilityRatio ? `${affordabilityRatio.toFixed(1)}% of monthly income including extra payment` : 'Add income to see affordability'}</span></div>
        <p className="muted emi-note">Guidance only: lenders may apply taxes, insurance, rounding, foreclosure rules, or other charges separately.</p>
      </section>
      <section className="emi-result-panel">
        <div className="emi-highlight"><span>Estimated monthly outflow</span><strong>{money(result.emi + result.extraMonthlyPayment)}</strong><small>Base EMI {money(result.emi)}{result.extraMonthlyPayment ? ` + ${money(result.extraMonthlyPayment)} extra` : ''}</small></div>
        <div className="emi-metrics"><div><span>Financed principal</span><strong>{money(result.principal)}</strong></div><div><span>Total interest</span><strong>{money(result.totalInterest)}</strong></div><div><span>Total repayment</span><strong>{money(result.totalPayment)}</strong></div><div><span>Payoff period</span><strong>{tenureLabel(result.schedule.length)}</strong></div></div>
        <div className="emi-result-progress"><div><span>Financed</span><strong>{principalPercent.toFixed(0)}%</strong></div><div className="emi-progress-track"><span style={{ width: `${principalPercent}%` }} /></div><small>{result.downPayment ? `${compactMoney(result.downPayment)} paid upfront` : 'No down payment included'}</small></div>
        <div className="emi-actions"><button className="btn primary" type="button" onClick={() => setShowSchedule((visible) => !visible)}>{showSchedule ? 'Hide schedule' : 'View amortization'}</button><button className="btn secondary" type="button" onClick={downloadSchedule} disabled={!result.schedule.length}>Download CSV</button><button className="btn outline" type="button" onClick={() => window.print()}>Print estimate</button></div>
      </section>
    </div>
    <section className="panel emi-compare"><div className="panel-header"><div><h4>Choose your repayment pace</h4><p className="muted">A shorter tenure usually costs more each month but reduces total interest.</p></div><select value={compareTenure} onChange={(event) => setCompareTenure(event.target.value)}><option value="24">24 months</option><option value="36">36 months</option><option value="48">48 months</option><option value="60">60 months</option><option value="84">84 months</option></select></div><div className="emi-compare-grid"><div><span>Current plan</span><strong>{money(result.emi)}</strong><small>{tenureLabel(result.schedule.length)} · {money(result.totalInterest)} interest</small></div><div className="compare-arrow">→</div><div><span>Compared plan</span><strong>{money(compareResult.emi)}</strong><small>{tenureLabel(compareResult.schedule.length)} · {money(compareResult.totalInterest)} interest</small></div><div className="emi-saving"><span>{compareResult.totalInterest <= result.totalInterest ? 'Potential saving' : 'Extra interest'}</span><strong>{money(Math.abs(result.totalInterest - compareResult.totalInterest))}</strong><small>{compareResult.emi > result.emi ? `${money(compareResult.emi - result.emi)} more per month` : `${money(result.emi - compareResult.emi)} less per month`}</small></div></div></section>
    <section className="panel emi-breakdown"><div className="panel-header"><div><h4>Cost breakdown</h4><p className="muted">Upfront payment plus the financed repayment and fee.</p></div><strong className="emi-total-outflow">{money(result.totalOutflow)}</strong></div><div className="emi-breakdown-bar"><span style={{ width: `${result.totalOutflow ? (result.downPayment / result.totalOutflow) * 100 : 0}%` }} /><span style={{ width: `${result.totalOutflow ? (result.totalPayment / result.totalOutflow) * 100 : 0}%` }} /><span style={{ width: `${result.totalOutflow ? (result.processingFee / result.totalOutflow) * 100 : 0}%` }} /></div><div className="emi-legend"><span><i className="down-payment" /> Down payment {money(result.downPayment)}</span><span><i className="repayment" /> Repayment {money(result.totalPayment)}</span><span><i className="fee" /> Processing fee {money(result.processingFee)}</span></div></section>
    {showSchedule && <section className="panel emi-schedule"><div className="panel-header"><div><h4>Amortization schedule</h4><p className="muted">Principal and interest by payment month.</p></div></div><div className="table-scroll"><table className="table"><thead><tr><th>Month</th><th>Opening balance</th><th>EMI</th><th>Principal</th><th>Interest</th><th>Closing balance</th></tr></thead><tbody>{result.schedule.map((row) => <tr key={row.month}><td>{row.month}</td><td>{money(row.openingBalance)}</td><td>{money(row.emi)}</td><td>{money(row.principalPaid)}</td><td>{money(row.interest)}</td><td>{money(row.closingBalance)}</td></tr>)}</tbody></table></div></section>}
  </div>;
}

function WebAppSettingsPage() {
  const defaults = { ...DEFAULT_WEB_SETTINGS, lowStockThreshold: 5, quotationValidity: 15, currency: 'INR', showPayroll: true, showAnalytics: true, compactContacts: false, autoReminder: true, publicPhone: '', publicEmail: '', fontSize: '100' };
  const [settings, setSettings] = useState(() => { try { return { ...defaults, ...JSON.parse(localStorage.getItem('sgse-web-settings') || '{}') }; } catch { return defaults; } });
  const [message, setMessage] = useState('');
  useEffect(() => { api.get('/users/settings').then((response) => { const next = { ...defaults, ...(response.data || {}) }; setSettings(next); localStorage.setItem('sgse-web-settings', JSON.stringify(next)); }).catch(() => setMessage('Using local settings until the server is available')); }, []);
  const update = (field, value) => setSettings((current) => ({ ...current, [field]: value }));
  const save = async (event) => { event.preventDefault(); try { const response = await api.put('/users/settings', settings); setSettings(response.data); localStorage.setItem('sgse-web-settings', JSON.stringify(response.data)); previewTheme(response.data); setMessage('Web app settings saved for this shop'); } catch (error) { setMessage(error.response?.data?.message || 'Unable to save web app settings'); } };
  const previewTheme = (nextSettings = settings) => { applyWorkspacePreferences(nextSettings); };
  const updateTheme = (field, value) => { const next = { ...settings, [field]: value }; setSettings(next); previewTheme(next); };
  const updateSlide = (index, field, value) => setSettings((current) => ({ ...current, heroSlides: current.heroSlides.map((slide, slideIndex) => slideIndex === index ? { ...slide, [field]: value } : slide) }));
  const updateStat = (index, field, value) => setSettings((current) => ({ ...current, publicStats: current.publicStats.map((stat, statIndex) => statIndex === index ? { ...stat, [field]: value } : stat) }));
  const choosePreset = (preset) => { const next = { ...settings, themePreset: preset, ...THEME_PRESETS[preset] }; setSettings(next); previewTheme(next); };
  return <div className="settings-page"><div className="page-header"><p className="eyebrow">Control center</p><h3>Web app settings</h3><p className="muted">Control the workspace, public website, navigation, and visual identity from one place.</p></div><form className="panel settings-panel" onSubmit={save}>
    <div className="settings-manual"><div><p className="eyebrow small">Workspace manual</p><h4>Set it once, make every screen feel intentional.</h4><p>Use this control center in order: define your public identity, shape the homepage, choose the visual system, then tune operations and accessibility.</p></div><div className="settings-manual-grid"><span><b>01</b><strong>Brand</strong><small>Name, language, contact, and public copy</small></span><span><b>02</b><strong>Present</strong><small>Hero slides, proof points, and themes</small></span><span><b>03</b><strong>Operate</strong><small>Modules, defaults, and reminders</small></span><span><b>04</b><strong>Include</strong><small>Font, size, and readable navigation</small></span></div></div>
    <div className="settings-section"><div><h4>Language and brand</h4><p className="muted">Set the public language and indexed home page identity.</p></div><div className="form-grid"><label>Public language<select value={settings.language} onChange={(event) => update('language', event.target.value)}><option value="en">English</option><option value="hi">हिन्दी</option><option value="od">ଓଡ଼ିଆ</option></select></label><label>Website title<input value={settings.siteTitle} onChange={(event) => update('siteTitle', event.target.value)} /></label><label>Hero tagline<input value={settings.siteTagline} onChange={(event) => update('siteTagline', event.target.value)} /></label><label className="span-full">Hero description<textarea value={settings.siteDescription} onChange={(event) => update('siteDescription', event.target.value)} /></label><label>About heading<input value={settings.aboutTitle} onChange={(event) => update('aboutTitle', event.target.value)} /></label><label>About copy<textarea value={settings.aboutText} onChange={(event) => update('aboutText', event.target.value)} /></label><label>Contact CTA<input value={settings.contactCta} onChange={(event) => update('contactCta', event.target.value)} /></label><label>Public phone<input value={settings.publicPhone} onChange={(event) => update('publicPhone', event.target.value)} /></label><label>Public email<input type="email" value={settings.publicEmail} onChange={(event) => update('publicEmail', event.target.value)} /></label></div></div>
    <div className="settings-section"><div><h4>Hero slider and images</h4><p className="muted">Edit each slide, add a hosted image URL, and choose where its button goes.</p></div><div className="settings-slide-list">{settings.heroSlides.map((slide, index) => <div className="settings-slide-card" key={index}><div className="settings-slide-heading"><strong>Slide {index + 1}</strong>{slide.imageUrl && <img src={slide.imageUrl} alt="" />}</div><div className="form-grid"><label>Kicker<input value={slide.kicker} onChange={(event) => updateSlide(index, 'kicker', event.target.value)} /></label><label>Slide title<input value={slide.title} onChange={(event) => updateSlide(index, 'title', event.target.value)} /></label><label className="span-full">Slide copy<textarea value={slide.copy} onChange={(event) => updateSlide(index, 'copy', event.target.value)} /></label><label>Image URL<input type="url" placeholder="https://.../hero.webp" value={slide.imageUrl} onChange={(event) => updateSlide(index, 'imageUrl', event.target.value)} /></label><label>Button link<input value={slide.buttonLink} onChange={(event) => updateSlide(index, 'buttonLink', event.target.value)} /></label><label>Button label<input value={slide.buttonLabel} onChange={(event) => updateSlide(index, 'buttonLabel', event.target.value)} /></label><label>Accent label<input value={slide.accent} onChange={(event) => updateSlide(index, 'accent', event.target.value)} /></label></div></div>)}</div></div>
    <div className="settings-section"><div><h4>Public numbers</h4><p className="muted">Replace the hero proof points with real business numbers.</p></div><div className="settings-stat-grid">{settings.publicStats.map((stat, index) => <div className="settings-stat-card" key={index}><label>Value<input value={stat.value} onChange={(event) => updateStat(index, 'value', event.target.value)} /></label><label>Label<input value={stat.label} onChange={(event) => updateStat(index, 'label', event.target.value)} /></label></div>)}</div></div>
    <div className="settings-section"><div><h4>Theme and appearance</h4><p className="muted">Preview the visual identity immediately, then save it for every visitor.</p></div><div className="theme-control-grid"><label>Primary color<span className="color-control"><input type="color" value={settings.primaryColor} onChange={(event) => updateTheme('primaryColor', event.target.value)} /><input value={settings.primaryColor} onChange={(event) => updateTheme('primaryColor', event.target.value)} /></span></label><label>Accent color<span className="color-control"><input type="color" value={settings.accentColor} onChange={(event) => updateTheme('accentColor', event.target.value)} /><input value={settings.accentColor} onChange={(event) => updateTheme('accentColor', event.target.value)} /></span></label><label>Surface color<span className="color-control"><input type="color" value={settings.surfaceColor} onChange={(event) => updateTheme('surfaceColor', event.target.value)} /><input value={settings.surfaceColor} onChange={(event) => updateTheme('surfaceColor', event.target.value)} /></span></label></div><div className="settings-toggle-grid"><label><input type="checkbox" checked={settings.darkMode} onChange={(event) => updateTheme('darkMode', event.target.checked)} /> Use dark theme</label><label><input type="checkbox" checked={settings.showPublicAbout} onChange={(event) => update('showPublicAbout', event.target.checked)} /> Show about section</label><label><input type="checkbox" checked={settings.showPublicContact} onChange={(event) => update('showPublicContact', event.target.checked)} /> Show contact section</label><label><input type="checkbox" checked={settings.showCalculator} onChange={(event) => update('showCalculator', event.target.checked)} /> Show EMI calculator link</label></div></div>
    <div className="settings-section"><div><h4>Operations and modules</h4><p className="muted">Set defaults and decide which workspace tools remain visible.</p></div><div className="form-grid"><label>Low stock threshold<input type="number" min="0" value={settings.lowStockThreshold} onChange={(event) => update('lowStockThreshold', Number(event.target.value))} /></label><label>Quotation validity (days)<input type="number" min="1" value={settings.quotationValidity} onChange={(event) => update('quotationValidity', Number(event.target.value))} /></label><label>Currency<select value={settings.currency} onChange={(event) => update('currency', event.target.value)}><option value="INR">INR - Indian Rupee</option><option value="USD">USD - US Dollar</option></select></label></div><div className="settings-toggle-grid"><label><input type="checkbox" checked={settings.showPayroll} onChange={(event) => update('showPayroll', event.target.checked)} /> Show payroll dashboard</label><label><input type="checkbox" checked={settings.showAnalytics} onChange={(event) => update('showAnalytics', event.target.checked)} /> Show analytics dashboard</label><label><input type="checkbox" checked={settings.compactContacts} onChange={(event) => update('compactContacts', event.target.checked)} /> Compact contacts workspace</label><label><input type="checkbox" checked={settings.autoReminder} onChange={(event) => update('autoReminder', event.target.checked)} /> Enable service reminders</label></div></div>
    <div className="settings-section"><div><h4>Advanced appearance</h4><p className="muted">Choose a visual preset or fine-tune the workspace shape and typography.</p></div><div className="theme-preset-grid">{Object.keys(THEME_PRESETS).map((preset) => <button type="button" key={preset} className={`theme-preset ${settings.themePreset === preset ? 'selected' : ''}`} onClick={() => choosePreset(preset)}><span style={{ background: THEME_PRESETS[preset].primaryColor }} /><span style={{ background: THEME_PRESETS[preset].accentColor }} /><strong>{preset}</strong></button>)}</div><div className="theme-control-grid"><label>Font family<select value={settings.fontFamily} onChange={(event) => update('fontFamily', event.target.value)}><option>Manrope</option><option>DM Sans</option><option>Plus Jakarta Sans</option></select></label><label>Corner radius<select value={settings.cornerRadius} onChange={(event) => update('cornerRadius', Number(event.target.value))}><option value="8">Sharp</option><option value="14">Balanced</option><option value="20">Soft</option><option value="28">Rounded</option></select></label><label>Layout density<select value={settings.density} onChange={(event) => update('density', event.target.value)}><option value="comfortable">Comfortable</option><option value="compact">Compact</option></select></label></div></div>
    <div className="settings-section accessibility-settings"><div><h4>Workspace accessibility</h4><p className="muted">These controls apply to navigation, forms, dashboards, and panels for every account.</p></div><div className="theme-control-grid"><label>Readable font size<select value={settings.fontSize} onChange={(event) => update('fontSize', event.target.value)}><option value="90">Small</option><option value="100">Standard</option><option value="110">Large</option><option value="120">Extra large</option><option value="135">Maximum</option></select></label><label>Interface language<select value={settings.language} onChange={(event) => update('language', event.target.value)}><option value="en">English</option><option value="hi">हिन्दी</option><option value="od">ଓଡ଼ିଆ</option></select></label><label>Workspace font<select value={settings.fontFamily} onChange={(event) => update('fontFamily', event.target.value)}><option>Manrope</option><option>DM Sans</option><option>Plus Jakarta Sans</option><option>Noto Sans</option></select></label></div></div>
    {message && <p className="status-message">{message}</p>}<div className="settings-actions"><button className="btn primary" type="submit">Save all settings</button><button className="btn outline" type="button" onClick={() => { setSettings(defaults); previewTheme(); }}>Reset form</button></div></form></div>;
}

const emptyEmployee = {
  employeeId: '',
  name: '',
  phone: '',
  role: 'Staff',
  joiningDate: '',
  monthlySalary: '',
  fuelAllowance: '',
  homeRentAllowance: '',
  incentive: '',
  otherAllowance: '',
  personalDetails: {
    address: '',
    bankName: '',
    accountNumber: '',
    ifsc: '',
    pan: '',
    aadhaar: '',
    emergencyContact: ''
  },
  salaryAdjustments: {
    advance: '',
    bonus: '',
    incentive: '',
    deduction: '',
    note: ''
  },
  active: true
};

function EmployeesPage() {
  const [employees, setEmployees] = useState([]);
  const [form, setForm] = useState(emptyEmployee);
  const [selectedId, setSelectedId] = useState('');
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [attendanceDate, setAttendanceDate] = useState(new Date().toISOString().slice(0, 10));
  const [attendance, setAttendance] = useState({ records: [], daysInMonth: 0 });
  const [attendanceForm, setAttendanceForm] = useState({ checkIn: '09:00', checkOut: '19:30', note: '' });
  const [adjustmentForm, setAdjustmentForm] = useState({ advance: '', bonus: '', incentive: '', deduction: '', note: '' });
  const [payslip, setPayslip] = useState(null);
  const [message, setMessage] = useState('');

  const selectedEmployee = employees.find((employee) => String(employee._id) === selectedId);
  const loadEmployees = async () => { const response = await api.get('/employees'); setEmployees(response.data || []); };
  const loadAttendance = async (employeeId = selectedId) => { if (!employeeId) return; const response = await api.get(`/employees/${employeeId}/attendance`, { params: { month } }); setAttendance(response.data || { records: [], daysInMonth: 0 }); };
  const loadPayslip = async (employeeId = selectedId) => { if (!employeeId) return; const response = await api.get(`/employees/${employeeId}/payslip`, { params: { month } }); setPayslip(response.data); };

  useEffect(() => { loadEmployees().catch(() => setMessage('Unable to load employees')); }, []);
  useEffect(() => { if (selectedId) { loadAttendance(); loadPayslip(); } }, [selectedId, month]);
  useEffect(() => {
    if (!selectedEmployee) return;
    setAdjustmentForm({
      advance: String(selectedEmployee.salaryAdjustments?.advance ?? ''),
      bonus: String(selectedEmployee.salaryAdjustments?.bonus ?? ''),
      incentive: String(selectedEmployee.salaryAdjustments?.incentive ?? ''),
      deduction: String(selectedEmployee.salaryAdjustments?.deduction ?? ''),
      note: selectedEmployee.salaryAdjustments?.note || ''
    });
  }, [selectedEmployee]);

  const saveEmployee = async (event) => {
    event.preventDefault();
    try {
      const payload = {
        ...form,
        personalDetails: form.personalDetails || {},
        salaryAdjustments: form.salaryAdjustments || {},
        monthlySalary: Number(form.monthlySalary || 0),
        fuelAllowance: Number(form.fuelAllowance || 0),
        homeRentAllowance: Number(form.homeRentAllowance || 0),
        incentive: Number(form.incentive || 0),
        otherAllowance: Number(form.otherAllowance || 0)
      };
      const response = form._id ? await api.put(`/employees/${form._id}`, payload) : await api.post('/employees', payload);
      setMessage(form._id ? 'Employee updated' : 'Employee added');
      setForm(emptyEmployee);
      await loadEmployees();
      setSelectedId(String(response.data._id));
    } catch (error) { setMessage(error.response?.data?.message || 'Unable to save employee'); }
  };
  const editEmployee = (employee) => setForm({
    ...emptyEmployee,
    ...employee,
    _id: employee._id,
    personalDetails: employee.personalDetails || emptyEmployee.personalDetails,
    salaryAdjustments: employee.salaryAdjustments || emptyEmployee.salaryAdjustments
  });
  const deleteEmployee = async (id) => { if (!window.confirm('Delete this employee and attendance history?')) return; await api.delete(`/employees/${id}`); setSelectedId(''); setPayslip(null); setMessage('Employee deleted'); await loadEmployees(); };
  const selectEmployee = (employee) => {
    const nextForm = {
      ...emptyEmployee,
      ...employee,
      _id: employee._id,
      personalDetails: employee.personalDetails || emptyEmployee.personalDetails,
      salaryAdjustments: employee.salaryAdjustments || emptyEmployee.salaryAdjustments
    };
    setSelectedId(String(employee._id));
    setForm(nextForm);
  };
  const resetEmployeeForm = () => {
    setSelectedId('');
    setForm(emptyEmployee);
  };
  const saveAttendance = async (event) => { event.preventDefault(); try { await api.post(`/employees/${selectedId}/attendance`, { date: attendanceDate, ...attendanceForm }); setMessage('Attendance saved'); await loadAttendance(); await loadPayslip(); } catch (error) { setMessage(error.response?.data?.message || 'Unable to save attendance'); } };
  const saveSalaryAdjustment = async (event) => {
    event.preventDefault();
    try {
      const nextEmployee = {
        ...selectedEmployee,
        salaryAdjustments: {
          advance: Number(adjustmentForm.advance || 0),
          bonus: Number(adjustmentForm.bonus || 0),
          incentive: Number(adjustmentForm.incentive || 0),
          deduction: Number(adjustmentForm.deduction || 0),
          note: adjustmentForm.note || ''
        }
      };
      await api.put(`/employees/${selectedId}`, nextEmployee);
      setMessage('Salary adjustment saved');
      await loadEmployees();
      await loadPayslip();
    } catch (error) { setMessage(error.response?.data?.message || 'Unable to save salary adjustment'); }
  };
  const attendanceForDate = attendance.records.find((record) => record.date === attendanceDate);
  const printPayslip = () => { if (!payslip) return; window.print(); };
  const downloadPayslipPdf = async () => {
    if (!payslip) return;

    const storedUser = (() => {
      try {
        return JSON.parse(localStorage.getItem('user') || 'null');
      } catch {
        return null;
      }
    })();
    const shopName = storedUser?.shopName || 'SGSE Billing';
    const shopAddress = storedUser?.shopAddress || 'Solar equipment and service provider';
    const shopLogo = storedUser?.shopLogoUrl || '';
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const margin = 16;
    const pageWidth = doc.internal.pageSize.getWidth();
    const contentWidth = pageWidth - margin * 2;
    const pageHeight = doc.internal.pageSize.getHeight();
    const employee = payslip.employee || {};
    const personalDetails = employee.personalDetails || {};
    const money = (value) => `₹${Math.round(Number(value || 0)).toLocaleString('en-IN')}`;
    const valueOrDash = (value) => value || '—';
    let y = 14;

    doc.setDrawColor(20, 42, 61);
    doc.setLineWidth(0.8);
    doc.roundedRect(8, 8, pageWidth - 16, pageHeight - 16, 2, 2, 'S');
    doc.setDrawColor(236, 156, 54);
    doc.setLineWidth(0.35);
    doc.roundedRect(10.5, 10.5, pageWidth - 21, pageHeight - 21, 1.5, 1.5, 'S');
    doc.setFillColor(20, 42, 61);
    doc.roundedRect(margin, 14, contentWidth, 26, 2, 2, 'F');
    doc.setFillColor(236, 156, 54);
    doc.rect(margin, 37.5, contentWidth, 2.5, 'F');

    if (shopLogo) {
      try {
        const response = await fetch(shopLogo);
        if (response.ok) {
          const blob = await response.blob();
          const dataUrl = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });
          doc.addImage(dataUrl, 'PNG', margin + 5, 18, 18, 18);
        }
      } catch {
        // Keep the payslip usable when a shop logo cannot be fetched.
      }
    }

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.setFont(undefined, 'bold');
    doc.text(shopName, pageWidth / 2, 23, { align: 'center' });
    doc.setFontSize(8);
    doc.setFont(undefined, 'normal');
    doc.text(doc.splitTextToSize(shopAddress, 90), pageWidth / 2, 29, { align: 'center' });
    y = 47;
    doc.setTextColor(20, 42, 61);
    doc.setFontSize(11);
    doc.setFont(undefined, 'bold');
    doc.text(`SALARY SLIP  |  ${payslip.month}`, pageWidth / 2, y, { align: 'center' });
    y += 6;

    const drawTable = (rows, widths, rowHeight = 7) => {
      const startX = margin;
      rows.forEach((row, rowIndex) => {
        let x = startX;
        row.forEach((cell, cellIndex) => {
          const width = widths[cellIndex];
          doc.setFillColor(rowIndex === 0 ? 238 : 255, rowIndex === 0 ? 242 : 255, rowIndex === 0 ? 245 : 255);
          doc.rect(x, y, width, rowHeight, 'FD');
          doc.setFont(undefined, rowIndex === 0 ? 'bold' : 'normal');
          doc.setFontSize(rowIndex === 0 ? 7.5 : 7.2);
          doc.text(String(cell), x + (cellIndex % 2 ? width - 2 : 2), y + 4.6, { align: cellIndex % 2 ? 'right' : 'left' });
          x += width;
        });
        y += rowHeight;
      });
    };

    doc.setFillColor(20, 42, 61);
    doc.roundedRect(margin, y, contentWidth, 6, 1, 1, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(7.5);
    doc.text('EMPLOYEE & ATTENDANCE DETAILS', margin + 3, y + 4.2);
    y += 8;
    doc.setTextColor(20, 20, 20);
    drawTable([
      ['Employee Name', valueOrDash(employee.name), 'Total Working Days', String(payslip.daysInMonth || 0)],
      ['Employee ID', valueOrDash(employee.employeeId), 'LOP Days', String(payslip.absent || 0)],
      ['Designation', valueOrDash(employee.role), 'Paid Days', String(payslip.payableDays || 0)],
      ['Department', '—', 'Bank Name', valueOrDash(personalDetails.bankName)],
      ['Date of Joining', valueOrDash(employee.joiningDate), 'Bank A/c No.', valueOrDash(personalDetails.accountNumber)],
      ['Gross Salary', money(employee.monthlySalary), 'UAN', '—']
    ], [34, 45, 37, contentWidth - 116]);
    y += 5;

    doc.setFillColor(20, 42, 61);
    doc.roundedRect(margin, y, contentWidth, 6, 1, 1, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont(undefined, 'bold');
    doc.setFontSize(7.5);
    doc.text('EARNINGS & DEDUCTIONS', margin + 3, y + 4.2);
    y += 8;
    doc.setTextColor(20, 20, 20);
    doc.setFontSize(8);
    drawTable([
      ['Earnings', '', 'Deductions', ''],
      ['Basic Salary', money(payslip.basicSalary), 'EPF', '—'],
      ['House Rent Allowances', money(payslip.homeRentAllowance), 'Health Insurance/ESI', '—'],
      ['Conveyance Allowance', money(payslip.fuelAllowance), 'Professional Tax', '—'],
      ['Medical Allowances', money(0), 'Advance', money(payslip.advance)],
      ['Special Allowances', money(Number(employee.otherAllowance || 0) + Number(payslip.bonus || 0) + Number(payslip.incentive || 0)), 'Other Deduction', money(payslip.deduction)],
      ['Gross Salary', money(payslip.gross), 'Total Deduction', money(payslip.totalDeductions)]
    ], [34, 45, 37, contentWidth - 116]);

    y += 2;
    drawTable([['Net Pay', money(payslip.netPay), '', '']], [34, 45, 37, contentWidth - 116]);
    y += 3;
    drawTable([['Total Deduction', money(payslip.totalDeductions), '', '']], [34, 45, 37, contentWidth - 116]);
    y += 18;

    doc.setFont(undefined, 'normal');
    doc.setFontSize(7.5);
    doc.setDrawColor(236, 156, 54);
    doc.line(margin, y - 5, pageWidth - margin, y - 5);
    doc.line(margin, y, margin + 42, y);
    doc.line(pageWidth - margin - 42, y, pageWidth - margin, y);
    doc.text('Employer Signature', margin + 21, y + 5, { align: 'center' });
    doc.text('Employee Signature', pageWidth - margin - 21, y + 5, { align: 'center' });
    y += 13;
    if (payslip.adjustmentNote) {
      doc.setFontSize(7);
      doc.text(`Note: ${payslip.adjustmentNote}`, margin, y);
    }
    doc.setDrawColor(20, 42, 61);
    doc.line(margin, pageHeight - 22, pageWidth - margin, pageHeight - 22);
    doc.setFontSize(7);
    doc.setTextColor(94, 111, 131);
    doc.text('Computer-generated salary slip', margin, pageHeight - 16);
    doc.text(`${shopName}  |  Confidential`, pageWidth - margin, pageHeight - 16, { align: 'right' });

    doc.save(`${employee.name.replace(/\s+/g, '-').toLowerCase()}-${payslip.month}-payslip.pdf`);
  };

  return <div className="employees-page">
    <div className="page-header"><p className="eyebrow">People operations</p><h3>Employees & payroll</h3><p className="muted">Manage pay, daily attendance, advances, allowances, and monthly payslips in one place.</p></div>
    {message && <p className="status-message">{message}</p>}
    <div className="employee-layout">
      <section className="panel employee-directory"><div className="panel-header"><div><h4>Employee directory</h4><p className="muted">{employees.length} team member{employees.length === 1 ? '' : 's'}</p></div><button className="btn primary" type="button" onClick={() => setForm(emptyEmployee)}>Add employee</button></div>{employees.map((employee) => <button className={`employee-list-item ${selectedId === String(employee._id) ? 'selected' : ''}`} key={employee._id} type="button" onClick={() => selectEmployee(employee)}><span className="employee-avatar">{employee.name.slice(0, 2).toUpperCase()}</span><span><strong>{employee.name}</strong><small>{employee.employeeId} • {employee.role}</small></span><b>₹{Number(employee.monthlySalary || 0).toLocaleString()}</b></button>)}{!employees.length && <p className="empty-state muted">Add your first employee to start payroll.</p>}</section>
      <form className="panel employee-form" onSubmit={saveEmployee}><div className="panel-header"><div><h4>{form._id ? 'Edit employee' : 'Add employee'}</h4><p className="muted">Basic payroll profile and employee details</p></div><div className="inline-actions">{selectedEmployee && !form._id && <button className="btn outline" type="button" onClick={() => selectEmployee(selectedEmployee)}>Edit selected</button>}{form._id && <button className="btn outline" type="button" onClick={resetEmployeeForm}>Cancel</button>}</div></div><div className="form-grid"><label>Employee ID<input required value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} /></label><label>Full name<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label><label>Role<input value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} /></label><label>Phone<input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label><label>Joining date<input type="date" value={form.joiningDate} onChange={(e) => setForm({ ...form, joiningDate: e.target.value })} /></label><label>Monthly salary<input required type="number" min="0" value={form.monthlySalary} onChange={(e) => setForm({ ...form, monthlySalary: e.target.value })} /></label><label>Fuel allowance<input type="number" min="0" value={form.fuelAllowance} onChange={(e) => setForm({ ...form, fuelAllowance: e.target.value })} /></label><label>Home rent allowance<input type="number" min="0" value={form.homeRentAllowance} onChange={(e) => setForm({ ...form, homeRentAllowance: e.target.value })} /></label><label>Incentive<input type="number" min="0" value={form.incentive} onChange={(e) => setForm({ ...form, incentive: e.target.value })} /></label><label>Other allowance<input type="number" min="0" value={form.otherAllowance} onChange={(e) => setForm({ ...form, otherAllowance: e.target.value })} /></label><label>Address<textarea value={form.personalDetails.address} onChange={(e) => setForm({ ...form, personalDetails: { ...form.personalDetails, address: e.target.value } })} /></label><label>Bank name<input value={form.personalDetails.bankName} onChange={(e) => setForm({ ...form, personalDetails: { ...form.personalDetails, bankName: e.target.value } })} /></label><label>Account number<input value={form.personalDetails.accountNumber} onChange={(e) => setForm({ ...form, personalDetails: { ...form.personalDetails, accountNumber: e.target.value } })} /></label><label>IFSC<input value={form.personalDetails.ifsc} onChange={(e) => setForm({ ...form, personalDetails: { ...form.personalDetails, ifsc: e.target.value } })} /></label><label>PAN<input value={form.personalDetails.pan} onChange={(e) => setForm({ ...form, personalDetails: { ...form.personalDetails, pan: e.target.value } })} /></label><label>Aadhaar<input value={form.personalDetails.aadhaar} onChange={(e) => setForm({ ...form, personalDetails: { ...form.personalDetails, aadhaar: e.target.value } })} /></label><label>Emergency contact<input value={form.personalDetails.emergencyContact} onChange={(e) => setForm({ ...form, personalDetails: { ...form.personalDetails, emergencyContact: e.target.value } })} /></label></div><div className="inline-actions"><button className="btn primary" type="submit">{form._id ? 'Save employee' : 'Add employee'}</button>{form._id && <button className="btn secondary" type="button" onClick={() => deleteEmployee(form._id)}>Delete employee</button>}</div></form>
    </div>
    {selectedEmployee && <section className="panel attendance-panel"><div className="panel-header"><div><p className="eyebrow">Daily time clock</p><h4>Attendance for {selectedEmployee.name}</h4></div><label className="month-picker">Payroll month<input type="month" value={month} onChange={(e) => setMonth(e.target.value)} /></label></div><p className="muted">Check-in is expected by 9:30 AM. Checkout from 7:30 PM is a full day; earlier checkout is half-day.</p><form className="attendance-form" onSubmit={saveAttendance}><label>Date<input type="date" value={attendanceDate} onChange={(e) => { setAttendanceDate(e.target.value); const record = attendance.records.find((item) => item.date === e.target.value); setAttendanceForm({ checkIn: record?.checkIn || '', checkOut: record?.checkOut || '', note: record?.note || '' }); }} /></label><label>Check in<input type="time" value={attendanceForm.checkIn} onChange={(e) => setAttendanceForm({ ...attendanceForm, checkIn: e.target.value })} /></label><label>Check out<input type="time" value={attendanceForm.checkOut} onChange={(e) => setAttendanceForm({ ...attendanceForm, checkOut: e.target.value })} /></label><label>Note<input value={attendanceForm.note} onChange={(e) => setAttendanceForm({ ...attendanceForm, note: e.target.value })} placeholder="Optional note" /></label><button className="btn primary" type="submit">Save day</button></form>{attendanceForDate && <p className={`attendance-status ${attendanceForDate.status}`}>{attendanceForDate.status} for {attendanceForDate.date}</p>}</section>}
    {payslip && <section className="panel payslip-panel"><div className="panel-header"><div className="payslip-brand"><div className="payslip-brand-mark">{(JSON.parse(localStorage.getItem('user') || '{}')?.shopName || 'SG').slice(0, 2).toUpperCase()}</div><div><p className="eyebrow">Monthly salary slip</p><h4>{payslip.employee.name} • {payslip.month}</h4><p className="muted">{payslip.employee.employeeId} • {payslip.employee.role}</p></div></div><div className="inline-actions"><button className="btn secondary" type="button" onClick={downloadPayslipPdf}>Download PDF</button><button className="btn secondary" type="button" onClick={printPayslip}>Print</button></div></div><div className="payslip-brand-strip"><div className="payslip-shop-info"><strong>{JSON.parse(localStorage.getItem('user') || '{}')?.shopName || 'SGSE Billing'}</strong><span>{JSON.parse(localStorage.getItem('user') || '{}')?.shopAddress || 'Solar vendor operations'}</span></div><div className="payslip-chip">Net payable ₹{Math.round(payslip.netPay).toLocaleString()}</div></div><div className="payroll-metrics"><div><span>Present</span><strong>{payslip.present}</strong></div><div><span>Half-days</span><strong>{payslip.halfday}</strong></div><div><span>Absent</span><strong>{payslip.absent}</strong></div><div className="payable"><span>Net payable</span><strong>₹{Math.round(payslip.netPay).toLocaleString()}</strong></div></div><div className="payslip-lines"><div><span>Earned salary</span><strong>₹{Math.round(payslip.earnedSalary).toLocaleString()}</strong></div><div><span>Allowances</span><strong>₹{Math.round(payslip.allowances).toLocaleString()}</strong></div><div><span>Bonus / incentive</span><strong>₹{Math.round((payslip.bonus || 0) + (payslip.incentive || 0)).toLocaleString()}</strong></div><div><span>Advance / deduction</span><strong>- ₹{Math.round((payslip.advance || 0) + (payslip.deduction || 0)).toLocaleString()}</strong></div><div><span>Notes</span><strong>{payslip.adjustmentNote || 'No manual adjustment recorded'}</strong></div></div><form className="form-grid" onSubmit={saveSalaryAdjustment}><h4>Manual adjustment</h4><input type="number" min="0" placeholder="Advance" value={adjustmentForm.advance} onChange={(e) => setAdjustmentForm({ ...adjustmentForm, advance: e.target.value })} /><input type="number" min="0" placeholder="Bonus" value={adjustmentForm.bonus} onChange={(e) => setAdjustmentForm({ ...adjustmentForm, bonus: e.target.value })} /><input type="number" min="0" placeholder="Incentive" value={adjustmentForm.incentive} onChange={(e) => setAdjustmentForm({ ...adjustmentForm, incentive: e.target.value })} /><input type="number" min="0" placeholder="Deduction" value={adjustmentForm.deduction} onChange={(e) => setAdjustmentForm({ ...adjustmentForm, deduction: e.target.value })} /><input placeholder="Adjustment note" value={adjustmentForm.note} onChange={(e) => setAdjustmentForm({ ...adjustmentForm, note: e.target.value })} /><button className="btn primary" type="submit">Apply adjustment</button></form></section>}
  </div>;
}

export default App;
