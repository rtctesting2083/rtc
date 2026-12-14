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
  User,
  Phone,
  MessageSquare,
  Globe,
} from 'lucide-react';
import { d1Api } from '../../utils/d1Api';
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
  const { company, branches, isPortalMenuEnabled, helplineNumber, helplineLabel } = useCompany();
  const { openModal, closeModal } = useModal();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isChatEnabled, setIsChatEnabled] = useState(false);
  const [chatUnreadCount, setChatUnreadCount] = useState(0);

  useEffect(() => {
    let mounted = true;
    const cid = Number(company?.id || 1);
    const activeBranchId = Number(session?.branchId || 0);
    const checkChatConfig = () => {
      d1Api
        .getChatConfig(cid, activeBranchId ? { branchId: activeBranchId, role: 'BRANCH' } : {})
        .then((res) => {
          if (!mounted) return;
          const cfg = res?.config || res || {};
          setIsChatEnabled(Boolean(cfg.is_chat_enabled));
          if (res?.branch_unread_count !== undefined) {
            setChatUnreadCount(Math.max(0, Number(res.branch_unread_count || 0)));
          }
        })
        .catch(() => {});
    };
    const handleUnreadEvent = (ev) => {
      if (!mounted) return;
      if (ev?.detail?.role === 'BRANCH' && ev.detail.unreadCount !== undefined) {
        setChatUnreadCount(Math.max(0, Number(ev.detail.unreadCount || 0)));
      }
    };
    const handleVisibility = () => {
      if (!document.hidden) checkChatConfig();
    };
    checkChatConfig();
    window.addEventListener('rtc-chat-unread-updated', handleUnreadEvent);
    document.addEventListener('visibilitychange', handleVisibility);
    const timer = setInterval(() => {
      if (!document.hidden) checkChatConfig();
    }, 20000);
    return () => {
      mounted = false;
      clearInterval(timer);
      window.removeEventListener('rtc-chat-unread-updated', handleUnreadEvent);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [company?.id, session?.branchId]);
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

  // Lightweight Branch Online Presence heartbeat (35s interval while visible, immediate offline on unload/close)
  useEffect(() => {
    const activeBranchId = Number(session?.branchId || 0);
    if (!activeBranchId || session?.type !== 'branch' || session?.viewingBranchAsAdmin) return undefined;

    const cid = Number(company?.id || 1);
    const activeUserLabel = staffUser
      ? `${staffUser.name}${staffRole?.name ? ` (${staffRole.name})` : ''}`
      : (currentBranch?.contact_person || 'Branch Manager');

    const sendPing = (force = false) => {
      if (typeof document !== 'undefined' && document.hidden && !force) return;
      d1Api.pingBranchPresence({
        branchId: activeBranchId,
        companyId: cid,
        activeUserName: activeUserLabel,
        force,
      });
    };

    const handleVisibility = () => {
      if (!document.hidden) {
        sendPing(true);
      }
    };

    const handleUnload = () => {
      d1Api.markBranchOffline({ branchId: activeBranchId, companyId: cid, useBeacon: true });
    };

    sendPing(true);
    const heartbeatTimer = setInterval(() => sendPing(false), 35000);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handleUnload);
    window.addEventListener('beforeunload', handleUnload);

    return () => {
      clearInterval(heartbeatTimer);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handleUnload);
      window.removeEventListener('beforeunload', handleUnload);
    };
  }, [session?.branchId, session?.type, session?.viewingBranchAsAdmin, company?.id, staffUser?.name, staffRole?.name, currentBranch?.contact_person]);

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

  const handleOpenProfile = () => {
    navigate('/branch/profile');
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
    { key: 'admin-chat', menuKey: 'admin_chat', label: 'Admin Chat', Icon: MessageSquare, path: '/branch/chat' },
    { key: 'shipments', menuKey: 'shipments', label: 'Shipments', Icon: Package, path: '/branch/shipments' },
    { key: 'received-shipments', menuKey: 'received_shipments', label: 'Received Shipment', Icon: Inbox, path: '/branch/received-shipments' },
    { key: 'international', menuKey: 'international_courier', label: 'International Courier', Icon: Globe, path: '/branch/international' },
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
    { key: 'user-management', menuKey: 'user_management', label: 'User Management', Icon: UserCheck, path: '/branch/users' },
  ];

  const isMenuVisible = (item) => {
    if (item.key === 'admin-chat') {
      if (!isChatEnabled) return false;
      if (isPortalMenuEnabled && !isPortalMenuEnabled('branch', item.menuKey || item.key)) {
        return false;
      }
      return true;
    }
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
                const badgeCount = item.key === 'admin-chat' ? chatUnreadCount : 0;
                return (
                  isMenuVisible(item) && (
                    <NavLink
                      key={item.key}
                      to={item.path}
                      onClick={closeMobileMenu}
                      className={({ isActive }) => `admin-nav-link ${isActive ? 'active' : ''}`}
                      title={badgeCount > 0 ? `${item.label} (${badgeCount} unseen)` : item.label}
                    >
                      <span className="admin-nav-icon" style={{ position: 'relative' }}>
                        <IconComp size={16} strokeWidth={2} />
                        {badgeCount > 0 && sidebarCollapsed && (
                          <span
                            style={{
                              position: 'absolute',
                              top: '-5px',
                              right: '-6px',
                              minWidth: '15px',
                              height: '15px',
                              padding: '0 3px',
                              borderRadius: '999px',
                              background: '#dc2626',
                              color: '#ffffff',
                              fontSize: '9.5px',
                              fontWeight: 800,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              lineHeight: 1,
                              boxShadow: '0 0 0 1.5px #ffffff',
                            }}
                          >
                            {badgeCount > 99 ? '99+' : badgeCount}
                          </span>
                        )}
                      </span>
                      <span>{item.label}</span>
                      {badgeCount > 0 && !sidebarCollapsed && (
                        <span
                          aria-label={`${badgeCount} unseen messages`}
                          style={{
                            marginLeft: 'auto',
                            minWidth: '20px',
                            height: '20px',
                            padding: '0 6px',
                            borderRadius: '999px',
                            background: '#dc2626',
                            color: '#ffffff',
                            fontSize: '11px',
                            fontWeight: 800,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            lineHeight: 1,
                            boxShadow: '0 2px 6px rgba(220, 38, 38, 0.35)',
                          }}
                        >
                          {badgeCount > 99 ? '99+' : badgeCount}
                        </span>
                      )}
                    </NavLink>
                  )
                );
              }
            )}

          </nav>
        </div>

        <div className="admin-sidebar-footer">
          <div className="admin-sidebar-footer-user">
            Branch: <b>{label}</b>
          </div>
            <div className="admin-sidebar-footer-actions">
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
            {helplineNumber && (
              <a
                href={`tel:${String(helplineNumber).replace(/[^\d+]/g, '')}`}
                className="admin-topbar-title"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  textDecoration: 'none',
                  color: '#ffffff',
                  background: 'rgba(255, 255, 255, 0.14)',
                  border: '1px solid rgba(255, 255, 255, 0.25)',
                  padding: '5px 12px',
                  borderRadius: '999px',
                  fontSize: '13px',
                  fontWeight: 700,
                  letterSpacing: '0.01em',
                  whiteSpace: 'nowrap',
                }}
                title={`Call ${helplineLabel || 'Helpline'}: ${helplineNumber}`}
              >
                <Phone size={14} strokeWidth={2.3} />
                <span>{helplineLabel || 'Helpline'}: {helplineNumber}</span>
              </a>
            )}
          </div>

          <div className="admin-topbar-right" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ThemeToggleBtn variant="pill" style={{ marginRight: '2px' }} />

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

            {/* Branch User Profile Icon Button with Dropdown */}
            <div ref={profileDropdownRef} style={{ position: 'relative' }}>
              <button
                type="button"
                className="admin-topbar-user"
                onClick={() => setUserDropdownOpen((prev) => !prev)}
                style={{
                  cursor: 'pointer',
                  padding: '4px 8px 4px 4px',
                  gap: '4px',
                  border: '1px solid rgba(255, 255, 255, 0.25)',
                }}
                aria-label="Branch Account Menu"
                title={`Logged in as: ${staffUser ? staffUser.name : currentBranch.name}`}
              >
                <span
                  className="admin-topbar-avatar"
                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                >
                  <User size={16} strokeWidth={2.2} />
                </span>
                <ChevronDown
                  size={13}
                  color="#ffffff"
                  style={{
                    opacity: 0.9,
                    transform: userDropdownOpen ? 'rotate(180deg)' : 'none',
                    transition: 'transform 0.15s ease',
                  }}
                />
              </button>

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

                  {/* 0. Branch Profile */}
                  {isAllowed('profile') && (!isPortalMenuEnabled || isPortalMenuEnabled('branch', 'profile')) && (
                    <button
                      type="button"
                      onClick={() => {
                        setUserDropdownOpen(false);
                        handleOpenProfile();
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
                      <Building2 size={15} color="#475569" style={{ flexShrink: 0 }} />
                      <span>Branch Profile</span>
                    </button>
                  )}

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
