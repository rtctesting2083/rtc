import React, { useState, useEffect, useRef } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  Home,
  Package,
  ClipboardList,
  PlusCircle,
  Ticket,
  MessageSquare,
  Receipt,
  FileText,
  Users,
  BookOpen,
  UserCheck,
  BarChart3,
  TrendingUp,
  Code,
  ChevronDown,
  ChevronRight,
  Search,
  Calendar,
  Bell,
  ShoppingBag,
  LogOut,
  User,
  Menu,
  X,
  Plus,
  Truck,
  RotateCcw,
  MapPin,
  Wallet,
  UploadCloud,
  Layers,
  ShieldAlert,
  CheckCircle2,
  Edit3,
  Folder,
  Key,
  CreditCard,
  Globe,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCompany } from '../../context/CompanyContext';
import { useModal } from '../../context/ModalContext';
import { initialsFor, isVendorVerified } from '../../utils/helpers';
import { CreateOrderModal } from '../customer/CreateOrderModal';
import { VendorPickupRequestModal } from '../customer/VendorPickupRequestModal';
import { RequestCodModal } from '../customer/RequestCodModal';
import { VendorBankDetailsModal } from '../customer/VendorBankDetailsModal';
import { VendorDocumentsModal } from '../customer/VendorDocumentsModal';
import { VendorChangePasswordModal } from '../customer/VendorChangePasswordModal';
import { VendorTermsModal } from '../customer/VendorTermsModal';
import { VendorMakePaymentModal } from '../customer/VendorMakePaymentModal';
import { ThemeToggleBtn } from '../common/ThemeToggleBtn';
import logoImg from '../../assets/logo-transparent.png';
import '../../pages/customer/VendorDashboard.css';

