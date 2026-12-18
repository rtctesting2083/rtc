import React, { useState, useEffect, useRef } from 'react';
import {
  Truck,
  CheckCircle2,
  AlertCircle,
  Search,
  DollarSign,
  Send,
  Loader2,
  RefreshCw,
  ShieldCheck,
  ChevronDown,
  MapPin,
} from 'lucide-react';
import { ncmApi } from '../../integrations/ncm/ncmApi';
import { useCompany } from '../../context/CompanyContext';
import { NCM_DELIVERY_TYPES, NCM_ORDER_TYPES } from '../../integrations/ncm/types';

export function NcmHandoverModal({ shipment, onClose, onSuccess }) {
  const { findBranch } = useCompany() || {};
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [ncmConfig, setNcmConfig] = useState(null);

  // Form Fields
  const [receiverName, setReceiverName] = useState(shipment?.receiver_name || '');
  const [receiverPhone, setReceiverPhone] = useState(
    String(shipment?.receiver_phone || shipment?.receiver_contact || '').replace(/\D/g, '')
  );
  const [receiverPhone2, setReceiverPhone2] = useState(
    String(shipment?.receiver_phone2 || shipment?.alt_phone || '').replace(/\D/g, '')
  );
  const [deliveryAddress, setDeliveryAddress] = useState(
    shipment?.delivery_address || shipment?.receiver_address || ''
  );
  const [orderType, setOrderType] = useState(
    /exchange/i.test(shipment?.order_type || '')
      ? 'exchange_order'
      : /return/i.test(shipment?.order_type || '')
      ? 'return_order'
      : 'delivery_order'
  );
  const [deliveryType, setDeliveryType] = useState('Door2Door');
  const [codAmount, setCodAmount] = useState(Number(shipment?.cod_amount || 0));
  const [weight, setWeight] = useState(Number(shipment?.weight_kg || shipment?.weight || 1));
  const [packageDesc, setPackageDesc] = useState(
    shipment?.package_description || shipment?.product_category || 'Courier Parcel'
  );
  const [instruction, setInstruction] = useState(shipment?.notes || '');

  // Branches & Multi-Branch Sender Accounts
  const [allBranches, setAllBranches] = useState([]);
  const [senderAccounts, setSenderAccounts] = useState([]);

  // From Branch (Origin)
  const [fromSearch, setFromSearch] = useState('');
  const [selectedFromBranch, setSelectedFromBranch] = useState(null);
  const [fromOpen, setFromOpen] = useState(false);
  const fromRef = useRef(null);

  // To Branch (Destination)
  const [toSearch, setToSearch] = useState('');
  const [selectedToBranch, setSelectedToBranch] = useState(null);
  const [toOpen, setToOpen] = useState(false);
  const toRef = useRef(null);

  // Rate Estimation
  const [estimatedRate, setEstimatedRate] = useState(null);
  const [isEstimating, setIsEstimating] = useState(false);
  const [rateError, setRateError] = useState('');

  // Submission
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successResult, setSuccessResult] = useState(null);

  useEffect(() => {
    const onDown = (e) => {
      if (fromRef.current && !fromRef.current.contains(e.target)) setFromOpen(false);
      if (toRef.current && !toRef.current.contains(e.target)) setToOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const cleanTitle = (name) =>
    String(name || '')
      .replace(/\s*\([^)]*\)\s*/g, '')
      .replace(/\b(Sub-Metropolitan|Metropolitan|Rural Municipality|Municipality|Branch|Hub|City)\b/gi, '')
      .trim();

  const matchNcmBranch = (branches, candidates) => {
    const list = candidates.map((c) => String(c || '').trim().toLowerCase()).filter(Boolean);
    // 1. Exact branch name match
    for (const c of list) {
      const exact = branches.find((b) => String(b.branch_name || '').toLowerCase() === c);
      if (exact) return exact;
    }
    // 2. Branch name appears as a word/phrase inside candidate (e.g. "Tinkune Kathmandu" -> "TINKUNE")
    for (const c of list) {
      if (c.length < 3) continue;
      const tokens = c.split(/[\s,/\-()]+/).filter((t) => t.length >= 3);
      for (const tok of tokens) {
        const tokExact = branches.find((b) => String(b.branch_name || '').toLowerCase() === tok);
        if (tokExact) return tokExact;
      }
      const contained = branches.find((b) => {
        const bn = String(b.branch_name || '').toLowerCase();
        return bn.length >= 4 && c.includes(bn);
      });
      if (contained) return contained;
    }
    // 3. Covered areas match for specific locality words (e.g. "Baneshwor" -> "TINKUNE")
    for (const c of list) {
      if (c.length < 4) continue;
      const tokens = c.split(/[\s,/\-()]+/).filter((t) => t.length >= 4);
      for (const tok of tokens) {
        const areaMatch = branches.find((b) => String(b.areas_covered || '').toLowerCase().includes(tok));
        if (areaMatch) return areaMatch;
      }
    }
    // 4. Generic district fallback
    for (const c of list) {
      if (c.length < 3) continue;
      const distMatch = branches.find((b) => String(b.district || '').toLowerCase() === c);
      if (distMatch) return distMatch;
    }
    return null;
  };

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const [cfgRes, brRes, accRes] = await Promise.all([
          ncmApi.getSettings(),
          ncmApi.getBranches(''),
          ncmApi.getSenderAccounts().catch(() => ({ accounts: [] })),
        ]);
        if (!active) return;

        const cfg = cfgRes?.settings || null;
        setNcmConfig(cfg);
        if (cfg?.default_delivery_type) setDeliveryType(cfg.default_delivery_type);
        if (cfg?.is_prepaid_account) setCodAmount(0);

        const branches = brRes?.branches || [];
        setAllBranches(branches);
        setSenderAccounts((accRes?.accounts || []).filter((a) => a.is_active !== 0));

        if (branches.length > 0) {
          const origObj =
            (shipment?.current_branch_id && findBranch ? findBranch(shipment.current_branch_id) : null) ||
            (shipment?.branch_id && findBranch ? findBranch(shipment.branch_id) : null);
          const fromCands = [
            cleanTitle(shipment?.orig_branch_name || origObj?.name),
            origObj?.district || shipment?.orig_branch_district || '',
            cfg?.default_from_branch || 'BUTWAL',
          ];
          const fromMatch = matchNcmBranch(branches, fromCands) || branches[0];
          if (fromMatch) {
            setSelectedFromBranch(fromMatch);
            setFromSearch(fromMatch.branch_name);
          }

          const destObj =
            shipment?.destination_branch_id && findBranch ? findBranch(shipment.destination_branch_id) : null;
          const toCands = [
            shipment?.delivery_address || shipment?.receiver_address || '',
            cleanTitle(shipment?.dest_branch_name || destObj?.name),
            destObj?.district || shipment?.dest_branch_district || '',
          ];
          const toMatch = matchNcmBranch(branches, toCands);
          if (toMatch) {
            setSelectedToBranch(toMatch);
            setToSearch(toMatch.branch_name);
          }
        }
      } catch (err) {
        if (active) setErrorMsg('Failed to initialize NCM 3PL module: ' + err.message);
      } finally {
        if (active) setLoadingConfig(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [shipment]);

  const filteredFromBranches = allBranches
    .filter((b) => {
      const q = fromSearch.trim().toLowerCase();
      if (!q) return true;
      return (
        String(b.branch_name || '').toLowerCase().includes(q) ||
        String(b.district || '').toLowerCase().includes(q) ||
        String(b.areas_covered || '').toLowerCase().includes(q)
      );
    })
    .slice(0, 40);

  const filteredToBranches = allBranches
    .filter((b) => {
      const q = toSearch.trim().toLowerCase();
      if (!q) return true;
      return (
        String(b.branch_name || '').toLowerCase().includes(q) ||
        String(b.district || '').toLowerCase().includes(q) ||
        String(b.areas_covered || '').toLowerCase().includes(q)
      );
    })
    .slice(0, 40);

  const matchedSenderAccount = senderAccounts.find(
    (a) => String(a.branch_name || '').toUpperCase() === String(selectedFromBranch?.branch_name || fromSearch || '').toUpperCase()
  );

  const effectivePrepaid = Boolean(ncmConfig?.is_prepaid_account || matchedSenderAccount?.is_prepaid_account || orderType === 'return_order');

  const handleEstimateRate = async () => {
    const fbr = selectedFromBranch?.branch_name || fromSearch.trim().toUpperCase();
    const tbr = selectedToBranch?.branch_name || toSearch.trim().toUpperCase();
    if (!fbr || !tbr) {
      setRateError('Select both From Branch and Destination Branch first.');
      return;
    }
    setIsEstimating(true);
    setRateError('');
    try {
      const res = await ncmApi.estimateRate({
        from_branch: fbr,
        to_branch: tbr,
        delivery_type: deliveryType,
        weight: Number(weight || 1),
        sender_account_id: matchedSenderAccount?.id || undefined,
      });
      setEstimatedRate(res?.data || null);
    } catch (err) {
      setRateError(err.message || 'Could not estimate NCM shipping rate.');
    } finally {
      setIsEstimating(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const fbr = (selectedFromBranch?.branch_name || fromSearch || '').trim().toUpperCase();
    const tbr = (selectedToBranch?.branch_name || toSearch || '').trim().toUpperCase();

    if (!fbr) {
      setErrorMsg('Please select an NCM From (Origin) Branch.');
      return;
    }
    if (!tbr) {
      setErrorMsg('Please select an NCM Destination Branch.');
      return;
    }
    if (!receiverName.trim() || !receiverPhone.trim()) {
      setErrorMsg('Receiver Name and Phone are required.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await ncmApi.dispatchOrders([
        {
          internal_shipment_id: String(shipment?.id || ''),
          order_reference_id: shipment?.tracking_number || `RTC-${shipment?.id}`,
          order_type: orderType,
          from_branch: fbr,
          to_branch: tbr,
          delivery_type: deliveryType,
          sender_account_id: matchedSenderAccount?.id || undefined,
          receiver_name: receiverName.trim(),
          receiver_phone: receiverPhone.trim(),
          receiver_phone2: receiverPhone2.trim(),
          delivery_address: deliveryAddress.trim() || tbr,
          cod_amount: effectivePrepaid ? 0 : Math.max(0, Number(codAmount || 0)),
          weight: Math.max(0.1, Number(weight || 1)),
          package_description: packageDesc.trim() || 'Courier Parcel',
          instruction: instruction.trim(),
          estimated_delivery_charge: Number(estimatedRate?.charge || 0),
        },
      ]);

      if (res?.dispatched?.length > 0) {
        setSuccessResult(res.dispatched[0]);
        setTimeout(() => {
          onSuccess?.(res.dispatched[0]);
        }, 900);
      } else {
        const rawErr = res?.errors?.[0]?.error || res?.message || 'NCM dispatch failed.';
        setErrorMsg(typeof rawErr === 'string' ? rawErr : JSON.stringify(rawErr));
      }
    } catch (err) {
      const msg = err?.message;
      setErrorMsg(typeof msg === 'string' && msg !== '[object Object]' ? msg : 'Failed to dispatch order to NCM.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loadingConfig) {
    return (
      <div style={{ padding: '36px 20px', textAlign: 'center', color: '#64748b' }}>
        <Loader2 size={24} className="animate-spin" style={{ margin: '0 auto 8px', color: '#dc2626' }} />
        <div style={{ fontSize: '13px', fontWeight: 600 }}>Loading NCM 3PL branches &amp; settings...</div>
      </div>
    );
  }

  if (successResult) {
    return (
      <div style={{ padding: '24px 16px', textAlign: 'center' }}>
        <div
          style={{
            width: '54px',
            height: '54px',
            borderRadius: '50%',
            background: '#dcfce7',
            color: '#16a34a',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 12px',
          }}
        >
          <CheckCircle2 size={30} />
        </div>
        <h3 style={{ margin: '0 0 6px', fontSize: '17px', fontWeight: 800, color: '#0f172a' }}>
          Dispatched to Nepal Can Move (NCM)!
        </h3>
        <div style={{ fontSize: '13px', color: '#475569', marginBottom: '12px' }}>
          NCM Order ID:{' '}
          <strong style={{ fontFamily: 'monospace', color: '#dc2626', fontSize: '15px' }}>
            #{successResult.ncm_order_id}
          </strong>
        </div>
        <div style={{ fontSize: '12px', color: '#64748b' }}>
          Route: <strong>{successResult.from_branch}</strong> → <strong>{successResult.to_branch}</strong> ({successResult.delivery_type})
        </div>
      </div>
    );
  }

  const fieldStyle = {
    width: '100%',
    height: '38px',
    padding: '0 11px',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    fontSize: '13px',
    color: '#0f172a',
    background: '#ffffff',
    boxSizing: 'border-box',
  };

  const labelStyle = {
    display: 'block',
    fontSize: '11.5px',
    fontWeight: 700,
    color: '#334155',
    marginBottom: '4px',
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* Environment & Account Banner */}
      <div
        style={{
          padding: '10px 14px',
          borderRadius: '10px',
          background: '#f8fafc',
          border: '1px solid #e2e8f0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '8px',
          fontSize: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <ShieldCheck size={16} color="#16a34a" />
          <span>
            Environment:{' '}
            <strong style={{ color: ncmConfig?.environment === 'PRODUCTION' ? '#b91c1c' : '#0369a1' }}>
              {ncmConfig?.environment || 'PRODUCTION'}
            </strong>
          </span>
          {matchedSenderAccount ? (
            <span style={{ background: '#dcfce7', color: '#15803d', padding: '2px 8px', borderRadius: '999px', fontWeight: 700, fontSize: '11px' }}>
              Branch Account: {matchedSenderAccount.account_label || matchedSenderAccount.branch_name}
            </span>
          ) : (
            <span style={{ background: '#e0f2fe', color: '#0369a1', padding: '2px 8px', borderRadius: '999px', fontWeight: 700, fontSize: '11px' }}>
              Primary NCM API Token
            </span>
          )}
        </div>
        <div style={{ fontFamily: 'monospace', fontWeight: 700, color: '#dc2626' }}>
          Ref: {shipment?.tracking_number || `RTC-${shipment?.id}`}
        </div>
      </div>

      {errorMsg && (
        <div
          style={{
            padding: '10px 12px',
            borderRadius: '8px',
            background: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#991b1b',
            fontSize: '12.5px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <AlertCircle size={16} style={{ flexShrink: 0 }} />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* From Branch & To Branch */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '12px' }}>
        <div ref={fromRef} style={{ position: 'relative' }}>
          <label style={labelStyle}>From Branch (Origin NCM Hub) *</label>
          <div style={{ position: 'relative' }}>
            <input
              type="text"
              style={{ ...fieldStyle, paddingRight: '30px', fontWeight: 600 }}
              placeholder="Search NCM origin branch..."
              value={fromSearch}
              onFocus={() => setFromOpen(true)}
              onChange={(e) => {
                setFromSearch(e.target.value);
                setSelectedFromBranch(null);
                setFromOpen(true);
              }}
            />
            <ChevronDown
              size={14}
              color="#64748b"
              style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
            />
          </div>
          {fromOpen && (
            <div
              style={{
                position: 'absolute',
                top: '100%',
                left: 0,
                right: 0,
                marginTop: '4px',
                background: '#ffffff',
                border: '1px solid #cbd5e1',
                borderRadius: '8px',
                boxShadow: '0 10px 25px rgba(15,23,42,0.12)',
                maxHeight: '210px',
                overflowY: 'auto',
                zIndex: 50,
              }}
            >
              {filteredFromBranches.map((b) => (
                <button
                  key={b.branch_name}
                  type="button"
                  onClick={() => {
                    setSelectedFromBranch(b);
                    setFromSearch(b.branch_name);
                    setFromOpen(false);
                  }}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    padding: '8px 10px',
                    border: 'none',
                    borderBottom: '1px solid #f1f5f9',
                    background: selectedFromBranch?.branch_name === b.branch_name ? '#eff6ff' : '#ffffff',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '12.5px', color: '#0f172a' }}>
                    {b.branch_name}{' '}
                    {b.district && <span style={{ fontWeight: 500, color: '#64748b' }}>({b.district})</span>}
                  </div>
                  {b.areas_covered && (
                    <div style={{ fontSize: '11px', color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {b.areas_covered}
                    </div>
                  )}
                </button>
              ))}
              {filteredFromBranches.length === 0 && (
                <div style={{ padding: '10px', fontSize: '12px', color: '#94a3b8' }}>No branch matched.</div>
              )}
            </div>
          )}
        </div>

        <div ref={toRef} style={{ position: 'relative' }}>
          <label style={labelStyle}>Destination Branch (To NCM Hub) *</label>
          <div style={{ position: 'relative' }}>
            <input
              type="text"
              style={{ ...fieldStyle, paddingRight: '30px', fontWeight: 600 }}
              placeholder="Search destination NCM branch..."
              value={toSearch}
              onFocus={() => setToOpen(true)}
              onChange={(e) => {
                setToSearch(e.target.value);
                setSelectedToBranch(null);
                setToOpen(true);
              }}
            />
            <MapPin
              size={14}
              color="#dc2626"
              style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
            />
          </div>
          {toOpen && (
            <div
              style={{
                position: 'absolute',
                top: '100%',
                left: 0,
                right: 0,
                marginTop: '4px',
                background: '#ffffff',
                border: '1px solid #cbd5e1',
                borderRadius: '8px',
                boxShadow: '0 10px 25px rgba(15,23,42,0.12)',
                maxHeight: '210px',
                overflowY: 'auto',
                zIndex: 50,
              }}
            >
              {filteredToBranches.map((b) => (
                <button
                  key={b.branch_name}
                  type="button"
                  onClick={() => {
                    setSelectedToBranch(b);
                    setToSearch(b.branch_name);
                    setToOpen(false);
                  }}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    padding: '8px 10px',
                    border: 'none',
                    borderBottom: '1px solid #f1f5f9',
                    background: selectedToBranch?.branch_name === b.branch_name ? '#fef2f2' : '#ffffff',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '12.5px', color: '#0f172a' }}>
                    {b.branch_name}{' '}
                    {b.district && <span style={{ fontWeight: 500, color: '#64748b' }}>({b.district})</span>}
                  </div>
                  {b.areas_covered && (
                    <div style={{ fontSize: '11px', color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {b.areas_covered}
                    </div>
                  )}
                </button>
              ))}
              {filteredToBranches.length === 0 && (
                <div style={{ padding: '10px', fontSize: '12px', color: '#94a3b8' }}>No branch matched.</div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Order Type, Delivery Type & Live Rate Estimator */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
        <div>
          <label style={labelStyle}>Order Type</label>
          <select style={fieldStyle} value={orderType} onChange={(e) => setOrderType(e.target.value)}>
            {NCM_ORDER_TYPES.map((ot) => (
              <option key={ot.id} value={ot.id}>
                {ot.title}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label style={labelStyle}>Delivery Service Type</label>
          <select style={fieldStyle} value={deliveryType} onChange={(e) => setDeliveryType(e.target.value)}>
            {NCM_DELIVERY_TYPES.map((dt) => (
              <option key={dt.id} value={dt.id}>
                {dt.title}
              </option>
            ))}
          </select>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
          <button
            type="button"
            onClick={handleEstimateRate}
            disabled={isEstimating}
            style={{
              height: '38px',
              borderRadius: '8px',
              border: '1px solid #0284c7',
              background: '#eff6ff',
              color: '#0369a1',
              fontSize: '12.5px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
            }}
          >
            {isEstimating ? <RefreshCw size={14} className="animate-spin" /> : <DollarSign size={14} />}
            <span>{isEstimating ? 'Checking NCM Rate...' : 'Estimate NCM Rate'}</span>
          </button>
        </div>
      </div>

      {(estimatedRate || rateError) && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: '8px',
            background: rateError ? '#fffbeb' : '#f0fdf4',
            border: `1px solid ${rateError ? '#fde68a' : '#86efac'}`,
            color: rateError ? '#92400e' : '#166534',
            fontSize: '12.5px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          {rateError ? (
            <span>Rate estimate note: {rateError}</span>
          ) : (
            <>
              <span>
                Estimated NCM Shipping Fee ({estimatedRate.creation} → {estimatedRate.destination}, {estimatedRate.delivery_type}):
              </span>
              <strong style={{ fontSize: '14px' }}>NPR {Number(estimatedRate.charge || 0).toLocaleString()}</strong>
            </>
          )}
        </div>
      )}

      {/* Receiver Info */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
        <div>
          <label style={labelStyle}>Receiver Full Name *</label>
          <input style={fieldStyle} value={receiverName} onChange={(e) => setReceiverName(e.target.value)} required />
        </div>
        <div>
          <label style={labelStyle}>Receiver Phone *</label>
          <input style={fieldStyle} value={receiverPhone} onChange={(e) => setReceiverPhone(e.target.value)} required />
        </div>
        <div>
          <label style={labelStyle}>Alternative Phone</label>
          <input style={fieldStyle} value={receiverPhone2} onChange={(e) => setReceiverPhone2(e.target.value)} placeholder="Optional" />
        </div>
      </div>

      <div>
        <label style={labelStyle}>Full Delivery Address *</label>
        <input style={fieldStyle} value={deliveryAddress} onChange={(e) => setDeliveryAddress(e.target.value)} required />
      </div>

      {/* COD, Weight & Package */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '12px' }}>
        <div>
          <label style={labelStyle}>COD Amount (NPR)</label>
          <input
            type="number"
            min="0"
            style={{ ...fieldStyle, background: effectivePrepaid ? '#f1f5f9' : '#ffffff', fontWeight: 700 }}
            value={effectivePrepaid ? 0 : codAmount}
            disabled={effectivePrepaid}
            onChange={(e) => setCodAmount(Number(e.target.value || 0))}
          />
        </div>
        <div>
          <label style={labelStyle}>Weight (KG)</label>
          <input
            type="number"
            step="0.1"
            min="0.1"
            style={fieldStyle}
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
          />
        </div>
        <div>
          <label style={labelStyle}>Package Contents</label>
          <input style={fieldStyle} value={packageDesc} onChange={(e) => setPackageDesc(e.target.value)} />
        </div>
      </div>

      <div>
        <label style={labelStyle}>Delivery Instructions (Optional)</label>
        <input
          style={fieldStyle}
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          placeholder="e.g., Call receiver before delivery, fragile item..."
        />
      </div>

      {/* Action Buttons */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px', paddingTop: '12px', borderTop: '1px solid #f1f5f9' }}>
        <button
          type="button"
          onClick={onClose}
          style={{
            padding: '9px 16px',
            borderRadius: '8px',
            border: '1px solid #cbd5e1',
            background: '#ffffff',
            color: '#334155',
            fontSize: '13px',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          style={{
            padding: '9px 18px',
            borderRadius: '8px',
            border: 'none',
            background: 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)',
            color: '#ffffff',
            fontSize: '13px',
            fontWeight: 700,
            cursor: isSubmitting ? 'wait' : 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            boxShadow: '0 4px 12px rgba(220,38,38,0.24)',
          }}
        >
          {isSubmitting ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
          <span>{isSubmitting ? 'Dispatching to NCM...' : 'Dispatch Order to NCM'}</span>
        </button>
      </div>
    </form>
  );
}
