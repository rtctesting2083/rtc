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
import { useCompany } from '../../context/CompanyContext';
import { UPAYA_SERVICE_TYPES, UPAYA_ORDER_TYPES } from '../../integrations/upaya/types';

export function UpayaHandoverModal({ shipment, onClose, onSuccess }) {
  const { findBranch } = useCompany() || {};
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

  // Sender Branch Selection & Search (Upaya Branches)
  const [senderSearch, setSenderSearch] = useState('');
  const [filteredSenderHubs, setFilteredSenderHubs] = useState([]);
  const [selectedSenderHub, setSelectedSenderHub] = useState(null);
  const [senderDropdownOpen, setSenderDropdownOpen] = useState(false);
  const senderSearchRef = useRef(null);

  // Branch-Specific Upaya Sender Accounts (Multi-Hub API Keys)
  const [senderAccounts, setSenderAccounts] = useState([]);
  const [allowFallbackSender, setAllowFallbackSender] = useState(false);

  // Destination Branch / Hub Selection & Search (Upaya Hubs Only)
  const [hubSearch, setHubSearch] = useState('');
  const [allHubs, setAllHubs] = useState([]);
  const [filteredHubs, setFilteredHubs] = useState([]);
  const [selectedHub, setSelectedHub] = useState(null);
  const [destAutoMatchedFuzzy, setDestAutoMatchedFuzzy] = useState(false);
  const [isSearchingHub, setIsSearchingHub] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const hubSearchRef = useRef(null);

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

  // Close dropdowns on outside click
  useEffect(() => {
    function handleClickOutside(event) {
      if (hubSearchRef.current && !hubSearchRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
      if (senderSearchRef.current && !senderSearchRef.current.contains(event.target)) {
        setSenderDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Pre-load all Upaya Branches on modal mount and auto-match Sender & Destination branches
  useEffect(() => {
    setIsSearchingHub(true);
    upayaApi.getHubs('').then((res) => {
      const branches = res?.branches || res?.hubs || [];
      setAllHubs(branches);
      setFilteredHubs(branches);
      setFilteredSenderHubs(branches);

      const cleanBranchTitle = (name) =>
        String(name || '')
          .replace(/\s*\([^)]*\)\s*/g, '')
          .replace(/\b(Sub-Metropolitan|Metropolitan|Rural Municipality|Municipality|Branch|Hub|City)\b/gi, '')
          .trim();

      const findMatchingUpayaBranch = (candidates) => {
        const cleanList = candidates
          .map((c) => String(c || '').trim().toLowerCase())
          .filter(Boolean);

        // Pass 1: Strict exact branch_name match across all candidates first
        for (const lowerCand of cleanList) {
          const exactBranch = branches.find(
            (h) => (h.branch_name || h.hub_name || '').trim().toLowerCase() === lowerCand
          );
          if (exactBranch) return { hub: exactBranch, isExact: true };
        }

        // Pass 2: Strict exact area_name match
        for (const lowerCand of cleanList) {
          const exactArea = branches.find(
            (h) => (h.area_name || '').trim().toLowerCase() === lowerCand
          );
          if (exactArea) return { hub: exactArea, isExact: true };
        }

        // Pass 3: Word-boundary / phrase match in branch_name (only for >= 4 char tokens)
        for (const lowerCand of cleanList) {
          if (lowerCand.length < 4) continue;
          const partialBranch = branches.find((h) => {
            const b = (h.branch_name || h.hub_name || '').trim().toLowerCase();
            return b.length >= 4 && (b.includes(lowerCand) || lowerCand.includes(b));
          });
          if (partialBranch) return { hub: partialBranch, isExact: false };
        }

        // Pass 4: Fallback to parent_hub / area_name substring match
        for (const lowerCand of cleanList) {
          if (lowerCand.length < 4) continue;
          const fuzzy = branches.find((h) => {
            const hubClean = (h.parent_hub || h.hub_name || '').toLowerCase().replace(/\bhub\b/g, '').trim();
            const areaClean = (h.area_name || '').toLowerCase().trim();
            return (
              (hubClean.length >= 4 && (lowerCand.includes(hubClean) || hubClean.includes(lowerCand))) ||
              (areaClean.length >= 4 && (lowerCand.includes(areaClean) || areaClean.includes(lowerCand)))
            );
          });
          if (fuzzy) return { hub: fuzzy, isExact: false };
        }
        return null;
      };

      if (branches.length > 0) {
        // 1. Auto-match Upaya Sender Branch from current/origin branch (fallback: Butwal)
        const activeOriginObj =
          (shipment?.current_branch_id && findBranch ? findBranch(shipment.current_branch_id) : null) ||
          (shipment?.branch_id && findBranch ? findBranch(shipment.branch_id) : null);
        const origBranchObj = shipment?.branch_id && findBranch ? findBranch(shipment.branch_id) : null;
        const senderCandidates = [
          cleanBranchTitle(shipment?.orig_branch_name || activeOriginObj?.name || origBranchObj?.name),
          String(shipment?.orig_branch_district || activeOriginObj?.district || origBranchObj?.district || '').trim(),
          String(shipment?.pickup_address || '').trim(),
          'Butwal',
        ].filter(Boolean);
        const matchedSenderRes = findMatchingUpayaBranch(senderCandidates);
        const matchedSender = matchedSenderRes?.hub || null;
        if (matchedSender) {
          setSelectedSenderHub(matchedSender);
          setSenderSearch(matchedSender.branch_name || matchedSender.hub_name);
        }

        // 2. Auto-match Upaya Destination Branch from destination branch name/district or delivery address
        const destBranchObj =
          shipment?.destination_branch_id && findBranch ? findBranch(shipment.destination_branch_id) : null;
        const destCandidates = [
          cleanBranchTitle(shipment?.dest_branch_name || destBranchObj?.name),
          String(shipment?.dest_branch_district || destBranchObj?.district || '').trim(),
          String(shipment?.delivery_address || shipment?.receiver_address || shipment?.delivery_branch || '').trim(),
        ].filter(Boolean);
        const matchedDestRes = findMatchingUpayaBranch(destCandidates);
        const matchedDest = matchedDestRes?.hub || null;
        if (matchedDest) {
          setSelectedHub(matchedDest);
          setDestAutoMatchedFuzzy(!matchedDestRes.isExact);
          setHubSearch(matchedDest.branch_name || matchedDest.hub_name);
          handleEstimateRate(matchedDest.location_id, matchedSender || null);
        }
      }
    }).catch((err) => {
      console.warn('Failed to load Upaya branches:', err.message);
    }).finally(() => {
      setIsSearchingHub(false);
    });
  }, [shipment]);

  // Load initial settings, categories & branch-specific Upaya sender accounts
  useEffect(() => {
    async function init() {
      try {
        const [settingsRes, catRes, senderAccRes] = await Promise.all([
          upayaApi.getSettings(),
          upayaApi.getCategories(),
          upayaApi.getSenderAccounts().catch(() => ({ accounts: [] })),
        ]);
        if (settingsRes?.settings) {
          setUpayaConfig(settingsRes.settings);
          setServiceTypeId(settingsRes.settings.default_service_type_id || 3);
          if (settingsRes.settings.is_prepaid_account) {
            setCodAmount(0);
          }
        }
        if (Array.isArray(senderAccRes?.accounts)) {
          setSenderAccounts(senderAccRes.accounts.filter((a) => a.is_active !== 0));
        }
        if (catRes?.categories) {
          setCategories(catRes.categories);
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
      } catch (err) {
        setErrorMsg('Failed to initialize Upaya module: ' + err.message);
      } finally {
        setLoadingConfig(false);
      }
    }
    init();
  }, [shipment]);

  // Search Upaya Sender Branches Autocomplete
  const handleSenderSearchChange = (term) => {
    setSenderSearch(term);
    setSenderDropdownOpen(true);
    const q = (term || '').trim().toLowerCase();
    if (!q) {
      setFilteredSenderHubs(allHubs);
      return;
    }
    const filtered = allHubs.filter((h) =>
      (h.branch_name && h.branch_name.toLowerCase().includes(q)) ||
      (h.hub_name && h.hub_name.toLowerCase().includes(q)) ||
      (h.parent_hub && h.parent_hub.toLowerCase().includes(q)) ||
      (h.area_name && h.area_name.toLowerCase().includes(q)) ||
      (h.search_title && h.search_title.toLowerCase().includes(q))
    );
    setFilteredSenderHubs(filtered);
  };

  const handleSelectSenderHub = (hub) => {
    setSelectedSenderHub(hub);
    setSenderSearch(hub.branch_name || hub.hub_name);
    setSenderDropdownOpen(false);
    setAllowFallbackSender(false);
    if (selectedHub?.location_id) {
      handleEstimateRate(selectedHub.location_id, hub);
    }
  };

  const handleClearSenderHub = () => {
    setSelectedSenderHub(null);
    setSenderSearch('');
    setFilteredSenderHubs(allHubs);
    setSenderDropdownOpen(true);
    setAllowFallbackSender(false);
  };

  // Search Upaya Destination Branches Autocomplete
  const handleHubSearchChange = (term) => {
    setHubSearch(term);
    setDropdownOpen(true);
    const q = (term || '').trim().toLowerCase();
    if (!q) {
      setFilteredHubs(allHubs);
      return;
    }
    const filtered = allHubs.filter((h) =>
      (h.branch_name && h.branch_name.toLowerCase().includes(q)) ||
      (h.hub_name && h.hub_name.toLowerCase().includes(q)) ||
      (h.parent_hub && h.parent_hub.toLowerCase().includes(q)) ||
      (h.area_name && h.area_name.toLowerCase().includes(q)) ||
      (h.search_title && h.search_title.toLowerCase().includes(q))
    );
    setFilteredHubs(filtered);
  };

  const handleSelectHub = (hub) => {
    setSelectedHub(hub);
    setDestAutoMatchedFuzzy(false);
    setHubSearch(hub.branch_name || hub.hub_name);
    setDropdownOpen(false);
    handleEstimateRate(hub.location_id);
  };

  const handleClearHub = () => {
    setSelectedHub(null);
    setDestAutoMatchedFuzzy(false);
    setHubSearch('');
    setEstimatedRate(null);
    setFilteredHubs(allHubs);
    setDropdownOpen(true);
  };

  // Estimate Rate when Hub, Sender Branch, or Weight changes
  const handleEstimateRate = async (locationId = selectedHub?.location_id, senderOverride = selectedSenderHub) => {
    if (!locationId) return;
    setIsEstimating(true);
    try {
      const res = await upayaApi.estimateRate({
        initial_weight: Number(weight) || 1,
        location_id: Number(locationId),
        service_type_id: Number(serviceTypeId),
        order_type: orderType,
        sender_location_id: senderOverride?.location_id ? Number(senderOverride.location_id) : undefined,
        sender_branch_name: senderOverride ? (senderOverride.branch_name || senderOverride.hub_name) : undefined,
      });
      setEstimatedRate(res?.data || res);
    } catch (err) {
      console.warn('Rate estimate failed:', err.message);
    } finally {
      setIsEstimating(false);
    }
  };

  // Determine which Upaya Account / Origin will actually be used for the chosen Sender Branch
  const matchedSenderAccount = (() => {
    if (!selectedSenderHub || !senderAccounts.length) return null;
    const locId = Number(selectedSenderHub.location_id || 0);
    const selName = String(selectedSenderHub.branch_name || selectedSenderHub.hub_name || '').trim().toLowerCase();
    return (
      senderAccounts.find((a) => Number(a.verified_from_location_id || 0) === locId || Number(a.location_id || 0) === locId) ||
      senderAccounts.find((a) => {
        const b = String(a.verified_from_branch_name || a.branch_name || '').trim().toLowerCase();
        return b && selName && (b === selName || selName.includes(b) || b.includes(selName));
      }) ||
      null
    );
  })();

  const defaultOriginLocationId = Number(upayaConfig?.default_from_location_id || (!estimatedRate?.usedBranchAccount ? estimatedRate?.fromLocationId : 0) || 0) || null;
  const defaultOriginBranchName = upayaConfig?.default_from_branch_name || (!estimatedRate?.usedBranchAccount ? estimatedRate?.fromBranchName : '') || '';
  const selectedSenderLocId = Number(selectedSenderHub?.location_id || 0) || null;
  const selectedSenderName = selectedSenderHub ? (selectedSenderHub.branch_name || selectedSenderHub.hub_name) : '';

  const effectiveOriginLocationId = matchedSenderAccount
    ? Number(matchedSenderAccount.verified_from_location_id || matchedSenderAccount.location_id || 0) || null
    : defaultOriginLocationId;
  const effectiveOriginBranchName = matchedSenderAccount
    ? (matchedSenderAccount.verified_from_branch_name || matchedSenderAccount.branch_name)
    : defaultOriginBranchName;

  const hasSenderOriginMismatch = Boolean(
    selectedSenderLocId &&
    effectiveOriginLocationId &&
    selectedSenderLocId !== effectiveOriginLocationId
  );

  // Submit Dispatch
  const handleSubmitDispatch = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!selectedSenderHub) {
      setErrorMsg('Please search and select a valid Upaya sender branch/hub.');
      return;
    }

    if (!selectedHub) {
      setErrorMsg('Please search and select a valid Upaya destination branch/hub.');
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
      area_id: selectedHub.area_id,
      destination_location_id: selectedHub.location_id,
      destination_branch_name: selectedHub.branch_name || selectedHub.hub_name,
      sender_location_id: selectedSenderHub.location_id,
      sender_area_id: selectedSenderHub.area_id,
      sender_branch_name: selectedSenderHub.branch_name || selectedSenderHub.hub_name,
      sender_account_id: matchedSenderAccount?.id || undefined,
      allow_fallback_sender_account: allowFallbackSender || undefined,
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
            {selectedSenderHub && (
              <div style={{ marginBottom: '6px' }}>
                <span style={{ color: '#64748b', fontSize: '12px' }}>Upaya Sender Branch:</span>{' '}
                <strong>{selectedSenderHub.branch_name || selectedSenderHub.hub_name}</strong>
              </div>
            )}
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

          {/* Upaya Sender Branch Autocomplete Search (All Upaya Branches) */}
          <div style={{ marginBottom: '14px', position: 'relative' }} ref={senderSearchRef}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, fontSize: '12.5px', color: '#1e293b' }}>
                <span>Upaya Sender Branch</span>
                <span style={{ color: '#dc2626' }}>*</span>
                <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 500 }}>
                  ({allHubs.length || 907} Sender Branches available)
                </span>
              </label>
              {selectedSenderHub ? (
                <button
                  type="button"
                  onClick={handleClearSenderHub}
                  style={{ background: 'none', border: 'none', color: '#0284c7', fontSize: '11.5px', cursor: 'pointer', fontWeight: 600, textDecoration: 'underline' }}
                >
                  Change Branch
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setSenderDropdownOpen(!senderDropdownOpen);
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
                placeholder="Search and select Upaya Sender Branch (e.g., Butwal, Sandhikharka, Kathmandu Central, Pokhara)..."
                value={senderSearch}
                onChange={(e) => handleSenderSearchChange(e.target.value)}
                onFocus={() => {
                  setSenderDropdownOpen(true);
                  if (filteredSenderHubs.length === 0) setFilteredSenderHubs(allHubs);
                }}
                style={{
                  width: '100%',
                  padding: '9px 36px 9px 32px',
                  borderRadius: '6px',
                  border: selectedSenderHub ? '2px solid #16a34a' : '1px solid #cbd5e1',
                  fontSize: '13px',
                  background: selectedSenderHub ? '#f0fdf4' : '#ffffff',
                }}
              />

              <div style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                {isSearchingHub ? (
                  <Loader2 size={15} className="animate-spin" color="#0284c7" />
                ) : selectedSenderHub ? (
                  <>
                    <CheckCircle2 size={16} color={hasSenderOriginMismatch ? '#d97706' : '#16a34a'} />
                    <button
                      type="button"
                      onClick={handleClearSenderHub}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', display: 'flex', alignItems: 'center', padding: '2px' }}
                      title="Clear and pick another sender branch"
                    >
                      <X size={15} />
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setSenderDropdownOpen(!senderDropdownOpen)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', display: 'flex', alignItems: 'center', padding: '2px' }}
                  >
                    <ChevronDown size={15} />
                  </button>
                )}
              </div>
            </div>

            {/* Live Upaya Sender Account Routing Status / Mismatch Guard */}
            {selectedSenderHub && !hasSenderOriginMismatch && effectiveOriginBranchName && (
              <div
                style={{
                  marginTop: '6px',
                  padding: '6px 10px',
                  borderRadius: '6px',
                  background: '#f0fdf4',
                  border: '1px solid #bbf7d0',
                  color: '#166534',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <ShieldCheck size={14} color="#16a34a" style={{ flexShrink: 0 }} />
                <span>
                  {matchedSenderAccount
                    ? `Dedicated Upaya API Key matched: ${matchedSenderAccount.account_label || matchedSenderAccount.branch_name} (Upaya Origin: ${effectiveOriginBranchName})`
                    : `Matched Default Upaya Account (Upaya Origin: ${effectiveOriginBranchName})`}
                </span>
              </div>
            )}

            {selectedSenderHub && hasSenderOriginMismatch && (
              <div
                style={{
                  marginTop: '8px',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  background: '#fffbeb',
                  border: '1px solid #f59e0b',
                  color: '#92400e',
                  fontSize: '12px',
                  lineHeight: 1.45,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                  <AlertCircle size={16} color="#d97706" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <div style={{ fontWeight: 700, color: '#92400e', marginBottom: '3px' }}>
                      Sender Branch API Key Required for "{selectedSenderName}"
                    </div>
                    <div>
                      Upaya Client API v1 binds every order's Sender Branch to the API Key's Upaya account. Your current key belongs to{' '}
                      <strong>{effectiveOriginBranchName}</strong> (Location #{effectiveOriginLocationId}), so Upaya would set{' '}
                      <strong>Sender Branch = {effectiveOriginBranchName}</strong> instead of <strong>{selectedSenderName}</strong>.
                    </div>
                    <div style={{ marginTop: '5px', fontWeight: 600 }}>
                      Fix permanently: Go to <strong>Upaya Integration → Configuration &amp; Keys → Branch-Specific Sender Accounts</strong> and add your{' '}
                      <strong>{selectedSenderName}</strong> Upaya API Key.
                    </div>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', marginTop: '8px', cursor: 'pointer', fontWeight: 600, color: '#78350f' }}>
                      <input
                        type="checkbox"
                        checked={allowFallbackSender}
                        onChange={(e) => setAllowFallbackSender(e.target.checked)}
                      />
                      <span>Proceed anyway using {effectiveOriginBranchName} Upaya Account</span>
                    </label>
                  </div>
                </div>
              </div>
            )}

            {senderDropdownOpen && (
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
                  zIndex: 1010,
                  maxHeight: '250px',
                  display: 'flex',
                  flexDirection: 'column',
                  overflow: 'hidden',
                  marginTop: '4px',
                }}
              >
                <div style={{ padding: '6px 12px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '11px', fontWeight: 600, color: '#64748b' }}>
                  <span>All Upaya Sender Branches ({filteredSenderHubs.length})</span>
                  <span>Click to select</span>
                </div>

                <div style={{ overflowY: 'auto', flex: 1 }}>
                  {filteredSenderHubs.length > 0 ? (
                    filteredSenderHubs.map((hub) => {
                      const isSel = selectedSenderHub?.location_id === hub.location_id;
                      const displayName = hub.branch_name || hub.hub_name;
                      return (
                        <div
                          key={hub.location_id}
                          onClick={() => handleSelectSenderHub(hub)}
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
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <div style={{ width: '28px', height: '28px', borderRadius: '6px', background: isSel ? '#dcfce7' : '#fee2e2', color: isSel ? '#15803d' : '#dc2626', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                              <Send size={14} />
                            </div>
                            <div>
                              <div style={{ fontWeight: 700, color: isSel ? '#15803d' : '#0f172a' }}>
                                {displayName}
                              </div>
                              <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '1px' }}>
                                {hub.parent_hub && hub.parent_hub.toLowerCase() !== displayName.toLowerCase() && (
                                  <span>Hub: <strong>{hub.parent_hub}</strong></span>
                                )}
                                {hub.area_name && hub.area_name.toLowerCase() !== displayName.toLowerCase() && (
                                  <span>{hub.parent_hub && hub.parent_hub.toLowerCase() !== displayName.toLowerCase() ? ' · ' : ''}Area: {hub.area_name}</span>
                                )}
                              </div>
                            </div>
                          </div>
                          <div style={{ textAlign: 'right', flexShrink: 0 }}>
                            <span style={{ fontSize: '11px', padding: '2px 7px', background: isSel ? '#dcfce7' : '#fee2e2', color: isSel ? '#15803d' : '#b91c1c', borderRadius: '4px', fontWeight: 600 }}>
                              Branch #{hub.location_id}
                            </span>
                            <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '2px' }}>Area #{hub.area_id}</div>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div style={{ padding: '16px', textAlign: 'center', color: '#64748b', fontSize: '12.5px' }}>
                      No matching Upaya Sender Branch found for "{senderSearch}".
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Upaya Destination Branch Autocomplete Search (All 906 Branches) */}
          <div style={{ marginBottom: '14px', position: 'relative' }} ref={hubSearchRef}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, fontSize: '12.5px', color: '#1e293b' }}>
                <span>Upaya Destination Branch</span>
                <span style={{ color: '#dc2626' }}>*</span>
                <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 500 }}>
                  ({allHubs.length || 906} Destination Branches available)
                </span>
              </label>
              {selectedHub ? (
                <button
                  type="button"
                  onClick={handleClearHub}
                  style={{ background: 'none', border: 'none', color: '#0284c7', fontSize: '11.5px', cursor: 'pointer', fontWeight: 600, textDecoration: 'underline' }}
                >
                  Change Branch
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen(!dropdownOpen);
                  }}
                  style={{ background: 'none', border: 'none', color: '#0284c7', fontSize: '11.5px', cursor: 'pointer', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '3px' }}
                >
                  <span>Browse All 906 Branches</span>
                  <ChevronDown size={13} />
                </button>
              )}
            </div>

            <div style={{ position: 'relative' }}>
              <Search size={15} color="#94a3b8" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type="text"
                placeholder="Search and select from all Upaya destination branches (e.g., Kathmandu, Bhaktapur, Lalitpur, Pokhara, Biratnagar, Tulsipur)..."
                value={hubSearch}
                onChange={(e) => handleHubSearchChange(e.target.value)}
                onFocus={() => {
                  setDropdownOpen(true);
                  if (filteredHubs.length === 0) setFilteredHubs(allHubs);
                }}
                style={{
                  width: '100%',
                  padding: '9px 36px 9px 32px',
                  borderRadius: '6px',
                  border: selectedHub ? '2px solid #16a34a' : '1px solid #cbd5e1',
                  fontSize: '13px',
                  background: selectedHub ? '#f0fdf4' : '#ffffff',
                }}
              />

              {/* Status Icons on Right */}
              <div style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                {isSearchingHub ? (
                  <Loader2 size={15} className="animate-spin" color="#0284c7" />
                ) : selectedHub ? (
                  <>
                    <CheckCircle2 size={16} color="#16a34a" />
                    <button
                      type="button"
                      onClick={handleClearHub}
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

            {selectedHub && (
              <div
                style={{
                  marginTop: '6px',
                  padding: '6px 10px',
                  borderRadius: '6px',
                  fontSize: '11.5px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  flexWrap: 'wrap',
                  background: destAutoMatchedFuzzy ? '#fffbeb' : '#f0fdf4',
                  border: destAutoMatchedFuzzy ? '1px solid #fde68a' : '1px solid #bbf7d0',
                  color: destAutoMatchedFuzzy ? '#92400e' : '#166534',
                }}
              >
                <span>
                  {destAutoMatchedFuzzy ? 'Auto-matched (please verify): ' : 'Verified Upaya Destination: '}
                  <strong>{selectedHub.branch_name || selectedHub.hub_name}</strong>
                  {selectedHub.parent_hub && selectedHub.parent_hub.toLowerCase() !== (selectedHub.branch_name || '').toLowerCase()
                    ? ` · Hub: ${selectedHub.parent_hub}`
                    : ''}
                </span>
                <span style={{ fontFamily: 'monospace', fontSize: '11px', opacity: 0.85 }}>
                  Branch #{selectedHub.location_id} · Area #{selectedHub.area_id}
                </span>
              </div>
            )}

            {/* Dropdown with all Upaya Destination Branches */}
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
                <div style={{ padding: '6px 12px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '11px', fontWeight: 600, color: '#64748b' }}>
                  <span>All Destination Branches ({filteredHubs.length})</span>
                  <span>Click to select</span>
                </div>

                {/* Branches List */}
                <div style={{ overflowY: 'auto', flex: 1 }}>
                  {filteredHubs.length > 0 ? (
                    filteredHubs.map((hub) => {
                      const isSel = selectedHub?.location_id === hub.location_id;
                      const displayName = hub.branch_name || hub.hub_name;
                      return (
                        <div
                          key={hub.location_id}
                          onClick={() => handleSelectHub(hub)}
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
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <div style={{ width: '28px', height: '28px', borderRadius: '6px', background: isSel ? '#dcfce7' : '#e0f2fe', color: isSel ? '#15803d' : '#0369a1', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                              <Truck size={15} />
                            </div>
                            <div>
                              <div style={{ fontWeight: 700, color: isSel ? '#15803d' : '#0f172a' }}>
                                {displayName}
                              </div>
                              <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '1px' }}>
                                {hub.parent_hub && hub.parent_hub.toLowerCase() !== displayName.toLowerCase() && (
                                  <span>Hub: <strong>{hub.parent_hub}</strong></span>
                                )}
                                {hub.area_name && hub.area_name.toLowerCase() !== displayName.toLowerCase() && (
                                  <span>{hub.parent_hub && hub.parent_hub.toLowerCase() !== displayName.toLowerCase() ? ' · ' : ''}Area: {hub.area_name}</span>
                                )}
                              </div>
                            </div>
                          </div>
                          <div style={{ textAlign: 'right', flexShrink: 0 }}>
                            <span style={{ fontSize: '11px', padding: '2px 7px', background: isSel ? '#dcfce7' : '#e0f2fe', color: isSel ? '#15803d' : '#0369a1', borderRadius: '4px', fontWeight: 600 }}>
                              Branch #{hub.location_id}
                            </span>
                            <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '2px' }}>Area #{hub.area_id}</div>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div style={{ padding: '16px', textAlign: 'center', color: '#64748b', fontSize: '12.5px' }}>
                      No matching Upaya Destination Branch found for "{hubSearch}". Try searching for another city, hub or branch name.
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
            <div style={{ padding: '10px 14px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '6px', marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
              <div>
                <div style={{ fontSize: '12.5px', color: '#166534', fontWeight: 600 }}>
                  Estimated Upaya Delivery Tariff:
                </div>
                {estimatedRate.fromBranchName && (
                  <div style={{ fontSize: '11px', color: '#15803d', marginTop: '2px' }}>
                    Route priced by Upaya: <strong>{estimatedRate.fromBranchName}</strong> → <strong>{selectedHub?.branch_name || selectedHub?.hub_name}</strong>
                  </div>
                )}
              </div>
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
              disabled={isSubmitting || !selectedHub || !selectedSenderHub || (hasSenderOriginMismatch && !allowFallbackSender)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 20px',
                borderRadius: '6px',
                border: 'none',
                background: isSubmitting || !selectedHub || !selectedSenderHub || (hasSenderOriginMismatch && !allowFallbackSender) ? '#94a3b8' : '#dc2626',
                color: '#ffffff',
                fontSize: '12.5px',
                fontWeight: 700,
                cursor: isSubmitting || !selectedHub || !selectedSenderHub || (hasSenderOriginMismatch && !allowFallbackSender) ? 'not-allowed' : 'pointer',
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
