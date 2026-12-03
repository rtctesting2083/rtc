import React, { useState } from 'react';
import { useCompany } from '../../context/CompanyContext';
import { useModal } from '../../context/ModalContext';
import { calcFee, addressSummary, trackingNumber } from '../../utils/helpers';
import { OrderCreatedSuccessDialog } from '../common/OrderCreatedSuccessDialog';
import { printShipmentLabel } from '../../utils/print';
import { AddressFields } from '../common/AddressFields';
import { parseNepalAddress, formatNepalAddress } from '../../utils/nepalAddressData';
import { Check, Wallet } from 'lucide-react';
import { SearchableBranchFilter } from '../common/SearchableBranchFilter';
import { d1Api } from '../../utils/d1Api';

export function NewShipmentModal({ presetBranchId = null, defaultBranchId = null, onDone = null }) {
  const effectiveBranchId = presetBranchId || defaultBranchId;
  const {
    company,
    customers,
    branches,
    shipments = [],
    orderTypes = [],
    deliveryServiceTypes = [],
    productCategories = [],
    chargeSettings,
    addShipment,
    findBranch,
  } = useCompany();
  const { closeModal } = useModal();

  // Active filters: Only show active types and categories (exclude inactive / disabled)
  const activeOrderTypes = (orderTypes || []).filter(
    (ot) => ot && ot.status !== 'inactive' && ot.status !== 'disabled' && ot.active !== false
  );
  const activeDeliveryServiceTypes = (deliveryServiceTypes || []).filter(
    (st) => st && st.status !== 'inactive' && st.status !== 'disabled' && st.active !== false
  );
  const activeProductCategories = (productCategories || []).filter(
    (pc) => pc && pc.status !== 'inactive' && pc.status !== 'disabled' && pc.active !== false
  );

  const isBranchBooking = Boolean(effectiveBranchId);
  const currentBranch = effectiveBranchId ? findBranch(effectiveBranchId) : null;

  const vendorPool = effectiveBranchId
    ? customers.filter((c) => c.branch_id === Number(effectiveBranchId))
    : customers;

  // On branch side, booking is always for a normal walk-in customer ('individual')
  // On company side, admin can choose between individual or registered vendor
  const [bookingType, setBookingType] = useState(isBranchBooking ? 'individual' : (vendorPool.length > 0 ? 'vendor' : 'individual'));
  const [customerId, setCustomerId] = useState('');

  // Origin & Destination Branches
  const [branchId, setBranchId] = useState(effectiveBranchId ? String(effectiveBranchId) : '');
  const [destBranchId, setDestBranchId] = useState('');
  const [transitBranchId, setTransitBranchId] = useState('');

  // Order & Service Type (Filtered to active only)
  const [selectedOrderType, setSelectedOrderType] = useState(() => activeOrderTypes[0]?.name || 'Delivery Order');
  const [selectedServiceType, setSelectedServiceType] = useState(() => activeDeliveryServiceTypes[0]?.name || 'Branch to Door Delivery');

  // Delivery Mode: Branch to Branch vs Branch to Door (replaces manual drop-off point)
  const [deliveryMode, setDeliveryMode] = useState('branch_to_door');

  // Customer / Sender Details
  const [senderName, setSenderName] = useState('');
  const [senderPhone, setSenderPhone] = useState('');

  // Receiver Details
  const [receiverName, setReceiverName] = useState('');
  const [receiverPhone, setReceiverPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [useNepalAddressFilter, setUseNepalAddressFilter] = useState(false);
  const [nepalAddress, setNepalAddress] = useState({
    province: '',
    district: '',
    municipality: '',
    ward: '',
    tole: '',
  });

  const handleNepalAddressChange = (newAddress) => {
    setNepalAddress(newAddress);
    const formatted = formatNepalAddress(newAddress);
    setDeliveryAddress(formatted);

    // Auto-match destination branch if district matches and no destBranchId set
    if (newAddress.district && (!destBranchId || destBranchId === '')) {
      const matchBranch = (branches || []).find((b) => {
        const bDist = (b.district || b.address?.district || '').toLowerCase();
        const bName = (b.name || '').toLowerCase();
        const targetDist = newAddress.district.toLowerCase();
        return bDist === targetDist || bName.includes(targetDist);
      });
      if (matchBranch) {
        setDestBranchId(String(matchBranch.id));
      }
    }
  };

  // Package Details
  const [packageType, setPackageType] = useState('non_fragile'); // 'non_fragile' or 'fragile'
  const [category, setCategory] = useState(() => activeProductCategories[0]?.name || 'Documents & Paperwork');
  const [customCategory, setCustomCategory] = useState('');
  const [itemValue, setItemValue] = useState('');
  const [packageDescription, setPackageDescription] = useState('');

  // Sync if D1 records load asynchronously
  React.useEffect(() => {
    if (activeOrderTypes.length > 0 && !activeOrderTypes.some((ot) => ot.name === selectedOrderType)) {
      setSelectedOrderType(activeOrderTypes[0].name);
    }
  }, [activeOrderTypes, selectedOrderType]);

  React.useEffect(() => {
    if (activeDeliveryServiceTypes.length > 0 && !activeDeliveryServiceTypes.some((st) => st.name === selectedServiceType)) {
      setSelectedServiceType(activeDeliveryServiceTypes[0].name);
    }
  }, [activeDeliveryServiceTypes, selectedServiceType]);

  React.useEffect(() => {
    if (activeProductCategories.length > 0 && category !== 'Other' && !activeProductCategories.some((pc) => pc.name === category)) {
      setCategory(activeProductCategories[0].name);
    }
  }, [activeProductCategories, category]);

  // Billing & Options
  const [priority, setPriority] = useState('normal');
  const [hasCod, setHasCod] = useState(false);
  const [codAmount, setCodAmount] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdOrderSuccess, setCreatedOrderSuccess] = useState(null);
  const [branchWallet, setBranchWallet] = useState(null);
  const [branchWalletLoading, setBranchWalletLoading] = useState(false);

  const loadBranchWallet = React.useCallback(async () => {
    if (!isBranchBooking || !effectiveBranchId) return;
    setBranchWalletLoading(true);
    try {
      const res = await d1Api.getBranchThreeBucketWallet(effectiveBranchId, company?.id || 1);
      if (res?.success && res.wallet) {
        setBranchWallet(res.wallet);
      } else {
        setBranchWallet({ operational_wallet_balance: 0, credit_limit: 0 });
      }
    } catch {
      setBranchWallet({ operational_wallet_balance: 0, credit_limit: 0 });
    } finally {
      setBranchWalletLoading(false);
    }
  }, [isBranchBooking, effectiveBranchId, company?.id]);

  React.useEffect(() => {
    loadBranchWallet();
  }, [loadBranchWallet]);

  const estimatedFee = calcFee(0, priority, chargeSettings());
  const branchOpBal = Math.round(Number(branchWallet?.operational_wallet_balance || 0) * 100) / 100;
  const branchCredLim = Math.max(0, Math.round(Number(branchWallet?.credit_limit || 0) * 100) / 100);
  const branchAvailWallet = Math.round((branchOpBal + branchCredLim) * 100) / 100;
  const isBranchWalkIn = isBranchBooking && bookingType === 'individual';
  const isInsufficientBranchWallet =
    isBranchWalkIn &&
    !branchWalletLoading &&
    (branchAvailWallet <= 0 || (estimatedFee > 0 && branchAvailWallet < estimatedFee));

  const destBranch = destBranchId ? findBranch(destBranchId) : null;
  const origBranch = branchId ? findBranch(branchId) : currentBranch;

  const originName = currentBranch
    ? currentBranch.name
    : (branchId === 'hq' ? 'Head Office (HQ)' : (origBranch ? origBranch.name : 'Origin Branch'));

  const destName = destBranch
    ? destBranch.name
    : (destBranchId === 'hq' ? 'Head Office (HQ)' : 'Destination Branch');

  const activeBranchesList = (branches || []).filter(
    (b) => b && b.status !== 'inactive' && b.status !== 'disabled'
  );

  // Available branches for transit (excluding selected origin & dest)
  const transitOptions = activeBranchesList.filter(
    (b) => String(b.id) !== String(branchId) && String(b.id) !== String(destBranchId)
  );

  const handleVendorSelect = (cid) => {
    setCustomerId(cid);
    const c = customers.find((cust) => cust.id === Number(cid));
    if (c) {
      setSenderName(c.name);
      setSenderPhone(c.phone);
    }
  };

  const handleDeliveryModeChange = (mode) => {
    setDeliveryMode(mode);
    if (mode === 'branch_to_branch') {
      if (!deliveryAddress || deliveryAddress.includes('Doorstep')) {
        setDeliveryAddress(`${destName} Counter Collection`);
      }
    } else {
      if (deliveryAddress.includes('Counter Collection')) {
        setDeliveryAddress('');
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError('');

    if (isBranchWalkIn) {
      if (branchWalletLoading) {
        setError('Checking branch Wallet Balance. Please wait a moment and try again.');
        return;
      }
      if (isInsufficientBranchWallet) {
        setError(
          `Insufficient Wallet Balance for Normal Customer (Walk-in) booking. Available: NPR ${branchOpBal.toFixed(2)}` +
            (branchCredLim > 0 ? ` (+ NPR ${branchCredLim.toFixed(2)} credit limit)` : '') +
            `, Required: NPR ${Number(estimatedFee || 0).toFixed(2)}. Please top up your Wallet Balance or transfer from Earning Balance.`
        );
        return;
      }
    }

    // 1. Origin Branch validation (Mandatory)
    if (!presetBranchId && !branchId) {
      setError('Origin Branch (Sender Branch) is mandatory. Please select an origin branch or Head Office (HQ).');
      return;
    }

    // 2. Destination Branch validation (Mandatory)
    if (!destBranchId) {
      setError('Destination Branch (Receiver Branch) is mandatory. Please select a destination branch.');
      return;
    }

    if (bookingType === 'vendor' && !customerId) {
      setError('Please select a registered vendor.');
      return;
    }

    // 3. Sender Details validation
    if (!senderName.trim() || !senderPhone.trim()) {
      setError('Please enter the customer / sender name and phone number.');
      return;
    }

    // 4. Receiver Details validation
    if (!receiverName.trim() || !receiverPhone.trim()) {
      setError('Please enter the receiver name and phone number.');
      return;
    }

    if (!deliveryAddress.trim()) {
      setError(
        deliveryMode === 'branch_to_door'
          ? 'Please enter the delivery address for doorstep delivery.'
          : 'Please enter or confirm the destination branch collection point.'
      );
      return;
    }

    // 5. Package Worth validation (Mandatory)
    if (itemValue === '' || isNaN(parseFloat(itemValue)) || parseFloat(itemValue) < 0) {
      setError('Please enter the package worth (declared value in NPR).');
      return;
    }

    // 6. COD Amount validation (Only if COD is Yes)
    if (hasCod) {
      const parsedCod = parseFloat(codAmount);
      if (!codAmount || isNaN(parsedCod) || parsedCod <= 0) {
        setError('Please enter a valid COD amount greater than 0.');
        return;
      }
    }

    const chosenCategory = category === 'Other' ? (customCategory.trim() || 'General Parcel') : category;
    const dist = 0;
    const fee = calcFee(dist, priority, chargeSettings());
    const autoPickup = `${originName} Counter Drop-off`;
    const finalDelivery = deliveryAddress.trim() || `${destName} Counter Collection`;
    const trkNumber = trackingNumber(shipments);

    const shipmentPayload = {
      tracking_number: trkNumber,
      customer_id: bookingType === 'vendor' && customerId ? Number(customerId) : null,
      client_type: bookingType === 'vendor' && customerId ? 'vendor' : 'walk_in',
      branch_id: effectiveBranchId ? Number(effectiveBranchId) : (branchId === 'hq' ? 'hq' : (branchId ? Number(branchId) : null)),
      destination_branch_id: destBranchId === 'hq' ? 'hq' : (destBranchId ? Number(destBranchId) : null),
      transit_branch_id: transitBranchId ? Number(transitBranchId) : null,
      sender_name: senderName.trim(),
      sender_phone: senderPhone.trim(),
      pickup_address: autoPickup,
      receiver_name: receiverName.trim(),
      receiver_phone: receiverPhone.trim(),
      delivery_address: finalDelivery,
      order_type: selectedOrderType || (deliveryMode === 'branch_to_door' ? 'Delivery Order' : 'Branch to Branch'),
      service_type: selectedServiceType || (deliveryMode === 'branch_to_door' ? 'Branch to Door Delivery' : 'Branch to Branch Delivery'),
      package_type: packageType === 'fragile' ? 'Fragile' : 'Non-Fragile',
      product_category: chosenCategory,
      item_value: parseFloat(itemValue) || 0,
      package_description: packageDescription.trim(),
      distance_km: dist,
      priority,
      cod_amount: hasCod ? (parseFloat(codAmount) || 0) : 0,
      delivery_fee: fee,
      notes: isBranchBooking
        ? `Walk-in customer shipment booked at ${originName}. [${packageType === 'fragile' ? 'FRAGILE' : 'NON-FRAGILE'}] (${selectedOrderType || deliveryMode})`
        : (bookingType === 'vendor'
            ? `Booked for registered vendor from ${originName}. (${selectedOrderType || deliveryMode})`
            : `Booked for walk-in customer at ${originName}. [${packageType === 'fragile' ? 'FRAGILE' : 'NON-FRAGILE'}] (${selectedOrderType || deliveryMode})`),
      portal_type: isBranchBooking ? 'branch' : 'company',
      deduct_branch_wallet: isBranchWalkIn,
    };

    setIsSubmitting(true);
    try {
      const saveRes = await addShipment(shipmentPayload);
      if (saveRes && saveRes.success === false) {
        setError(saveRes.error || 'Insufficient Wallet Balance for walk-in booking.');
        if (isBranchWalkIn) loadBranchWallet();
        return;
      }
      if (isBranchWalkIn) loadBranchWallet();

      setCreatedOrderSuccess({
        ...shipmentPayload,
        senderBranchName: originName,
        destBranchName: destName,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePrintLabel = () => {
    if (!createdOrderSuccess) return;
    const origB = origBranch || { name: originName, code: 'ORG' };
    const destB = destBranch || { name: destName, code: 'DST' };
    printShipmentLabel(createdOrderSuccess, null, null, origB, destB, {
      chargeSettings: chargeSettings ? chargeSettings() : null,
    });
  };

  const handleResetForAnother = () => {
    setCreatedOrderSuccess(null);
    setReceiverName('');
    setReceiverPhone('');
    setDeliveryAddress('');
    setItemValue('');
    setPackageDescription('');
    setCodAmount('');
    setHasCod(false);
    setError('');
  };

  const handleDismiss = () => {
    setCreatedOrderSuccess(null);
    closeModal();
    if (onDone) onDone();
  };

  return (
    <>
      {createdOrderSuccess && (
        <OrderCreatedSuccessDialog
          order={createdOrderSuccess}
          onPrint={handlePrintLabel}
          onCreateAnother={handleResetForAnother}
          onViewOrders={handleDismiss}
          onClose={handleDismiss}
        />
      )}
      <form onSubmit={handleSubmit}>
      {/* Information Header Banner */}
      {isBranchBooking ? (
        <div
          style={{
            background: 'var(--surface-2)',
            border: '1px solid var(--border)',
            borderRadius: '6px',
            padding: '10px 14px',
            fontSize: '12.5px',
            marginBottom: '16px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <span style={{ fontSize: '18px' }}>👤</span>
          <div>
            <strong>Walk-in Retail Shipment:</strong> Direct parcel booking for individual customers.
            <div className="muted" style={{ fontSize: '11px', marginTop: '1px' }}>
              Booking at origin branch: <strong>{currentBranch ? currentBranch.name : 'Branch Counter'}</strong>
            </div>
            <div
              style={{
                marginTop: '6px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                flexWrap: 'wrap',
                padding: '4px 9px',
                borderRadius: '6px',
                background: isInsufficientBranchWallet ? '#fef2f2' : '#eff6ff',
                border: `1px solid ${isInsufficientBranchWallet ? '#fca5a5' : '#bfdbfe'}`,
                color: isInsufficientBranchWallet ? '#991b1b' : '#1e3a8a',
                fontSize: '11.5px',
                fontWeight: 700,
              }}
            >
              <Wallet size={13} />
              <span>
                Wallet Balance: {branchWalletLoading ? 'Checking...' : `NPR ${branchOpBal.toFixed(2)}`}
                {estimatedFee > 0 ? ` • Delivery Charge: NPR ${estimatedFee.toFixed(2)}` : ''}
              </span>
              {isInsufficientBranchWallet && (
                <span style={{ color: '#dc2626' }}>— Insufficient Balance (Booking Blocked)</span>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div style={{ marginBottom: '14px', display: 'flex', gap: '10px', alignItems: 'center' }}>
          <span style={{ fontSize: '13px', fontWeight: 600 }}>Booking For:</span>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '13px', cursor: 'pointer' }}>
            <input
              type="radio"
              name="bookingType"
              checked={bookingType === 'individual'}
              onChange={() => {
                setBookingType('individual');
                setCustomerId('');
                setSenderName('');
                setSenderPhone('');
              }}
            />
            👤 Normal Customer (Walk-in)
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '13px', cursor: 'pointer' }}>
            <input
              type="radio"
              name="bookingType"
              checked={bookingType === 'vendor'}
              onChange={() => setBookingType('vendor')}
            />
            👥 Registered Vendor
          </label>
        </div>
      )}

      {/* If Company Admin selected Registered Vendor */}
      {!isBranchBooking && bookingType === 'vendor' && (
        <label>
          Registered Vendor (who is billed) *
          <select
            value={customerId}
            onChange={(e) => handleVendorSelect(e.target.value)}
            required
          >
            <option value="">Select vendor...</option>
            {vendorPool.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.phone})
              </option>
            ))}
          </select>
        </label>
      )}

      {/* Branch Selection Section: Origin & Destination */}
      <div className="form-section-divider">🏢 Branch Routing & Transfers</div>

      <div className="form-row">
        {/* Origin Branch (Mandatory) */}
        {!presetBranchId ? (
          <div>
            <label style={{ display: 'block', marginBottom: '4px', fontSize: '13px', fontWeight: 600 }}>
              Origin Branch (Sender Branch) *
            </label>
            <SearchableBranchFilter
              value={branchId}
              onChange={(val) => setBranchId(val)}
              branches={activeBranchesList}
              extraOptions={[{ id: 'hq', name: 'Head Office (HQ)' }]}
              showAllOption={false}
              placeholder="-- Select Origin Branch * --"
              height="38px"
              required
            />
          </div>
        ) : (
          <label>
            Origin Branch (Sender Branch) *
            <input
              type="text"
              readOnly
              value={currentBranch ? `${currentBranch.name} (This Branch)` : 'Branch Counter'}
              style={{ background: 'var(--surface-2)', cursor: 'not-allowed' }}
            />
          </label>
        )}

        {/* Destination Branch (Receiver Branch) (Mandatory) */}
        <div>
          <label style={{ display: 'block', marginBottom: '4px', fontSize: '13px', fontWeight: 600 }}>
            Destination Branch (Receiver Branch) *
          </label>
          <SearchableBranchFilter
            value={destBranchId}
            onChange={(val) => {
              setDestBranchId(val);
              if (deliveryMode === 'branch_to_branch') {
                const targetB = val === 'hq' ? { name: 'Head Office (HQ)' } : findBranch(val);
                if (targetB) {
                  setDeliveryAddress(`${targetB.name} Counter Collection`);
                }
              }
            }}
            branches={activeBranchesList}
            extraOptions={[{ id: 'hq', name: 'Head Office (HQ)' }]}
            showAllOption={false}
            placeholder="-- Select Destination Branch * --"
            height="38px"
            required
          />
        </div>
      </div>

      {/* Inter-Branch Transfer Transit Hub (Optional) */}
      <div style={{ marginTop: '6px' }}>
        <label style={{ display: 'block', marginBottom: '4px', fontSize: '13px', fontWeight: 500 }}>
          Inter-Branch Transfer Route / Transit Hub (Optional)
        </label>
        <SearchableBranchFilter
          value={transitBranchId}
          onChange={(val) => setTransitBranchId(val === 'all' ? '' : val)}
          branches={transitOptions}
          showAllOption={true}
          allLabel="Direct dispatch between Origin & Destination"
          allValue=""
          placeholder="Select Transit Hub (Optional)..."
          height="38px"
        />
      </div>

      {/* Destination Branch Coverage Information */}
      {destBranch && (
        <div className="coverage-areas-box" style={{ marginTop: '8px', marginBottom: '14px' }}>
          <strong>{destBranch.name} Service Area:</strong>{' '}
          {destBranch.address ? addressSummary(destBranch.address) : 'Local destination hub coverage.'}
        </div>
      )}

      {/* Customer / Sender Information & Delivery Mode */}
      <div className="form-section-divider">
        {isBranchBooking ? '👤 Customer (Sender) Details' : (bookingType === 'vendor' ? '📦 Sender Information' : '👤 Customer (Sender) Details')}
      </div>

      <div className="form-row">
        <label>
          Customer Name *
          <input
            value={senderName}
            onChange={(e) => setSenderName(e.target.value)}
            placeholder="Full customer name"
            required
          />
        </label>
        <label>
          Customer Phone *
          <input
            value={senderPhone}
            onChange={(e) => setSenderPhone(e.target.value)}
            placeholder="98XXXXXXXX"
            required
          />
        </label>
      </div>

      {/* Instead of asking dropoff point: Ask Branch to Branch / Branch to Door */}
      <div style={{ marginTop: '8px', marginBottom: '14px' }}>
        <span style={{ fontSize: '13px', fontWeight: 600, display: 'block', marginBottom: '6px' }}>
          Delivery Mode *
        </span>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              padding: '10px 14px',
              borderRadius: '8px',
              border: `2px solid ${deliveryMode === 'branch_to_branch' ? 'var(--accent)' : 'var(--border)'}`,
              background: deliveryMode === 'branch_to_branch' ? 'rgba(59, 130, 246, 0.08)' : 'var(--surface-2)',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            <input
              type="radio"
              name="deliveryMode"
              value="branch_to_branch"
              checked={deliveryMode === 'branch_to_branch'}
              onChange={() => handleDeliveryModeChange('branch_to_branch')}
            />
            <div>
              <div style={{ fontWeight: 600, fontSize: '13px' }}>🏢 Branch to Branch</div>
              <div className="muted" style={{ fontSize: '11px', marginTop: '2px' }}>
                Receiver collects parcel at destination branch counter
              </div>
            </div>
          </label>

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              padding: '10px 14px',
              borderRadius: '8px',
              border: `2px solid ${deliveryMode === 'branch_to_door' ? 'var(--accent)' : 'var(--border)'}`,
              background: deliveryMode === 'branch_to_door' ? 'rgba(59, 130, 246, 0.08)' : 'var(--surface-2)',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            <input
              type="radio"
              name="deliveryMode"
              value="branch_to_door"
              checked={deliveryMode === 'branch_to_door'}
              onChange={() => handleDeliveryModeChange('branch_to_door')}
            />
            <div>
              <div style={{ fontWeight: 600, fontSize: '13px' }}>🚪 Branch to Door</div>
              <div className="muted" style={{ fontSize: '11px', marginTop: '2px' }}>
                Delivered directly to receiver's doorstep address
              </div>
            </div>
          </label>
        </div>
      </div>

      {/* Order Type & Service Type (Filtered to active only from D1) */}
      <div className="form-row" style={{ marginTop: '10px' }}>
        <label>
          Order Type *
          <select
            value={selectedOrderType}
            onChange={(e) => setSelectedOrderType(e.target.value)}
            required
          >
            {activeOrderTypes.length > 0 ? (
              activeOrderTypes.map((ot) => (
                <option key={ot.id || ot.name} value={ot.name}>
                  {ot.name}
                </option>
              ))
            ) : (
              <>
                <option value="Delivery Order">Delivery Order</option>
                <option value="Reverse Order">Reverse Order</option>
                <option value="Exchange Order">Exchange Order</option>
              </>
            )}
          </select>
        </label>

        <label>
          Service Type *
          <select
            value={selectedServiceType}
            onChange={(e) => setSelectedServiceType(e.target.value)}
            required
          >
            {activeDeliveryServiceTypes.length > 0 ? (
              activeDeliveryServiceTypes.map((st) => (
                <option key={st.id || st.name} value={st.name}>
                  {st.name}
                </option>
              ))
            ) : (
              <>
                <option value="Branch to Door Delivery">Branch to Door Delivery</option>
                <option value="Branch to Branch Delivery">Branch to Branch Delivery</option>
                <option value="Door to Door Delivery">Door to Door Delivery</option>
                <option value="Door to Branch Delivery">Door to Branch Delivery</option>
              </>
            )}
          </select>
        </label>
      </div>

      {/* Receiver Information */}
      <div className="form-section-divider">📍 Receiver Details</div>

      <div className="form-row">
        <label>
          Receiver Name *
          <input
            value={receiverName}
            onChange={(e) => setReceiverName(e.target.value)}
            placeholder="Recipient's full name"
            required
          />
        </label>
        <label>
          Receiver Phone *
          <input
            value={receiverPhone}
            onChange={(e) => setReceiverPhone(e.target.value)}
            placeholder="98XXXXXXXX"
            required
          />
        </label>
      </div>

      {/* Delivery Address with Nepal Address Filter */}
      <div style={{ marginBottom: '14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px', flexWrap: 'wrap', gap: '8px' }}>
          <span style={{ fontSize: '13px', fontWeight: 600 }}>
            {deliveryMode === 'branch_to_door' ? 'Delivery Address (Doorstep) *' : 'Destination Collection Point / Address *'}
          </span>
          {deliveryMode === 'branch_to_door' && (
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
              <button
                type="button"
                onClick={() => {
                  if (!useNepalAddressFilter && deliveryAddress) {
                    setNepalAddress(parseNepalAddress(deliveryAddress));
                  }
                  setUseNepalAddressFilter(true);
                }}
                style={{
                  padding: '3px 10px',
                  fontSize: '11px',
                  fontWeight: 600,
                  borderRadius: '5px',
                  border: useNepalAddressFilter ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                  backgroundColor: useNepalAddressFilter ? '#eff6ff' : '#ffffff',
                  color: useNepalAddressFilter ? '#1d4ed8' : '#64748b',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
              >
                <span>🇳🇵 Nepal Address Filter</span>
              </button>
              <button
                type="button"
                onClick={() => setUseNepalAddressFilter(false)}
                style={{
                  padding: '3px 10px',
                  fontSize: '11px',
                  fontWeight: 600,
                  borderRadius: '5px',
                  border: !useNepalAddressFilter ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                  backgroundColor: !useNepalAddressFilter ? '#eff6ff' : '#ffffff',
                  color: !useNepalAddressFilter ? '#1d4ed8' : '#64748b',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
              >
                <span>✏️ Direct Input</span>
              </button>
              {useNepalAddressFilter && (
                <span style={{ fontSize: '11px', color: '#16a34a', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '2px' }}>
                  <Check size={12} /> Active
                </span>
              )}
            </div>
          )}
        </div>

        {deliveryMode === 'branch_to_door' && useNepalAddressFilter ? (
          <div
            style={{
              padding: '12px',
              backgroundColor: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '8px',
            }}
          >
            <AddressFields
              value={nepalAddress}
              onChange={handleNepalAddressChange}
              required={false}
              hidePreview={false}
            />
          </div>
        ) : (
          <input
            value={deliveryAddress}
            onChange={(e) => setDeliveryAddress(e.target.value)}
            placeholder={
              deliveryMode === 'branch_to_door'
                ? 'Street, Tole, City / Municipality, House No'
                : `${destName} Counter Collection Point`
            }
            required
          />
        )}
      </div>

      {/* Package & Billing Details */}
      <div className="form-section-divider">📦 Package & Billing Details</div>

      {/* Package Type: Fragile vs Non-Fragile */}
      <div style={{ marginBottom: '14px' }}>
        <span style={{ fontSize: '13px', fontWeight: 600, display: 'block', marginBottom: '6px' }}>
          Package Handling Type *
        </span>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 14px',
              borderRadius: '8px',
              border: `2px solid ${packageType === 'non_fragile' ? '#10b981' : 'var(--border)'}`,
              background: packageType === 'non_fragile' ? 'rgba(16, 185, 129, 0.08)' : 'var(--surface-2)',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            <input
              type="radio"
              name="packageType"
              value="non_fragile"
              checked={packageType === 'non_fragile'}
              onChange={() => setPackageType('non_fragile')}
            />
            <div>
              <div style={{ fontWeight: 600, fontSize: '13px' }}>🛡️ Non-Fragile</div>
              <div className="muted" style={{ fontSize: '11px', marginTop: '2px' }}>Standard handling</div>
            </div>
          </label>

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 14px',
              borderRadius: '8px',
              border: `2px solid ${packageType === 'fragile' ? '#f59e0b' : 'var(--border)'}`,
              background: packageType === 'fragile' ? 'rgba(245, 158, 11, 0.08)' : 'var(--surface-2)',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            <input
              type="radio"
              name="packageType"
              value="fragile"
              checked={packageType === 'fragile'}
              onChange={() => setPackageType('fragile')}
            />
            <div>
              <div style={{ fontWeight: 600, fontSize: '13px', color: '#b45309' }}>⚠️ Fragile</div>
              <div className="muted" style={{ fontSize: '11px', marginTop: '2px' }}>Fragile item (handle with care)</div>
            </div>
          </label>
        </div>
      </div>

      <div className="form-row">
        {/* Category: Filtered to active categories only from D1 */}
        <label>
          What type of package is it? (Category) *
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            required
          >
            {activeProductCategories.length > 0 ? (
              activeProductCategories.map((c) => (
                <option key={c.id || c.name} value={c.name}>
                  📦 {c.name}
                </option>
              ))
            ) : (
              <>
                <option value="Documents & Paperwork">📄 Documents & Paperwork</option>
                <option value="Electronics & Gadgets">💻 Electronics & Gadgets</option>
                <option value="Clothing and Apparels">👕 Clothing and Apparels</option>
                <option value="Food & Perishables">🍱 Food & Perishables</option>
                <option value="Fragile & Glassware">🍷 Fragile & Glassware</option>
              </>
            )}
            <option value="Other">✨ Other / Custom Category</option>
          </select>
        </label>

        {/* Package Worth (Declared Value) */}
        <label>
          Package Worth / Value (NPR) *
          <input
            type="number"
            min="0"
            step="1"
            value={itemValue}
            onChange={(e) => setItemValue(e.target.value)}
            placeholder="e.g. 5000"
            required
          />
        </label>
      </div>

      {category === 'Other' && (
        <label style={{ marginBottom: '12px' }}>
          Custom Category Name *
          <input
            value={customCategory}
            onChange={(e) => setCustomCategory(e.target.value)}
            placeholder="e.g. Medical Supplies, Books, Jewelry"
            required
          />
        </label>
      )}

      <label>
        Package Description (optional)
        <input
          value={packageDescription}
          onChange={(e) => setPackageDescription(e.target.value)}
          placeholder="e.g. Samsung phone with charger, 2 kurtas, signed legal agreement"
        />
      </label>

      <div className="form-row">
        <label>
          Priority
          <select value={priority} onChange={(e) => setPriority(e.target.value)}>
            <option value="normal">Normal</option>
            <option value="express">Express</option>
          </select>
        </label>

        <div>
          <span style={{ fontSize: '13px', fontWeight: 600, display: 'block', marginBottom: '6px' }}>
            Cash on Delivery (COD)? *
          </span>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '8px 12px',
                borderRadius: '8px',
                border: `2px solid ${!hasCod ? 'var(--accent)' : 'var(--border)'}`,
                background: !hasCod ? 'rgba(59, 130, 246, 0.08)' : 'var(--surface-2)',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              <input
                type="radio"
                name="hasCod"
                checked={!hasCod}
                onChange={() => {
                  setHasCod(false);
                  setCodAmount('');
                }}
              />
              <span style={{ fontWeight: 600, fontSize: '12.5px' }}>❌ No</span>
            </label>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '8px 12px',
                borderRadius: '8px',
                border: `2px solid ${hasCod ? '#10b981' : 'var(--border)'}`,
                background: hasCod ? 'rgba(16, 185, 129, 0.08)' : 'var(--surface-2)',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              <input
                type="radio"
                name="hasCod"
                checked={hasCod}
                onChange={() => setHasCod(true)}
              />
              <span style={{ fontWeight: 600, fontSize: '12.5px', color: '#047857' }}>💵 Yes (COD)</span>
            </label>
          </div>
        </div>
      </div>

      {hasCod && (
        <label style={{ marginTop: '4px' }}>
          COD Amount to Collect (NPR) *
          <input
            type="number"
            step="1"
            min="1"
            value={codAmount}
            onChange={(e) => setCodAmount(e.target.value)}
            placeholder="Enter amount to collect upon delivery (e.g. 1500)"
            required
          />
        </label>
      )}

      {error && <p className="form-error" style={{ marginTop: '8px' }}>{error}</p>}

      <div className="row-actions" style={{ marginTop: '16px' }}>
        <button
          type="submit"
          className="btn-primary"
          disabled={isSubmitting || isInsufficientBranchWallet || (isBranchWalkIn && branchWalletLoading)}
          style={
            isSubmitting || isInsufficientBranchWallet || (isBranchWalkIn && branchWalletLoading)
              ? { opacity: 0.55, cursor: 'not-allowed' }
              : undefined
          }
        >
          {isSubmitting
            ? 'Booking...'
            : isInsufficientBranchWallet
              ? 'Insufficient Wallet Balance'
              : 'Confirm & Book Shipment'}
        </button>
        <button type="button" className="btn-secondary" onClick={closeModal}>
          Cancel
        </button>
      </div>
    </form>
    </>
  );
}
