import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  LogIn,
  ChevronDown,
  ChevronRight,
  Menu,
  X,
  Truck,
  Package,
  MapPin,
  Globe,
  Banknote,
  ShieldCheck,
  Clock,
  Phone,
  Mail,
  Building2,
  Bike,
  Store,
  Calculator,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  ArrowRight,
  Sparkles,
  FileText,
  RefreshCw,
  Check,
  HelpCircle,
} from 'lucide-react';
import { d1Api } from '../../utils/d1Api';
import { VendorFormModal } from '../../components/company/VendorFormModal';
import rtcLogo from '../../assets/logo-transparent.png';
import './PublicHomePage.css';

const DEFAULT_SITE_CONFIG = {
  brand_name: 'R.T.C. Courier Pvt. Ltd.',
  brand_tagline: 'Fast, Reliable & Nationwide Courier & Cargo Network',
  logo_url: null,
  primary_color: '#DC2626',
  secondary_color: '#B91C1C',
  accent_color: '#991B1B',
  surface_bg_color: '#FFFBFB',
  hero_title: 'Fast, Reliable Courier & E-Commerce Logistics Across Nepal',
  hero_subtitle:
    'Door-to-door express delivery across all 77 districts, automated Cash-on-Delivery (COD) settlement, and international air cargo — tracked live from booking to doorstep.',
  show_tracking_menu: true,
  show_login_menu: true,
  show_service_highlights: true,
  support_phone: '071-540123 / 9857036839',
  support_email: 'support@rtccourier.com.np',
  office_address: 'Butwal-6, Palpa Road, Rupandehi, Nepal',
  announcement_banner: '',
};

const PORTAL_ROLES = [
  { key: 'vendor', label: 'Vendor Portal', sub: 'Merchants & online stores', Icon: Store },
  { key: 'branch', label: 'Branch Portal', sub: 'Hub & local branch teams', Icon: Building2 },
  { key: 'rider', label: 'Rider Portal', sub: 'Pickup & delivery couriers', Icon: Bike },
  { key: 'admin', label: 'Admin Portal', sub: 'Head office control tower', Icon: ShieldCheck },
];

const SERVICES = [
  {
    title: 'E-Commerce & Door-to-Door Delivery',
    desc: 'Scheduled doorstep pickups, automated waybill printing, OTP/signature proof of delivery, and live SMS tracking links for online stores.',
    Icon: Truck,
  },
  {
    title: 'Cash on Delivery (COD) Settlement',
    desc: 'Reliable nationwide COD collection with real-time Vendor Wallet ledgers, transparent deductions, and fast bank/eSewa payouts.',
    Icon: Banknote,
  },
  {
    title: '77-District Nationwide Cargo',
    desc: 'Structured 4-tier hub network (Province Hub → District Hub → Municipality → Ward Branch) connecting major cities and rural local levels.',
    Icon: MapPin,
  },
  {
    title: 'International Air Courier & Export',
    desc: 'Express Air, Standard Air, and Cargo shipping from Nepal to UAE, Qatar, UK, USA, Australia, India, and 16+ global destinations.',
    Icon: Globe,
  },
  {
    title: 'Corporate & Banking Document Mail',
    desc: 'Tamper-evident express document satchels, bulk commercial dispatches, and priority inter-branch handovers for enterprises and banks.',
    Icon: FileText,
  },
  {
    title: 'Reverse Pickup & Exchange Orders',
    desc: 'Seamless customer return-to-vendor (RTV) handling and 1-for-1 parcel exchanges with full audit history and live milestone visibility.',
    Icon: RefreshCw,
  },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Book Order or Request Pickup',
    desc: 'Create single or bulk orders from the Vendor Portal or drop off at your nearest R.T.C. branch in seconds.',
  },
  {
    step: '02',
    title: 'Rider Pickup & Origin Hub Scan',
    desc: 'Our rider collects your parcel, prints a scannable barcode waybill, and logs live arrival at the origin hub.',
  },
  {
    step: '03',
    title: 'Express Linehaul Transit',
    desc: 'Parcels move swiftly through our province and district hub network with live tracking updates at every checkpoint.',
  },
  {
    step: '04',
    title: 'Doorstep Delivery & COD Payout',
    desc: 'Recipient receives the parcel with digital proof of delivery, and COD funds credit straight to your vendor ledger.',
  },
];

const FAQS = [
  {
    q: 'How do I track my R.T.C. Courier shipment?',
    a: 'Enter your domestic Order ID (e.g., RTC-20261213-39) or International AWB (e.g., RTC-INTL-2026-00001) in the Order ID Tracking box at the top of this page to view real-time hub scans and delivery milestones.',
  },
  {
    q: 'Which areas in Nepal does R.T.C. Courier cover?',
    a: 'R.T.C. Courier operates across all 77 districts of Nepal through our 4-tier network of Province Hubs, District Hubs, Municipality Branches, and Ward Branches — covering both urban centers and remote municipalities.',
  },
  {
    q: 'How does Cash on Delivery (COD) settlement work for online sellers?',
    a: 'Once a COD order is delivered, the collected amount is immediately reflected in your Vendor Wallet Ledger. You can request COD payouts anytime directly from your Vendor Portal.',
  },
  {
    q: 'Do you offer international parcel and cargo shipping from Nepal?',
    a: 'Yes! We offer Express Air, Standard Air, and International Cargo to India, UAE, Qatar, UK, USA, Australia, Japan, Europe, and more — with live volumetric vs. actual weight calculation and customs tracking.',
  },
  {
    q: 'How can my business register as an R.T.C. Courier Vendor?',
    a: 'Click "Become a Vendor" on this website, fill in your store and bank details, and select your nearest branch. Once verified, you can book orders, import bulk CSVs, request pickups, and track COD settlements.',
  },
  {
    q: 'Can customers exchange or return parcels?',
    a: 'Yes. Both Return-to-Vendor (RTV) and 1-for-1 Exchange Orders are natively supported with live tracking and automated settlement adjustments.',
  },
];

function getProgressStage(status) {
  const s = String(status || 'pending').toLowerCase();
  if (s === 'delivered') return 5;
  if (s.includes('out') || s === 'failed') return 4;
  if (s.includes('transit') || s.includes('dispatch') || s.includes('arrived') || s.includes('customs')) return 3;
  if (s.includes('picked') || s.includes('receive') || s.includes('assign')) return 2;
  return 1;
}

