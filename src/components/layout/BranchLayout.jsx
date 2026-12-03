import React, { useState, useEffect, useRef } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Home,
  Package,
  Inbox,
  Search,
  FileText,
  Banknote,
  Bike,
  Users,
  Building2,
  UserCheck,
  Bell,
  MapPin,
  BarChart3,
  LogOut,
  Key,
  ChevronDown,
  PlusCircle,
  Navigation,
  Wallet,
  Edit3,
  Folder,
  CreditCard,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCompany } from '../../context/CompanyContext';
import { useModal } from '../../context/ModalContext';
import { initialsFor } from '../../utils/helpers';
import { ThemeToggleBtn } from '../common/ThemeToggleBtn';
import { BranchBankDetailsModal } from '../branch/BranchBankDetailsModal';
import { BranchChangePasswordModal } from '../branch/BranchChangePasswordModal';
import { BranchMakePaymentModal } from '../branch/BranchMakePaymentModal';
import logoImg from '../../assets/logo-transparent.png';
import '../../pages/company/AdminDashboard.css';

export function BranchLayout() {
  const { session, logout, exitBranchViewAsAdmin } = useAuth();
  const { company, branches, isPortalMenuEnabled } = useCompany();
  const { openModal, closeModal } = useModal();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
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

  const handleToggleSidebar = () => {
    if (window.innerWidth < 900) {
      setMobileMenuOpen((prev) => !prev);
    } else {
      setSidebarCollapsed((prev) => !prev);
    }
  };

  const currentBranch = (branches || []).find((b) => b.id === Number(session?.branchId));
  const staffUser = currentBranch && session?.staffUserId
    ? (currentBranch.staffUsers || []).find((u) => u.id === Number(session.staffUserId))
    : null;

  const staffRole = staffUser && currentBranch
    ? (currentBranch.staffRoles || []).find((r) => r.id === Number(staffUser.role_id))
    : null;

  const allowedPermissions = staffRole ? staffRole.permissions : null;
  const isAllowed = (key) => !allowedPermissions || allowedPermissions.includes(key);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleBackToAdmin = () => {
    exitBranchViewAsAdmin();
    navigate('/company/branches');
  };

  const handleOpenBankDetails = () => {
    openModal(
      'Edit Bank Details',
      <BranchBankDetailsModal currentBranch={currentBranch} onClose={closeModal} />,
      'medium'
    );
  };

  const handleOpenDocuments = () => {
    navigate('/branch/documents');
  };

  const handleOpenChangePassword = () => {
    openModal(
      'Change Password',
      <BranchChangePasswordModal currentBranch={currentBranch} onClose={closeModal} />,
      'medium'
    );
  };

  const handleOpenTerms = () => {
    navigate('/branch/terms');
  };

  const handleOpenMakePayment = () => {
    openModal(
      'Make Payment / Remit Funds',
      <BranchMakePaymentModal currentBranch={currentBranch} onClose={closeModal} />,
      'medium'
    );
  };

  const closeMobileMenu = () => {
    setMobileMenuOpen(false);
  };

  if (!currentBranch) {
    return <div className="p-4" style={{ color: 'var(--theme-color, #dc2626)', fontWeight: 600 }}>Branch not found. Please log in again.</div>;
  }

  const label = staffUser ? `${staffUser.name} (${staffRole?.name || 'Staff'})` : currentBranch.name;

  const navItems = [
    { key: 'overview', menuKey: 'overview', label: 'Overview', Icon: Home, path: '/branch/overview' },
    { key: 'create-order', menuKey: 'create_order', label: 'Create New Order', Icon: PlusCircle, path: '/branch/orders/create' },
    { key: 'notices', menuKey: 'notices', label: 'Notice Board', Icon: Bell, path: '/branch/notices' },
    { key: 'shipments', menuKey: 'shipments', label: 'Shipments', Icon: Package, path: '/branch/shipments' },
    { key: 'received-shipments', menuKey: 'received_shipments', label: 'Received Shipment', Icon: Inbox, path: '/branch/received-shipments' },
    { key: 'track', menuKey: 'track', label: 'Track Package', Icon: Search, path: '/branch/track' },
    { key: 'shipment-report', menuKey: 'shipment_report', label: 'Shipment Report', Icon: FileText, path: '/branch/reports' },
    { key: 'vendor-wise-report', menuKey: 'vendor_wise_report', label: 'Vendor Wise Report', Icon: BarChart3, path: '/branch/vendor-wise-report' },
    { key: 'location-report', menuKey: 'location_report', label: 'Location Report', Icon: MapPin, path: '/branch/location-report' },
    { key: 'cod-settlement', menuKey: 'cod_settlement', label: 'COD Settlement', Icon: Banknote, path: '/branch/cod-settlement' },
    { key: 'commission-wallet', menuKey: 'commission_wallet', label: 'Wallets & Earnings', Icon: Wallet, path: '/branch/commission-wallet' },
    { key: 'riders', menuKey: 'riders', label: 'Branch Riders', Icon: Bike, path: '/branch/riders' },
    { key: 'gps-live', menuKey: 'gps_live', label: 'Live GPS Tracking', Icon: Navigation, path: '/branch/gps/live' },
    { key: 'gps-reports', menuKey: 'gps_reports', label: 'GPS Route Reports', Icon: Navigation, path: '/branch/gps/reports' },
    { key: 'customers', menuKey: 'vendors', label: 'Vendors', Icon: Users, path: '/branch/vendors' },
    { key: 'profile', menuKey: 'profile', label: 'Branch Profile', Icon: Building2, path: '/branch/profile' },
    { key: 'user-management', menuKey: 'user_management', label: 'User Management', Icon: UserCheck, path: '/branch/users' },
  ];

  const isMenuVisible = (item) => {
    if (!isAllowed(item.key)) return false;
    if (isPortalMenuEnabled && !isPortalMenuEnabled('branch', item.menuKey || item.key)) {
      return false;
    }
    return true;
  };

  return (
    <div className={`admin-app-container ${sidebarCollapsed ? 'sidebar-is-collapsed' : ''}`}>
      {/* Mobile Backdrop */}
      {mobileMenuOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.4)',
            zIndex: 22,
          }}
          onClick={closeMobileMenu}
          aria-hidden="true"
        />
      )}

      {/* Left White Sidebar */}
      <aside className={`admin-sidebar ${mobileMenuOpen ? 'mobile-open' : ''} ${sidebarCollapsed ? 'collapsed' : ''}`}>
        <div>
          <div className="admin-brand-card">
            <img
              src={company?.logo_url || logoImg}
              alt={company?.name || 'RTC Logo'}
              className="admin-brand-logo"
              style={{ objectFit: 'contain' }}
            />
            <h3>{company?.name || 'R.T.C Courier'}</h3>
            <p>{currentBranch.name}</p>
          </div>

          <nav className="admin-nav">
            {navItems.map(
              (item) => {
                const IconComp = item.Icon;
                return (
                  isMenuVisible(item) && (
                    <NavLink
                      key={item.key}
                      to={item.path}
                      onClick={closeMobileMenu}
                      className={({ isActive }) => `admin-nav-link ${isActive ? 'active' : ''}`}
                    >
                      <span className="admin-nav-icon">
                        <IconComp size={16} strokeWidth={2} />
                      </span>
                      <span>{item.label}</span>
                    </NavLink>
                  )
                );
              }
            )}

            <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid #f1f5f9' }}>
              <button
                type="button"
                onClick={handleLogout}
                className="admin-nav-link"
                style={{
                  width: '100%',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: '#dc2626',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '10px 14px',
                  borderRadius: '6px',
                }}
              >
                <span className="admin-nav-icon">
                  <LogOut size={16} strokeWidth={2} color="#dc2626" />
                </span>
                <span>Log out</span>
              </button>
            </div>
          </nav>
        </div>

        <div className="admin-sidebar-footer">
          <div className="admin-sidebar-footer-user">
            Branch: <b>{label}</b>
          </div>
          <div className="admin-sidebar-footer-actions">
            <button
              type="button"
              className="admin-sidebar-btn"
              onClick={handleLogout}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                fontWeight: 700,
                color: '#dc2626',
              }}
            >
              <LogOut size={13} />
              <span>Log out</span>
            </button>
            {session?.viewingBranchAsAdmin && (
              <button
                type="button"
                className="admin-sidebar-btn"
                onClick={handleBackToAdmin}
                style={{ color: 'var(--theme-color, #dc2626)' }}
              >
                Back to Admin
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="admin-main-wrap">
        {/* Top Red Bar */}
        <header className="admin-topbar">
          <div className="admin-topbar-left">
            <button
              type="button"
              className={`admin-mobile-menu-btn ${sidebarCollapsed ? 'is-collapsed' : ''}`}
              onClick={handleToggleSidebar}
              aria-label="Toggle Navigation Sidebar"
              title="Toggle Navigation Sidebar"
            >
              ☰
            </button>
            <span className="admin-topbar-title">
              {company?.name || 'RTC'} · {currentBranch.name} Hub
            </span>
          </div>

          <div className="admin-topbar-right" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ThemeToggleBtn variant="pill" style={{ marginRight: '2px' }} />

            {/* + Create Order Button */}
            {(!isPortalMenuEnabled || isPortalMenuEnabled('branch', 'create_order')) && (
              <button
                type="button"
                className="vendor-btn-create-order"
                onClick={() => navigate('/branch/orders/create')}
                style={{
                  backgroundColor: 'var(--theme-color, #dc2626)',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '7px 16px',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: '0 2px 4px rgba(220, 38, 38, 0.25)',
                  transition: 'all 0.15s ease',
                }}
              >
                + Create Order
              </button>
            )}

            {(!isPortalMenuEnabled || isPortalMenuEnabled('branch', 'notices')) && (
              <button
                type="button"
                className="admin-topbar-bell"
                title="Notice Board & Advisories"
                onClick={() => navigate('/branch/notices')}
              >
                🔔
                <span className="admin-topbar-badge">1</span>
              </button>
            )}

            {/* Back to Admin Button if viewing branch as admin */}
            {session?.viewingBranchAsAdmin && (
              <button
                type="button"
                onClick={handleBackToAdmin}
                style={{
                  background: '#ffffff',
                  border: '1px solid #fee2e2',
                  color: '#dc2626',
                  padding: '6px 12px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
                }}
              >
                Back to Admin
              </button>
            )}

            {/* Prominent Log out Button on Branch Topbar */}
            <button
              type="button"
              onClick={handleLogout}
              style={{
                background: '#ffffff',
                border: '1px solid #fee2e2',
                color: '#dc2626',
                padding: '6px 14px',
                borderRadius: '8px',
                fontSize: '12.5px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
                transition: 'all 0.15s ease',
              }}
              title="Log out of Branch Portal"
            >
              <LogOut size={14} color="#dc2626" />
              <span>Log out</span>
            </button>

            {/* Branch User Profile Pill with Dropdown (Matches Vendor Portal Screenshot) */}
            <div ref={profileDropdownRef} style={{ position: 'relative' }}>
              <div
                className="admin-topbar-user"
                onClick={() => setUserDropdownOpen((prev) => !prev)}
                style={{ cursor: 'pointer' }}
                title={`Logged in as: ${currentBranch.name}`}
              >
                <span className="admin-topbar-avatar">
                  {initialsFor(currentBranch.name)}
                </span>
                <span
                  className="admin-topbar-username"
                  style={{ maxWidth: '150px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                >
                  {staffUser ? staffUser.name : currentBranch.name}
                </span>
                <ChevronDown
                  size={13}
                  color="#ffffff"
                  style={{
                    marginLeft: '2px',
                    opacity: 0.9,
                    transform: userDropdownOpen ? 'rotate(180deg)' : 'none',
                    transition: 'transform 0.15s ease',
                  }}
                />
              </div>

              {userDropdownOpen && (
                <div
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 10px)',
                    right: 0,
                    background: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '10px',
                    boxShadow: '0 10px 28px rgba(15, 23, 42, 0.16)',
                    minWidth: '225px',
                    padding: '6px 0 8px',
                    zIndex: 200,
                  }}
                >
                  {/* Speech Bubble Pointer */}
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

                  {/* Header: Your ID */}
                  <div
                    style={{
                      padding: '10px 18px 8px',
                      fontSize: '13.5px',
                      fontWeight: 600,
                      color: '#475569',
                      borderBottom: '1px solid #f1f5f9',
                      userSelect: 'none',
                    }}
                  >
                    Your ID: {currentBranch?.branch_code || currentBranch?.id}
                  </div>

                  {/* 1. Edit Bank Details */}
                  {(!isPortalMenuEnabled || isPortalMenuEnabled('branch', 'edit_bank_details')) && (
                    <button
                      type="button"
                      onClick={() => {
                        setUserDropdownOpen(false);
                        handleOpenBankDetails();
                      }}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '9px 18px',
                        background: 'transparent',
                        border: 'none',
                        textAlign: 'left',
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
                    </button>
                  )}

                  {/* 2. My Documents */}
                  {(!isPortalMenuEnabled || isPortalMenuEnabled('branch', 'my_documents')) && (
                    <button
                      type="button"
                      onClick={() => {
                        setUserDropdownOpen(false);
                        handleOpenDocuments();
                      }}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '9px 18px',
                        background: 'transparent',
                        border: 'none',
                        textAlign: 'left',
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
                    </button>
                  )}

                  {/* 3. Change Password */}
                  {(!isPortalMenuEnabled || isPortalMenuEnabled('branch', 'change_password')) && (
                    <button
                      type="button"
                      onClick={() => {
                        setUserDropdownOpen(false);
                        handleOpenChangePassword();
                      }}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '9px 18px',
                        background: 'transparent',
                        border: 'none',
                        textAlign: 'left',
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
                    </button>
                  )}

                  {/* 4. Terms & Conditions */}
                  {(!isPortalMenuEnabled || isPortalMenuEnabled('branch', 'terms_conditions')) && (
                    <button
                      type="button"
                      onClick={() => {
                        setUserDropdownOpen(false);
                        handleOpenTerms();
                      }}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '9px 18px',
                        background: 'transparent',
                        border: 'none',
                        textAlign: 'left',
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
                      <span>Terms &amp; Conditions</span>
                    </button>
                  )}

                  {/* 5. Make Payment */}
                  {(!isPortalMenuEnabled || isPortalMenuEnabled('branch', 'make_payment')) && (
                    <button
                      type="button"
                      onClick={() => {
                        setUserDropdownOpen(false);
                        handleOpenMakePayment();
                      }}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '9px 18px',
                        background: 'transparent',
                        border: 'none',
                        textAlign: 'left',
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
                    </button>
                  )}

                  <div style={{ borderTop: '1px solid #f1f5f9', margin: '5px 0' }} />

                  {/* 6. Log Out */}
                  <button
                    type="button"
                    onClick={() => {
                      setUserDropdownOpen(false);
                      handleLogout();
                    }}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      padding: '9px 18px',
                      background: 'transparent',
                      border: 'none',
                      textAlign: 'left',
                      fontSize: '13px',
                      color: '#dc2626',
                      fontWeight: 600,
                      cursor: 'pointer',
                      transition: 'all 0.1s ease',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = '#fef2f2')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    <LogOut size={15} color="#dc2626" style={{ flexShrink: 0 }} />
                    <span>Log Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Viewport content */}
        <main className="admin-content">
          <Outlet context={{ currentBranch, staffUser }} />
        </main>
      </div>
    </div>
  );
}
