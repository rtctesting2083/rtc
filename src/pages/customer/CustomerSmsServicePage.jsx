import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useOutletContext, useNavigate, useSearchParams } from 'react-router-dom';
import {
  MessageSquare,
  Send,
  Users,
  Wallet,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Clock,
  Sparkles,
  Search,
  Phone,
  User,
  ExternalLink,
  PlusCircle,
  Check,
  X,
  FileText,
  CreditCard,
  ShoppingBag,
} from 'lucide-react';
import { d1Api } from '../../utils/d1Api';
import './CustomerSmsServicePage.css';

const DEFAULT_TEMPLATES = [
  {
    id: 'discount',
    title: '🛍️ Discount & Festival Offer',
    text: 'Namaste {customer_name}, special discount offer just for you from {vendor_name}! Visit our store or order online today to get exclusive deals.',
  },
  {
    id: 'new_stock',
    title: '📦 New Arrival Announcement',
    text: 'Dear {customer_name}, exciting new items have arrived at {vendor_name}! Check out our fresh collection before stocks run out. Thank you!',
  },
  {
    id: 'gratitude',
    title: '🙏 Customer Appreciation',
    text: 'Dear {customer_name}, thank you for choosing {vendor_name} for your recent purchase. We value your trust and look forward to serving you again!',
  },
  {
    id: 'delivery_cod',
    title: '🚚 Order & COD Follow-up',
    text: 'Namaste {customer_name}, friendly update from {vendor_name} regarding your order parcel delivery. Please keep your cash/phone ready. - {vendor_name}',
  },
  {
    id: 'custom',
    title: '✍️ Custom Message',
    text: '',
  },
];