export function CustomerLayout() {
  const { session, logout, exitVendorViewAsAdmin } = useAuth();
  const { company, customers, shipments = [], isPortalMenuEnabled, refreshData } = useCompany();
  const { openModal, closeModal } = useModal();
  const navigate = useNavigate();
  const location = useLocation();

  const [orderOpen, setOrderOpen] = useState(() => location.pathname.startsWith('/customer/orders'));
  const [accountsOpen, setAccountsOpen] = useState(() => 
    location.pathname.startsWith('/customer/invoices') || 
    location.pathname.startsWith('/customer/cod-settlement') ||
    location.pathname.startsWith('/customer/wallet-ledger')
  );
  const [usersOpen, setUsersOpen] = useState(() => location.pathname.startsWith('/customer/staff'));
  const [reportsOpen, setReportsOpen] = useState(() => 
    location.pathname.startsWith('/customer/orders/pickup-report') || 
    location.pathname.startsWith('/customer/reports') || 
    location.pathname.startsWith('/customer/location-report')
  );

  useEffect(() => {
    if (location.pathname.startsWith('/customer/orders')) {
      setOrderOpen(true);
    }
    if (
      location.pathname.startsWith('/customer/invoices') || 
      location.pathname.startsWith('/customer/cod-settlement') ||
      location.pathname.startsWith('/customer/wallet-ledger')
    ) {
      setAccountsOpen(true);
    }
    if (location.pathname.startsWith('/customer/staff')) {
      setUsersOpen(true);
    }
    if (
      location.pathname.startsWith('/customer/orders/pickup-report') || 
      location.pathname.startsWith('/customer/reports') || 
      location.pathname.startsWith('/customer/location-report')
    ) {
      setReportsOpen(true);
    }
  }, [location.pathname]);

  const [dateFilterOpen, setDateFilterOpen] = useState(false);
  const [dateFilter, setDateFilter] = useState('Overall');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // Close mobile drawer & search bar on route navigation
  useEffect(() => {
    setMobileMenuOpen(false);
    setMobileSearchOpen(false);
    setUserDropdownOpen(false);
    setDateFilterOpen(false);
  }, [location.pathname]);

  // Lock body scroll when mobile sidebar drawer is open
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen]);

  const currentCustomer = (customers || []).find((c) => Number(c.id) === Number(session?.customerId)) ||
    (customers && customers.length > 0 ? customers[0] : null) || {
    id: 1,
    name: 'Wens Trade Link',
    contact_person: 'Tara Thapa',
    email: 'contact@wenstradelink.com',
    phone: '9857036839',
    address: 'Butwal',
    city: 'Butwal',
  };

  const isVerified = isVendorVerified(currentCustomer);
  const [showUnverifiedModal, setShowUnverifiedModal] = useState(false);

  const staffUser = currentCustomer && session?.staffUserId
    ? (currentCustomer.staffUsers || []).find((u) => Number(u.id) === Number(session.staffUserId))
    : null;

  const staffRole = staffUser && currentCustomer
    ? (currentCustomer.staffRoles || []).find((r) => Number(r.id) === Number(staffUser.role_id))
    : null;

  const allowedPermissions = staffRole ? staffRole.permissions : null;
  const isAllowed = (key) => !allowedPermissions || allowedPermissions.includes(key);

  const profileDropdownRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (profileDropdownRef.current && !profileDropdownRef.current.contains(e.target)) {
        setUserDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleBackToAdmin = () => {
    exitVendorViewAsAdmin();
    navigate('/company/customers');
  };

  const handleOpenBankDetails = () => {
    openModal(
      'Edit Bank Details',
      <VendorBankDetailsModal currentCustomer={currentCustomer} onClose={closeModal} />,
      'medium'
    );
  };

  const handleOpenDocuments = () => {
    navigate('/customer/documents');
  };

  const handleOpenChangePassword = () => {
    openModal(
      'Change Password',
      <VendorChangePasswordModal currentCustomer={currentCustomer} onClose={closeModal} />,
      'medium'
    );
  };

  const handleOpenTerms = () => {
    navigate('/customer/terms');
  };

  const handleOpenMakePayment = () => {
    openModal(
      'Make Payment / Top-Up Balance',
      <VendorMakePaymentModal currentCustomer={currentCustomer} onClose={closeModal} />,
      'medium'
    );
  };

  const handleOpenCreateOrder = () => {
    setMobileMenuOpen(false);
    if (!isVerified) {
      setShowUnverifiedModal(true);
      return;
    }
    navigate('/customer/orders/create');
  };

  const handleOpenPickupRequest = () => {
    setMobileMenuOpen(false);
    if (!isVerified) {
      setShowUnverifiedModal(true);
      return;
    }
    navigate('/customer/orders/pickup-request');
  };

  const handleOpenCodModal = () => {
    setMobileMenuOpen(false);
    openModal(
      'COD Request',
      <RequestCodModal
        currentCustomer={currentCustomer}
        onClose={closeModal}
        onSuccess={() => {
          closeModal();
          if (typeof refreshData === 'function') refreshData();
        }}
      />,
      'medium',
      { hideHeader: true }
    );
  };

  const closeMobileMenu = () => {
    setMobileMenuOpen(false);
  };

  const handleSearchSubmit = (e) => {
    if (e) e.preventDefault();
    if (searchQuery.trim()) {
      setMobileSearchOpen(false);
      navigate(`/customer/orders?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  // Vendor User's Name (e.g. "Tara Thapa")
  const vendorUserName = (staffUser && typeof staffUser.name === 'string' && staffUser.name.trim())
    ? staffUser.name.trim()
    : (currentCustomer && typeof currentCustomer.contact_person === 'string' && currentCustomer.contact_person.trim())
      ? currentCustomer.contact_person.trim()
      : (currentCustomer && typeof currentCustomer.owner_name === 'string' && currentCustomer.owner_name.trim())
        ? currentCustomer.owner_name.trim()
        : 'Tara Thapa';

  // Vendor Business / Store Name (e.g. "Wens Trade Link")
  const vendorBusinessName = (currentCustomer && typeof currentCustomer.name === 'string' && currentCustomer.name.trim())
    ? currentCustomer.name.trim()
    : 'Wens Trade Link';

  const customerName = vendorUserName;
  const customerInitials = initialsFor(vendorUserName || vendorBusinessName);

  const handleToggleSidebar = () => {
    if (typeof window !== 'undefined' && window.innerWidth <= 991) {
      setMobileMenuOpen((prev) => !prev);
    } else {
      setSidebarCollapsed((prev) => !prev);
    }
  };

  const locationCity = (() => {
    if (!currentCustomer) return 'Butwal';
    if (typeof currentCustomer.city === 'string' && currentCustomer.city) return currentCustomer.city;
    if (typeof currentCustomer.address === 'string' && currentCustomer.address) return currentCustomer.address;
    if (typeof currentCustomer.address === 'object' && currentCustomer.address) {
      return currentCustomer.address.municipality || currentCustomer.address.district || currentCustomer.address.province || 'Butwal';
    }
    return 'Butwal';
  })();

  return (
    <div className={`vendor-shell ${sidebarCollapsed ? 'sidebar-is-collapsed' : ''}`}>
      {/* ── Top Navbar (Matches Screenshot) ── */}
      <header className="vendor-global-topbar">
        {/* Left: Mobile Toggle & Brand Logo */}
        <div className="vendor-topbar-left">
          <button
            type="button"
            className={`vendor-hamburger-btn ${sidebarCollapsed ? 'is-collapsed' : ''}`}
            onClick={handleToggleSidebar}
            aria-label="Toggle Navigation Sidebar"
            title="Toggle Sidebar Navigation"
          >
            <Menu size={20} />
          </button>
          <div className="vendor-brand-badge" onClick={() => navigate('/customer/dashboard')} title="RTC Courier Dashboard">
            <img
              src={company?.logo_url || logoImg}
              alt={company?.name || 'RTC Real Time Courier'}
              className="vendor-brand-logo-img"
              style={{ objectFit: 'contain' }}
            />
          </div>
        </div>

        {/* Center: Desktop Search Bar + Mobile Center Search Icon */}
        <form className="vendor-topbar-search" onSubmit={handleSearchSubmit}>
          <input
            type="text"
            className="vendor-search-input"
            placeholder="Search by Name, Phone Number, Tracking Code, Reference ID etc."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <button type="submit" className="vendor-search-btn">
            Search ➔
          </button>
        </form>

        <button
          type="button"
          className={`vendor-topbar-search-toggle ${mobileSearchOpen ? 'active' : ''}`}
          onClick={() => setMobileSearchOpen((prev) => !prev)}
          aria-label="Search orders"
          title="Search orders"
        >
          {mobileSearchOpen ? <X size={21} strokeWidth={2.2} /> : <Search size={21} strokeWidth={2.2} />}
        </button>

        {/* Right: Date Filter, + Create Order, Notifications & Profile */}
        <div className="vendor-topbar-right">
          <div className="vendor-topbar-theme-wrap">
            <ThemeToggleBtn variant="pill" />
          </div>

          {/* Date Filter Dropdown */}
          <div className="vendor-filter-dropdown-wrapper vendor-topbar-date-wrap">
            <button
              type="button"
              className="vendor-date-filter-btn"
              onClick={() => setDateFilterOpen(!dateFilterOpen)}
            >
              <Calendar size={14} className="vendor-filter-icon" />
              <span>{dateFilter}</span>
              <ChevronDown size={12} />
            </button>
            {dateFilterOpen && (
              <div className="vendor-date-dropdown-menu">
                {['Overall', 'Today', 'This Week', 'This Month', 'This Year'].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    className={`vendor-date-dropdown-item ${dateFilter === opt ? 'active' : ''}`}
                    onClick={() => {
                      setDateFilter(opt);
                      setDateFilterOpen(false);
                    }}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* + Create Order Button */}
          {(!isPortalMenuEnabled || isPortalMenuEnabled('vendor', 'order_create')) && (
            <button
              type="button"
              className="vendor-btn-create-order"
              onClick={handleOpenCreateOrder}
              style={!isVerified ? { opacity: 0.9, background: '#e11d48' } : {}}
              title={!isVerified ? 'Account Unverified — Click to view verification requirements' : 'Create New Order'}
            >
              {!isVerified && <ShieldAlert size={14} style={{ verticalAlign: 'middle', display: 'inline' }} />}
              <span className="create-btn-full">+ Create Order</span>
              <span className="create-btn-short">+ Order</span>
            </button>
          )}

          {/* Parcel Bag Notification Badge */}
          <div
            className="vendor-icon-badge-btn vendor-topbar-bag-btn"
            title="Active / Pending Shipments"
            onClick={() => navigate('/customer/orders')}
          >
            <ShoppingBag size={18} />
            <span className="vendor-badge-pill red">5</span>
          </div>

          {/* Bell Notification Badge */}
          <div
            className="vendor-icon-badge-btn vendor-topbar-bell-btn"
            title="Notice Board & Announcements"
            onClick={() => navigate('/customer/notices')}
          >
            <Bell size={18} />
            <span className="vendor-badge-pill red">1</span>
          </div>

          {/* Back to Admin Button when Admin is viewing Vendor without password */}
          {session?.viewingVendorAsAdmin && (
            <button
              type="button"
              onClick={handleBackToAdmin}
              style={{
                background: '#ffffff',
                border: '1.5px solid #dc2626',
                color: '#dc2626',
                padding: '6px 12px',
                borderRadius: '6px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                whiteSpace: 'nowrap',
                boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
              }}
              title="Exit Admin Vendor View and return to Admin Portal"
            >
              ← Back to Admin
            </button>
          )}

          {/* ── Vendor Profile Pill & Dropdown ── */}
          <div className="vendor-profile-wrapper" ref={profileDropdownRef} style={{ position: 'relative' }}>
            <button
              type="button"
              className={`vendor-topbar-profile-btn ${userDropdownOpen ? 'open' : ''}`}
              onClick={() => setUserDropdownOpen((prev) => !prev)}
              title={`Logged in as: ${vendorBusinessName}`}
            >
              {/* Round Circle with User Silhouette Icon */}
              <div className="vendor-topbar-profile-avatar">
                <User size={17} strokeWidth={2.4} />
              </div>

              {/* Vendor Business / Store Name (hidden on small mobile) */}
              <span className="vendor-topbar-profile-name">
                {vendorBusinessName}
              </span>

              {/* Down Arrow / Chevron */}
              <ChevronDown
                size={14}
                className="vendor-topbar-profile-chevron"
                style={{
                  transform: userDropdownOpen ? 'rotate(180deg)' : 'none',
                  transition: 'transform 0.15s ease',
                  flexShrink: 0,
                }}
              />
            </button>

            {/* Dropdown Menu Popover with Speech Bubble Pointer */}
            {userDropdownOpen && (
              <div className="vendor-profile-dropdown-popover">
                {/* Speech Bubble Pointer / Triangle Diamond */}
                <div
                  style={{
                    position: 'absolute',
                    top: '-6px',
                    right: '18px',
                    width: '12px',
                    height: '12px',
                    background: '#ffffff',
                    transform: 'rotate(45deg)',
                    borderTop: '1px solid #e2e8f0',
                    borderLeft: '1px solid #e2e8f0',
                    zIndex: 1,
                  }}
                />

                {/* Header: Your ID: 10516 */}
                <div
                  style={{
                    padding: '11px 18px 8px',
                    fontSize: '13.5px',
                    fontWeight: 600,
                    color: '#475569',
                    borderBottom: '1px solid #f1f5f9',
                    userSelect: 'none',
                  }}
                >
                  Your ID: {currentCustomer?.vendor_code || currentCustomer?.vendor_id || currentCustomer?.id || '10516'}
                </div>

                {/* Menu Item 1: Edit Bank Details */}
                <div
                  onClick={() => {
                    setUserDropdownOpen(false);
                    handleOpenBankDetails();
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '9px 18px',
                    fontSize: '13px',
                    fontWeight: 500,
                    color: '#334155',
                    cursor: 'pointer',
                    transition: 'all 0.1s ease',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = '#f8fafc';
                    e.currentTarget.style.color = '#dc2626';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'transparent';
                    e.currentTarget.style.color = '#334155';
                  }}
                >
                  <Edit3 size={15} color="#475569" style={{ flexShrink: 0 }} />
                  <span>Edit Bank Details</span>
                </div>

                {/* Menu Item 2: My Documents */}
                <div
                  onClick={() => {
                    setUserDropdownOpen(false);
                    handleOpenDocuments();
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '9px 18px',
                    fontSize: '13px',
                    fontWeight: 500,
                    color: '#334155',
                    cursor: 'pointer',
                    transition: 'all 0.1s ease',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = '#f8fafc';
                    e.currentTarget.style.color = '#dc2626';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'transparent';
                    e.currentTarget.style.color = '#334155';
                  }}
                >
                  <Folder size={15} color="#475569" style={{ flexShrink: 0 }} />
                  <span>My Documents</span>
                </div>

                {/* Menu Item 3: Change Password */}
                <div
                  onClick={() => {
                    setUserDropdownOpen(false);
                    handleOpenChangePassword();
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '9px 18px',
                    fontSize: '13px',
                    fontWeight: 500,
                    color: '#334155',
                    cursor: 'pointer',
                    transition: 'all 0.1s ease',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = '#f8fafc';
                    e.currentTarget.style.color = '#dc2626';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'transparent';
                    e.currentTarget.style.color = '#334155';
                  }}
                >
                  <Key size={15} color="#475569" style={{ flexShrink: 0 }} />
                  <span>Change Password</span>
                </div>

                {/* Menu Item 4: Terms & Conditions */}
                <div
                  onClick={() => {
                    setUserDropdownOpen(false);
                    navigate('/customer/terms');
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '9px 18px',
                    fontSize: '13px',
                    fontWeight: 500,
                    color: '#334155',
                    cursor: 'pointer',
                    transition: 'all 0.1s ease',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = '#f8fafc';
                    e.currentTarget.style.color = '#dc2626';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'transparent';
                    e.currentTarget.style.color = '#334155';
                  }}
                >
                  <FileText size={15} color="#475569" style={{ flexShrink: 0 }} />
                  <span>Terms & Conditions</span>
                </div>

                {/* Menu Item 5: Make Payment */}
                <div
                  onClick={() => {
                    setUserDropdownOpen(false);
                    handleOpenMakePayment();
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '9px 18px',
                    fontSize: '13px',
                    fontWeight: 500,
                    color: '#334155',
                    cursor: 'pointer',
                    transition: 'all 0.1s ease',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = '#f8fafc';
                    e.currentTarget.style.color = '#dc2626';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'transparent';
                    e.currentTarget.style.color = '#334155';
                  }}
                >
                  <CreditCard size={15} color="#475569" style={{ flexShrink: 0 }} />
                  <span>Make Payment</span>
                </div>

                {/* Divider Line before Logout */}
                <div style={{ height: '1px', background: '#f1f5f9', margin: '4px 0' }} />

                {session?.viewingVendorAsAdmin && (
                  <div
                    onClick={() => {
                      setUserDropdownOpen(false);
                      handleBackToAdmin();
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      padding: '9px 18px',
                      fontSize: '13px',
                      fontWeight: 700,
                      color: '#b91c1c',
                      background: '#fef2f2',
                      cursor: 'pointer',
                    }}
                  >
                    <RotateCcw size={15} color="#b91c1c" style={{ flexShrink: 0 }} />
                    <span>Back to Admin Portal</span>
                  </div>
                )}

                {/* Menu Item 6: Log Out */}
                <div
                  onClick={() => {
                    setUserDropdownOpen(false);
                    handleLogout();
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '9px 18px',
                    fontSize: '13px',
                    fontWeight: 600,
                    color: '#dc2626',
                    cursor: 'pointer',
                    transition: 'all 0.1s ease',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = '#fef2f2';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'transparent';
                  }}
                >
                  <LogOut size={15} color="#dc2626" style={{ flexShrink: 0 }} />
                  <span>Log Out</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ── Slide-Down Mobile Search Bar (visible when toggled on <= 991px) ── */}
      {mobileSearchOpen && (
        <form className="vendor-mobile-search-bar" onSubmit={handleSearchSubmit}>
          <input
            type="text"
            className="vendor-mobile-search-input"
            placeholder="Search by Name, Phone, Tracking Code, Ref ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            autoFocus
          />
          <button type="submit" className="vendor-mobile-search-submit">
            <Search size={15} />
            <span>Search</span>
          </button>
        </form>
      )}

      {/* ── Main Layout Body ── */}
      <div className="vendor-body-wrapper">
        {/* Mobile Backdrop */}
        {mobileMenuOpen && (
          <div
            className="vendor-sidebar-backdrop"
            onClick={closeMobileMenu}
            aria-hidden="true"
          />
        )}

        {/* ── Left Sidebar (Matches Screenshot) ── */}
        <aside className={`vendor-sidebar ${mobileMenuOpen ? 'mobile-open' : ''} ${sidebarCollapsed ? 'collapsed' : ''}`}>
          <div className="vendor-sidebar-scroll">
            {/* Mobile Close Header */}
            <div className="vendor-sidebar-mobile-head">
              <span className="mobile-head-title">{vendorBusinessName}</span>
              <button
                type="button"
                className="vendor-sidebar-close-btn"
                onClick={closeMobileMenu}
                aria-label="Close menu"
              >
                <X size={18} />
              </button>
            </div>

            {/* Mobile-only Quick Controls (Date Filter, Theme & COD Request) */}
            <div className="vendor-sidebar-mobile-tools">
              <div className="vendor-mobile-tool-row">
                <select
                  aria-label="Date range filter"
                  className="vendor-mobile-date-select"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                >
                  {['Overall', 'Today', 'This Week', 'This Month', 'This Year'].map((opt) => (
                    <option key={opt} value={opt}>
                      Period: {opt}
                    </option>
                  ))}
                </select>
                <ThemeToggleBtn variant="pill" style={{ color: 'var(--vendor-text, #0f172a)' }} />
              </div>
              <div className="vendor-mobile-tool-row">
                <button
                  type="button"
                  className="vendor-mobile-cod-drawer-btn"
                  onClick={handleOpenCodModal}
                  style={{ flex: 1 }}
                >
                  <Wallet size={15} />
                  <span>COD Request</span>
                </button>
                <button
                  type="button"
                  className="vendor-mobile-notice-drawer-btn"
                  onClick={() => {
                    closeMobileMenu();
                    navigate('/customer/notices');
                  }}
                >
                  <Bell size={15} />
                  <span>Notices</span>
                </button>
              </div>
            </div>

            {/* Sidebar Navigation Items */}
            <nav className="vendor-nav-list">
              {/* 1. Dashboard */}
              {(!isPortalMenuEnabled || isPortalMenuEnabled('vendor', 'dashboard')) && (
                <NavLink
                  to="/customer/dashboard"
                  onClick={closeMobileMenu}
                  title="Dashboard"
                  className={({ isActive }) => `vendor-nav-item ${isActive ? 'active' : ''}`}
                >
                  <span className="vendor-nav-icon"><Home size={16} strokeWidth={2} /></span>
                  <span className="vendor-nav-label">Dashboard</span>
                </NavLink>
              )}

              {/* 2. Order page (collapsible) */}
              {(!isPortalMenuEnabled || isPortalMenuEnabled('vendor', 'order_page')) && (
                <div>
                  <button
                    type="button"
                    title="Order page"
                    className={`vendor-nav-item with-chevron ${orderOpen ? 'open' : ''}`}
                    onClick={() => setOrderOpen(!orderOpen)}
                  >
                    <span className="vendor-nav-icon"><ClipboardList size={16} strokeWidth={2} /></span>
                    <span className="vendor-nav-label">Order page</span>
                    <span className="vendor-chevron">
                      {orderOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    </span>
                  </button>
                  {orderOpen && (
                    <div className="vendor-sub-list">
                      {(!isPortalMenuEnabled || isPortalMenuEnabled('vendor', 'order_create')) && (
                        <NavLink
                          to="/customer/orders/create"
                          onClick={closeMobileMenu}
                          className={({ isActive }) => `vendor-sub-item ${isActive ? 'active' : ''}`}
                        >
                          <span className="vendor-sub-icon"><PlusCircle size={14} strokeWidth={2} /></span>
                          <span>Create New Order</span>
                          {!isVerified && (
                            <span style={{ marginLeft: 'auto', background: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5', padding: '1px 5px', borderRadius: '4px', fontSize: '9px', fontWeight: 800 }}>
                              Locked
                            </span>
                          )}
                        </NavLink>
                      )}
                      {(!isPortalMenuEnabled || isPortalMenuEnabled('vendor', 'order_import')) && (
                        <NavLink
                          to="/customer/orders/import"
                          onClick={closeMobileMenu}
                          className={({ isActive }) => `vendor-sub-item ${isActive ? 'active' : ''}`}
                        >
                          <span className="vendor-sub-icon"><UploadCloud size={14} strokeWidth={2} /></span>
                          <span>Import Bulk Order</span>
                          {!isVerified && (
                            <span style={{ marginLeft: 'auto', background: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5', padding: '1px 5px', borderRadius: '4px', fontSize: '9px', fontWeight: 800 }}>
                              Locked
                            </span>
                          )}
                        </NavLink>
                      )}
                      {(!isPortalMenuEnabled || isPortalMenuEnabled('vendor', 'order_list')) && (
                        <NavLink
                          to="/customer/orders"
                          end
                          onClick={closeMobileMenu}
                          className={({ isActive }) => `vendor-sub-item ${isActive ? 'active' : ''}`}
                        >
                          <span className="vendor-sub-icon"><Package size={14} strokeWidth={2} /></span>
                          <span>My Order List</span>
                        </NavLink>
                      )}
                      {(!isPortalMenuEnabled || isPortalMenuEnabled('vendor', 'bulk_history')) && (
                        <NavLink
                          to="/customer/orders/bulk-history"
                          onClick={closeMobileMenu}
                          className={({ isActive }) => `vendor-sub-item ${isActive ? 'active' : ''}`}
                        >
                          <span className="vendor-sub-icon"><Layers size={14} strokeWidth={2} /></span>
                          <span>Bulk Order History</span>
                        </NavLink>
                      )}
                      {(!isPortalMenuEnabled || isPortalMenuEnabled('vendor', 'pickup_request')) && (
                        <NavLink
                          to="/customer/orders/pickup-request"
                          onClick={closeMobileMenu}
                          className={({ isActive }) => `vendor-sub-item ${isActive ? 'active' : ''}`}
                        >
                          <span className="vendor-sub-icon"><Truck size={14} strokeWidth={2} /></span>
                          <span>Pickup Request</span>
                          {!isVerified && (
                            <span style={{ marginLeft: 'auto', background: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5', padding: '1px 5px', borderRadius: '4px', fontSize: '9px', fontWeight: 800 }}>
                              Locked
                            </span>
                          )}
                        </NavLink>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* 2b. International Courier */}
              {(!isPortalMenuEnabled || isPortalMenuEnabled('vendor', 'international_courier')) && (
                <NavLink
                  to="/customer/international"
                  onClick={closeMobileMenu}
                  title="International Courier"
                  className={({ isActive }) => `vendor-nav-item ${isActive ? 'active' : ''}`}
                >
                  <span className="vendor-nav-icon"><Globe size={16} strokeWidth={2} /></span>
                  <span className="vendor-nav-label">International Courier</span>
                </NavLink>
              )}

              {/* 3. Tickets */}
              {(!isPortalMenuEnabled || isPortalMenuEnabled('vendor', 'tickets')) && (
                <NavLink
                  to="/customer/tickets"
                  onClick={closeMobileMenu}
                  title="Tickets"
                  className={({ isActive }) => `vendor-nav-item ${isActive ? 'active' : ''}`}
                >
                  <span className="vendor-nav-icon"><Ticket size={16} strokeWidth={2} /></span>
                  <span className="vendor-nav-label">Tickets</span>
                </NavLink>
              )}

              {/* 4. Order Comment */}
              {(!isPortalMenuEnabled || isPortalMenuEnabled('vendor', 'order_comment')) && (
                <NavLink
                  to="/customer/placeholder/Order Comment"
                  onClick={closeMobileMenu}
                  title="Order Comment"
                  className={({ isActive }) => `vendor-nav-item ${isActive ? 'active' : ''}`}
                >
                  <span className="vendor-nav-icon"><MessageSquare size={16} strokeWidth={2} /></span>
                  <span className="vendor-nav-label">Order Comment</span>
                </NavLink>
              )}

              {/* 5. Accounts (collapsible) */}
              {(!isPortalMenuEnabled || isPortalMenuEnabled('vendor', 'accounts')) && (
                <div>
                  <button
                    type="button"
                    title="Accounts"
                    className={`vendor-nav-item with-chevron ${accountsOpen ? 'open' : ''}`}
                    onClick={() => setAccountsOpen(!accountsOpen)}
                  >
                    <span className="vendor-nav-icon"><Receipt size={16} strokeWidth={2} /></span>
                    <span className="vendor-nav-label">Accounts</span>
                    <span className="vendor-chevron">
                      {accountsOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    </span>
                  </button>
                  {accountsOpen && (
                    <div className="vendor-sub-list">
                      {(!isPortalMenuEnabled || isPortalMenuEnabled('vendor', 'wallet_ledger')) && (
                        <NavLink
                          to="/customer/wallet-ledger"
                          onClick={closeMobileMenu}
                          className={({ isActive }) => `vendor-sub-item ${isActive ? 'active' : ''}`}
                        >
                          <span className="vendor-sub-icon"><Wallet size={14} strokeWidth={2} /></span>
                          <span>Wallet Ledger</span>
                        </NavLink>
                      )}
                      {(!isPortalMenuEnabled || isPortalMenuEnabled('vendor', 'cod_settlement')) && (
                        <NavLink
                          to="/customer/cod-settlement"
                          onClick={closeMobileMenu}
                          className={({ isActive }) => `vendor-sub-item ${isActive ? 'active' : ''}`}
                        >
                          <span className="vendor-sub-icon"><Receipt size={14} strokeWidth={2} /></span>
                          <span>COD Settlement</span>
                        </NavLink>
                      )}
                      {(!isPortalMenuEnabled || isPortalMenuEnabled('vendor', 'invoices')) && (
                        <NavLink
                          to="/customer/invoices"
                          onClick={closeMobileMenu}
                          className={({ isActive }) => `vendor-sub-item ${isActive ? 'active' : ''}`}
                        >
                          <span className="vendor-sub-icon"><FileText size={14} strokeWidth={2} /></span>
                          <span>Invoices</span>
                        </NavLink>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* 6. User Management (collapsible) */}
              {(!isPortalMenuEnabled || isPortalMenuEnabled('vendor', 'user_management')) && (
                <div>
                  <button
                    type="button"
                    title="User Management"
                    className={`vendor-nav-item with-chevron ${usersOpen ? 'open' : ''}`}
                    onClick={() => setUsersOpen(!usersOpen)}
                  >
                    <span className="vendor-nav-icon"><Users size={16} strokeWidth={2} /></span>
                    <span className="vendor-nav-label">User Management</span>
                    <span className="vendor-chevron">
                      {usersOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    </span>
                  </button>
                  {usersOpen && (
                    <div className="vendor-sub-list">
                      {(!isPortalMenuEnabled || isPortalMenuEnabled('vendor', 'manage_staffs')) && (
                        <NavLink
                          to="/customer/staff"
                          onClick={closeMobileMenu}
                          className={({ isActive }) => `vendor-sub-item ${isActive ? 'active' : ''}`}
                        >
                          <span className="vendor-sub-icon"><UserCheck size={14} strokeWidth={2} /></span>
                          <span>Staff Logins</span>
                        </NavLink>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* 7. Address Book */}
              {(!isPortalMenuEnabled || isPortalMenuEnabled('vendor', 'address_book')) && (
                <NavLink
                  to="/customer/address-book"
                  onClick={closeMobileMenu}
                  title="Address Book"
                  className={({ isActive }) => `vendor-nav-item ${isActive ? 'active' : ''}`}
                >
                  <span className="vendor-nav-icon"><BookOpen size={16} strokeWidth={2} /></span>
                  <span className="vendor-nav-label">Address Book</span>
                </NavLink>
              )}

              {/* 8. Customer Details */}
              {(!isPortalMenuEnabled || isPortalMenuEnabled('vendor', 'customer_details')) && (
                <NavLink
                  to="/customer/customer-details"
                  onClick={closeMobileMenu}
                  title="Customer Details"
                  className={({ isActive }) => `vendor-nav-item ${isActive ? 'active' : ''}`}
                >
                  <span className="vendor-nav-icon"><UserCheck size={16} strokeWidth={2} /></span>
                  <span className="vendor-nav-label">Customer Details</span>
                </NavLink>
              )}

              {/* 8b. SMS Service */}
              {(!isPortalMenuEnabled || isPortalMenuEnabled('vendor', 'sms_service')) && (
                <NavLink
                  to="/customer/sms"
                  onClick={closeMobileMenu}
                  title="SMS Service"
                  className={({ isActive }) => `vendor-nav-item ${isActive || location.pathname.startsWith('/customer/sms') ? 'active' : ''}`}
                >
                  <span className="vendor-nav-icon"><MessageSquare size={16} strokeWidth={2} /></span>
                  <span className="vendor-nav-label">SMS Service</span>
                  <span style={{
                    marginLeft: 'auto',
                    fontSize: '10px',
                    padding: '1px 6px',
                    borderRadius: '10px',
                    background: '#e0e7ff',
                    color: '#3730a3',
                    fontWeight: 700,
                  }}>
                    Wallet
                  </span>
                </NavLink>
              )}

              {/* 9. Reports (collapsible) */}
              {(!isPortalMenuEnabled || isPortalMenuEnabled('vendor', 'reports')) && (
                <div>
                  <button
                    type="button"
                    title="Reports"
                    className={`vendor-nav-item with-chevron ${reportsOpen ? 'open' : ''} ${
                      location.pathname.startsWith('/customer/reports') || location.pathname.startsWith('/customer/location-report') ? 'active' : ''
                    }`}
                    onClick={() => setReportsOpen(!reportsOpen)}
                  >
                    <span className="vendor-nav-icon"><BarChart3 size={16} strokeWidth={2} /></span>
                    <span className="vendor-nav-label">Reports</span>
                    <span className="vendor-chevron">
                      {reportsOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    </span>
                  </button>
                  {reportsOpen && (
                    <div className="vendor-sub-list">
                      {(!isPortalMenuEnabled || isPortalMenuEnabled('vendor', 'sales_report')) && (
                        <NavLink
                          to="/customer/reports/sales-report"
                          onClick={closeMobileMenu}
                          className={({ isActive }) => `vendor-sub-item ${isActive ? 'active' : ''}`}
                        >
                          <span className="vendor-sub-icon"><TrendingUp size={14} strokeWidth={2} /></span>
                          <span>Sales Report</span>
                        </NavLink>
                      )}
                      {(!isPortalMenuEnabled || isPortalMenuEnabled('vendor', 'pending_report')) && (
                        <NavLink
                          to="/customer/reports/pending-report"
                          onClick={closeMobileMenu}
                          className={({ isActive }) => `vendor-sub-item ${isActive ? 'active' : ''}`}
                        >
                          <span className="vendor-sub-icon"><FileText size={14} strokeWidth={2} /></span>
                          <span>Pending Orders Report</span>
                        </NavLink>
                      )}
                      {(!isPortalMenuEnabled || isPortalMenuEnabled('vendor', 'rto_analysis')) && (
                        <NavLink
                          to="/customer/reports/rto-analysis"
                          onClick={closeMobileMenu}
                          className={({ isActive }) => `vendor-sub-item ${isActive ? 'active' : ''}`}
                        >
                          <span className="vendor-sub-icon"><RotateCcw size={14} strokeWidth={2} /></span>
                          <span>RTO Analysis</span>
                        </NavLink>
                      )}
                      {(!isPortalMenuEnabled || isPortalMenuEnabled('vendor', 'order_report')) && (
                        <NavLink
                          to="/customer/orders"
                          onClick={closeMobileMenu}
                          className={({ isActive }) => `vendor-sub-item ${isActive ? 'active' : ''}`}
                        >
                          <span className="vendor-sub-icon"><Package size={14} strokeWidth={2} /></span>
                          <span>Order Report</span>
                        </NavLink>
                      )}
                      {(!isPortalMenuEnabled || isPortalMenuEnabled('vendor', 'location_report')) && (
                        <NavLink
                          to="/customer/reports/location-report"
                          onClick={closeMobileMenu}
                          className={({ isActive }) => `vendor-sub-item ${isActive ? 'active' : ''}`}
                        >
                          <span className="vendor-sub-icon"><MapPin size={14} strokeWidth={2} /></span>
                          <span>Location Report</span>
                        </NavLink>
                      )}
                      {(!isPortalMenuEnabled || isPortalMenuEnabled('vendor', 'pickup_report')) && (
                        <NavLink
                          to="/customer/orders/pickup-report"
                          onClick={closeMobileMenu}
                          className={({ isActive }) => `vendor-sub-item ${isActive ? 'active' : ''}`}
                        >
                          <span className="vendor-sub-icon"><Truck size={14} strokeWidth={2} /></span>
                          <span>Pickup Request Report</span>
                        </NavLink>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* 10. Check Rate */}
              {(!isPortalMenuEnabled || isPortalMenuEnabled('vendor', 'check_rate')) && (
                <NavLink
                  to="/customer/check-rate"
                  onClick={closeMobileMenu}
                  title="Check Rate"
                  className={({ isActive }) => `vendor-nav-item ${isActive ? 'active' : ''}`}
                >
                  <span className="vendor-nav-icon"><TrendingUp size={16} strokeWidth={2} /></span>
                  <span className="vendor-nav-label">Check Rate</span>
                </NavLink>
              )}

              {/* 11. API & Webhooks */}
              {(!isPortalMenuEnabled || isPortalMenuEnabled('vendor', 'api_webhooks')) && (
                <NavLink
                  to="/customer/placeholder/API & Webhooks"
                  onClick={closeMobileMenu}
                  title="API & Webhooks"
                  className={({ isActive }) => `vendor-nav-item ${isActive ? 'active' : ''}`}
                >
                  <span className="vendor-nav-icon"><Code size={16} strokeWidth={2} /></span>
                  <span className="vendor-nav-label">API & Webhooks</span>
                </NavLink>
              )}
            </nav>
          </div>

          {/* ── Bottom Sidebar User Profile Card (Matches Screenshot Mark Area 2) ── */}
          <div className="vendor-sidebar-bottom">
            <div className="vendor-sidebar-user-pill" title={`${vendorUserName} • ${vendorBusinessName}`}>
              <div className="vendor-user-avatar">
                {customerInitials}
              </div>
              <div className="vendor-user-info">
                <div className="vendor-user-name">{vendorUserName}</div>
                <div className="vendor-user-company">{vendorBusinessName}</div>
              </div>
            </div>
          </div>
        </aside>

        {/* ── Content Viewport ── */}
        <div className="vendor-content-pane">
          {/* Prominent Verification Notice Banner */}
          {!isVerified && (
            <div
              style={{
                background: 'linear-gradient(90deg, #fef2f2 0%, #fff1f2 100%)',
                border: '1.5px solid #fecaca',
                borderLeft: '5px solid #dc2626',
                borderRadius: '8px',
                padding: '12px 18px',
                margin: '14px 18px 0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                flexWrap: 'wrap',
                boxShadow: '0 2px 8px rgba(220, 38, 38, 0.08)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '50%',
                    background: '#fee2e2',
                    color: '#dc2626',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <ShieldAlert size={20} />
                </div>
                <div>
                  <div style={{ fontWeight: 800, color: '#991b1b', fontSize: '13.5px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    Account Unverified — Store Features Restricted
                    <span style={{ background: '#fee2e2', color: '#b91c1c', border: '1px solid #fca5a5', padding: '1px 6px', borderRadius: '10px', fontSize: '10.5px', fontWeight: 700 }}>
                      Unverified
                    </span>
                  </div>
                  <div style={{ color: '#7f1d1d', fontSize: '12px', marginTop: '2px' }}>
                    Your vendor account is unverified. <strong>Only verified vendors can create orders, request pickups, bulk import shipments, or request balance loads.</strong> Please submit your KYC documents or contact admin at +977-9857036839 to verify your store.
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <button
                  type="button"
                  onClick={() => navigate('/customer/profile')}
                  style={{
                    padding: '6px 14px',
                    borderRadius: '6px',
                    background: '#dc2626',
                    color: '#ffffff',
                    border: 'none',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Submit KYC Docs
                </button>
              </div>
            </div>
          )}

          {session?.viewingVendorAsAdmin && (
            <div
              style={{
                margin: '12px 16px 0',
                padding: '9px 14px',
                borderRadius: '8px',
                background: '#fef2f2',
                border: '1px solid #fecaca',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '8px',
                fontSize: '12.5px',
                color: '#991b1b',
              }}
            >
              <span>
                <strong>Admin View Mode:</strong> Logged into Vendor Portal (<strong>{vendorBusinessName}</strong>) without password.
              </span>
              <button
                type="button"
                onClick={handleBackToAdmin}
                style={{
                  background: '#dc2626',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '5px 12px',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                ← Back to Admin
              </button>
            </div>
          )}

          <main className="vendor-page-main">
            <Outlet
              context={{
                currentCustomer,
                staffUser,
                handleOpenCreateOrder,
                handleOpenPickupRequest,
                dateFilter,
                searchQuery,
              }}
            />
          </main>

          {/* ── Footer Bar (Matches Screenshot) ── */}
          <footer className="vendor-footer-banner">
            All Copyright reserved by R.T.C. COURIER PVT. LTD.
          </footer>
        </div>
      </div>

      {/* ── Floating Mobile Bottom Navigation Dock (<= 767px, Matches Reference) ── */}
      <nav className="vendor-mobile-bottom-nav" aria-label="Mobile quick navigation">
        <NavLink
          to="/customer/dashboard"
          className={({ isActive }) => `vendor-bottom-nav-item ${isActive ? 'active' : ''}`}
        >
          <Home size={20} strokeWidth={1.9} />
          <span>Dashboard</span>
        </NavLink>
        <button
          type="button"
          className={`vendor-bottom-nav-item ${mobileSearchOpen ? 'active' : ''}`}
          onClick={() => {
            setMobileSearchOpen((prev) => !prev);
            if (typeof window !== 'undefined') {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          }}
        >
          <Search size={20} strokeWidth={1.9} />
          <span>Search</span>
        </button>
        <div className="vendor-bottom-fab-slot">
          <button
            type="button"
            className="vendor-bottom-fab-btn"
            onClick={handleOpenCreateOrder}
            aria-label="Create New Order"
            title="Create New Order"
          >
            <Plus size={24} strokeWidth={2.2} />
          </button>
        </div>
        <NavLink
          to="/customer/orders"
          end
          className={({ isActive }) => `vendor-bottom-nav-item ${isActive ? 'active' : ''}`}
        >
          <ClipboardList size={20} strokeWidth={1.9} />
          <span>Orders</span>
        </NavLink>
        <button
          type="button"
          className={`vendor-bottom-nav-item ${mobileMenuOpen ? 'active' : ''}`}
          onClick={() => setMobileMenuOpen((prev) => !prev)}
        >
          <Menu size={20} strokeWidth={1.9} />
          <span>Menu</span>
        </button>
      </nav>

      {/* ── Unverified Restriction Modal ── */}
      {showUnverifiedModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 99999,
            padding: '16px',
          }}
          onClick={() => setShowUnverifiedModal(false)}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              maxWidth: '480px',
              width: '100%',
              padding: '28px',
              textAlign: 'center',
              boxShadow: '0 20px 40px rgba(0,0,0,0.2)',
              position: 'relative',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                width: '56px',
                height: '56px',
                borderRadius: '50%',
                background: '#fee2e2',
                color: '#dc2626',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px',
              }}
            >
              <ShieldAlert size={30} />
            </div>
            <h3 style={{ margin: '0 0 8px', fontSize: '18px', fontWeight: 800, color: '#991b1b' }}>
              Account Verification Required
            </h3>
            <p style={{ margin: '0 0 16px', color: '#475569', fontSize: '13.5px', lineHeight: 1.5 }}>
              Your vendor account is currently <strong>Unverified</strong>. Only verified merchants are authorized to create new shipments and request parcel pickups.
            </p>
            <div
              style={{
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '8px',
                padding: '12px',
                textAlign: 'left',
                fontSize: '12px',
                color: '#334155',
                marginBottom: '20px',
                lineHeight: 1.6,
              }}
            >
              <strong>Next steps to verify your account:</strong>
              <div style={{ marginTop: '4px' }}>
                1. Upload your PAN / VAT certificate under <b>Profile &gt; KYC Documents</b>.<br />
                2. Contact RTC Courier Admin at <b>+977-9857036839</b> for fast approval.
              </div>
            </div>
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
              <button
                type="button"
                onClick={() => {
                  setShowUnverifiedModal(false);
                  navigate('/customer/profile');
                }}
                style={{
                  padding: '9px 18px',
                  borderRadius: '6px',
                  background: '#dc2626',
                  color: '#ffffff',
                  border: 'none',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Submit KYC Documents
              </button>
              <button
                type="button"
                onClick={() => setShowUnverifiedModal(false)}
                style={{
                  padding: '9px 16px',
                  borderRadius: '6px',
                  background: '#f1f5f9',
                  color: '#475569',
                  border: '1px solid #cbd5e1',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