function fmtPublicDate(val) {
  if (!val) return '';
  try {
    const str = String(val).trim();
    const d = new Date(str.includes('T') ? str : str.replace(' ', 'T') + 'Z');
    if (isNaN(d.getTime())) return str;
    return d.toLocaleString('en-US', {
      timeZone: 'Asia/Kathmandu',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(val);
  }
}

export function PublicHomePage() {
  const navigate = useNavigate();
  const [lang, setLang] = useState('en');
  const [siteConfig, setSiteConfig] = useState(DEFAULT_SITE_CONFIG);
  const [loginDropOpen, setLoginDropOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [regSuccess, setRegSuccess] = useState(false);
  const [openFaqIdx, setOpenFaqIdx] = useState(0);

  const loginDropRef = useRef(null);
  const trackInputRef = useRef(null);

  // Order Tracking State
  const [trackQuery, setTrackQuery] = useState('');
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackedOrder, setTrackedOrder] = useState(null);
  const [trackError, setTrackError] = useState('');

  // Public Rates & Calculator State
  const [rateData, setRateData] = useState(null);
  const [calcTab, setCalcTab] = useState('domestic'); // 'domestic' | 'international'
  const [domDistrict, setDomDistrict] = useState('Kathmandu');
  const [domWeight, setDomWeight] = useState('1');
  const [domService, setDomService] = useState('Standard');
  const [domCod, setDomCod] = useState('0');

  const [intlCountry, setIntlCountry] = useState('AE');
  const [intlTier, setIntlTier] = useState('EXPRESS_AIR');
  const [intlWeight, setIntlWeight] = useState('1');
  const [intlDims, setIntlDims] = useState({ l: '', w: '', h: '' });
  const [intlQuote, setIntlQuote] = useState(null);
  const [intlQuoteLoading, setIntlQuoteLoading] = useState(false);

  // Branch Directory State
  const [branchSearch, setBranchSearch] = useState('');
  const [branchProvince, setBranchProvince] = useState('all');
  const [branchList, setBranchList] = useState([]);
  const [branchStats, setBranchStats] = useState({ total_branches: 790, total_districts: 77, provinces: [] });
  const [loadingBranches, setLoadingBranches] = useState(false);

  // Close login dropdown on outside click
  useEffect(() => {
    const onDown = (e) => {
      if (loginDropRef.current && !loginDropRef.current.contains(e.target)) {
        setLoginDropOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  // Load Public Site Config + Public Shipping Rates in parallel on mount
  useEffect(() => {
    Promise.all([
      d1Api.getPublicSiteConfig().catch(() => null),
      d1Api.getPublicRates(1).catch(() => null),
    ]).then(([cfgRes, ratesRes]) => {
      if (cfgRes?.success && cfgRes.settings) {
        setSiteConfig((prev) => ({ ...prev, ...cfgRes.settings }));
      }
      if (ratesRes?.success) {
        setRateData(ratesRes);
        if (ratesRes.domestic?.services?.[0]?.name) {
          setDomService(ratesRes.domestic.services[0].name);
        }
        if (ratesRes.international_countries?.[0]?.country_code) {
          setIntlCountry(ratesRes.international_countries[0].country_code);
        }
      }
    });
  }, []);

  // Auto-track if URL contains ?track= or ?order=
  useEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const q = sp.get('track') || sp.get('order') || sp.get('order_id');
      if (q) {
        setTrackQuery(q);
        handleTrackSubmit(null, q);
      }
    } catch {}
  }, []);

  // Debounced live branch directory fetch
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoadingBranches(true);
      const res = await d1Api.getPublicBranches({
        companyId: 1,
        q: branchSearch,
        province: branchProvince,
        limit: 18,
      });
      if (!cancelled && res?.success) {
        setBranchList(res.branches || []);
        setBranchStats((prev) => ({
          total_branches: res.total_branches || prev.total_branches,
          total_districts: res.total_districts || prev.total_districts,
          provinces: res.provinces?.length ? res.provinces : prev.provinces,
        }));
      }
      if (!cancelled) setLoadingBranches(false);
    }, 220);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [branchSearch, branchProvince]);

  const handleTrackSubmit = async (e, overrideQuery) => {
    if (e) e.preventDefault();
    const q = String(overrideQuery !== undefined ? overrideQuery : trackQuery).trim();
    if (!q) {
      trackInputRef.current?.focus();
      return;
    }
    setTrackingLoading(true);
    setTrackError('');
    setTrackedOrder(null);
    const res = await d1Api.trackPublicOrder(q);
    if (res?.found && res.order) {
      setTrackedOrder(res.order);
    } else {
      setTrackError(res?.error || `No shipment found for "${q}".`);
    }
    setTrackingLoading(false);
  };

  // All districts derived from live D1 shipping zones for Domestic Rate Calculator
  const allDistricts = useMemo(() => {
    const zones = rateData?.domestic?.zones || [];
    const list = [];
    for (const z of zones) {
      for (const d of z.districts || []) {
        list.push({ district: d, zone: z });
      }
    }
    if (list.length === 0) {
      return [
        { district: 'Rupandehi', zone: { zone_code: 'A', name: 'Local & Nearby Terai', base_rate: 120, extra_per_kg: 60 } },
        { district: 'Kathmandu', zone: { zone_code: 'B', name: 'Major Inter-City Hubs', base_rate: 180, extra_per_kg: 90 } },
        { district: 'Pokhara (Kaski)', zone: { zone_code: 'B', name: 'Major Inter-City Hubs', base_rate: 180, extra_per_kg: 90 } },
        { district: 'Chitwan', zone: { zone_code: 'B', name: 'Major Inter-City Hubs', base_rate: 180, extra_per_kg: 90 } },
        { district: 'Morang', zone: { zone_code: 'C', name: 'Other Terai & Inner Terai', base_rate: 215, extra_per_kg: 70 } },
        { district: 'Gulmi', zone: { zone_code: 'D', name: 'Hill Districts', base_rate: 300, extra_per_kg: 80 } },
      ];
    }
    return list.sort((a, b) => a.district.localeCompare(b.district));
  }, [rateData]);

  // Live Domestic Rate Computation
  const domesticEstimate = useMemo(() => {
    const dom = rateData?.domestic;
    const match = allDistricts.find((d) => d.district.toLowerCase() === domDistrict.toLowerCase()) || allDistricts[0];
    const zone = match?.zone || { zone_code: 'B', name: 'Major Inter-City Hubs', base_rate: 180, extra_per_kg: 90 };
    const firstKg = Number(dom?.first_weight_kg || 2);
    const wt = Math.max(0.1, Number(domWeight) || 1);
    const extraKg = wt > firstKg ? Math.ceil(wt - firstKg) : 0;
    const baseCharge = Number(zone.base_rate || 180);
    const weightCharge = extraKg * Number(zone.extra_per_kg || 70);

    const svcObj = (dom?.services || []).find((s) => s.name === domService);
    const surchargePct = Number(svcObj?.surcharge_percent || (/express/i.test(domService) ? 30 : 0));
    const serviceSurcharge = Math.round(((baseCharge + weightCharge) * surchargePct) / 100);

    const codVal = Math.max(0, Number(domCod) || 0);
    const codFee =
      dom?.cod_enabled && codVal > 0
        ? Math.max(Number(dom.cod_minimum || 30), Math.round((codVal * Number(dom.cod_percent || 1.5)) / 100))
        : 0;

    const subtotal = baseCharge + weightCharge + serviceSurcharge + codFee;
    const tax = dom?.tax_enabled ? Math.round((subtotal * Number(dom.tax_percent || 13)) / 100) : 0;

    return {
      zoneCode: zone.zone_code,
      zoneName: zone.name,
      baseCharge,
      weightCharge,
      serviceSurcharge,
      codFee,
      tax,
      total: subtotal + tax,
    };
  }, [rateData, allDistricts, domDistrict, domWeight, domService, domCod]);

  const handleCalculateInternational = async () => {
    setIntlQuoteLoading(true);
    try {
      const res = await fetch('/api/intl/calculate-rate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          destination_country_code: intlCountry,
          service_tier: intlTier,
          actual_weight_kg: Math.max(0.1, Number(intlWeight) || 1),
          length_cm: intlDims.l ? Number(intlDims.l) : null,
          width_cm: intlDims.w ? Number(intlDims.w) : null,
          height_cm: intlDims.h ? Number(intlDims.h) : null,
        }),
      });
      const json = await res.json();
      if (json?.success) {
        setIntlQuote(json);
      } else {
        setIntlQuote({ error: json?.error || 'Unable to calculate international rate.' });
      }
    } catch {
      setIntlQuote({ error: 'Network error while calculating international quote.' });
    } finally {
      setIntlQuoteLoading(false);
    }
  };

  useEffect(() => {
    if (calcTab === 'international' && intlCountry) {
      handleCalculateInternational();
    }
  }, [calcTab, intlCountry, intlTier]);

  const scrollToSection = (id) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      if (id === 'track') {
        setTimeout(() => trackInputRef.current?.focus(), 250);
      }
    }
  };

  const brandVars = {
    '--brand-primary': siteConfig.primary_color || '#DC2626',
    '--brand-secondary': siteConfig.secondary_color || '#B91C1C',
    '--brand-accent': siteConfig.accent_color || '#991B1B',
    '--brand-surface': siteConfig.surface_bg_color || '#FFFBFB',
  };

  const resolvedLogo = siteConfig.logo_url || rtcLogo;
  const stageIdx = trackedOrder ? getProgressStage(trackedOrder.status) : 0;

  return (
    <div className="rtc-web" style={brandVars}>
      {/* Optional Admin Announcement Banner */}
      {siteConfig.announcement_banner && siteConfig.announcement_banner.trim() && (
        <div className="rtc-web-announcement">{siteConfig.announcement_banner}</div>
      )}

      {/* Top Utility Bar */}
      <div className="rtc-web-utility">
        <div className="rtc-web-container rtc-web-utility-inner">
          <div className="rtc-web-utility-left">
            {siteConfig.support_phone && (
              <span className="rtc-web-utility-item">
                <Phone size={12} /> {siteConfig.support_phone}
              </span>
            )}
            {siteConfig.support_email && (
              <a className="rtc-web-utility-item" href={`mailto:${siteConfig.support_email}`}>
                <Mail size={12} /> {siteConfig.support_email}
              </a>
            )}
            {siteConfig.office_address && (
              <span className="rtc-web-utility-item">
                <MapPin size={12} /> {siteConfig.office_address}
              </span>
            )}
          </div>
          <div className="rtc-web-utility-right">
            <span className="rtc-web-utility-item" style={{ color: '#ffffff', fontWeight: 700 }}>
              ● 77 Districts Active
            </span>
            <button
              type="button"
              className="rtc-web-lang-pill"
              onClick={() => setLang(lang === 'en' ? 'ne' : 'en')}
            >
              {lang === 'en' ? 'नेपाली' : 'EN'}
            </button>
          </div>
        </div>
      </div>

      {/* Sticky Brand Header Navbar */}
      <header className="rtc-web-nav">
        <div className="rtc-web-container rtc-web-nav-inner">
          <div className="rtc-web-logo" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            <img src={resolvedLogo} alt={siteConfig.brand_name} className="rtc-web-logo-img" />
            <div style={{ minWidth: 0 }}>
              <div className="rtc-web-logo-name">{siteConfig.brand_name}</div>
              <div className="rtc-web-logo-tag">{siteConfig.brand_tagline}</div>
            </div>
          </div>

          <nav className="rtc-web-nav-links" aria-label="Main navigation">
            {siteConfig.show_tracking_menu && (
              <button type="button" className="rtc-web-nav-link" onClick={() => scrollToSection('track')}>
                {lang === 'en' ? 'Order ID Tracking' : 'अर्डर ट्र्याकिङ'}
              </button>
            )}
            <button type="button" className="rtc-web-nav-link" onClick={() => scrollToSection('services')}>
              {lang === 'en' ? 'Services' : 'सेवाहरू'}
            </button>
            <button type="button" className="rtc-web-nav-link" onClick={() => scrollToSection('rates')}>
              {lang === 'en' ? 'Check Rate' : 'दर जाँच'}
            </button>
            <button type="button" className="rtc-web-nav-link" onClick={() => scrollToSection('branches')}>
              {lang === 'en' ? 'Branches' : 'शाखाहरू'}
            </button>
            <button type="button" className="rtc-web-nav-link" onClick={() => scrollToSection('how-it-works')}>
              {lang === 'en' ? 'How It Works' : 'कसरी काम गर्छ'}
            </button>
            <button type="button" className="rtc-web-nav-link" onClick={() => scrollToSection('faq')}>
              FAQ
            </button>
          </nav>

          <div className="rtc-web-nav-cta">
            <button
              type="button"
              className="rtc-web-btn rtc-web-btn-outline"
              onClick={() => setShowRegisterModal(true)}
            >
              <Store size={14} />
              <span>{lang === 'en' ? 'Become a Vendor' : 'बिक्रेता दर्ता'}</span>
            </button>

            {siteConfig.show_login_menu && (
              <button
                type="button"
                className="rtc-web-btn rtc-web-btn-primary"
                onClick={() => navigate('/login')}
              >
                <LogIn size={14} />
                <span>{lang === 'en' ? 'Login' : 'लगइन'}</span>
              </button>
            )}

            <button
              type="button"
              className="rtc-web-mobile-toggle"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle Menu"
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="rtc-web-mobile-drawer">
            {siteConfig.show_tracking_menu && (
              <button type="button" className="rtc-web-nav-link" style={{ textAlign: 'left' }} onClick={() => scrollToSection('track')}>
                Order ID Tracking
              </button>
            )}
            <button type="button" className="rtc-web-nav-link" style={{ textAlign: 'left' }} onClick={() => scrollToSection('services')}>
              Services
            </button>
            <button type="button" className="rtc-web-nav-link" style={{ textAlign: 'left' }} onClick={() => scrollToSection('rates')}>
              Shipping Rate Calculator
            </button>
            <button type="button" className="rtc-web-nav-link" style={{ textAlign: 'left' }} onClick={() => scrollToSection('branches')}>
              77-District Branch Network
            </button>
            <button type="button" className="rtc-web-nav-link" style={{ textAlign: 'left' }} onClick={() => scrollToSection('faq')}>
              FAQ
            </button>
            {siteConfig.show_login_menu && (
              <button
                type="button"
                className="rtc-web-btn rtc-web-btn-primary"
                style={{ marginTop: '8px', width: '100%' }}
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate('/login');
                }}
              >
                <LogIn size={14} />
                <span>{lang === 'en' ? 'Login' : 'लगइन'}</span>
              </button>
            )}
          </div>
        )}
      </header>

      {/* HERO SECTION + EMBEDDED LIVE ORDER TRACKING */}
      <section className="rtc-web-hero" id="track">
        <div className="rtc-web-container rtc-web-hero-grid">
          <div>
            <div className="rtc-web-hero-pill">
              <span className="rtc-web-pulse-dot" />
              <span>NEPAL'S TECH-ENABLED COURIER, CARGO & COD NETWORK</span>
            </div>
            <h1 className="rtc-web-hero-h1">{siteConfig.hero_title}</h1>
            <p className="rtc-web-hero-p">{siteConfig.hero_subtitle}</p>

            <div className="rtc-web-hero-ctas">
              <button
                type="button"
                className="rtc-web-btn rtc-web-hero-btn-white"
                style={{ padding: '12px 22px', fontSize: '14px' }}
                onClick={() => setShowRegisterModal(true)}
              >
                <Store size={16} />
                <span>Start Shipping as Vendor</span>
                <ArrowRight size={15} />
              </button>
              <button
                type="button"
                className="rtc-web-btn rtc-web-hero-btn-ghost"
                style={{ padding: '12px 20px', fontSize: '14px' }}
                onClick={() => scrollToSection('rates')}
              >
                <Calculator size={16} />
                <span>Calculate Shipping Rate</span>
              </button>
            </div>

            <div className="rtc-web-hero-trust">
              <div className="rtc-web-hero-trust-box">
                <div className="rtc-web-hero-trust-val">{branchStats.total_districts}</div>
                <div className="rtc-web-hero-trust-lbl">Districts Covered</div>
              </div>
              <div className="rtc-web-hero-trust-box">
                <div className="rtc-web-hero-trust-val">{branchStats.total_branches}+</div>
                <div className="rtc-web-hero-trust-lbl">Active Branches</div>
              </div>
              <div className="rtc-web-hero-trust-box">
                <div className="rtc-web-hero-trust-val">16+</div>
                <div className="rtc-web-hero-trust-lbl">Intl. Countries</div>
              </div>
            </div>
          </div>

          {/* Right: Live Order ID Tracking Widget */}
          {siteConfig.show_tracking_menu && (
            <div className="rtc-web-tracker-card">
              <div className="rtc-web-tracker-head">
                <h2 className="rtc-web-tracker-title">
                  <Package size={20} color={siteConfig.secondary_color} />
                  <span>{lang === 'en' ? 'Order ID Tracking' : 'अर्डर ट्र्याकिङ'}</span>
                </h2>
                <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--brand-primary)', background: 'var(--brand-soft)', border: '1px solid var(--brand-border)', padding: '3px 9px', borderRadius: '999px' }}>
                  ● Live D1 Sync
                </span>
              </div>

              <p style={{ margin: '0 0 14px', fontSize: '13px', color: '#64748b' }}>
                Track any Domestic Order ID (<code>RTC-...</code>) or International AWB (<code>RTC-INTL-...</code>) in real time.
              </p>

              <form className="rtc-web-tracker-form" onSubmit={handleTrackSubmit}>
                <div className="rtc-web-tracker-input-wrap">
                  <Search
                    size={16}
                    style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }}
                  />
                  <input
                    ref={trackInputRef}
                    type="text"
                    className="rtc-web-tracker-input"
                    value={trackQuery}
                    onChange={(e) => setTrackQuery(e.target.value)}
                    placeholder="e.g. RTC-20261213-39 or RTC-INTL-..."
                  />
                  {trackQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setTrackQuery('');
                        setTrackedOrder(null);
                        setTrackError('');
                      }}
                      style={{
                        position: 'absolute',
                        right: '10px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        border: 'none',
                        background: 'none',
                        cursor: 'pointer',
                        color: '#94a3b8',
                      }}
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>
                <button type="submit" className="rtc-web-tracker-submit" disabled={trackingLoading}>
                  {trackingLoading ? <RotateCcw size={16} className="animate-spin" /> : <Search size={16} />}
                  <span>Track</span>
                </button>
              </form>

              {trackError && (
                <div
                  style={{
                    marginTop: '14px',
                    padding: '11px 14px',
                    borderRadius: '10px',
                    background: '#fef2f2',
                    border: '1px solid #fecaca',
                    color: '#991b1b',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <AlertCircle size={16} />
                  <span>{trackError}</span>
                </div>
              )}

              {!trackedOrder && !trackError && !trackingLoading && (
                <div style={{ marginTop: '16px', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                  {[
                    { Icon: Clock, label: 'Instant Hub Scans' },
                    { Icon: ShieldCheck, label: 'Privacy Protected' },
                    { Icon: Globe, label: 'Domestic & Intl.' },
                  ].map(({ Icon, label }) => (
                    <div
                      key={label}
                      style={{
                        background: 'var(--brand-soft)',
                        border: '1px solid var(--brand-border)',
                        borderRadius: '10px',
                        padding: '10px 8px',
                        textAlign: 'center',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        color: '#27272a',
                      }}
                    >
                      <Icon size={16} color={siteConfig.primary_color} style={{ margin: '0 auto 4px', display: 'block' }} />
                      {label}
                    </div>
                  ))}
                </div>
              )}

              {trackedOrder && (
                <div className="rtc-web-track-result">
                  <div className="rtc-web-track-res-top">
                    <div>
                      <div style={{ fontSize: '11px', opacity: 0.85, fontWeight: 600 }}>
                        {trackedOrder.shipment_mode === 'INTERNATIONAL' ? 'INTERNATIONAL AWB' : 'ORDER TRACKING ID'}
                      </div>
                      <div style={{ fontSize: '16px', fontWeight: 900, fontFamily: 'monospace' }}>
                        {trackedOrder.tracking_number}
                      </div>
                    </div>
                    <span
                      style={{
                        background: '#ffffff',
                        color: siteConfig.primary_color,
                        padding: '4px 10px',
                        borderRadius: '999px',
                        fontSize: '11.5px',
                        fontWeight: 800,
                      }}
                    >
                      {trackedOrder.status_label}
                    </span>
                  </div>

                  {/* Route Strip */}
                  <div
                    style={{
                      padding: '10px 14px',
                      background: '#ffffff',
                      borderBottom: '1px solid #e2e8f0',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      fontSize: '12px',
                      fontWeight: 700,
                      color: '#334155',
                    }}
                  >
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {trackedOrder.origin_label}
                    </span>
                    <ChevronRight size={15} color={siteConfig.secondary_color} style={{ flexShrink: 0 }} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'right' }}>
                      {trackedOrder.destination_label}
                    </span>
                  </div>

                  {/* 5-Stage Progress Stepper */}
                  <div className="rtc-web-track-stepper">
                    {['Booked', 'Picked Up', 'In Transit', 'Out for Delivery', 'Delivered'].map((label, idx) => {
                      const num = idx + 1;
                      const isDone = stageIdx > num || (num === 5 && stageIdx === 5);
                      const isActive = stageIdx === num && num < 5;
                      return (
                        <div key={label} className={`rtc-web-track-step ${isDone ? 'done' : ''} ${isActive ? 'active' : ''}`}>
                          <div className="rtc-web-track-step-circle">
                            {isDone ? <Check size={13} strokeWidth={3} /> : num}
                          </div>
                          <div>{label}</div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Recipient & Sender Summary (Privacy-Masked) */}
                  {(trackedOrder.receiver_name || trackedOrder.sender_name_masked) && (
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                        gap: '10px',
                        padding: '10px 14px',
                        background: '#ffffff',
                        borderBottom: '1px solid var(--brand-border)',
                        fontSize: '12px',
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '10.5px', fontWeight: 800, textTransform: 'uppercase', color: 'var(--brand-primary)', letterSpacing: '0.4px' }}>
                          Recipient
                        </div>
                        <div style={{ fontWeight: 800, color: '#18181b', marginTop: '2px' }}>
                          {trackedOrder.receiver_name || '—'}
                        </div>
                        {trackedOrder.receiver_phone_masked && (
                          <div style={{ fontSize: '11.5px', fontWeight: 600, color: '#52525b' }}>
                            {trackedOrder.receiver_phone_masked}
                          </div>
                        )}
                      </div>
                      <div>
                        <div style={{ fontSize: '10.5px', fontWeight: 800, textTransform: 'uppercase', color: 'var(--brand-primary)', letterSpacing: '0.4px' }}>
                          Sender
                        </div>
                        <div style={{ fontWeight: 800, color: '#18181b', marginTop: '2px' }}>
                          {trackedOrder.sender_name_masked || 'RTC Registered Merchant'}
                        </div>
                        <div style={{ fontSize: '11.5px', color: '#52525b' }}>
                          {trackedOrder.origin_label || 'Origin Hub'}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Chronological Events (Latest on Top) */}
                  <div className="rtc-web-track-timeline">
                    {[...(trackedOrder.events || [])].reverse().map((ev, i) => (
                      <div key={i} className="rtc-web-track-ev">
                        <span className="rtc-web-track-ev-dot" />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                            <strong style={{ color: '#0f172a' }}>{ev.status_label}</strong>
                            <span style={{ color: '#64748b', fontSize: '11px' }}>{fmtPublicDate(ev.event_time)}</span>
                          </div>
                          <div style={{ color: '#475569', fontSize: '11.5px', marginTop: '2px' }}>
                            {ev.location_label}
                            {ev.remarks ? ` · ${ev.remarks}` : ''}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* NATIONWIDE METRICS BAR */}
      {siteConfig.show_service_highlights && (
        <div className="rtc-web-metrics-bar">
          <div className="rtc-web-container">
            <div className="rtc-web-metrics-grid">
              {[
                { Icon: MapPin, val: `${branchStats.total_districts} Districts`, lbl: 'Nationwide 4-Tier Coverage' },
                { Icon: Building2, val: `${branchStats.total_branches}+ Hubs`, lbl: 'Province, District & Local Branches' },
                { Icon: Banknote, val: 'Fast COD', lbl: 'Transparent Automated Settlements' },
                { Icon: Globe, val: '16+ Countries', lbl: 'International Air Courier & Cargo' },
              ].map(({ Icon, val, lbl }) => (
                <div key={lbl} className="rtc-web-metric-item">
                  <div className="rtc-web-metric-icon">
                    <Icon size={21} />
                  </div>
                  <div>
                    <div className="rtc-web-metric-val">{val}</div>
                    <div className="rtc-web-metric-lbl">{lbl}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SERVICES SECTION */}
      {siteConfig.show_service_highlights && (
        <section className="rtc-web-section" id="services">
          <div className="rtc-web-container">
            <div className="rtc-web-sec-head">
              <div className="rtc-web-sec-eyebrow">
                <Sparkles size={13} /> Full-Stack Logistics Solutions
              </div>
              <h2 className="rtc-web-sec-h2">Built for E-Commerce, Enterprises & Individuals</h2>
              <p className="rtc-web-sec-sub">
                From same-day valley deliveries to remote hill municipalities and international air freight — one unified courier network.
              </p>
            </div>

            <div className="rtc-web-services-grid">
              {SERVICES.map(({ title, desc, Icon }) => (
                <div key={title} className="rtc-web-service-card">
                  <div className="rtc-web-service-ico">
                    <Icon size={23} />
                  </div>
                  <h3 className="rtc-web-service-title">{title}</h3>
                  <p className="rtc-web-service-desc">{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* INTERACTIVE SHIPPING RATE CALCULATOR (DOMESTIC + INTERNATIONAL) */}
      <section className="rtc-web-section alt" id="rates">
        <div className="rtc-web-container">
          <div className="rtc-web-sec-head">
            <div className="rtc-web-sec-eyebrow">
              <Calculator size={13} /> Transparent Pricing
            </div>
            <h2 className="rtc-web-sec-h2">Instant Shipping Rate Calculator</h2>
            <p className="rtc-web-sec-sub">
              Estimate domestic Nepal delivery charges across our 5 shipping zones or calculate international air courier tariffs live.
            </p>
          </div>

          <div className="rtc-web-calc-shell">
            <div className="rtc-web-calc-form-col">
              <div className="rtc-web-calc-tabs">
                <button
                  type="button"
                  className={`rtc-web-calc-tab ${calcTab === 'domestic' ? 'active' : ''}`}
                  onClick={() => setCalcTab('domestic')}
                >
                  <Truck size={14} /> Domestic (Nepal)
                </button>
                <button
                  type="button"
                  className={`rtc-web-calc-tab ${calcTab === 'international' ? 'active' : ''}`}
                  onClick={() => setCalcTab('international')}
                >
                  <Globe size={14} /> International Air
                </button>
              </div>

              {calcTab === 'domestic' ? (
                <div className="rtc-web-field-grid">
                  <div className="rtc-web-field">
                    <label>Destination District</label>
                    <select value={domDistrict} onChange={(e) => setDomDistrict(e.target.value)}>
                      {allDistricts.map((item) => (
                        <option key={item.district} value={item.district}>
                          {item.district} (Zone {item.zone.zone_code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="rtc-web-field">
                    <label>Service Type</label>
                    <select value={domService} onChange={(e) => setDomService(e.target.value)}>
                      {(rateData?.domestic?.services || [{ name: 'Standard' }, { name: 'Express' }]).map((s) => (
                        <option key={s.name} value={s.name}>
                          {s.name}
                          {s.surcharge_percent ? ` (+${s.surcharge_percent}%)` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="rtc-web-field">
                    <label>Parcel Weight (kg)</label>
                    <input
                      type="number"
                      min="0.1"
                      step="0.5"
                      value={domWeight}
                      onChange={(e) => setDomWeight(e.target.value)}
                    />
                  </div>

                  <div className="rtc-web-field">
                    <label>COD Amount (NPR, Optional)</label>
                    <input
                      type="number"
                      min="0"
                      step="100"
                      value={domCod}
                      onChange={(e) => setDomCod(e.target.value)}
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <div className="rtc-web-field-grid">
                    <div className="rtc-web-field">
                      <label>Destination Country</label>
                      <select value={intlCountry} onChange={(e) => setIntlCountry(e.target.value)}>
                        {(rateData?.international_countries?.length
                          ? rateData.international_countries
                          : [
                              { country_code: 'AE', country_name: 'United Arab Emirates (UAE)' },
                              { country_code: 'IN', country_name: 'India' },
                              { country_code: 'GB', country_name: 'United Kingdom' },
                              { country_code: 'US', country_name: 'United States' },
                              { country_code: 'AU', country_name: 'Australia' },
                            ]
                        ).map((c) => (
                          <option key={c.country_code} value={c.country_code}>
                            {c.country_name} ({c.country_code})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="rtc-web-field">
                      <label>Service Tier</label>
                      <select value={intlTier} onChange={(e) => setIntlTier(e.target.value)}>
                        <option value="EXPRESS_AIR">Express Air</option>
                        <option value="STANDARD_AIR">Standard Air</option>
                        <option value="CARGO">Air Cargo</option>
                      </select>
                    </div>

                    <div className="rtc-web-field">
                      <label>Actual Weight (kg)</label>
                      <input
                        type="number"
                        min="0.1"
                        step="0.5"
                        value={intlWeight}
                        onChange={(e) => setIntlWeight(e.target.value)}
                      />
                    </div>

                    <div className="rtc-web-field">
                      <label>Dimensions L × W × H (cm, Optional)</label>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '6px' }}>
                        <input
                          type="number"
                          placeholder="L"
                          value={intlDims.l}
                          onChange={(e) => setIntlDims((d) => ({ ...d, l: e.target.value }))}
                        />
                        <input
                          type="number"
                          placeholder="W"
                          value={intlDims.w}
                          onChange={(e) => setIntlDims((d) => ({ ...d, w: e.target.value }))}
                        />
                        <input
                          type="number"
                          placeholder="H"
                          value={intlDims.h}
                          onChange={(e) => setIntlDims((d) => ({ ...d, h: e.target.value }))}
                        />
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="rtc-web-btn rtc-web-btn-navy"
                    style={{ marginTop: '14px' }}
                    onClick={handleCalculateInternational}
                    disabled={intlQuoteLoading}
                  >
                    {intlQuoteLoading ? <RotateCcw size={14} className="animate-spin" /> : <Calculator size={14} />}
                    <span>Calculate International Rate</span>
                  </button>
                </div>
              )}
            </div>

            {/* Right Column: Live Quote Summary */}
            <div className="rtc-web-calc-result-col">
              {calcTab === 'domestic' ? (
                <>
                  <div>
                    <div style={{ fontSize: '12px', fontWeight: 700, opacity: 0.85, textTransform: 'uppercase', letterSpacing: '0.6px' }}>
                      Estimated Domestic Tariff
                    </div>
                    <div style={{ fontSize: '36px', fontWeight: 900, marginTop: '6px' }}>
                      NPR {domesticEstimate.total.toLocaleString('en-IN')}
                    </div>
                    <div style={{ fontSize: '12.5px', opacity: 0.9, marginTop: '4px' }}>
                      Zone {domesticEstimate.zoneCode} · {domesticEstimate.zoneName}
                    </div>
                  </div>

                  <div style={{ background: 'rgba(255,255,255,0.12)', borderRadius: '12px', padding: '14px', fontSize: '12.5px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Base Rate (up to {rateData?.domestic?.first_weight_kg || 2} kg)</span>
                      <strong>NPR {domesticEstimate.baseCharge}</strong>
                    </div>
                    {domesticEstimate.weightCharge > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>Extra Weight Charge</span>
                        <strong>NPR {domesticEstimate.weightCharge}</strong>
                      </div>
                    )}
                    {domesticEstimate.serviceSurcharge > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>{domService} Surcharge</span>
                        <strong>NPR {domesticEstimate.serviceSurcharge}</strong>
                      </div>
                    )}
                    {domesticEstimate.codFee > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>COD Handling Fee</span>
                        <strong>NPR {domesticEstimate.codFee}</strong>
                      </div>
                    )}
                    {domesticEstimate.tax > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>VAT ({rateData?.domestic?.tax_percent || 13}%)</span>
                        <strong>NPR {domesticEstimate.tax}</strong>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <div style={{ fontSize: '12px', fontWeight: 700, opacity: 0.85, textTransform: 'uppercase', letterSpacing: '0.6px' }}>
                      International Air Quote
                    </div>
                    {intlQuote?.error ? (
                      <div style={{ marginTop: '10px', fontSize: '13px', background: 'rgba(0,0,0,0.2)', padding: '10px', borderRadius: '8px' }}>
                        {intlQuote.error}
                      </div>
                    ) : intlQuote?.breakdown ? (
                      <>
                        <div style={{ fontSize: '36px', fontWeight: 900, marginTop: '6px' }}>
                          NPR {Number(intlQuote.breakdown.total_charge_npr || 0).toLocaleString('en-IN')}
                        </div>
                        <div style={{ fontSize: '12.5px', opacity: 0.9, marginTop: '4px' }}>
                          {intlQuote.country?.country_name} · {intlQuote.country?.estimated_transit_days || '4-7 business days'}
                        </div>
                      </>
                    ) : (
                      <div style={{ fontSize: '14px', marginTop: '10px', opacity: 0.9 }}>
                        Click Calculate International Rate to preview live tariff.
                      </div>
                    )}
                  </div>

                  {intlQuote?.breakdown && (
                    <div style={{ background: 'rgba(255,255,255,0.12)', borderRadius: '12px', padding: '14px', fontSize: '12.5px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>
                          Chargeable Weight
                          {intlQuote.weights?.billing_basis === 'VOLUMETRIC' ? ' (Volumetric)' : ''}
                        </span>
                        <strong>
                          {intlQuote.weights?.chargeable_weight_kg ?? intlQuote.breakdown.chargeable_weight_kg ?? 0} kg
                        </strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>Base Freight</span>
                        <strong>
                          NPR {Number(intlQuote.breakdown.base_rate_npr ?? intlQuote.breakdown.base_charge_npr ?? 0).toLocaleString('en-IN')}
                        </strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>Extra Slabs</span>
                        <strong>NPR {Number(intlQuote.breakdown.extra_weight_charge_npr || 0).toLocaleString('en-IN')}</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>Fuel Surcharge</span>
                        <strong>NPR {Number(intlQuote.breakdown.fuel_surcharge_npr || 0).toLocaleString('en-IN')}</strong>
                      </div>
                    </div>
                  )}
                </>
              )}

              <button
                type="button"
                className="rtc-web-btn"
                style={{ background: '#ffffff', color: siteConfig.primary_color, width: '100%' }}
                onClick={() => navigate('/login?role=vendor')}
              >
                <span>Book This Shipment</span>
                <ArrowRight size={15} />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 4-STEP HOW IT WORKS */}
      <section className="rtc-web-section" id="how-it-works">
        <div className="rtc-web-container">
          <div className="rtc-web-sec-head">
            <div className="rtc-web-sec-eyebrow">Simple 4-Step Process</div>
            <h2 className="rtc-web-sec-h2">How R.T.C. Courier Delivers Faster</h2>
            <p className="rtc-web-sec-sub">
              End-to-end digital workflow with barcode scans, live notifications, and zero guesswork from pickup to payout.
            </p>
          </div>

          <div className="rtc-web-steps-grid">
            {HOW_IT_WORKS.map((item) => (
              <div key={item.step} className="rtc-web-step-card">
                <div className="rtc-web-step-num">{item.step}</div>
                <h3 style={{ margin: '0 0 8px', fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>{item.title}</h3>
                <p style={{ margin: 0, fontSize: '13.5px', color: '#64748b', lineHeight: 1.55 }}>{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* LIVE NATIONWIDE BRANCH LOCATOR */}
      <section className="rtc-web-section alt" id="branches">
        <div className="rtc-web-container">
          <div className="rtc-web-sec-head">
            <div className="rtc-web-sec-eyebrow">
              <Building2 size={13} /> Nationwide Footprint
            </div>
            <h2 className="rtc-web-sec-h2">Explore Our {branchStats.total_districts}-District Branch Network</h2>
            <p className="rtc-web-sec-sub">
              Search {branchStats.total_branches}+ R.T.C. hubs and local municipality branches across all 7 provinces of Nepal.
            </p>
          </div>

          <div className="rtc-web-branch-controls">
            <div className="rtc-web-branch-search">
              <Search
                size={16}
                style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }}
              />
              <input
                type="text"
                value={branchSearch}
                onChange={(e) => setBranchSearch(e.target.value)}
                placeholder="Search branch name, district, municipality, or branch code (e.g. Butwal, Kathmandu, Pokhara)..."
              />
            </div>
          </div>

          {branchStats.provinces.length > 0 && (
            <div className="rtc-web-prov-chips">
              <button
                type="button"
                className={`rtc-web-prov-chip ${branchProvince === 'all' ? 'active' : ''}`}
                onClick={() => setBranchProvince('all')}
              >
                All Provinces
              </button>
              {branchStats.provinces.map((prov) => (
                <button
                  key={prov}
                  type="button"
                  className={`rtc-web-prov-chip ${branchProvince === prov ? 'active' : ''}`}
                  onClick={() => setBranchProvince(prov)}
                >
                  {prov}
                </button>
              ))}
            </div>
          )}

          {loadingBranches ? (
            <div style={{ textAlign: 'center', padding: '32px', color: '#64748b', fontSize: '13.5px' }}>
              Searching live branch network...
            </div>
          ) : branchList.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '32px', color: '#64748b', fontSize: '13.5px' }}>
              No branches matched "{branchSearch}". Try another city or district name.
            </div>
          ) : (
            <div className="rtc-web-branch-grid">
              {branchList.map((b) => (
                <div key={b.id} className="rtc-web-branch-card">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                    <span style={{ fontSize: '11px', fontFamily: 'monospace', fontWeight: 700, color: siteConfig.primary_color, background: 'rgba(15,42,94,0.08)', padding: '2px 7px', borderRadius: '6px' }}>
                      {b.branch_code || `RTC-BR-${b.id}`}
                    </span>
                    <span style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--brand-primary)', background: 'var(--brand-soft)', border: '1px solid var(--brand-border)', padding: '2px 7px', borderRadius: '999px' }}>
                      {String(b.tier || 'BRANCH').replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#0f172a' }}>{b.name}</div>
                  <div style={{ fontSize: '12px', color: '#64748b', display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <MapPin size={12} />
                    <span>{[b.municipality, b.district, b.province].filter(Boolean).join(', ') || 'Nepal'}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* DEDICATED PORTALS ECOSYSTEM */}
      <section className="rtc-web-section">
        <div className="rtc-web-container">
          <div className="rtc-web-sec-head">
            <div className="rtc-web-sec-eyebrow">Connected Digital Portals</div>
            <h2 className="rtc-web-sec-h2">One Platform for Every Logistics Role</h2>
            <p className="rtc-web-sec-sub">
              Sign in directly to your dedicated portal to create orders, manage branch operations, deliver parcels, or monitor nationwide analytics.
            </p>
          </div>

          <div className="rtc-web-portals-grid">
            {[
              {
                key: 'vendor',
                title: 'Vendor Portal',
                desc: 'Book single or bulk CSV orders, request pickups, print labels, track live orders, and withdraw COD earnings.',
                Icon: Store,
              },
              {
                key: 'branch',
                title: 'Branch Portal',
                desc: 'Manage inbound/outbound linehaul, assign local riders, onboard branch vendors, and track 3-bucket wallets.',
                Icon: Building2,
              },
              {
                key: 'rider',
                title: 'Rider App & Portal',
                desc: 'Mobile-friendly delivery queue, instant status updates, proof-of-delivery capture, and rider commission wallet.',
                Icon: Bike,
              },
              {
                key: 'admin',
                title: 'Admin Control Center',
                desc: 'Full nationwide visibility, 11-tier commission engine, 3PL integrations, live GPS map, and support chat.',
                Icon: ShieldCheck,
              },
            ].map(({ key, title, desc, Icon }) => (
              <div key={key} className="rtc-web-portal-card">
                <div>
                  <div className="rtc-web-service-ico" style={{ marginBottom: '12px' }}>
                    <Icon size={22} />
                  </div>
                  <h3 style={{ margin: '0 0 6px', fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>{title}</h3>
                  <p style={{ margin: 0, fontSize: '13px', color: '#64748b', lineHeight: 1.55 }}>{desc}</p>
                </div>
                <button
                  type="button"
                  className="rtc-web-btn rtc-web-btn-outline"
                  style={{ width: '100%' }}
                  onClick={() => navigate(`/login?role=${key}`)}
                >
                  <span>Sign in to {title.split(' ')[0]}</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ SECTION */}
      <section className="rtc-web-section alt" id="faq">
        <div className="rtc-web-container">
          <div className="rtc-web-sec-head">
            <div className="rtc-web-sec-eyebrow">
              <HelpCircle size={13} /> Common Questions
            </div>
            <h2 className="rtc-web-sec-h2">Frequently Asked Questions</h2>
          </div>

          <div className="rtc-web-faq-list">
            {FAQS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={item.q} className="rtc-web-faq-item">
                  <button
                    type="button"
                    className="rtc-web-faq-q"
                    onClick={() => setOpenFaqIdx(isOpen ? -1 : idx)}
                    aria-expanded={isOpen}
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      size={17}
                      style={{
                        flexShrink: 0,
                        transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.16s ease',
                      }}
                    />
                  </button>
                  {isOpen && <div className="rtc-web-faq-a">{item.a}</div>}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* PRE-FOOTER MERCHANT CTA */}
      <section className="rtc-web-section">
        <div className="rtc-web-container">
          <div className="rtc-web-cta-banner">
            <div style={{ maxWidth: '640px' }}>
              <h2 style={{ margin: 0, fontSize: 'clamp(22px, 3vw, 30px)', fontWeight: 900 }}>
                Ready to Scale Your Deliveries Across Nepal?
              </h2>
              <p style={{ margin: '8px 0 0', fontSize: '14.5px', opacity: 0.92 }}>
                Join merchants, e-commerce brands, and enterprises shipping every day with {siteConfig.brand_name}.
              </p>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
              <button
                type="button"
                className="rtc-web-btn"
                style={{ background: '#ffffff', color: siteConfig.primary_color, padding: '12px 22px' }}
                onClick={() => setShowRegisterModal(true)}
              >
                <Store size={15} />
                <span>Register as Vendor</span>
              </button>
              <button
                type="button"
                className="rtc-web-btn"
                style={{ background: 'rgba(255,255,255,0.16)', color: '#ffffff', border: '1px solid rgba(255,255,255,0.35)', padding: '12px 22px' }}
                onClick={() => navigate('/login')}
              >
                <LogIn size={15} />
                <span>Portal Login</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* MULTI-COLUMN BRAND FOOTER */}
      <footer className="rtc-web-footer">
        <div className="rtc-web-container">
          <div className="rtc-web-footer-grid">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
                <img
                  src={resolvedLogo}
                  alt={siteConfig.brand_name}
                  style={{ width: '40px', height: '40px', objectFit: 'contain', background: '#ffffff', borderRadius: '8px', padding: '4px' }}
                />
                <strong style={{ fontSize: '16px', color: '#ffffff' }}>{siteConfig.brand_name}</strong>
              </div>
              <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.6, opacity: 0.85 }}>
                {siteConfig.brand_tagline}. Nationwide courier, e-commerce COD fulfillment, and international air logistics powered by Cloudflare edge infrastructure.
              </p>
            </div>

            <div>
              <h4 className="rtc-web-footer-h4">Quick Links</h4>
              <ul className="rtc-web-footer-links">
                <li><button type="button" onClick={() => scrollToSection('track')}>Order ID Tracking</button></li>
                <li><button type="button" onClick={() => scrollToSection('services')}>Courier Services</button></li>
                <li><button type="button" onClick={() => scrollToSection('rates')}>Shipping Rate Calculator</button></li>
                <li><button type="button" onClick={() => scrollToSection('branches')}>Branch Locator</button></li>
                <li><button type="button" onClick={() => scrollToSection('faq')}>FAQs</button></li>
              </ul>
            </div>

            <div>
              <h4 className="rtc-web-footer-h4">Portal Access</h4>
              <ul className="rtc-web-footer-links">
                <li><button type="button" onClick={() => navigate('/login?role=vendor')}>Vendor Login</button></li>
                <li><button type="button" onClick={() => navigate('/login?role=branch')}>Branch Login</button></li>
                <li><button type="button" onClick={() => navigate('/login?role=rider')}>Rider Login</button></li>
                <li><button type="button" onClick={() => navigate('/login?role=admin')}>Admin Login</button></li>
                <li><button type="button" onClick={() => setShowRegisterModal(true)}>Become a Vendor</button></li>
              </ul>
            </div>

            <div>
              <h4 className="rtc-web-footer-h4">Head Office & Support</h4>
              <ul className="rtc-web-footer-links">
                {siteConfig.support_phone && (
                  <li style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                    <Phone size={13} /> <span>{siteConfig.support_phone}</span>
                  </li>
                )}
                {siteConfig.support_email && (
                  <li style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                    <Mail size={13} /> <a href={`mailto:${siteConfig.support_email}`}>{siteConfig.support_email}</a>
                  </li>
                )}
                {siteConfig.office_address && (
                  <li style={{ display: 'flex', alignItems: 'flex-start', gap: '7px' }}>
                    <MapPin size={13} style={{ marginTop: '3px', flexShrink: 0 }} /> <span>{siteConfig.office_address}</span>
                  </li>
                )}
              </ul>
            </div>
          </div>

          <div className="rtc-web-footer-bottom">
            <span>© {new Date().getFullYear()} {siteConfig.brand_name}. All rights reserved.</span>
            <span>Nationwide 77-District Courier & International Air Cargo Network</span>
          </div>
        </div>
      </footer>

      {/* MERCHANT / VENDOR REGISTRATION MODAL */}
      {showRegisterModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 200,
            background: 'rgba(15, 23, 42, 0.6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
          onClick={() => setShowRegisterModal(false)}
        >
          <div
            style={{
              maxWidth: '860px',
              width: '100%',
              maxHeight: '92vh',
              overflowY: 'auto',
              background: '#f8fafc',
              borderRadius: '16px',
              padding: '24px 26px',
              boxShadow: '0 24px 60px rgba(0,0,0,0.35)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', paddingBottom: '12px', borderBottom: `2px solid ${siteConfig.secondary_color}` }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '19px', fontWeight: 900, color: '#0f172a' }}>
                  Register as Merchant / Vendor
                </h2>
                <div style={{ fontSize: '12.5px', color: '#64748b', marginTop: '2px' }}>
                  Create your merchant account to book shipments, request pickups & manage COD settlements.
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowRegisterModal(false)}
                style={{ width: '34px', height: '34px', borderRadius: '50%', border: '1px solid #cbd5e1', background: '#ffffff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <X size={17} />
              </button>
            </div>

            {regSuccess ? (
              <div style={{ textAlign: 'center', padding: '32px 12px' }}>
                <CheckCircle2 size={48} color="#16a34a" style={{ margin: '0 auto 12px' }} />
                <h3 style={{ margin: 0, color: '#15803d', fontWeight: 800 }}>Vendor Registration Submitted!</h3>
                <p style={{ fontSize: '13.5px', color: '#475569', marginTop: '8px' }}>
                  You can now sign in via the Vendor Portal using your registered phone number and password.
                </p>
                <button
                  type="button"
                  className="rtc-web-btn rtc-web-btn-primary"
                  style={{ marginTop: '12px' }}
                  onClick={() => navigate('/login?role=vendor')}
                >
                  Go to Vendor Login
                </button>
              </div>
            ) : (
              <VendorFormModal
                isRegistration={true}
                onClose={() => setShowRegisterModal(false)}
                onDone={() => {
                  setRegSuccess(true);
                }}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default PublicHomePage;