export function CustomerSmsServicePage() {
  const outletCtx = useOutletContext() || {};
  const currentCustomer = outletCtx.currentCustomer || { id: 15, name: 'Vendor' };
  const vendorId = Number(currentCustomer.id || 15);
  const vendorName = currentCustomer.name || 'Vendor';

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Active Tab: 'compose' | 'history'
  const [activeTab, setActiveTab] = useState('compose');

  // Wallet & Rate State
  const [walletBalance, setWalletBalance] = useState(0);
  const [smsRate, setSmsRate] = useState(1.6);
  const [walletLoading, setWalletLoading] = useState(true);

  // Stats
  const [stats, setStats] = useState({
    total_sent: 0,
    total_spent_rs: 0,
    total_recipients: 0,
  });

  // Compose State
  const [recipientMode, setRecipientMode] = useState('customers'); // 'customers' | 'manual'
  const [customerList, setCustomerList] = useState([]);
  const [customersLoading, setCustomersLoading] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomers, setSelectedCustomers] = useState([]); // array of { name, phone }
  const [manualPhones, setManualPhones] = useState('');

  // Message & Template
  const [messageText, setMessageText] = useState(
    'Namaste {customer_name}, special discount offer just for you from {vendor_name}! Order today for fast delivery.'
  );
  const [selectedTemplate, setSelectedTemplate] = useState('discount');

  // Sending State
  const [isSending, setIsSending] = useState(false);
  const [sendResult, setSendResult] = useState(null); // { success, message, ... }

  // History State
  const [logs, setLogs] = useState([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [historySearch, setHistorySearch] = useState('');
  const [selectedLogModal, setSelectedLogModal] = useState(null);

  // 1. Load Vendor Wallet and SMS History
  const fetchWalletAndStats = useCallback(async () => {
    setWalletLoading(true);
    try {
      const [walletRes, historyRes] = await Promise.all([
        d1Api.getVendorWallet(1, vendorId),
        d1Api.getVendorSmsHistory(vendorId, 1),
      ]);

      if (walletRes?.wallet) {
        setWalletBalance(Number(walletRes.wallet.balance || 0));
      }

      if (historyRes?.stats) {
        setStats({
          total_sent: historyRes.stats.total_sent || 0,
          total_spent_rs: historyRes.stats.total_spent_rs || 0,
          total_recipients: historyRes.stats.total_recipients || 0,
        });
        if (historyRes.stats.rate_per_sms) {
          setSmsRate(Number(historyRes.stats.rate_per_sms));
        }
      }

      if (Array.isArray(historyRes?.logs)) {
        setLogs(historyRes.logs);
      }
    } catch (e) {
      console.warn('Error loading vendor wallet & SMS history:', e);
    } finally {
      setWalletLoading(false);
    }
  }, [vendorId]);

  // 2. Load Customers for this Vendor
  const fetchCustomers = useCallback(async () => {
    setCustomersLoading(true);
    try {
      const data = await d1Api.getVendorCustomers(vendorId, 1, '');
      const list = Array.isArray(data) ? data : [];
      setCustomerList(list);

      // Handle URL pre-selection (e.g. ?phone=9847060846&name=Jafar)
      const queryPhone = searchParams.get('phone');
      const queryName = searchParams.get('name');
      if (queryPhone) {
        const cleanPhone = queryPhone.replace(/\D/g, '').slice(-10);
        setSelectedCustomers([
          {
            phone: cleanPhone,
            name: queryName || 'Customer',
          },
        ]);
      }
    } catch (e) {
      console.warn('Error loading vendor customers:', e);
    } finally {
      setCustomersLoading(false);
    }
  }, [vendorId, searchParams]);

  useEffect(() => {
    fetchWalletAndStats();
    fetchCustomers();
  }, [fetchWalletAndStats, fetchCustomers]);

  // Filtered customer list for selection
  const filteredCustomers = useMemo(() => {
    if (!customerSearch.trim()) return customerList;
    const q = customerSearch.toLowerCase().trim();
    return customerList.filter(
      (c) =>
        (c.name && c.name.toLowerCase().includes(q)) ||
        (c.phone && c.phone.includes(q)) ||
        (c.address && c.address.toLowerCase().includes(q))
    );
  }, [customerList, customerSearch]);

  // Resolved Final Recipients List
  const finalRecipients = useMemo(() => {
    if (recipientMode === 'customers') {
      return selectedCustomers;
    }
    // Manual numbers parsing
    const phones = manualPhones
      .split(/[\n,;]+/)
      .map((p) => p.replace(/\D/g, '').slice(-10))
      .filter((p) => p.length === 10);
    const unique = Array.from(new Set(phones));
    return unique.map((p) => ({ name: 'Customer', phone: p }));
  }, [recipientMode, selectedCustomers, manualPhones]);

  // SMS Units & Cost Calculation
  const charCount = messageText.length;
  const smsUnits = charCount <= 160 ? 1 : Math.ceil(charCount / 153);
  const totalSmsUnits = finalRecipients.length * smsUnits;
  const totalCostRs = Number((totalSmsUnits * smsRate).toFixed(2));
  const remainingBalance = Number((walletBalance - totalCostRs).toFixed(2));
  const hasSufficientBalance = walletBalance >= totalCostRs && totalCostRs > 0;
  const sendingCapacity = smsRate > 0 ? Math.floor(walletBalance / smsRate) : 0;

  // Toggle customer selection
  const handleToggleCustomer = (c) => {
    const cleanPhone = String(c.phone || '').replace(/\D/g, '').slice(-10);
    if (!cleanPhone || cleanPhone.length !== 10) return;

    setSelectedCustomers((prev) => {
      const exists = prev.some((item) => item.phone === cleanPhone);
      if (exists) {
        return prev.filter((item) => item.phone !== cleanPhone);
      }
      return [...prev, { name: c.name || 'Customer', phone: cleanPhone, address: c.address }];
    });
  };

  const handleSelectAllFiltered = () => {
    const toAdd = [];
    filteredCustomers.forEach((c) => {
      const cleanPhone = String(c.phone || '').replace(/\D/g, '').slice(-10);
      if (cleanPhone.length === 10 && !selectedCustomers.some((item) => item.phone === cleanPhone)) {
        toAdd.push({ name: c.name || 'Customer', phone: cleanPhone, address: c.address });
      }
    });
    setSelectedCustomers((prev) => [...prev, ...toAdd]);
  };

  const handleDeselectAll = () => {
    setSelectedCustomers([]);
  };

  // Template switch
  const handleSelectTemplate = (tId) => {
    setSelectedTemplate(tId);
    const t = DEFAULT_TEMPLATES.find((item) => item.id === tId);
    if (t) {
      setMessageText(t.text);
    }
  };

  // Insert variable tag
  const handleInsertTag = (tag) => {
    setMessageText((prev) => `${prev} {${tag}}`);
  };

  // Submit & Send SMS Campaign
  const handleSendCampaign = async () => {
    if (finalRecipients.length === 0) {
      alert('Please select at least one customer recipient.');
      return;
    }
    if (!messageText.trim()) {
      alert('Please enter your SMS message content.');
      return;
    }
    if (!hasSufficientBalance) {
      alert(
        `Insufficient wallet balance! You have Rs. ${walletBalance.toFixed(2)}, but sending requires Rs. ${totalCostRs.toFixed(2)}. Please top up your wallet first.`
      );
      return;
    }

    const confirmMsg = `Confirm SMS Dispatch:
• Recipients: ${finalRecipients.length} customer(s)
• Total SMS Units: ${totalSmsUnits}
• Wallet Deduction: Rs. ${totalCostRs.toFixed(2)}
• Remaining Balance: Rs. ${remainingBalance.toFixed(2)}

Do you want to proceed and send via SMS gateway?`;

    if (!window.confirm(confirmMsg)) return;

    setIsSending(true);
    setSendResult(null);

    try {
      const res = await d1Api.sendVendorSms({
        company_id: 1,
        vendor_id: vendorId,
        recipients: finalRecipients,
        message: messageText.trim(),
      });

      if (res && res.success) {
        setSendResult({
          type: 'success',
          text: res.message || `Successfully sent SMS to ${finalRecipients.length} customers!`,
          deducted: res.total_cost_rs,
          newBalance: res.new_wallet_balance,
        });

        // Update local wallet balance immediately
        if (res.new_wallet_balance !== undefined) {
          setWalletBalance(Number(res.new_wallet_balance));
        }

        // Refresh wallet and logs
        fetchWalletAndStats();

        // Reset selections if in manual mode
        if (recipientMode === 'manual') {
          setManualPhones('');
        }
      } else {
        throw new Error(res?.error || 'Failed to dispatch SMS campaign.');
      }
    } catch (err) {
      setSendResult({
        type: 'error',
        text: err.message || 'Error occurred while sending SMS.',
      });
    } finally {
      setIsSending(false);
    }
  };

  // Filter history logs
  const filteredLogs = useMemo(() => {
    if (!historySearch.trim()) return logs;
    const q = historySearch.toLowerCase().trim();
    return logs.filter(
      (l) =>
        (l.recipient_name && l.recipient_name.toLowerCase().includes(q)) ||
        (l.recipient_phone && l.recipient_phone.includes(q)) ||
        (l.message && l.message.toLowerCase().includes(q))
    );
  }, [logs, historySearch]);

  return (
    <div className="vendor-sms-container">
      {/* ── Page Header ── */}
      <div className="vendor-sms-header">
        <div className="vendor-sms-title-area">
          <h1>
            <MessageSquare size={24} color="#dc2626" />
            Vendor Customer SMS Service
          </h1>
          <p>
            Engage your customers directly with festival discounts, stock announcements, and delivery updates using your wallet balance.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button
            type="button"
            onClick={fetchWalletAndStats}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 14px',
              fontSize: '13px',
              fontWeight: 700,
              background: '#f1f5f9',
              border: '1px solid #cbd5e1',
              borderRadius: '8px',
              color: '#334155',
              cursor: 'pointer',
            }}
            title="Refresh Wallet Balance & Delivery Logs"
          >
            <RefreshCw size={14} className={walletLoading ? 'spin-icon' : ''} />
            Refresh
          </button>

          <button
            type="button"
            onClick={() => navigate('/customer/wallet-ledger')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 16px',
              fontSize: '13px',
              fontWeight: 700,
              background: '#dc2626',
              color: '#ffffff',
              border: 'none',
              borderRadius: '8px',
              cursor: 'pointer',
            }}
            title="Top up your vendor wallet"
          >
            <PlusCircle size={15} />
            + Load Wallet Balance
          </button>
        </div>
      </div>

      {/* ── Top Metric Cards ── */}
      <div className="vendor-sms-stats-grid">
        {/* 1. Wallet Balance */}
        <div className="vendor-sms-stat-card wallet-highlight">
          <div className="stat-label">
            <span>Vendor Wallet Balance</span>
            <Wallet size={16} color="#4ade80" />
          </div>
          <div className="stat-val">
            <span>Rs. {walletBalance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
          <div className="stat-sub">
            <span>Available for SMS & Services</span>
            <span
              onClick={() => navigate('/customer/wallet-ledger')}
              style={{ color: '#60a5fa', fontWeight: 700, cursor: 'pointer', textDecoration: 'underline' }}
            >
              Top-up &rarr;
            </span>
          </div>
        </div>

        {/* 2. SMS Rate */}
        <div className="vendor-sms-stat-card">
          <div className="stat-label">
            <span>SMS Rate</span>
            <CreditCard size={16} color="#64748b" />
          </div>
          <div className="stat-val" style={{ color: '#0f172a' }}>
            <span>Rs. {smsRate.toFixed(2)}</span>
            <span style={{ fontSize: '13px', color: '#64748b', fontWeight: 600 }}>/ SMS</span>
          </div>
          <div className="stat-sub">
            <span>Direct Telecom Carrier Route</span>
            <span style={{ color: '#16a34a', fontWeight: 700 }}>100% Verified</span>
          </div>
        </div>

        {/* 3. Sending Capacity */}
        <div className="vendor-sms-stat-card">
          <div className="stat-label">
            <span>Sending Capacity</span>
            <Sparkles size={16} color="#eab308" />
          </div>
          <div className="stat-val" style={{ color: sendingCapacity > 0 ? '#16a34a' : '#ef4444' }}>
            <span>~{sendingCapacity.toLocaleString()}</span>
            <span style={{ fontSize: '13px', color: '#64748b', fontWeight: 600 }}>SMS</span>
          </div>
          <div className="stat-sub">
            <span>Based on current balance</span>
            <span style={{ color: sendingCapacity > 0 ? '#16a34a' : '#dc2626', fontWeight: 600 }}>
              {sendingCapacity > 0 ? 'Ready to Send' : 'Low Balance'}
            </span>
          </div>
        </div>

        {/* 4. Total Sent */}
        <div className="vendor-sms-stat-card">
          <div className="stat-label">
            <span>Campaign Sent</span>
            <CheckCircle2 size={16} color="#3b82f6" />
          </div>
          <div className="stat-val" style={{ color: '#0f172a' }}>
            <span>{stats.total_sent.toLocaleString()}</span>
            <span style={{ fontSize: '13px', color: '#64748b', fontWeight: 600 }}>delivered</span>
          </div>
          <div className="stat-sub">
            <span>Total Spent: Rs. {stats.total_spent_rs.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
            <span style={{ color: '#64748b' }}>{stats.total_recipients} customers</span>
          </div>
        </div>
      </div>

      {/* ── Status Feedback Banner ── */}
      {sendResult && (
        <div
          style={{
            padding: '14px 18px',
            borderRadius: '10px',
            marginBottom: '20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: sendResult.type === 'success' ? '#f0fdf4' : '#fef2f2',
            border: `1px solid ${sendResult.type === 'success' ? '#bbf7d0' : '#fecaca'}`,
            color: sendResult.type === 'success' ? '#166534' : '#991b1b',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {sendResult.type === 'success' ? <CheckCircle2 size={20} color="#16a34a" /> : <AlertCircle size={20} color="#dc2626" />}
            <div>
              <div style={{ fontWeight: 700, fontSize: '14px' }}>{sendResult.text}</div>
              {sendResult.deducted !== undefined && (
                <div style={{ fontSize: '12px', marginTop: '2px', color: '#15803d' }}>
                  Rs. {sendResult.deducted.toFixed(2)} debited. Updated Wallet Balance: Rs. {sendResult.newBalance?.toFixed(2)}
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSendResult(null)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit' }}
          >
            <X size={18} />
          </button>
        </div>
      )}

      {/* ── Navigation Tabs ── */}
      <div className="vendor-sms-tabs">
        <button
          type="button"
          onClick={() => setActiveTab('compose')}
          className={`vendor-sms-tab-btn ${activeTab === 'compose' ? 'active' : ''}`}
        >
          <Send size={16} />
          <span>Compose & Send SMS</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`vendor-sms-tab-btn ${activeTab === 'history' ? 'active' : ''}`}
        >
          <Clock size={16} />
          <span>SMS Campaign History ({logs.length})</span>
        </button>
      </div>

      {/* ── Tab 1: Compose & Send ── */}
      {activeTab === 'compose' && (
        <div className="vendor-sms-main-grid">
          {/* Left Column: Form Controls */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {/* Step 1: Select Recipients */}
            <div className="vendor-sms-card">
              <div className="vendor-sms-card-title">
                <Users size={18} color="#dc2626" />
                <span>1. Select Customer Recipients</span>
                <span
                  style={{
                    marginLeft: 'auto',
                    fontSize: '12px',
                    fontWeight: 700,
                    padding: '3px 9px',
                    borderRadius: '12px',
                    background: finalRecipients.length > 0 ? '#eff6ff' : '#f1f5f9',
                    color: finalRecipients.length > 0 ? '#1d4ed8' : '#64748b',
                  }}
                >
                  {finalRecipients.length} Recipient{finalRecipients.length !== 1 ? 's' : ''} Selected
                </span>
              </div>

              {/* Mode Toggle */}
              <div className="vendor-sms-mode-toggle">
                <button
                  type="button"
                  onClick={() => setRecipientMode('customers')}
                  className={`vendor-sms-mode-btn ${recipientMode === 'customers' ? 'active' : ''}`}
                >
                  <Users size={14} />
                  <span>From My Customers ({customerList.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRecipientMode('manual')}
                  className={`vendor-sms-mode-btn ${recipientMode === 'manual' ? 'active' : ''}`}
                >
                  <Phone size={14} />
                  <span>Manual Mobile Numbers</span>
                </button>
              </div>

              {/* Mode A: Customers Checklist */}
              {recipientMode === 'customers' && (
                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                      marginBottom: '10px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ position: 'relative', flex: 1, minWidth: '220px' }}>
                      <Search
                        size={14}
                        color="#94a3b8"
                        style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }}
                      />
                      <input
                        type="text"
                        placeholder="Search customer by name, mobile, address..."
                        value={customerSearch}
                        onChange={(e) => setCustomerSearch(e.target.value)}
                        style={{
                          width: '100%',
                          boxSizing: 'border-box',
                          padding: '7px 10px 7px 30px',
                          fontSize: '12.5px',
                          border: '1px solid #cbd5e1',
                          borderRadius: '6px',
                          outline: 'none',
                        }}
                      />
                    </div>

                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        type="button"
                        onClick={handleSelectAllFiltered}
                        style={{
                          fontSize: '11.5px',
                          fontWeight: 700,
                          padding: '6px 12px',
                          background: '#eff6ff',
                          color: '#2563eb',
                          border: '1px solid #bfdbfe',
                          borderRadius: '6px',
                          cursor: 'pointer',
                        }}
                      >
                        Select All ({filteredCustomers.length})
                      </button>
                      <button
                        type="button"
                        onClick={handleDeselectAll}
                        style={{
                          fontSize: '11.5px',
                          fontWeight: 700,
                          padding: '6px 12px',
                          background: '#f8fafc',
                          color: '#64748b',
                          border: '1px solid #e2e8f0',
                          borderRadius: '6px',
                          cursor: 'pointer',
                        }}
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  {customersLoading ? (
                    <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
                      Loading your customer list...
                    </div>
                  ) : filteredCustomers.length === 0 ? (
                    <div
                      style={{
                        padding: '24px',
                        textAlign: 'center',
                        color: '#64748b',
                        fontSize: '13px',
                        background: '#f8fafc',
                        borderRadius: '8px',
                      }}
                    >
                      No customers found matching &quot;{customerSearch}&quot;.
                    </div>
                  ) : (
                    <div className="vendor-sms-customer-list-box">
                      {filteredCustomers.map((c) => {
                        const cleanPhone = String(c.phone || '').replace(/\D/g, '').slice(-10);
                        const isChecked = selectedCustomers.some((item) => item.phone === cleanPhone);

                        return (
                          <div
                            key={c.id || cleanPhone}
                            onClick={() => handleToggleCustomer(c)}
                            className={`vendor-sms-customer-row ${isChecked ? 'selected' : ''}`}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => {}}
                                style={{ cursor: 'pointer', width: '16px', height: '16px' }}
                              />
                              <div>
                                <div style={{ fontWeight: 700, color: '#0f172a' }}>{c.name || 'Customer'}</div>
                                <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                                  {c.phone} &bull; {c.address || c.city || 'Nepal'}
                                </div>
                              </div>
                            </div>

                            {c.total_orders > 0 && (
                              <span
                                style={{
                                  fontSize: '11px',
                                  fontWeight: 600,
                                  padding: '2px 8px',
                                  borderRadius: '10px',
                                  background: '#f1f5f9',
                                  color: '#475569',
                                }}
                              >
                                {c.total_orders} Order{c.total_orders !== 1 ? 's' : ''}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Mode B: Manual Phone Numbers */}
              {recipientMode === 'manual' && (
                <div>
                  <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
                    Enter 10-Digit Mobile Numbers (comma or newline separated):
                  </label>
                  <textarea
                    rows={4}
                    placeholder="e.g. 9847060846, 9857036839, 9801234567"
                    value={manualPhones}
                    onChange={(e) => setManualPhones(e.target.value)}
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      border: '1px solid #cbd5e1',
                      borderRadius: '8px',
                      padding: '10px',
                      fontSize: '13px',
                      fontFamily: 'monospace',
                      outline: 'none',
                    }}
                  />
                  <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '4px' }}>
                    Valid numbers detected: <b>{finalRecipients.length}</b> numbers
                  </div>
                </div>
              )}
            </div>

            {/* Step 2: Message Content */}
            <div className="vendor-sms-card">
              <div className="vendor-sms-card-title">
                <FileText size={18} color="#dc2626" />
                <span>2. Compose Message</span>
              </div>

              {/* Quick Template Chips */}
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#475569', marginBottom: '8px' }}>
                Load Pre-Made Templates:
              </div>
              <div className="vendor-sms-template-chips">
                {DEFAULT_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleSelectTemplate(tpl.id)}
                    className={`vendor-sms-template-chip ${selectedTemplate === tpl.id ? 'active' : ''}`}
                  >
                    {tpl.title}
                  </button>
                ))}
              </div>

              {/* Text Area */}
              <textarea
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                placeholder="Type your message here..."
                className="vendor-sms-textarea"
                rows={5}
              />

              {/* Tag Insertions & Character Counter */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginTop: '8px' }}>
                <div className="vendor-sms-tags-container">
                  <span>Insert Tag:</span>
                  <button type="button" onClick={() => handleInsertTag('customer_name')} className="vendor-sms-tag-btn">
                    + &#123;customer_name&#125;
                  </button>
                  <button type="button" onClick={() => handleInsertTag('vendor_name')} className="vendor-sms-tag-btn">
                    + &#123;vendor_name&#125;
                  </button>
                  <button type="button" onClick={() => handleInsertTag('phone')} className="vendor-sms-tag-btn">
                    + &#123;phone&#125;
                  </button>
                </div>

                <div style={{ fontSize: '12px', fontWeight: 700, color: charCount > 160 ? '#d97706' : '#64748b' }}>
                  {charCount} / {smsUnits * 160} chars &bull; <b>{smsUnits} SMS Unit{smsUnits !== 1 ? 's' : ''}</b>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Cost Breakdown & Wallet Deduction Card */}
          <div>
            <div className="vendor-sms-summary-card">
              <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a', margin: '0 0 16px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Wallet size={18} color="#dc2626" />
                Wallet Deduction Summary
              </h3>

              <div className="vendor-sms-summary-row">
                <span>Selected Recipients</span>
                <span style={{ fontWeight: 700, color: '#0f172a' }}>{finalRecipients.length} customer(s)</span>
              </div>

              <div className="vendor-sms-summary-row">
                <span>SMS Units per message</span>
                <span style={{ fontWeight: 700, color: '#0f172a' }}>{smsUnits} SMS ({charCount} chars)</span>
              </div>

              <div className="vendor-sms-summary-row">
                <span>Total SMS Units</span>
                <span style={{ fontWeight: 700, color: '#0f172a' }}>{totalSmsUnits} units</span>
              </div>

              <div className="vendor-sms-summary-row">
                <span>Carrier Rate</span>
                <span style={{ fontWeight: 700, color: '#0f172a' }}>Rs. {smsRate.toFixed(2)} / SMS</span>
              </div>

              <div className="vendor-sms-summary-row total">
                <span>Total Wallet Cost</span>
                <span>Rs. {totalCostRs.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>

              <div style={{ margin: '14px 0', padding: '12px', borderRadius: '8px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', marginBottom: '6px' }}>
                  <span style={{ color: '#64748b' }}>Current Wallet Balance:</span>
                  <span style={{ fontWeight: 700, color: '#0f172a' }}>
                    Rs. {walletBalance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px' }}>
                  <span style={{ color: '#64748b' }}>Balance After Sending:</span>
                  <span
                    style={{
                      fontWeight: 800,
                      color: remainingBalance >= 0 ? '#16a34a' : '#dc2626',
                    }}
                  >
                    Rs. {remainingBalance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
              </div>

              {/* Insufficient Balance Alert */}
              {!hasSufficientBalance && totalCostRs > 0 && (
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '8px',
                    background: '#fef2f2',
                    border: '1px solid #fecaca',
                    color: '#991b1b',
                    fontSize: '12px',
                    marginBottom: '14px',
                    lineHeight: '1.4',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 800, marginBottom: '4px' }}>
                    <AlertCircle size={15} color="#dc2626" />
                    Insufficient Wallet Balance!
                  </div>
                  You need <b>Rs. {(totalCostRs - walletBalance).toFixed(2)}</b> more to send this campaign. Please load your wallet balance first.
                  <button
                    type="button"
                    onClick={() => navigate('/customer/wallet-ledger')}
                    style={{
                      display: 'block',
                      width: '100%',
                      marginTop: '8px',
                      padding: '7px',
                      background: '#dc2626',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '6px',
                      fontWeight: 700,
                      fontSize: '12px',
                      cursor: 'pointer',
                    }}
                  >
                    Go to Wallet Ledger & Top up
                  </button>
                </div>
              )}

              {/* Send Button */}
              <button
                type="button"
                onClick={handleSendCampaign}
                disabled={isSending || !hasSufficientBalance || finalRecipients.length === 0}
                className="vendor-sms-send-btn"
              >
                {isSending ? (
                  <>
                    <RefreshCw size={16} className="spin-icon" />
                    <span>Debiting Wallet & Sending...</span>
                  </>
                ) : (
                  <>
                    <Send size={16} />
                    <span>Send SMS (Deduct Rs. {totalCostRs.toFixed(2)})</span>
                  </>
                )}
              </button>

              <div style={{ fontSize: '11px', color: '#64748b', textAlign: 'center', marginTop: '10px' }}>
                Carrier cost is debited directly from your vendor wallet upon submission.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Tab 2: History & Logs ── */}
      {activeTab === 'history' && (
        <div className="vendor-sms-card" style={{ padding: '0', overflow: 'hidden' }}>
          <div
            style={{
              padding: '16px 20px',
              borderBottom: '1px solid #e2e8f0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px',
            }}
          >
            <div>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
                Vendor Customer SMS Logs
              </h3>
              <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#64748b' }}>
                All SMS campaigns and messages sent to your customers with wallet deduction records.
              </p>
            </div>

            <div style={{ position: 'relative', width: '280px' }}>
              <Search
                size={14}
                color="#94a3b8"
                style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }}
              />
              <input
                type="text"
                placeholder="Search history by name, phone, message..."
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  padding: '7px 10px 7px 30px',
                  fontSize: '12.5px',
                  border: '1px solid #cbd5e1',
                  borderRadius: '6px',
                  outline: 'none',
                }}
              />
            </div>
          </div>

          {logsLoading ? (
            <div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>
              <RefreshCw size={20} className="spin-icon" style={{ margin: '0 auto 8px' }} />
              <div>Loading SMS logs...</div>
            </div>
          ) : filteredLogs.length === 0 ? (
            <div style={{ padding: '48px 24px', textAlign: 'center', color: '#64748b' }}>
              <MessageSquare size={36} color="#94a3b8" style={{ margin: '0 auto 10px' }} />
              <div style={{ fontWeight: 700, fontSize: '14px', color: '#1e293b' }}>No SMS logs found</div>
              <p style={{ fontSize: '12.5px', margin: '4px 0 16px' }}>
                You have not sent any customer SMS messages yet. Start your first campaign!
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('compose')}
                style={{
                  padding: '8px 16px',
                  fontSize: '13px',
                  fontWeight: 700,
                  background: '#dc2626',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: 'pointer',
                }}
              >
                + Compose New SMS
              </button>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="vendor-sms-table">
                <thead>
                  <tr>
                    <th>S.N.</th>
                    <th>Date & Time</th>
                    <th>Customer Name</th>
                    <th>Recipient Mobile</th>
                    <th>Message Preview</th>
                    <th>SMS Units</th>
                    <th>Cost Debited</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLogs.map((log, idx) => (
                    <tr key={log.id || idx}>
                      <td style={{ color: '#64748b', fontWeight: 600 }}>{idx + 1}</td>
                      <td style={{ fontSize: '12px', whiteSpace: 'nowrap' }}>
                        {log.created_at ? log.created_at.replace('T', ' ').slice(0, 19) : '—'}
                      </td>
                      <td style={{ fontWeight: 700, color: '#0f172a' }}>{log.recipient_name || 'Customer'}</td>
                      <td style={{ fontFamily: 'monospace', fontWeight: 700, color: '#2563eb' }}>{log.recipient_phone}</td>
                      <td>
                        <div
                          onClick={() => setSelectedLogModal(log)}
                          style={{
                            maxWidth: '260px',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            cursor: 'pointer',
                            color: '#0f172a',
                          }}
                          title="Click to view full message"
                        >
                          {log.message}
                        </div>
                      </td>
                      <td style={{ textAlign: 'center', fontWeight: 700 }}>{log.sms_units || 1}</td>
                      <td style={{ fontWeight: 800, color: '#dc2626' }}>
                        Rs. {(log.cost_rs || 1.6).toFixed(2)}
                      </td>
                      <td>
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            padding: '3px 8px',
                            borderRadius: '12px',
                            background: log.status === 'sent' ? '#dcfce7' : '#fee2e2',
                            color: log.status === 'sent' ? '#166534' : '#991b1b',
                          }}
                        >
                          {log.status === 'sent' ? 'Delivered' : 'Failed'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── Message Detail Modal ── */}
      {selectedLogModal && (
        <div className="vendor-sms-modal-backdrop" onClick={() => setSelectedLogModal(null)}>
          <div className="vendor-sms-modal" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>SMS Message Details</h3>
              <button
                type="button"
                onClick={() => setSelectedLogModal(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ marginBottom: '12px', fontSize: '13px' }}>
              <div style={{ color: '#64748b', fontSize: '11.5px', textTransform: 'uppercase', fontWeight: 700 }}>Recipient</div>
              <div style={{ fontWeight: 800, color: '#0f172a', marginTop: '2px' }}>
                {selectedLogModal.recipient_name || 'Customer'} ({selectedLogModal.recipient_phone})
              </div>
            </div>

            <div style={{ marginBottom: '12px' }}>
              <div style={{ color: '#64748b', fontSize: '11.5px', textTransform: 'uppercase', fontWeight: 700, marginBottom: '4px' }}>Message Text</div>
              <div
                style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '8px',
                  padding: '12px',
                  fontSize: '13.5px',
                  lineHeight: '1.5',
                  color: '#0f172a',
                  whiteSpace: 'pre-wrap',
                }}
              >
                {selectedLogModal.message}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', color: '#64748b', borderTop: '1px solid #f1f5f9', paddingTop: '10px' }}>
              <span>Cost Debited: <b>Rs. {(selectedLogModal.cost_rs || 1.6).toFixed(2)}</b></span>
              <span>Units: <b>{selectedLogModal.sms_units || 1} SMS</b></span>
              <span>Status: <b style={{ color: '#16a34a' }}>{selectedLogModal.status}</b></span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
