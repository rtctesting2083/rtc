import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Plane,
  Calculator,
  MapPin,
  Package,
  Search,
  Download,
  FileText,
  Truck,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Plus,
  Trash2,
  RefreshCw,
  Upload,
  ShieldCheck,
  Settings,
  Loader2,
} from 'lucide-react';
import { dhlApi, downloadBase64Document } from '../../integrations/dhl/dhlApi';
import './DhlExpressPanel.css';

function DhlApiMessageBox({ result }) {
  if (!result) return null;
  if (result.success === false) {
    return (
      <div className="dhl-alert error">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800 }}>
          <AlertCircle size={15} />
          <span>
            {result.dhlErrorCode ? `DHL Error ${result.dhlErrorCode}` : 'DHL Request Failed'}
            {result.httpStatus ? ` (HTTP ${result.httpStatus})` : ''}
          </span>
        </div>
        <div>{result.error}</div>
        {Array.isArray(result.additionalDetails) && result.additionalDetails.length > 0 && (
          <ul style={{ margin: '4px 0 0 18px', padding: 0 }}>
            {result.additionalDetails.map((d, idx) => (
              <li key={idx}>{d}</li>
            ))}
          </ul>
        )}
        {Array.isArray(result.validationErrors) && result.validationErrors.length > 0 && (
          <ul style={{ margin: '4px 0 0 18px', padding: 0 }}>
            {result.validationErrors.map((e, idx) => (
              <li key={idx}>
                <strong>[{e.code}]</strong> {e.field}: {e.message}
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  const allWarnings = [
    ...(result.preflightWarnings || []).map((w) => ({ code: 'PREFLIGHT', message: w })),
    ...(result.warnings || []),
  ];
  if (allWarnings.length > 0) {
    return (
      <div className="dhl-alert warning">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800 }}>
          <AlertTriangle size={15} />
          <span>DHL Warnings ({allWarnings.length})</span>
        </div>
        {allWarnings.map((w, idx) => (
          <div key={idx}>
            {w.code ? `[${w.code}] ` : ''}
            {w.message}
            {w.hint ? ` — ${w.hint}` : ''}
          </div>
        ))}
      </div>
    );
  }
  return null;
}

export function DhlExpressPanel({
  companyId = 1,
  portalType = 'admin',
  originBranchId = null,
  vendorId = null,
  actorName = 'Admin',
}) {
  const isAdmin = portalType === 'admin';
  const [subTab, setSubTab] = useState('rates'); // 'rates' | 'address' | 'book' | 'shipments' | 'tracking' | 'pickups'
  const [settings, setSettings] = useState(null);
  const [refData, setRefData] = useState(null);
  const [loadingInit, setLoadingInit] = useState(true);
  const [toast, setToast] = useState(null);

  const showToast = (type, msg) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 6500);
  };

  const loadInit = useCallback(async () => {
    setLoadingInit(true);
    const [setRes, refRes] = await Promise.all([
      dhlApi.getSettings(companyId),
      dhlApi.getReferenceData(),
    ]);
    if (setRes?.success) setSettings(setRes.settings);
    if (refRes?.success) setRefData(refRes);
    setLoadingInit(false);
  }, [companyId]);

  useEffect(() => {
    loadInit();
  }, [loadInit]);

  const noPostalSet = useMemo(
    () => new Set(refData?.noPostalCodeCountries || ['NP', 'AE', 'HK', 'QA', 'SA']),
    [refData]
  );

  // ── 1. Rates & Landed Cost State ──────────────────────────────────────
  const [rateOriginCountry, setRateOriginCountry] = useState('NP');
  const [rateOriginCity, setRateOriginCity] = useState('Kathmandu');
  const [rateOriginPostal, setRateOriginPostal] = useState('');
  const [rateDestCountry, setRateDestCountry] = useState('US');
  const [rateDestCity, setRateDestCity] = useState('New York');
  const [rateDestPostal, setRateDestPostal] = useState('10001');
  const [rateDeclarable, setRateDeclarable] = useState(true);
  const [rateDeclaredVal, setRateDeclaredVal] = useState('150');
  const [rateCurrency, setRateCurrency] = useState('USD');
  const [ratePackages, setRatePackages] = useState([{ weight: '1.5', length: '25', width: '20', height: '15', typeCode: '' }]);
  const [rateLoading, setRateLoading] = useState(false);
  const [rateResult, setRateResult] = useState(null);

  // Landed Cost fields
  const [lcHsCode, setLcHsCode] = useState('61091000');
  const [lcTariffRateType, setLcTariffRateType] = useState('default_rate');
  const [lcItemDesc, setLcItemDesc] = useState('Cotton T-Shirt');
  const [lcPurpose, setLcPurpose] = useState('commercial');
  const [lcLoading, setLcLoading] = useState(false);
  const [lcResult, setLcResult] = useState(null);

  // ── 2. Address Validation & Service Points State ──────────────────────
  const [addrType, setAddrType] = useState('delivery');
  const [addrCountry, setAddrCountry] = useState('GB');
  const [addrCity, setAddrCity] = useState('London');
  const [addrPostal, setAddrPostal] = useState('EC1A 1BB');
  const [addrLoading, setAddrLoading] = useState(false);
  const [addrResult, setAddrResult] = useState(null);
  const [spLoading, setSpLoading] = useState(false);
  const [spResult, setSpResult] = useState(null);

  // ── 3. Create Shipment State ──────────────────────────────────────────
  const [bookProductCode, setBookProductCode] = useState('P');
  const [bookDeclarable, setBookDeclarable] = useState(true);
  const [bookIncoterm, setBookIncoterm] = useState('DAP');
  const [bookPlt, setBookPlt] = useState(true);
  const [bookGenInvoice, setBookGenInvoice] = useState(true);
  const [bookPickup, setBookPickup] = useState(false);
  const [bookCloseTime, setBookCloseTime] = useState('17:30');
  const [bookDescription, setBookDescription] = useState('Handcrafted Pashmina Shawl');
  const [bookDeclaredVal, setBookDeclaredVal] = useState('180');
  const [bookCurrency, setBookCurrency] = useState('USD');
  const [bookShipper, setBookShipper] = useState({
    fullName: 'RTC Export Desk',
    companyName: 'R.T.C. Courier Pvt. Ltd.',
    phone: '+9779847060846',
    email: 'export@rtccourier.com.np',
    addressLine1: 'New Baneshwor, Kathmandu',
    cityName: 'Kathmandu',
    countryCode: 'NP',
    postalCode: '',
    typeCode: 'BU',
  });
  const [bookReceiver, setBookReceiver] = useState({
    fullName: 'John Smith',
    companyName: 'Global Imports LLC',
    phone: '+12125550199',
    email: 'receiver@example.com',
    addressLine1: '350 5th Ave',
    cityName: 'New York',
    countryCode: 'US',
    postalCode: '10118',
    typeCode: 'BU',
  });
  const [bookPackages, setBookPackages] = useState([
    { weight: '1.2', length: '30', width: '22', height: '12', typeCode: '' },
  ]);
  const [bookLineItems, setBookLineItems] = useState([
    {
      description: 'Handcrafted Pashmina Shawl',
      price: '180',
      quantity: '1',
      unitOfMeasurement: 'PCS',
      hsCode: '621420',
      manufacturerCountry: 'NP',
      netWeight: '1.0',
      grossWeight: '1.2',
    },
  ]);
  const [bookSubmitting, setBookSubmitting] = useState(false);
  const [bookResult, setBookResult] = useState(null);

  // ── 4. Shipments, Documents, Add-Piece & PLT Upload State ─────────────
  const [dhlShipments, setDhlShipments] = useState([]);
  const [loadingShipments, setLoadingShipments] = useState(false);
  const [shipSearch, setShipSearch] = useState('');
  const [selectedDocsAwb, setSelectedDocsAwb] = useState(null);
  const [selectedDocsList, setSelectedDocsList] = useState([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [addPieceAwb, setAddPieceAwb] = useState('');
  const [addPieceWeight, setAddPieceWeight] = useState('1.0');
  const [addPieceDims, setAddPieceDims] = useState({ length: '20', width: '15', height: '10' });
  const [addPieceLast, setAddPieceLast] = useState(true);
  const [addPieceResult, setAddPieceResult] = useState(null);

  // ── 5. Tracking & ePOD State ──────────────────────────────────────────
  const [trackAwb, setTrackAwb] = useState('9356579890');
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackResult, setTrackResult] = useState(null);
  const [epodLoading, setEpodLoading] = useState(false);

  // ── 6. Pickups State ──────────────────────────────────────────────────
  const [pickups, setPickups] = useState([]);
  const [pickupDate, setPickupDate] = useState(() => new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [pickupTime, setPickupTime] = useState('11:00');
  const [pickupCloseTime, setPickupCloseTime] = useState('17:30');
  const [pickupLocation, setPickupLocation] = useState('Reception');
  const [pickupWeight, setPickupWeight] = useState('2.0');
  const [pickupLoading, setPickupLoading] = useState(false);
  const [pickupResult, setPickupResult] = useState(null);

  // Apply defaults from settings
  useEffect(() => {
    if (!settings) return;
    setRateOriginCountry(settings.default_origin_country || 'NP');
    setRateOriginCity(settings.default_origin_city || 'Kathmandu');
    setRateOriginPostal(settings.default_origin_postal_code || '');
    setBookIncoterm(settings.default_incoterm || 'DAP');
    setBookPlt(Boolean(settings.enable_plt_by_default));
  }, [settings]);

  const loadShipments = useCallback(async () => {
    setLoadingShipments(true);
    const res = await dhlApi.listShipments({
      company_id: companyId,
      origin_branch_id: portalType === 'branch' ? originBranchId : undefined,
      vendor_id: portalType === 'vendor' ? vendorId : undefined,
      search: shipSearch.trim() || undefined,
    });
    if (res?.success) setDhlShipments(res.shipments || []);
    setLoadingShipments(false);
  }, [companyId, portalType, originBranchId, vendorId, shipSearch]);

  const loadPickups = useCallback(async () => {
    const res = await dhlApi.listPickups(companyId);
    if (res?.success) setPickups(res.pickups || []);
  }, [companyId]);

  useEffect(() => {
    if (subTab === 'shipments') loadShipments();
    if (subTab === 'pickups') loadPickups();
  }, [subTab, loadShipments, loadPickups]);

  // ── Handlers ──────────────────────────────────────────────────────────
  const handleFetchRates = async (e) => {
    e.preventDefault();
    setRateLoading(true);
    setRateResult(null);
    const isSingle = ratePackages.length === 1 && !ratePackages[0].typeCode;
    let res;
    if (isSingle) {
      res = await dhlApi.getRatesSingle({
        company_id: companyId,
        originCountryCode: rateOriginCountry,
        originCityName: rateOriginCity,
        originPostalCode: noPostalSet.has(rateOriginCountry) ? '' : rateOriginPostal,
        destinationCountryCode: rateDestCountry,
        destinationCityName: rateDestCity,
        destinationPostalCode: noPostalSet.has(rateDestCountry) ? '' : rateDestPostal,
        weight: ratePackages[0].weight,
        length: ratePackages[0].length,
        width: ratePackages[0].width,
        height: ratePackages[0].height,
        isCustomsDeclarable: rateDeclarable,
      });
    } else {
      res = await dhlApi.postRatesMulti({
        company_id: companyId,
        originCountryCode: rateOriginCountry,
        originCityName: rateOriginCity,
        originPostalCode: noPostalSet.has(rateOriginCountry) ? '' : rateOriginPostal,
        destinationCountryCode: rateDestCountry,
        destinationCityName: rateDestCity,
        destinationPostalCode: noPostalSet.has(rateDestCountry) ? '' : rateDestPostal,
        isCustomsDeclarable: rateDeclarable,
        declaredValue: rateDeclarable ? Number(rateDeclaredVal) : undefined,
        declaredValueCurrency: rateCurrency,
        packages: ratePackages.map((p) => ({
          typeCode: p.typeCode || undefined,
          weight: Number(p.weight),
          dimensions: p.typeCode
            ? undefined
            : { length: Number(p.length), width: Number(p.width), height: Number(p.height) },
        })),
        created_by: actorName,
      });
    }
    setRateResult(res);
    setRateLoading(false);
  };

  const handleFetchLandedCost = async () => {
    setLcLoading(true);
    setLcResult(null);
    const res = await dhlApi.calculateLandedCost({
      company_id: companyId,
      originCountryCode: rateOriginCountry,
      originCityName: rateOriginCity,
      originPostalCode: noPostalSet.has(rateOriginCountry) ? '' : rateOriginPostal,
      destinationCountryCode: rateDestCountry,
      destinationCityName: rateDestCity,
      destinationPostalCode: noPostalSet.has(rateDestCountry) ? '' : rateDestPostal,
      currencyCode: rateCurrency,
      shipmentPurpose: lcPurpose,
      tariffRateType: lcTariffRateType,
      packages: ratePackages.map((p) => ({
        typeCode: p.typeCode || undefined,
        weight: Number(p.weight),
        dimensions: { length: Number(p.length || 20), width: Number(p.width || 15), height: Number(p.height || 10) },
      })),
      items: [
        {
          number: 1,
          name: lcItemDesc,
          description: lcItemDesc,
          manufacturerCountry: rateOriginCountry,
          quantity: 1,
          quantityType: 'prt',
          unitPrice: Number(rateDeclaredVal || 100),
          unitPriceCurrencyCode: rateCurrency,
          commodityCode: lcHsCode,
          weight: Number(ratePackages[0]?.weight || 1),
          estimatedTariffRateType: lcTariffRateType,
        },
      ],
      created_by: actorName,
    });
    setLcResult(res);
    setLcLoading(false);
  };

  const handleValidateAddress = async (e) => {
    e.preventDefault();
    setAddrLoading(true);
    setAddrResult(null);
    const res = await dhlApi.validateAddress({
      company_id: companyId,
      type: addrType,
      countryCode: addrCountry,
      cityName: addrCity,
      postalCode: noPostalSet.has(addrCountry) ? '' : addrPostal,
    });
    setAddrResult(res);
    setAddrLoading(false);
  };

  const handleFindServicePoints = async () => {
    setSpLoading(true);
    setSpResult(null);
    const res = await dhlApi.findServicePoints({
      company_id: companyId,
      countryCode: addrCountry,
      cityName: addrCity,
      postalCode: noPostalSet.has(addrCountry) ? '' : addrPostal,
      servicePointResults: 10,
    });
    setSpResult(res);
    setSpLoading(false);
  };

  const handleCreateShipment = async (e) => {
    e.preventDefault();
    setBookSubmitting(true);
    setBookResult(null);
    const payload = {
      company_id: companyId,
      source_portal: portalType.toUpperCase(),
      origin_branch_id: originBranchId,
      vendor_id: vendorId,
      productCode: bookProductCode,
      isCustomsDeclarable: bookDeclarable,
      incoterm: bookIncoterm,
      pltEnabled: bookPlt,
      generateCommercialInvoice: bookGenInvoice,
      description: bookDescription,
      declaredValue: Number(bookDeclaredVal || 0),
      declaredValueCurrency: bookCurrency,
      shipper: bookShipper,
      shipperTypeCode: bookShipper.typeCode,
      receiver: bookReceiver,
      receiverTypeCode: bookReceiver.typeCode,
      pickup: bookPickup ? { isRequested: true, closeTime: bookCloseTime, location: 'Reception' } : { isRequested: false },
      packages: bookPackages.map((p, i) => ({
        referenceNumber: i + 1,
        typeCode: p.typeCode || undefined,
        weight: Number(p.weight),
        dimensions: p.typeCode
          ? undefined
          : { length: Number(p.length), width: Number(p.width), height: Number(p.height) },
      })),
      lineItems: bookDeclarable
        ? bookLineItems.map((li, i) => ({
            number: i + 1,
            description: li.description,
            price: Number(li.price),
            quantity: { value: Number(li.quantity || 1), unitOfMeasurement: li.unitOfMeasurement || 'PCS' },
            hsCode: li.hsCode,
            manufacturerCountry: li.manufacturerCountry || 'NP',
            weight: { netValue: Number(li.netWeight || 0.5), grossValue: Number(li.grossWeight || li.netWeight || 0.5) },
          }))
        : [],
      created_by: actorName,
    };
    const res = await dhlApi.createShipment(payload);
    setBookResult(res);
    if (res?.success) {
      showToast('success', `DHL Express Waybill ${res.shipmentTrackingNumber} created! (${res.documents?.length || 0} document(s) ready)`);
      loadShipments();
    }
    setBookSubmitting(false);
  };

  const handleOpenDocs = async (awb) => {
    setSelectedDocsAwb(awb);
    setLoadingDocs(true);
    const res = await dhlApi.listShipmentDocuments(awb, companyId, false);
    setSelectedDocsList(res?.documents || []);
    setLoadingDocs(false);
  };

  const handleDownloadStoredDoc = async (docId) => {
    const res = await dhlApi.getDocumentById(docId, companyId);
    if (res?.success && res.document?.content_base64) {
      downloadBase64Document(res.document.content_base64, res.document.file_name, res.document.image_format);
    } else {
      showToast('error', res?.error || 'Unable to download document.');
    }
  };

  const handleUploadPltFile = async (awb, file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const b64 = String(reader.result || '').replace(/^data:[^;]+;base64,/, '');
      const ext = (file.name.split('.').pop() || 'PDF').toUpperCase();
      const fmt = ['PDF', 'PNG', 'JPG', 'JPEG', 'TIFF'].includes(ext) ? (ext === 'JPEG' ? 'JPG' : ext) : 'PDF';
      const res = await dhlApi.uploadDocumentImage(awb, {
        company_id: companyId,
        documentImages: [{ typeCode: 'INV', imageFormat: fmt, content: b64 }],
        created_by: actorName,
      });
      if (res?.success) {
        showToast('success', `Uploaded PLT customs document to DHL Waybill ${awb}.`);
      } else {
        showToast('error', res?.error || 'PLT upload failed.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddPieceSubmit = async (e) => {
    e.preventDefault();
    if (!addPieceAwb) return;
    const res = await dhlApi.addPiece(addPieceAwb, {
      company_id: companyId,
      packages: [
        {
          referenceNumber: 2,
          weight: Number(addPieceWeight),
          dimensions: {
            length: Number(addPieceDims.length),
            width: Number(addPieceDims.width),
            height: Number(addPieceDims.height),
          },
          isThisTheLastPackageAdded: addPieceLast,
        },
      ],
      created_by: actorName,
    });
    setAddPieceResult(res);
    if (res?.success) {
      showToast('success', `Added piece to DHL Waybill ${addPieceAwb}.`);
      loadShipments();
    }
  };

  const handleTrack = async (awbOverride) => {
    const target = String(awbOverride ?? trackAwb).trim();
    if (!target) return;
    if (awbOverride) setTrackAwb(target);
    setTrackLoading(true);
    setTrackResult(null);
    const res = await dhlApi.trackShipment(target, { company_id: companyId });
    setTrackResult(res);
    setTrackLoading(false);
  };

  const handleDownloadEpod = async (awb) => {
    setEpodLoading(true);
    const res = await dhlApi.getProofOfDelivery(awb, { company_id: companyId, content: 'epod-summary' });
    setEpodLoading(false);
    const doc = res?.data?.documents?.[0];
    if (res?.success && doc?.content) {
      downloadBase64Document(doc.content, `DHL_ePOD_${awb}.pdf`, doc.encodingFormat || 'PDF');
      showToast('success', `ePOD downloaded for ${awb}.`);
    } else {
      showToast('error', res?.error || 'ePOD not available for this shipment.');
    }
  };

  const handleSchedulePickup = async (e) => {
    e.preventDefault();
    setPickupLoading(true);
    setPickupResult(null);
    const res = await dhlApi.schedulePickup({
      company_id: companyId,
      plannedPickupDateAndTime: `${pickupDate}T${pickupTime}:00 GMT+05:45`,
      closeTime: pickupCloseTime,
      location: pickupLocation,
      shipper: bookShipper,
      packages: [{ weight: Number(pickupWeight), dimensions: { length: 25, width: 20, height: 15 } }],
      created_by: actorName,
    });
    setPickupResult(res);
    if (res?.success) {
      showToast('success', `Pickup scheduled: ${(res.data?.dispatchConfirmationNumbers || []).join(', ')}`);
      loadPickups();
    }
    setPickupLoading(false);
  };

  const handleCancelPickup = async (conf) => {
    if (!window.confirm(`Cancel DHL pickup ${conf}?`)) return;
    const res = await dhlApi.cancelPickup(conf, { company_id: companyId, requestorName: actorName, reason: 'Cancelled via RTC Courier' });
    if (res?.success) {
      showToast('success', `Pickup ${conf} cancelled.`);
      loadPickups();
    } else {
      showToast('error', res?.error || 'Failed to cancel pickup.');
    }
  };

  if (loadingInit) {
    return (
      <div className="dhl-card" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <Loader2 size={18} className="spin" />
        <span>Loading DHL Express (MyDHL API v3.4.1) module…</span>
      </div>
    );
  }

  const countriesList = refData?.countries || [];
  const pkgTypes = refData?.globalPackageTypes || [];
  const incoterms = refData?.incoterms || [];
  const tariffRateTypes = refData?.landedCostTariffRateTypes || [];
  const testWaybills = refData?.sandboxTestWaybills || [];

  return (
    <div className="dhl-workspace">
      {/* ── DHL Express Header Banner ── */}
      <div className="dhl-banner">
        <div className="dhl-banner-left">
          <div className="dhl-brand-badge">DHL EXPRESS</div>
          <div>
            <h2 className="dhl-banner-title">MyDHL API v{settings?.api_version || '3.4.1'} — Isolated International Carrier</h2>
            <p className="dhl-banner-sub">
              Live International Rates · Landed Cost (Duties &amp; Tax) · Address &amp; Service Points · PLT Booking &amp; Labels · Checkpoint Tracking
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span className={`dhl-env-pill ${!settings?.is_enabled ? 'disabled' : settings?.environment === 'PRODUCTION' ? 'prod' : 'uat'}`}>
            <ShieldCheck size={13} />
            {!settings?.is_enabled
              ? 'DISABLED (Feature Flag Off)'
              : settings?.environment === 'PRODUCTION'
              ? 'PRODUCTION LIVE'
              : 'UAT / SANDBOX'}
          </span>
          {isAdmin && (
            <Link to="/company/settings/dhl" className="dhl-btn dhl-btn-secondary" style={{ textDecoration: 'none' }}>
              <Settings size={14} />
              <span>DHL Settings</span>
            </Link>
          )}
        </div>
      </div>

      {!settings?.is_enabled && (
        <div className="dhl-alert warning">
          <strong>DHL Express feature flag is currently OFF.</strong> Domestic courier operations and existing international rate-card flows continue normally.{' '}
          {isAdmin ? (
            <span>
              Enable DHL Express &amp; verify credentials in <Link to="/company/settings/dhl">Settings → DHL Express</Link>.
            </span>
          ) : (
            <span>Ask your Super Administrator to enable DHL Express in Company Settings.</span>
          )}
        </div>
      )}

      {toast && (
        <div className={`dhl-alert ${toast.type === 'error' ? 'error' : 'success'}`}>
          <strong>{toast.msg}</strong>
        </div>
      )}

      {/* ── Sub-navigation Tabs ── */}
      <div className="dhl-subtabs">
        {[
          { id: 'rates', label: 'Rates & Landed Cost', Icon: Calculator },
          { id: 'address', label: 'Address & Service Points', Icon: MapPin },
          { id: 'book', label: 'Book DHL Shipment', Icon: Plane },
          { id: 'shipments', label: 'DHL Shipments & Docs', Icon: Package },
          { id: 'tracking', label: 'Live Tracking & ePOD', Icon: Search },
          { id: 'pickups', label: 'Courier Pickups', Icon: Truck },
        ].map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            className={`dhl-subtab ${subTab === id ? 'active' : ''}`}
            onClick={() => setSubTab(id)}
          >
            <Icon size={14} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* ══════════════════════════════════════════════════════════════════
          TAB 1: RATES (GET/POST /rates) & LANDED COST (POST /landed-cost)
         ══════════════════════════════════════════════════════════════════ */}
      {subTab === 'rates' && (
        <div className="dhl-card">
          <h3 className="dhl-card-title">
            <Calculator size={16} color="#d40511" />
            <span>International Rate &amp; Landed Cost Quote (GET/POST /rates · POST /landed-cost)</span>
          </h3>
          <form onSubmit={handleFetchRates} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="dhl-grid">
              <div className="dhl-field">
                <label>Origin Country</label>
                <select value={rateOriginCountry} onChange={(e) => setRateOriginCountry(e.target.value)}>
                  {countriesList.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} — {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="dhl-field">
                <label>Origin City</label>
                <input value={rateOriginCity} onChange={(e) => setRateOriginCity(e.target.value)} required />
              </div>
              <div className="dhl-field">
                <label>Origin Postal Code</label>
                <input
                  value={noPostalSet.has(rateOriginCountry) ? '' : rateOriginPostal}
                  onChange={(e) => setRateOriginPostal(e.target.value)}
                  disabled={noPostalSet.has(rateOriginCountry)}
                  placeholder={noPostalSet.has(rateOriginCountry) ? 'No postal code (Sec. 2)' : 'e.g. 10001'}
                />
                {noPostalSet.has(rateOriginCountry) && (
                  <span className="dhl-hint ok">{rateOriginCountry} is a no-postal-code country (omitted automatically).</span>
                )}
              </div>

              <div className="dhl-field">
                <label>Destination Country</label>
                <select value={rateDestCountry} onChange={(e) => setRateDestCountry(e.target.value)}>
                  {countriesList.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} — {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="dhl-field">
                <label>Destination City</label>
                <input value={rateDestCity} onChange={(e) => setRateDestCity(e.target.value)} required />
              </div>
              <div className="dhl-field">
                <label>Destination Postal Code</label>
                <input
                  value={noPostalSet.has(rateDestCountry) ? '' : rateDestPostal}
                  onChange={(e) => setRateDestPostal(e.target.value)}
                  disabled={noPostalSet.has(rateDestCountry)}
                  placeholder={
                    noPostalSet.has(rateDestCountry)
                      ? 'No postal code (Sec. 2)'
                      : (refData?.postcodeFormats?.[rateDestCountry] || []).slice(0, 2).join(' / ') || 'Postal code'
                  }
                />
                {!noPostalSet.has(rateDestCountry) && refData?.postcodeFormats?.[rateDestCountry]?.length > 0 && (
                  <span className="dhl-hint">
                    Format: {refData.postcodeFormats[rateDestCountry].slice(0, 3).join(', ')}
                  </span>
                )}
              </div>
            </div>

            {/* Multi-piece packages */}
            <div className="dhl-row-box">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 12.5 }}>Packages ({ratePackages.length} piece{ratePackages.length > 1 ? 's' : ''})</strong>
                <button
                  type="button"
                  className="dhl-btn dhl-btn-secondary"
                  style={{ padding: '5px 10px', fontSize: 11.5 }}
                  onClick={() =>
                    setRatePackages((prev) => [...prev, { weight: '1.0', length: '20', width: '15', height: '10', typeCode: '' }])
                  }
                >
                  <Plus size={13} /> Add Piece
                </button>
              </div>
              {ratePackages.map((p, idx) => (
                <div key={idx} className="dhl-grid" style={{ alignItems: 'end' }}>
                  <div className="dhl-field">
                    <label>Package Type (Sec. 4)</label>
                    <select
                      value={p.typeCode}
                      onChange={(e) =>
                        setRatePackages((prev) => prev.map((x, i) => (i === idx ? { ...x, typeCode: e.target.value } : x)))
                      }
                    >
                      <option value="">Custom Dimensions</option>
                      {pkgTypes.map((pt) => (
                        <option key={pt.code} value={pt.code}>
                          {pt.code} — {pt.name} (max {pt.maxWeight} {pt.weightUom})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="dhl-field">
                    <label>Weight (kg)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={p.weight}
                      onChange={(e) =>
                        setRatePackages((prev) => prev.map((x, i) => (i === idx ? { ...x, weight: e.target.value } : x)))
                      }
                    />
                  </div>
                  {!p.typeCode && (
                    <>
                      <div className="dhl-field">
                        <label>L (cm)</label>
                        <input
                          type="number"
                          value={p.length}
                          onChange={(e) =>
                            setRatePackages((prev) => prev.map((x, i) => (i === idx ? { ...x, length: e.target.value } : x)))
                          }
                        />
                      </div>
                      <div className="dhl-field">
                        <label>W (cm)</label>
                        <input
                          type="number"
                          value={p.width}
                          onChange={(e) =>
                            setRatePackages((prev) => prev.map((x, i) => (i === idx ? { ...x, width: e.target.value } : x)))
                          }
                        />
                      </div>
                      <div className="dhl-field">
                        <label>H (cm)</label>
                        <input
                          type="number"
                          value={p.height}
                          onChange={(e) =>
                            setRatePackages((prev) => prev.map((x, i) => (i === idx ? { ...x, height: e.target.value } : x)))
                          }
                        />
                      </div>
                    </>
                  )}
                  {ratePackages.length > 1 && (
                    <button
                      type="button"
                      className="dhl-btn dhl-btn-secondary"
                      onClick={() => setRatePackages((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Landed Cost Inputs */}
            <div className="dhl-grid">
              <div className="dhl-field">
                <label>HS / Commodity Code (for Landed Cost)</label>
                <input value={lcHsCode} onChange={(e) => setLcHsCode(e.target.value)} placeholder="e.g. 61091000 or 610910" />
              </div>
              <div className="dhl-field">
                <label>Tariff Rate Type (Sec. 6)</label>
                <select value={lcTariffRateType} onChange={(e) => setLcTariffRateType(e.target.value)}>
                  {tariffRateTypes.map((t) => (
                    <option key={t.code} value={t.code}>
                      {t.code} ({t.hsRequirement} HS)
                    </option>
                  ))}
                </select>
              </div>
              <div className="dhl-field">
                <label>Item Description</label>
                <input value={lcItemDesc} onChange={(e) => setLcItemDesc(e.target.value)} />
              </div>
              <div className="dhl-field">
                <label>Declared Value &amp; Currency</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input type="number" value={rateDeclaredVal} onChange={(e) => setRateDeclaredVal(e.target.value)} style={{ flex: 1 }} />
                  <input value={rateCurrency} onChange={(e) => setRateCurrency(e.target.value.toUpperCase())} maxLength={3} style={{ width: 68 }} />
                </div>
              </div>
              <div className="dhl-field">
                <label>Shipment Purpose</label>
                <select value={lcPurpose} onChange={(e) => setLcPurpose(e.target.value)}>
                  <option value="commercial">Commercial</option>
                  <option value="personal">Personal</option>
                  <option value="gift">Gift</option>
                </select>
              </div>
              <div className="dhl-field" style={{ justifyContent: 'flex-end' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                  <input type="checkbox" checked={rateDeclarable} onChange={(e) => setRateDeclarable(e.target.checked)} />
                  <span>Customs Declarable (Dutiable)</span>
                </label>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button type="submit" className="dhl-btn dhl-btn-primary" disabled={rateLoading}>
                {rateLoading ? <Loader2 size={14} className="spin" /> : <Calculator size={14} />}
                <span>Get Live DHL Express Rates</span>
              </button>
              <button type="button" className="dhl-btn dhl-btn-amber" onClick={handleFetchLandedCost} disabled={lcLoading}>
                {lcLoading ? <Loader2 size={14} className="spin" /> : <FileText size={14} />}
                <span>Estimate Landed Cost (Duty + Tax)</span>
              </button>
            </div>
          </form>

          {rateResult && (
            <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <DhlApiMessageBox result={rateResult} />
              {rateResult.success && Array.isArray(rateResult.data?.products) && (
                <div className="dhl-table-wrap">
                  <table className="dhl-table">
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>Code</th>
                        <th>Estimated Delivery</th>
                        <th>Weight (Billable)</th>
                        <th>Total Price</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rateResult.data.products.map((prod, idx) => {
                        const priceObj = prod.totalPrice?.find((p) => p.currencyType === 'BILLC') || prod.totalPrice?.[0];
                        return (
                          <tr key={idx}>
                            <td><strong>{prod.productName}</strong></td>
                            <td><span className="dhl-chip">{prod.productCode}</span></td>
                            <td>{prod.deliveryCapabilities?.estimatedDeliveryDateAndTime || '—'}</td>
                            <td>{prod.weight?.provided || prod.weight?.volumetric || '—'} kg</td>
                            <td>
                              <strong>
                                {priceObj ? `${priceObj.priceCurrency} ${Number(priceObj.price).toFixed(2)}` : '—'}
                              </strong>
                            </td>
                            <td>
                              <button
                                type="button"
                                className="dhl-btn dhl-btn-secondary"
                                style={{ padding: '4px 10px', fontSize: 11.5 }}
                                onClick={() => {
                                  setBookProductCode(prod.productCode);
                                  setBookReceiver((prev) => ({
                                    ...prev,
                                    countryCode: rateDestCountry,
                                    cityName: rateDestCity,
                                    postalCode: noPostalSet.has(rateDestCountry) ? '' : rateDestPostal,
                                  }));
                                  setSubTab('book');
                                }}
                              >
                                Book This Product
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {lcResult && (
            <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <DhlApiMessageBox result={lcResult} />
              {lcResult.success && Array.isArray(lcResult.data?.products) && (
                <div className="dhl-alert info">
                  <strong>Landed Cost Estimate Returned ({lcResult.data.products.length} product option(s)):</strong>
                  {lcResult.data.products.map((p, i) => (
                    <div key={i}>
                      <strong>{p.productName} ({p.productCode})</strong>:{' '}
                      {(p.totalPrice || []).map((tp) => `${tp.priceCurrency} ${tp.price}`).join(' · ')}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════
          TAB 2: ADDRESS VALIDATION & SERVICE POINTS
         ══════════════════════════════════════════════════════════════════ */}
      {subTab === 'address' && (
        <div className="dhl-card">
          <h3 className="dhl-card-title">
            <MapPin size={16} color="#d40511" />
            <span>Address Capability Check (GET /address-validate) &amp; Drop-Off Locator (GET /servicepoints)</span>
          </h3>
          <form onSubmit={handleValidateAddress} className="dhl-grid" style={{ alignItems: 'end' }}>
            <div className="dhl-field">
              <label>Validation Type</label>
              <select value={addrType} onChange={(e) => setAddrType(e.target.value)}>
                <option value="delivery">Delivery Capability</option>
                <option value="pickup">Pickup Capability</option>
              </select>
            </div>
            <div className="dhl-field">
              <label>Country</label>
              <select value={addrCountry} onChange={(e) => setAddrCountry(e.target.value)}>
                {countriesList.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="dhl-field">
              <label>City</label>
              <input value={addrCity} onChange={(e) => setAddrCity(e.target.value)} placeholder="e.g. London / Kathmandu / Dubai" />
            </div>
            <div className="dhl-field">
              <label>Postal Code</label>
              <input
                value={noPostalSet.has(addrCountry) ? '' : addrPostal}
                onChange={(e) => setAddrPostal(e.target.value)}
                disabled={noPostalSet.has(addrCountry)}
                placeholder={noPostalSet.has(addrCountry) ? 'No postal code (Sec. 2)' : 'Postcode'}
              />
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="submit" className="dhl-btn dhl-btn-primary" disabled={addrLoading}>
                {addrLoading ? <Loader2 size={14} className="spin" /> : <CheckCircle2 size={14} />}
                <span>Validate Address</span>
              </button>
              <button type="button" className="dhl-btn dhl-btn-amber" onClick={handleFindServicePoints} disabled={spLoading}>
                {spLoading ? <Loader2 size={14} className="spin" /> : <MapPin size={14} />}
                <span>Service Points</span>
              </button>
            </div>
          </form>

          {addrResult && (
            <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <DhlApiMessageBox result={addrResult} />
              {addrResult.success && Array.isArray(addrResult.data?.address) && (
                <div className="dhl-table-wrap">
                  <table className="dhl-table">
                    <thead>
                      <tr>
                        <th>Country</th>
                        <th>City</th>
                        <th>Postal Code</th>
                        <th>Service Area</th>
                      </tr>
                    </thead>
                    <tbody>
                      {addrResult.data.address.map((a, i) => (
                        <tr key={i}>
                          <td>{a.countryCode}</td>
                          <td>{a.cityName}</td>
                          <td>{a.postalCode || '— (None)'}</td>
                          <td>
                            {a.serviceArea?.code} — {a.serviceArea?.description} ({a.serviceArea?.GMTOffset})
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {spResult && (
            <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <DhlApiMessageBox result={spResult} />
              {spResult.success && Array.isArray(spResult.data?.servicePoints) && (
                <div className="dhl-table-wrap">
                  <table className="dhl-table">
                    <thead>
                      <tr>
                        <th>Service Point</th>
                        <th>Facility ID</th>
                        <th>Address</th>
                        <th>Distance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {spResult.data.servicePoints.map((sp, i) => (
                        <tr key={i}>
                          <td><strong>{sp.localName || sp.name}</strong></td>
                          <td><span className="dhl-chip">{sp.facilityId}</span></td>
                          <td>
                            {[sp.address?.addressLine1, sp.address?.city, sp.address?.zipCode, sp.address?.country].filter(Boolean).join(', ')}
                          </td>
                          <td>{sp.distance || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════
          TAB 3: BOOK DHL SHIPMENT (POST /shipments)
         ══════════════════════════════════════════════════════════════════ */}
      {subTab === 'book' && (
        <div className="dhl-card">
          <h3 className="dhl-card-title">
            <Plane size={16} color="#d40511" />
            <span>Create International DHL Express Shipment (POST /shipments)</span>
          </h3>
          <form onSubmit={handleCreateShipment} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="dhl-grid">
              <div className="dhl-field">
                <label>DHL Product Code</label>
                <select value={bookProductCode} onChange={(e) => setBookProductCode(e.target.value)}>
                  <option value="P">P — EXPRESS WORLDWIDE (Non-Doc / Parcel)</option>
                  <option value="D">D — EXPRESS WORLDWIDE DOC</option>
                  <option value="U">U — EXPRESS WORLDWIDE (EU)</option>
                  <option value="K">K — EXPRESS 9:00</option>
                  <option value="T">T — EXPRESS 12:00</option>
                  <option value="Y">Y — EXPRESS 12:00 NON-DOC</option>
                </select>
              </div>
              <div className="dhl-field">
                <label>Incoterm (Sec. 3)</label>
                <select value={bookIncoterm} onChange={(e) => setBookIncoterm(e.target.value)}>
                  {incoterms.map((inc) => (
                    <option key={inc.code} value={inc.code}>
                      {inc.code} — {inc.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="dhl-field">
                <label>Declared Value &amp; Currency</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input type="number" step="0.01" value={bookDeclaredVal} onChange={(e) => setBookDeclaredVal(e.target.value)} style={{ flex: 1 }} />
                  <input value={bookCurrency} onChange={(e) => setBookCurrency(e.target.value.toUpperCase())} maxLength={3} style={{ width: 68 }} />
                </div>
              </div>
              <div className="dhl-field">
                <label>Shipment Description (min 3 chars)</label>
                <input value={bookDescription} onChange={(e) => setBookDescription(e.target.value)} minLength={3} required />
              </div>
            </div>

            {/* Shipper & Receiver */}
            <div className="dhl-grid-2">
              <div className="dhl-row-box">
                <strong style={{ fontSize: 13 }}>Shipper (Origin)</strong>
                <div className="dhl-grid">
                  <div className="dhl-field">
                    <label>Full Name</label>
                    <input value={bookShipper.fullName} onChange={(e) => setBookShipper({ ...bookShipper, fullName: e.target.value })} required />
                  </div>
                  <div className="dhl-field">
                    <label>Company</label>
                    <input value={bookShipper.companyName} onChange={(e) => setBookShipper({ ...bookShipper, companyName: e.target.value })} required />
                  </div>
                  <div className="dhl-field">
                    <label>Phone</label>
                    <input value={bookShipper.phone} onChange={(e) => setBookShipper({ ...bookShipper, phone: e.target.value })} required />
                  </div>
                  <div className="dhl-field">
                    <label>Email</label>
                    <input value={bookShipper.email} onChange={(e) => setBookShipper({ ...bookShipper, email: e.target.value })} />
                  </div>
                  <div className="dhl-field">
                    <label>Country</label>
                    <select value={bookShipper.countryCode} onChange={(e) => setBookShipper({ ...bookShipper, countryCode: e.target.value })}>
                      {countriesList.map((c) => (
                        <option key={c.code} value={c.code}>{c.code} — {c.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="dhl-field">
                    <label>City</label>
                    <input value={bookShipper.cityName} onChange={(e) => setBookShipper({ ...bookShipper, cityName: e.target.value })} required />
                  </div>
                  <div className="dhl-field">
                    <label>Address Line 1</label>
                    <input value={bookShipper.addressLine1} onChange={(e) => setBookShipper({ ...bookShipper, addressLine1: e.target.value })} required />
                  </div>
                  <div className="dhl-field">
                    <label>Postal Code</label>
                    <input
                      value={noPostalSet.has(bookShipper.countryCode) ? '' : bookShipper.postalCode}
                      disabled={noPostalSet.has(bookShipper.countryCode)}
                      placeholder={noPostalSet.has(bookShipper.countryCode) ? 'No postcode (Sec. 2)' : 'Postcode'}
                      onChange={(e) => setBookShipper({ ...bookShipper, postalCode: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              <div className="dhl-row-box">
                <strong style={{ fontSize: 13 }}>Receiver (Destination)</strong>
                <div className="dhl-grid">
                  <div className="dhl-field">
                    <label>Full Name</label>
                    <input value={bookReceiver.fullName} onChange={(e) => setBookReceiver({ ...bookReceiver, fullName: e.target.value })} required />
                  </div>
                  <div className="dhl-field">
                    <label>Company</label>
                    <input value={bookReceiver.companyName} onChange={(e) => setBookReceiver({ ...bookReceiver, companyName: e.target.value })} required />
                  </div>
                  <div className="dhl-field">
                    <label>Phone</label>
                    <input value={bookReceiver.phone} onChange={(e) => setBookReceiver({ ...bookReceiver, phone: e.target.value })} required />
                  </div>
                  <div className="dhl-field">
                    <label>Email</label>
                    <input value={bookReceiver.email} onChange={(e) => setBookReceiver({ ...bookReceiver, email: e.target.value })} />
                  </div>
                  <div className="dhl-field">
                    <label>Country</label>
                    <select value={bookReceiver.countryCode} onChange={(e) => setBookReceiver({ ...bookReceiver, countryCode: e.target.value })}>
                      {countriesList.map((c) => (
                        <option key={c.code} value={c.code}>{c.code} — {c.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="dhl-field">
                    <label>City</label>
                    <input value={bookReceiver.cityName} onChange={(e) => setBookReceiver({ ...bookReceiver, cityName: e.target.value })} required />
                  </div>
                  <div className="dhl-field">
                    <label>Address Line 1</label>
                    <input value={bookReceiver.addressLine1} onChange={(e) => setBookReceiver({ ...bookReceiver, addressLine1: e.target.value })} required />
                  </div>
                  <div className="dhl-field">
                    <label>Postal Code</label>
                    <input
                      value={noPostalSet.has(bookReceiver.countryCode) ? '' : bookReceiver.postalCode}
                      disabled={noPostalSet.has(bookReceiver.countryCode)}
                      placeholder={noPostalSet.has(bookReceiver.countryCode) ? 'No postcode (Sec. 2)' : 'Postcode'}
                      onChange={(e) => setBookReceiver({ ...bookReceiver, postalCode: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Packages */}
            <div className="dhl-row-box">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 12.5 }}>Shipment Pieces ({bookPackages.length})</strong>
                <button
                  type="button"
                  className="dhl-btn dhl-btn-secondary"
                  style={{ padding: '5px 10px', fontSize: 11.5 }}
                  onClick={() => setBookPackages((p) => [...p, { weight: '1.0', length: '20', width: '15', height: '10', typeCode: '' }])}
                >
                  <Plus size={13} /> Add Piece
                </button>
              </div>
              {bookPackages.map((p, idx) => (
                <div key={idx} className="dhl-grid" style={{ alignItems: 'end' }}>
                  <div className="dhl-field">
                    <label>Global Package Type</label>
                    <select
                      value={p.typeCode}
                      onChange={(e) => setBookPackages((prev) => prev.map((x, i) => (i === idx ? { ...x, typeCode: e.target.value } : x)))}
                    >
                      <option value="">Custom Dimensions</option>
                      {pkgTypes.map((pt) => (
                        <option key={pt.code} value={pt.code}>{pt.code} — {pt.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="dhl-field">
                    <label>Weight (kg)</label>
                    <input type="number" step="0.01" value={p.weight} onChange={(e) => setBookPackages((prev) => prev.map((x, i) => (i === idx ? { ...x, weight: e.target.value } : x)))} />
                  </div>
                  {!p.typeCode && (
                    <>
                      <div className="dhl-field">
                        <label>L (cm)</label>
                        <input type="number" value={p.length} onChange={(e) => setBookPackages((prev) => prev.map((x, i) => (i === idx ? { ...x, length: e.target.value } : x)))} />
                      </div>
                      <div className="dhl-field">
                        <label>W (cm)</label>
                        <input type="number" value={p.width} onChange={(e) => setBookPackages((prev) => prev.map((x, i) => (i === idx ? { ...x, width: e.target.value } : x)))} />
                      </div>
                      <div className="dhl-field">
                        <label>H (cm)</label>
                        <input type="number" value={p.height} onChange={(e) => setBookPackages((prev) => prev.map((x, i) => (i === idx ? { ...x, height: e.target.value } : x)))} />
                      </div>
                    </>
                  )}
                  {bookPackages.length > 1 && (
                    <button type="button" className="dhl-btn dhl-btn-secondary" onClick={() => setBookPackages((prev) => prev.filter((_, i) => i !== idx))}>
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Export Declaration Line Items */}
            {bookDeclarable && (
              <div className="dhl-row-box">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: 12.5 }}>Customs Export Declaration Line Items</strong>
                  <button
                    type="button"
                    className="dhl-btn dhl-btn-secondary"
                    style={{ padding: '5px 10px', fontSize: 11.5 }}
                    onClick={() =>
                      setBookLineItems((prev) => [
                        ...prev,
                        { description: '', price: '10', quantity: '1', unitOfMeasurement: 'PCS', hsCode: '', manufacturerCountry: 'NP', netWeight: '0.5', grossWeight: '0.5' },
                      ])
                    }
                  >
                    <Plus size={13} /> Add Line Item
                  </button>
                </div>
                {bookLineItems.map((li, idx) => (
                  <div key={idx} className="dhl-grid" style={{ alignItems: 'end' }}>
                    <div className="dhl-field">
                      <label>Item Description (min 3)</label>
                      <input value={li.description} onChange={(e) => setBookLineItems((p) => p.map((x, i) => (i === idx ? { ...x, description: e.target.value } : x)))} required />
                    </div>
                    <div className="dhl-field">
                      <label>HS Code</label>
                      <input value={li.hsCode} onChange={(e) => setBookLineItems((p) => p.map((x, i) => (i === idx ? { ...x, hsCode: e.target.value } : x)))} placeholder="e.g. 621420" />
                    </div>
                    <div className="dhl-field">
                      <label>Unit Price ({bookCurrency})</label>
                      <input type="number" step="0.01" value={li.price} onChange={(e) => setBookLineItems((p) => p.map((x, i) => (i === idx ? { ...x, price: e.target.value } : x)))} />
                    </div>
                    <div className="dhl-field">
                      <label>Qty / UOM</label>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <input type="number" min="1" value={li.quantity} onChange={(e) => setBookLineItems((p) => p.map((x, i) => (i === idx ? { ...x, quantity: e.target.value } : x)))} style={{ width: 62 }} />
                        <input value={li.unitOfMeasurement} onChange={(e) => setBookLineItems((p) => p.map((x, i) => (i === idx ? { ...x, unitOfMeasurement: e.target.value.toUpperCase() } : x)))} style={{ width: 66 }} />
                      </div>
                    </div>
                    <div className="dhl-field">
                      <label>Net / Gross (kg)</label>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <input type="number" step="0.01" value={li.netWeight} onChange={(e) => setBookLineItems((p) => p.map((x, i) => (i === idx ? { ...x, netWeight: e.target.value } : x)))} />
                        <input type="number" step="0.01" value={li.grossWeight} onChange={(e) => setBookLineItems((p) => p.map((x, i) => (i === idx ? { ...x, grossWeight: e.target.value } : x)))} />
                      </div>
                    </div>
                    <div className="dhl-field">
                      <label>Mfg Country</label>
                      <input value={li.manufacturerCountry} maxLength={2} onChange={(e) => setBookLineItems((p) => p.map((x, i) => (i === idx ? { ...x, manufacturerCountry: e.target.value.toUpperCase() } : x)))} />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* PLT & Pickup Toggles */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, alignItems: 'center' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700 }}>
                <input type="checkbox" checked={bookDeclarable} onChange={(e) => setBookDeclarable(e.target.checked)} />
                Customs Declarable
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700 }}>
                <input type="checkbox" checked={bookPlt} onChange={(e) => setBookPlt(e.target.checked)} />
                Paperless Trade (WY)
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700 }}>
                <input type="checkbox" checked={bookGenInvoice} onChange={(e) => setBookGenInvoice(e.target.checked)} />
                Generate DHL Commercial Invoice PDF
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700 }}>
                <input type="checkbox" checked={bookPickup} onChange={(e) => setBookPickup(e.target.checked)} />
                Request Courier Pickup
              </label>
              {bookPickup && (
                <input
                  value={bookCloseTime}
                  onChange={(e) => setBookCloseTime(e.target.value)}
                  placeholder="Close HH:MM"
                  style={{ width: 96, padding: '5px 8px', border: '1px solid #cbd5e1', borderRadius: 6 }}
                />
              )}
            </div>

            <div>
              <button type="submit" className="dhl-btn dhl-btn-primary" disabled={bookSubmitting}>
                {bookSubmitting ? <Loader2 size={14} className="spin" /> : <Plane size={14} />}
                <span>Create DHL Express Shipment &amp; Generate Label</span>
              </button>
            </div>
          </form>

          {bookResult && (
            <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <DhlApiMessageBox result={bookResult} />
              {bookResult.success && (
                <div className="dhl-alert success">
                  <div>
                    <strong>Waybill Created: {bookResult.shipmentTrackingNumber}</strong>
                    {bookResult.dispatchConfirmationNumber && ` · Pickup Ref: ${bookResult.dispatchConfirmationNumber}`}
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                    {(bookResult.documents || []).map((doc) => (
                      <button
                        key={doc.id}
                        type="button"
                        className="dhl-btn dhl-btn-secondary"
                        onClick={() => handleDownloadStoredDoc(doc.id)}
                      >
                        <Download size={13} />
                        <span>Download {doc.document_type} ({doc.image_format})</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════
          TAB 4: DHL SHIPMENTS, DOCUMENTS, PLT UPLOAD & ADD-PIECE
         ══════════════════════════════════════════════════════════════════ */}
      {subTab === 'shipments' && (
        <div className="dhl-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
            <h3 className="dhl-card-title" style={{ margin: 0 }}>
              <Package size={16} color="#d40511" />
              <span>DHL Express Shipments &amp; Documents</span>
            </h3>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                value={shipSearch}
                onChange={(e) => setShipSearch(e.target.value)}
                placeholder="Search AWB, receiver, city..."
                style={{ padding: '7px 10px', border: '1px solid #cbd5e1', borderRadius: 8, fontSize: 12.5 }}
              />
              <button type="button" className="dhl-btn dhl-btn-secondary" onClick={loadShipments}>
                <RefreshCw size={13} className={loadingShipments ? 'spin' : ''} />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {dhlShipments.length === 0 ? (
            <div className="dhl-alert info">
              No DHL Express shipments recorded yet. Use the <strong>Book DHL Shipment</strong> tab to create your first UAT or Production shipment.
            </div>
          ) : (
            <div className="dhl-table-wrap">
              <table className="dhl-table">
                <thead>
                  <tr>
                    <th>DHL Waybill</th>
                    <th>Env</th>
                    <th>Route</th>
                    <th>Receiver</th>
                    <th>Pieces / Weight</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {dhlShipments.map((s) => (
                    <tr key={s.id}>
                      <td><strong>{s.shipment_tracking_number}</strong></td>
                      <td><span className="dhl-chip">{s.environment}</span></td>
                      <td>{s.shipper_country_code} → {s.receiver_country_code} ({s.product_code})</td>
                      <td>{s.receiver_name} · {s.receiver_city}</td>
                      <td>{s.pieces_count} pc · {s.total_weight} kg</td>
                      <td><span className="dhl-chip">{s.tracking_status}</span></td>
                      <td style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button type="button" className="dhl-btn dhl-btn-secondary" style={{ padding: '4px 8px', fontSize: 11.5 }} onClick={() => handleOpenDocs(s.shipment_tracking_number)}>
                          <Download size={12} /> Docs ({s.documents_count || 0})
                        </button>
                        <button
                          type="button"
                          className="dhl-btn dhl-btn-secondary"
                          style={{ padding: '4px 8px', fontSize: 11.5 }}
                          onClick={() => {
                            setSubTab('tracking');
                            handleTrack(s.shipment_tracking_number);
                          }}
                        >
                          <Search size={12} /> Track
                        </button>
                        <button type="button" className="dhl-btn dhl-btn-secondary" style={{ padding: '4px 8px', fontSize: 11.5 }} onClick={() => setAddPieceAwb(s.shipment_tracking_number)}>
                          <Plus size={12} /> Add Piece
                        </button>
                        <label className="dhl-btn dhl-btn-secondary" style={{ padding: '4px 8px', fontSize: 11.5, cursor: 'pointer' }}>
                          <Upload size={12} /> PLT Doc
                          <input
                            type="file"
                            accept=".pdf,.png,.jpg,.jpeg"
                            style={{ display: 'none' }}
                            onChange={(e) => handleUploadPltFile(s.shipment_tracking_number, e.target.files?.[0])}
                          />
                        </label>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {selectedDocsAwb && (
            <div className="dhl-row-box" style={{ marginTop: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>Stored Labels &amp; Customs Documents for {selectedDocsAwb}</strong>
                <button type="button" className="dhl-btn dhl-btn-secondary" style={{ padding: '4px 9px' }} onClick={() => setSelectedDocsAwb(null)}>
                  Close
                </button>
              </div>
              {loadingDocs ? (
                <span>Loading documents…</span>
              ) : selectedDocsList.length === 0 ? (
                <span className="dhl-hint">No locally stored documents for this waybill.</span>
              ) : (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {selectedDocsList.map((d) => (
                    <button key={d.id} type="button" className="dhl-btn dhl-btn-amber" onClick={() => handleDownloadStoredDoc(d.id)}>
                      <Download size={13} />
                      <span>{d.file_name || `${d.document_type}.${d.image_format}`}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {addPieceAwb && (
            <form onSubmit={handleAddPieceSubmit} className="dhl-row-box" style={{ marginTop: 14 }}>
              <strong>Pre-Pickup Add Piece (PATCH /shipments/{addPieceAwb}/add-piece)</strong>
              <div className="dhl-grid" style={{ alignItems: 'end' }}>
                <div className="dhl-field">
                  <label>Weight (kg)</label>
                  <input type="number" step="0.01" value={addPieceWeight} onChange={(e) => setAddPieceWeight(e.target.value)} />
                </div>
                <div className="dhl-field">
                  <label>L (cm)</label>
                  <input type="number" value={addPieceDims.length} onChange={(e) => setAddPieceDims({ ...addPieceDims, length: e.target.value })} />
                </div>
                <div className="dhl-field">
                  <label>W (cm)</label>
                  <input type="number" value={addPieceDims.width} onChange={(e) => setAddPieceDims({ ...addPieceDims, width: e.target.value })} />
                </div>
                <div className="dhl-field">
                  <label>H (cm)</label>
                  <input type="number" value={addPieceDims.height} onChange={(e) => setAddPieceDims({ ...addPieceDims, height: e.target.value })} />
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                  <input type="checkbox" checked={addPieceLast} onChange={(e) => setAddPieceLast(e.target.checked)} />
                  Last piece added
                </label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="submit" className="dhl-btn dhl-btn-primary">Submit Piece</button>
                  <button type="button" className="dhl-btn dhl-btn-secondary" onClick={() => setAddPieceAwb('')}>Cancel</button>
                </div>
              </div>
              <DhlApiMessageBox result={addPieceResult} />
            </form>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════
          TAB 5: LIVE TRACKING & ePOD
         ══════════════════════════════════════════════════════════════════ */}
      {subTab === 'tracking' && (
        <div className="dhl-card">
          <h3 className="dhl-card-title">
            <Search size={16} color="#d40511" />
            <span>DHL Express Checkpoint Tracking &amp; Proof of Delivery (ePOD)</span>
          </h3>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
            <input
              value={trackAwb}
              onChange={(e) => setTrackAwb(e.target.value)}
              placeholder="Enter 10-digit DHL Waybill (e.g. 9356579890)"
              style={{ flex: 1, minWidth: 220, padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: 8 }}
            />
            <button type="button" className="dhl-btn dhl-btn-primary" onClick={() => handleTrack()} disabled={trackLoading}>
              {trackLoading ? <Loader2 size={14} className="spin" /> : <Search size={14} />}
              <span>Track Waybill</span>
            </button>
            <button type="button" className="dhl-btn dhl-btn-amber" onClick={() => handleDownloadEpod(trackAwb)} disabled={epodLoading || !trackAwb}>
              {epodLoading ? <Loader2 size={14} className="spin" /> : <Download size={14} />}
              <span>Download ePOD</span>
            </button>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 14 }}>
            <span className="dhl-hint">Sandbox test waybills:</span>
            {testWaybills.map((tw) => (
              <button
                key={tw.trackingNumber}
                type="button"
                className="dhl-chip btn"
                onClick={() => handleTrack(tw.trackingNumber)}
                title={tw.label}
              >
                {tw.trackingNumber}
              </button>
            ))}
          </div>

          {trackResult && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <DhlApiMessageBox result={trackResult} />
              {trackResult.success &&
                (trackResult.data?.shipments || []).map((s, idx) => (
                  <div key={idx} className="dhl-row-box">
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                      <div>
                        <strong>Waybill {s.shipmentTrackingNumber}</strong> · {s.productCode} · {s.description || 'DHL Express'}
                      </div>
                      <span className="dhl-chip">{s.status || 'IN TRANSIT'}</span>
                    </div>
                    <div className="dhl-hint">
                      Origin: {s.shipperDetails?.postalAddress?.cityName || '—'} ({s.shipperDetails?.postalAddress?.countryCode || '—'}) → Destination:{' '}
                      {s.receiverDetails?.postalAddress?.cityName || '—'} ({s.receiverDetails?.postalAddress?.countryCode || '—'})
                    </div>
                    <div className="dhl-timeline">
                      {(s.events || []).map((ev, eIdx) => (
                        <div key={eIdx} className="dhl-timeline-item">
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 700 }}>
                            <span>
                              [{ev.typeCode}] {ev.description}
                            </span>
                            <span style={{ color: '#64748b' }}>
                              {ev.date} {ev.time}
                            </span>
                          </div>
                          <div className="dhl-hint">
                            {ev.serviceArea?.map((sa) => `${sa.description} (${sa.code})`).join(', ')}
                            {ev.signedBy ? ` · Signed by: ${ev.signedBy}` : ''}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════
          TAB 6: PICKUPS (POST / PATCH / DELETE /pickups)
         ══════════════════════════════════════════════════════════════════ */}
      {subTab === 'pickups' && (
        <div className="dhl-card">
          <h3 className="dhl-card-title">
            <Truck size={16} color="#d40511" />
            <span>Schedule &amp; Manage DHL Courier Pickups (POST / PATCH / DELETE /pickups)</span>
          </h3>
          <form onSubmit={handleSchedulePickup} className="dhl-grid" style={{ alignItems: 'end', marginBottom: 14 }}>
            <div className="dhl-field">
              <label>Pickup Date</label>
              <input type="date" value={pickupDate} onChange={(e) => setPickupDate(e.target.value)} required />
            </div>
            <div className="dhl-field">
              <label>Ready Time</label>
              <input type="time" value={pickupTime} onChange={(e) => setPickupTime(e.target.value)} required />
            </div>
            <div className="dhl-field">
              <label>Close Time</label>
              <input type="time" value={pickupCloseTime} onChange={(e) => setPickupCloseTime(e.target.value)} required />
            </div>
            <div className="dhl-field">
              <label>Pickup Location</label>
              <input value={pickupLocation} onChange={(e) => setPickupLocation(e.target.value)} />
            </div>
            <div className="dhl-field">
              <label>Weight (kg)</label>
              <input type="number" step="0.1" value={pickupWeight} onChange={(e) => setPickupWeight(e.target.value)} />
            </div>
            <button type="submit" className="dhl-btn dhl-btn-primary" disabled={pickupLoading}>
              {pickupLoading ? <Loader2 size={14} className="spin" /> : <Truck size={14} />}
              <span>Schedule Pickup</span>
            </button>
          </form>

          <DhlApiMessageBox result={pickupResult} />

          {pickups.length > 0 && (
            <div className="dhl-table-wrap" style={{ marginTop: 12 }}>
              <table className="dhl-table">
                <thead>
                  <tr>
                    <th>Confirmation #</th>
                    <th>Env</th>
                    <th>Planned DateTime</th>
                    <th>City</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pickups.map((p) => (
                    <tr key={p.id}>
                      <td><strong>{p.dispatch_confirmation_number}</strong></td>
                      <td><span className="dhl-chip">{p.environment}</span></td>
                      <td>{p.planned_pickup_datetime}</td>
                      <td>{p.pickup_city}, {p.pickup_country_code}</td>
                      <td><span className="dhl-chip">{p.status}</span></td>
                      <td>
                        {p.status !== 'CANCELLED' && (
                          <button type="button" className="dhl-btn dhl-btn-secondary" style={{ padding: '4px 9px', fontSize: 11.5 }} onClick={() => handleCancelPickup(p.dispatch_confirmation_number)}>
                            Cancel Pickup
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
