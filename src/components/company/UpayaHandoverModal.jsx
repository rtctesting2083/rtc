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
  X,
  ShieldCheck,
  ChevronDown,
} from 'lucide-react';
import { upayaApi } from '../../integrations/upaya/upayaApi';
import { UPAYA_SERVICE_TYPES, UPAYA_ORDER_TYPES } from '../../integrations/upaya/types';

export function UpayaHandoverModal({ shipment, onClose, onSuccess }) {
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [upayaConfig, setUpayaConfig] = useState(null);

  // Form Fields
  const [receiverName, setReceiverName] = useState(shipment?.receiver_name || '');
  const [receiverContact, setReceiverContact] = useState(
    String(shipment?.receiver_phone || shipment?.receiver_contact || '').replace(/\D/g, '')
  );
  const [receiverAddress, setReceiverAddress] = useState(
    shipment?.delivery_address || shipment?.receiver_address || ''
  );
  const [receiverLandmark, setReceiverLandmark] = useState(shipment?.receiver_landmark || '');
  const [orderType, setOrderType] = useState(
    /exchange/i.test(shipment?.order_type || '') ? 'exchange_order' :
    /return/i.test(shipment?.order_type || '') ? 'return_order' : 'delivery_order'
  );
  const [serviceTypeId, setServiceTypeId] = useState(3);
  const [productPrice, setProductPrice] = useState(
    shipment?.item_value || shipment?.product_price || shipment?.cod_amount || 1000
  );
  const [codAmount, setCodAmount] = useState(shipment?.cod_amount || 0);
  const [weight, setWeight] = useState(shipment?.weight_kg || shipment?.weight || 1);
  const [clientNote, setClientNote] = useState(shipment?.notes || '');

  // Area & Destination Branch Selection & Search
  const [areaSearch, setAreaSearch] = useState('');
  const [areaOptions, setAreaOptions] = useState([]);
  const [selectedArea, setSelectedArea] = useState(null);
  const [isSearchingArea, setIsSearchingArea] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [upayaHubs, setUpayaHubs] = useState([]);
  const [selectedHubFilter, setSelectedHubFilter] = useState('all');
  const [totalLocationsCount, setTotalLocationsCount] = useState(1874);
  const areaSearchRef = useRef(null);

  // Categories
  const [categories, setCategories] = useState([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState(1);

  // Exchange Order fields
  const [returnProductName, setReturnProductName] = useState(shipment?.return_product_name || '');
  const [returnProductWeight, setReturnProductWeight] = useState(shipment?.return_product_weight || 1);
  const [returnItemValue, setReturnItemValue] = useState(shipment?.return_item_value || 1000);

  // Rate Estimation
  const [estimatedRate, setEstimatedRate] = useState(null);
  const [isEstimating, setIsEstimating] = useState(false);

  // Submission State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successResult, setSuccessResult] = useState(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event) {
      if (areaSearchRef.current && !areaSearchRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Pre-load all destination branches and hubs on modal mount
  useEffect(() => {
    upayaApi.getLocations('', 'all').then((res) => {
      if (res?.locations && res.locations.length > 0) {
        setAreaOptions(res.locations);
      }
      if (res?.hubs && res.hubs.length > 0) {
        setUpayaHubs(res.hubs);
      }
      if (res?.total) {
        setTotalLocationsCount(res.total);
      }
    }).catch(() => {});
  }, []);

  // Load initial settings & categories, and auto-match area & category from shipment
  useEffect(() => {
    async function init() {
      try {
        const [settingsRes, catRes] = await Promise.all([
          upayaApi.getSettings(),
          upayaApi.getCategories(),
        ]);
        if (settingsRes?.settings) {
          setUpayaConfig(settingsRes.settings);
          setServiceTypeId(settingsRes.settings.default_service_type_id || 3);
          if (settingsRes.settings.is_prepaid_account) {
            setCodAmount(0);
          }
        }
        if (catRes?.categories) {
          setCategories(catRes.categories);
          // Match product category if shipment provides one
          if (shipment?.product_category) {
            const match = catRes.categories.find(
              (c) =>
                c.category_name.toLowerCase() === shipment.product_category.toLowerCase() ||
                shipment.product_category.toLowerCase().includes(c.category_name.toLowerCase()) ||
                c.category_name.toLowerCase().includes(shipment.product_category.toLowerCase())
            );
            if (match) {
              setSelectedCategoryId(match.category_id);
            }
          }
        }

        // Auto-match delivery address to cached Upaya areas
        const rawAddr = shipment?.delivery_address || shipment?.receiver_address || '';
        if (rawAddr && rawAddr.length >= 3) {
          try {
            const firstSegment = rawAddr.split(',')[0].split('-')[0].trim();
            const res = await upayaApi.getLocations(firstSegment || rawAddr);
            const locs = res?.locations || [];
            if (locs.length > 0) {
              const exact = locs.find(
                (l) =>
                  l.area_name.toLowerCase() === rawAddr.toLowerCase() ||
                  rawAddr.toLowerCase().includes(l.area_name.toLowerCase()) ||
                  l.area_name.toLowerCase().includes(rawAddr.toLowerCase())
              );
              if (exact) {
                setSelectedArea(exact);
                setAreaSearch(exact.search_title || exact.area_name);
                handleEstimateRate(exact.location_id);
              } else {
                setAreaOptions(locs);
              }
            }
          } catch (locErr) {
            console.warn('Address auto-match error:', locErr.message);
          }
        }
      } catch (err) {
        setErrorMsg('Failed to initialize Upaya module: ' + err.message);
      } finally {
        setLoadingConfig(false);
      }
    }
    init();
  }, [shipment]);

  // Search Area & Destination Branches Autocomplete
  const handleAreaSearch = async (term, hub = selectedHubFilter) => {
    setAreaSearch(term);
    setIsSearchingArea(true);
    setDropdownOpen(true);
    try {
      const res = await upayaApi.getLocations(term, hub);
      setAreaOptions(res?.locations || []);
      if (res?.hubs && res.hubs.length > 0) {
        setUpayaHubs(res.hubs);
      }
      if (res?.total) {
        setTotalLocationsCount(res.total);
      }
    } catch {
      setAreaOptions([]);
    } finally {
      setIsSearchingArea(false);
    }
  };

  const handleSelectHubFilter = (hubName) => {
    setSelectedHubFilter(hubName);
    handleAreaSearch(areaSearch, hubName);
  };

  const handleClearArea = () => {
    setSelectedArea(null);
    setAreaSearch('');
    setEstimatedRate(null);
    handleAreaSearch('', selectedHubFilter);
    setDropdownOpen(true);
  };

  // Estimate Rate when Area or Weight changes
  const handleEstimateRate = async (locationId = selectedArea?.location_id) => {
    if (!locationId) return;
    setIsEstimating(true);
    try {
      const res = await upayaApi.estimateRate({
        initial_weight: Number(weight) || 1,
        location_id: Number(locationId),
        service_type_id: Number(serviceTypeId),
        order_type: orderType,
      });
      setEstimatedRate(res?.data || res);
    } catch (err) {
      console.warn('Rate estimate failed:', err.message);
    } finally {
      setIsEstimating(false);
    }
  };

  const handleSelectArea = (loc) => {
    setSelectedArea(loc);
    setAreaSearch(loc.search_title || loc.area_name);
    setDropdownOpen(false);
    handleEstimateRate(loc.location_id);
  };

  // Submit Dispatch
  const handleSubmitDispatch = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!selectedArea) {
      setErrorMsg('Please search and select a valid Upaya destination area.');
      return;
    }

    const cleanPhone = String(receiverContact).replace(/\D/g, '');
    if (cleanPhone.length !== 10) {
      setErrorMsg('Receiver contact phone number must be exactly 10 digits.');
      return;
    }

    const isPrepaid = Boolean(upayaConfig?.is_prepaid_account);
    const finalCod = (isPrepaid || orderType === 'return_order') ? 0 : Number(codAmount);

    const refId = String(shipment?.tracking_number || shipment?.id || `RTC_${Date.now()}`)
      .replace(/[^a-zA-Z0-9_ ]/g, '_')
      .substring(0, 250);

    const orderPayload = {
      internal_shipment_id: String(shipment?.id || refId),
      order_reference_id: refId,
      receiver_name: receiverName.trim(),
      receiver_contact: cleanPhone,
      receiver_address: receiverAddress.trim(),
      receiver_landmark: receiverLandmark.trim() || undefined,
      area_id: selectedArea.area_id,
      service_type_id: Number(serviceTypeId),
      product_category_id: Number(selectedCategoryId),
      product_price: Math.max(1, Number(productPrice)),
      cod_amount: finalCod,
      weight: Math.max(0.1, Number(weight)),
      order_type: orderType,
      client_note: clientNote.trim() || undefined,
    };

    if (orderType === 'exchange_order') {
      orderPayload.return_product_name = returnProductName || 'Exchanged Item';
      orderPayload.return_product_weight = Number(returnProductWeight) || 1;
      orderPayload.return_product_category_id = Number(selectedCategoryId);
      orderPayload.return_item_value = Number(returnItemValue) || 1000;
    }

    setIsSubmitting(true);
    try {
      const res = await upayaApi.dispatchOrders(orderPayload);
      setSuccessResult(res);
      if (onSuccess) {
        onSuccess(res);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to dispatch order to Upaya.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loadingConfig) {
    return (
      <div style={{ padding: '30px', textAlign: 'center', color: '#64748b' }}>
        <Loader2 className="animate-spin" size={24} style={{ margin: '0 auto 8px' }} />
        <div>Connecting to Upaya 3PL module...</div>
      </div>
    );
  }

  return (
    <div style={{ padding: '4px 0', fontSize: '13px', color: '#1e293b' }}>
      {/* Success banner */}
      {successResult ? (
        <div style={{ padding: '24px', textAlign: 'center' }}>
          <div style={{ width: '56px', height: '56px', borderRadius: '50%', background: '#dcfce7', color: '#15803d', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
            <CheckCircle2 size={32} />
          </div>
          <h3 style={{ margin: '0 0 8px', fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>
            Handover Successfully Dispatched!
          </h3>
          <p style={{ margin: '0 0 16px', color: '#475569', fontSize: '13px' }}>
            {successResult.message}
          </p>

          <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '8px', border: '1px solid #e2e8f0', maxWidth: '420px', margin: '0 auto 20px', textAlign: 'left' }}>
            <div style={{ marginBottom: '6px' }}>
              <span style={{ color: '#64748b', fontSize: '12px' }}>Upaya Tracking Code:</span>{' '}
              <strong style={{ color: '#dc2626', fontSize: '14px', fontFamily: 'monospace' }}>
                {successResult.orders?.[0]?.trackingCode || 'Dispatched'}
              </strong>
            </div>
            <div style={{ marginBottom: '6px' }}>
              <span style={{ color: '#64748b', fontSize: '12px' }}>Order Reference:</span>{' '}
              <strong>{successResult.orders?.[0]?.orderReferenceId}</strong>
            </div>
            <div>
              <span style={{ color: '#64748b', fontSize: '12px' }}>Status:</span>{' '}
              <span style={{ background: '#fef3c7', color: '#b45309', padding: '2px 6px', borderRadius: '4px', fontSize: '11px', fontWeight: 700 }}>
                Unassigned Pickup
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={{ padding: '9px 24px', background: '#dc2626', color: '#ffffff', border: 'none', borderRadius: '6px', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}
          >
            Done
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmitDispatch}>
          {/* Header Info */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '16px' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: '13px', color: '#0f172a' }}>
                Dispatching Shipment #{shipment?.tracking_number || shipment?.id}
              </div>
              <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                Environment: <strong>{upayaConfig?.environment}</strong> · Carrier: Upaya City Cargo
              </div>
            </div>
            {upayaConfig?.is_prepaid_account ? (
              <span style={{ background: '#fffbeb', color: '#b45309', padding: '3px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 700 }}>
                Prepaid (COD: 0)
              </span>
            ) : null}
          </div>

          {errorMsg && (
            <div style={{ padding: '10px 14px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px', color: '#991b1b', fontSize: '12.5px', marginBottom: '14px', display: 'flex', gap: '8px', alignItems: 'center' }}>
              <AlertCircle size={16} />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Area & Destination Branch Autocomplete Search */}
          <div style={{ marginBottom: '14px', position: 'relative' }} ref={areaSearchRef}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, fontSize: '12.5px', color: '#1e293b' }}>
                <span>Upaya Destination Branch / Area</span>
                <span style={{ color: '#dc2626' }}>*</span>
                <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 500 }}>
                  ({totalLocationsCount || '1874+'} areas available)
                </span>
              </label>
              {selectedArea ? (
                <button
                  type="button"
                  onClick={handleClearArea}
                  style={{ background: 'none', border: 'none', color: '#0284c7', fontSize: '11.5px', cursor: 'pointer', fontWeight: 600, textDecoration: 'underline' }}
                >
                  Change Branch / Area
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen(!dropdownOpen);
                    if (!dropdownOpen && areaOptions.length === 0) {
                      handleAreaSearch(areaSearch);
                    }
                  }}
                  style={{ background: 'none', border: 'none', color: '#0284c7', fontSize: '11.5px', cursor: 'pointer', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '3px' }}
                >
                  <span>Browse All Branches</span>
                  <ChevronDown size={13} />
                </button>
              )}
            </div>

            <div style={{ position: 'relative' }}>
              <Search size={15} color="#94a3b8" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type="text"
                placeholder="Search and select all destination branches of Upaya (e.g., Kathmandu, Pokhara, Biratnagar, Janakpur)..."
                value={areaSearch}
                onChange={(e) => handleAreaSearch(e.target.value)}
                onFocus={() => {
                  setDropdownOpen(true);
                  if (areaOptions.length === 0) handleAreaSearch(areaSearch);
                }}
                style={{
                  width: '100%',
                  padding: '9px 36px 9px 32px',
                  borderRadius: '6px',
                  border: selectedArea ? '2px solid #16a34a' : '1px solid #cbd5e1',
                  fontSize: '13px',
                  background: selectedArea ? '#f0fdf4' : '#ffffff',
                }}
              />

              {/* Status Icons on Right */}
              <div style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                {isSearchingArea ? (
                  <Loader2 size={15} className="animate-spin" color="#0284c7" />
                ) : selectedArea ? (
                  <>
                    <CheckCircle2 size={16} color="#16a34a" />
                    <button
                      type="button"
                      onClick={handleClearArea}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', display: 'flex', alignItems: 'center', padding: '2px' }}
                      title="Clear and pick another branch"
                    >
                      <X size={15} />
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setDropdownOpen(!dropdownOpen)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', display: 'flex', alignItems: 'center', padding: '2px' }}
                  >
                    <ChevronDown size={15} />
                  </button>
                )}
              </div>
            </div>

            {/* Dropdown with All Destination Branches & Areas */}
            {dropdownOpen && (
              <div
                style={{
                  position: 'absolute',
                  top: '100%',
                  left: 0,
                  right: 0,
                  background: '#ffffff',
                  border: '1px solid #cbd5e1',
                  borderRadius: '8px',
                  boxShadow: '0 12px 28px rgba(0, 0, 0, 0.15)',
                  zIndex: 1000,
                  maxHeight: '270px',
                  display: 'flex',
                  flexDirection: 'column',
                  overflow: 'hidden',
                  marginTop: '4px',
                }}
              >
                {/* Branch / Hub Filter Bar */}
                <div style={{ padding: '8px 12px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '6px', overflowX: 'auto', flexShrink: 0 }}>
                  <span style={{ fontSize: '11px', fontWeight: 700, color: '#475569', whiteSpace: 'nowrap' }}>
                    Hubs:
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSelectHubFilter('all')}
                    style={{
                      padding: '3px 8px',
                      borderRadius: '12px',
                      fontSize: '11px',
                      fontWeight: 600,
                      border: 'none',
                      cursor: 'pointer',
                      background: selectedHubFilter === 'all' ? '#0f172a' : '#e2e8f0',
                      color: selectedHubFilter === 'all' ? '#ffffff' : '#334155',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    All ({totalLocationsCount || '1874+'})
                  </button>
                  {upayaHubs.map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => handleSelectHubFilter(h)}
                      style={{
                        padding: '3px 8px',
                        borderRadius: '12px',
                        fontSize: '11px',
                        fontWeight: 600,
                        border: 'none',
                        cursor: 'pointer',
                        background: selectedHubFilter === h ? '#0284c7' : '#f1f5f9',
                        color: selectedHubFilter === h ? '#ffffff' : '#334155',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {h}
                    </button>
                  ))}
                </div>

                {/* Options List */}
                <div style={{ overflowY: 'auto', flex: 1 }}>
                  {areaOptions.length > 0 ? (
                    areaOptions.map((loc) => {
                      const isSel = selectedArea?.area_id === loc.area_id;
                      return (
                        <div
                          key={loc.area_id}
                          onClick={() => handleSelectArea(loc)}
                          style={{
                            padding: '9px 12px',
                            cursor: 'pointer',
                            borderBottom: '1px solid #f1f5f9',
                            fontSize: '12.5px',
                            background: isSel ? '#f0fdf4' : '#ffffff',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '8px',
                          }}
                          onMouseEnter={(e) => {
                            if (!isSel) e.currentTarget.style.background = '#f8fafc';
                          }}
                          onMouseLeave={(e) => {
                            if (!isSel) e.currentTarget.style.background = '#ffffff';
                          }}
                        >
                          <div>
                            <div style={{ fontWeight: 700, color: isSel ? '#15803d' : '#0f172a' }}>
                              {loc.area_name}
                            </div>
                            <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>
                              <span>Location: <strong>{loc.location_name}</strong></span>
                              {loc.hub_name && <span> · Destination Hub: <strong>{loc.hub_name}</strong></span>}
                            </div>
                          </div>
                          <div style={{ textAlign: 'right', flexShrink: 0 }}>
                            <span style={{ fontSize: '11px', padding: '2px 7px', background: '#e0f2fe', color: '#0369a1', borderRadius: '4px', fontWeight: 600 }}>
                              {loc.hub_name || loc.location_name}
                            </span>
                            <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '2px' }}>Area #{loc.area_id}</div>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div style={{ padding: '16px', textAlign: 'center', color: '#64748b', fontSize: '12.5px' }}>
                      No matching Upaya destination branch found for "{areaSearch}". Try typing a branch, city, or area name.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Form Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '14px' }}>
            <div>
              <label style={{ display: 'block', fontWeight: 600, fontSize: '12px', color: '#475569', marginBottom: '4px' }}>
                Receiver Name *
              </label>
              <input
                type="text"
                required
                value={receiverName}
                onChange={(e) => setReceiverName(e.target.value)}
                style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontWeight: 600, fontSize: '12px', color: '#475569', marginBottom: '4px' }}>
                Receiver Contact (10 Digits) *
              </label>
              <input
                type="tel"
                required
                maxLength={10}
                value={receiverContact}
                onChange={(e) => setReceiverContact(e.target.value.replace(/\D/g, ''))}
                style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
              />
            </div>
          </div>

          <div style={{ marginBottom: '14px' }}>
            <label style={{ display: 'block', fontWeight: 600, fontSize: '12px', color: '#475569', marginBottom: '4px' }}>
              Full Delivery Address *
            </label>
            <input
              type="text"
              required
              value={receiverAddress}
              onChange={(e) => setReceiverAddress(e.target.value)}
              style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
            />
          </div>

          {/* Service & Product Options */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px', marginBottom: '14px' }}>
            <div>
              <label style={{ display: 'block', fontWeight: 600, fontSize: '12px', color: '#475569', marginBottom: '4px' }}>
                Service Type
              </label>
              <select
                value={serviceTypeId}
                onChange={(e) => {
                  setServiceTypeId(Number(e.target.value));
                  handleEstimateRate();
                }}
                style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
              >
                {UPAYA_SERVICE_TYPES.map((st) => (
                  <option key={st.id} value={st.id}>{st.title}</option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontWeight: 600, fontSize: '12px', color: '#475569', marginBottom: '4px' }}>
                Order Type
              </label>
              <select
                value={orderType}
                onChange={(e) => setOrderType(e.target.value)}
                style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
              >
                {UPAYA_ORDER_TYPES.map((ot) => (
                  <option key={ot.id} value={ot.id}>{ot.title}</option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontWeight: 600, fontSize: '12px', color: '#475569', marginBottom: '4px' }}>
                Category
              </label>
              <select
                value={selectedCategoryId}
                onChange={(e) => setSelectedCategoryId(Number(e.target.value))}
                style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
              >
                {categories.map((c) => (
                  <option key={c.category_id} value={c.category_id}>{c.category_name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Financials & Weight */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px', marginBottom: '14px' }}>
            <div>
              <label style={{ display: 'block', fontWeight: 600, fontSize: '12px', color: '#475569', marginBottom: '4px' }}>
                Weight (kg) *
              </label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                required
                value={weight}
                onChange={(e) => {
                  setWeight(e.target.value);
                  handleEstimateRate();
                }}
                style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontWeight: 600, fontSize: '12px', color: '#475569', marginBottom: '4px' }}>
                Declared Value (NPR)
              </label>
              <input
                type="number"
                min="1"
                value={productPrice}
                onChange={(e) => setProductPrice(e.target.value)}
                style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontWeight: 600, fontSize: '12px', color: '#475569', marginBottom: '4px' }}>
                COD Amount (NPR)
              </label>
              <input
                type="number"
                min="0"
                disabled={upayaConfig?.is_prepaid_account || orderType === 'return_order'}
                value={upayaConfig?.is_prepaid_account || orderType === 'return_order' ? 0 : codAmount}
                onChange={(e) => setCodAmount(e.target.value)}
                style={{
                  width: '100%',
                  padding: '7px 10px',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  fontSize: '12.5px',
                  background: (upayaConfig?.is_prepaid_account || orderType === 'return_order') ? '#f1f5f9' : '#ffffff',
                }}
              />
            </div>
          </div>

          {/* Rate Estimate Box */}
          {estimatedRate && (
            <div style={{ padding: '10px 14px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '6px', marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '12.5px', color: '#166534', fontWeight: 600 }}>
                Estimated Upaya Delivery Tariff:
              </span>
              <span style={{ fontSize: '14px', fontWeight: 800, color: '#15803d' }}>
                NPR {estimatedRate.totalDeliveryCharge || 0}
              </span>
            </div>
          )}

          {/* Modal Actions */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '16px' }}>
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              style={{ padding: '8px 16px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#475569', fontSize: '12.5px', fontWeight: 600, cursor: 'pointer' }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !selectedArea}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 20px',
                borderRadius: '6px',
                border: 'none',
                background: isSubmitting || !selectedArea ? '#94a3b8' : '#dc2626',
                color: '#ffffff',
                fontSize: '12.5px',
                fontWeight: 700,
                cursor: isSubmitting || !selectedArea ? 'not-allowed' : 'pointer',
              }}
            >
              {isSubmitting ? <Loader2 className="animate-spin" size={14} /> : <Truck size={14} />}
              Confirm &amp; Dispatch to Upaya
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
