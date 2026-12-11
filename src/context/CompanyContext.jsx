import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { usePlatform } from './PlatformContext';
import { loadCompanyState, saveCompanyState, seedCompanyState } from '../utils/storage';
import { d1Api } from '../utils/d1Api';
import { smsService } from '../utils/smsService';
import {
  defaultDeliveryChargeSettings,
  defaultShipmentStatusSettings,
  defaultPortalMenus,
  defaultVendorTypes,
  defaultVendorCategories,
} from '../utils/constants';
import {
  trackingNumber,
  invoiceNumber,
  calcFee,
  slugifyStatusLabel,
} from '../utils/helpers';

const CompanyContext = createContext(null);

export function applyGlobalThemeColor(color) {
  if (!color || typeof color !== 'string') color = '#dc2626';
  const root = document.documentElement;
  root.style.setProperty('--theme-color', color);
  root.style.setProperty('--admin-red', color);
  root.style.setProperty('--vendor-red', color);
  root.style.setProperty('--accent', color);
  root.style.setProperty('--theme-color-light', `${color}18`);
  root.style.setProperty('--admin-red-light', `${color}18`);
  root.style.setProperty('--vendor-red-light', `${color}18`);
  root.style.setProperty('--theme-color-tint', `${color}0c`);
  root.style.setProperty('--theme-color-border', `${color}38`);
  root.style.setProperty('--theme-color-shadow', `${color}25`);
  root.style.setProperty('--admin-red-gradient', `linear-gradient(135deg, ${color} 0%, ${color} 70%, #1e1b4b 100%)`);
}

export function CompanyProvider({ children }) {
  const { session } = useAuth();
  const { findCompany, updateCompany } = usePlatform();

  const companyId = Number(session?.companyId || 1);
  const company = findCompany(companyId) || { id: 1, name: 'R.T.C Courier Pvt. Ltd.', slug: 'rtc', theme_color: '#dc2626' };

  const [data, setData] = useState(() => loadCompanyState(companyId));
  const [d1Theme, setD1Theme] = useState(null);

  // Dynamically inject CSS variables across portals
  useEffect(() => {
    const color = d1Theme?.theme_color || company?.theme_color;
    if (color) {
      applyGlobalThemeColor(color);
    }
  }, [d1Theme?.theme_color, company?.theme_color]);

  // Fetch live system theme directly from Cloudflare D1 table 'system_theme'
  useEffect(() => {
    if (companyId) {
      d1Api.getSystemTheme(companyId).then((res) => {
        if (res && res.theme) {
          setD1Theme(res.theme);
          if (res.theme.theme_color) {
            applyGlobalThemeColor(res.theme.theme_color);
          }
        }
      }).catch((err) => {
        console.warn('Could not fetch D1 system_theme:', err);
      });
    }
  }, [companyId]);

  const updateCompanyTheme = useCallback(async ({ theme_color, logo_url, preset_name, logo_extracted_color, helpline_number, helpline_label }) => {
    if (!companyId) return null;
    const updates = {};
    if (theme_color !== undefined) {
      updates.theme_color = theme_color;
      applyGlobalThemeColor(theme_color);
    }
    if (logo_url !== undefined) updates.logo_url = logo_url;
    if (preset_name !== undefined) updates.preset_name = preset_name;
    if (logo_extracted_color !== undefined) updates.logo_extracted_color = logo_extracted_color;
    if (helpline_number !== undefined) updates.helpline_number = helpline_number;
    if (helpline_label !== undefined) updates.helpline_label = helpline_label;

    if (updateCompany) {
      updateCompany(companyId, updates);
    }

    // Persist directly to Cloudflare D1 table 'system_theme'
    const res = await d1Api.saveSystemTheme(companyId, updates);
    if (res && res.theme) {
      setD1Theme(res.theme);
    }
    return res;
  }, [companyId, updateCompany]);

  // Sync partial or full settings directly to Cloudflare D1 table 'setting'
  const syncSettingToD1 = useCallback((partial) => {
    if (!companyId) return;
    d1Api.saveSettings(companyId, partial).catch((err) => {
      console.warn('Error synchronizing setting to D1:', err);
    });
  }, [companyId]);

  // Reload or switch company when session changes, and fetch live settings from D1
  useEffect(() => {
    if (companyId) {
      // 1. Immediate optimistic load from local storage
      const local = loadCompanyState(companyId);
      setData(local);

      // 2. Hydrate fresh settings from Cloudflare remote D1 table 'setting'
      d1Api.getSettings(companyId).then((res) => {
        if (res && !res.error) {
          setData((prev) => {
            if (!prev) return prev;
            const merged = {
              ...prev,
              orderTypes: Array.isArray(res.order_types) && res.order_types.length > 0 ? res.order_types : prev.orderTypes,
              deliveryServiceTypes: Array.isArray(res.delivery_service_types) && res.delivery_service_types.length > 0 ? res.delivery_service_types : prev.deliveryServiceTypes,
              productCategories: Array.isArray(res.product_categories) && res.product_categories.length > 0 ? res.product_categories : prev.productCategories,
              landmarks: Array.isArray(res.landmarks) ? res.landmarks : prev.landmarks,
              deliveryChargeSettings: res.delivery_charges && Object.keys(res.delivery_charges).length > 0 ? res.delivery_charges : prev.deliveryChargeSettings,
              shipmentStatusSettings: res.shipment_statuses && Object.keys(res.shipment_statuses).length > 0 ? res.shipment_statuses : prev.shipmentStatusSettings,
              customShipmentStatuses: Array.isArray(res.custom_statuses) ? res.custom_statuses : prev.customShipmentStatuses,
              roles: Array.isArray(res.roles) && res.roles.length > 0 ? res.roles : prev.roles,
              users: Array.isArray(res.users) ? res.users : prev.users,
            };
            saveCompanyState(companyId, merged);
            return merged;
          });
        }
      }).catch((err) => {
        console.warn('Could not fetch D1 settings:', err);
      });

      // 2b. Hydrate dedicated order types from Cloudflare remote D1 table 'order_types'
      d1Api.getOrderTypes(companyId).then((remoteOrderTypes) => {
        if (Array.isArray(remoteOrderTypes) && remoteOrderTypes.length > 0) {
          setData((prev) => {
            if (!prev) return prev;
            const maxOrderTypeId = Math.max(...remoteOrderTypes.map((ot) => Number(ot.id) || 1), prev.nextId?.orderType || 1);
            const updated = {
              ...prev,
              orderTypes: remoteOrderTypes,
              nextId: {
                ...prev.nextId,
                orderType: maxOrderTypeId + 1,
              },
            };
            saveCompanyState(companyId, updated);
            return updated;
          });
        }
      }).catch((err) => {
        console.warn('Could not fetch D1 order_types:', err);
      });

      // 2c. Hydrate dedicated delivery service types from Cloudflare remote D1 table 'delivery_service_types'
      d1Api.getDeliveryServiceTypes(companyId).then((remoteTypes) => {
        if (Array.isArray(remoteTypes) && remoteTypes.length > 0) {
          setData((prev) => {
            if (!prev) return prev;
            const maxId = Math.max(...remoteTypes.map((st) => Number(st.id) || 1), prev.nextId?.deliveryServiceType || 1);
            const updated = {
              ...prev,
              deliveryServiceTypes: remoteTypes,
              nextId: {
                ...prev.nextId,
                deliveryServiceType: maxId + 1,
              },
            };
            saveCompanyState(companyId, updated);
            return updated;
          });
        }
      }).catch((err) => {
        console.warn('Could not fetch D1 delivery_service_types:', err);
      });

      // 2d. Hydrate dedicated product categories from Cloudflare remote D1 table 'product_categories'
      d1Api.getProductCategories(companyId).then((remoteCategories) => {
        if (Array.isArray(remoteCategories) && remoteCategories.length > 0) {
          setData((prev) => {
            if (!prev) return prev;
            const maxId = Math.max(...remoteCategories.map((c) => Number(c.id) || 1), prev.nextId?.productCategory || 1);
            const updated = {
              ...prev,
              productCategories: remoteCategories,
              nextId: {
                ...prev.nextId,
                productCategory: maxId + 1,
              },
            };
            saveCompanyState(companyId, updated);
            return updated;
          });
        }
      }).catch((err) => {
        console.warn('Could not fetch D1 product_categories:', err);
      });

      // 2d2. Hydrate dedicated exchange reasons from Cloudflare remote D1 table 'exchange_reasons'
      d1Api.getExchangeReasons(companyId).then((remoteExchangeReasons) => {
        if (Array.isArray(remoteExchangeReasons) && remoteExchangeReasons.length > 0) {
          setData((prev) => {
            if (!prev) return prev;
            const updated = {
              ...prev,
              exchangeReasons: remoteExchangeReasons,
            };
            saveCompanyState(companyId, updated);
            return updated;
          });
        }
      }).catch((err) => {
        console.warn('Could not fetch D1 exchange_reasons:', err);
      });

      // 2d3. Hydrate dedicated return reasons from Cloudflare remote D1 table 'return_reasons'
      d1Api.getReturnReasons(companyId).then((remoteReturnReasons) => {
        if (Array.isArray(remoteReturnReasons) && remoteReturnReasons.length > 0) {
          setData((prev) => {
            if (!prev) return prev;
            const updated = {
              ...prev,
              returnReasons: remoteReturnReasons,
            };
            saveCompanyState(companyId, updated);
            return updated;
          });
        }
      }).catch((err) => {
        console.warn('Could not fetch D1 return_reasons:', err);
      });

      // 2e. Hydrate dedicated delivery charges & shipping zones from Cloudflare remote D1 tables 'delivery_charge_settings' and 'shipping_zones'
      d1Api.getDeliveryCharges(companyId).then((remoteDeliveryCharges) => {
        if (remoteDeliveryCharges && !remoteDeliveryCharges.error) {
          setData((prev) => {
            if (!prev) return prev;
            const updated = {
              ...prev,
              deliveryChargeSettings: remoteDeliveryCharges,
            };
            saveCompanyState(companyId, updated);
            return updated;
          });
        }
      }).catch((err) => {
        console.warn('Could not fetch D1 delivery_charges:', err);
      });

      // 2e2. Hydrate dedicated shipment status settings from Cloudflare remote D1 table 'shipment_status_settings'
      d1Api.getShipmentStatuses(companyId).then((remoteStatusData) => {
        if (remoteStatusData && remoteStatusData.success) {
          setData((prev) => {
            if (!prev) return prev;
            const updated = {
              ...prev,
              shipmentStatusSettings: remoteStatusData.core_statuses && Object.keys(remoteStatusData.core_statuses).length > 0
                ? remoteStatusData.core_statuses
                : prev.shipmentStatusSettings,
              customShipmentStatuses: Array.isArray(remoteStatusData.custom_statuses)
                ? remoteStatusData.custom_statuses
                : prev.customShipmentStatuses,
            };
            saveCompanyState(companyId, updated);
            return updated;
          });
        }
      }).catch((err) => {
        console.warn('Could not fetch D1 shipment_status_settings:', err);
      });

      // 2e3. Hydrate live address/landmark settings from Cloudflare remote D1 table 'landmarks'
      d1Api.getLandmarks(companyId).then((remoteLandmarks) => {
        if (Array.isArray(remoteLandmarks) && remoteLandmarks.length > 0) {
          setData((prev) => {
            if (!prev) return prev;
            const updated = {
              ...prev,
              landmarks: remoteLandmarks,
            };
            saveCompanyState(companyId, updated);
            return updated;
          });
        }
      }).catch((err) => {
        console.warn('Could not fetch D1 landmarks:', err);
      });

      // 2e4. Hydrate portal menu settings from Cloudflare remote D1 table 'portal_menu_settings'
      d1Api.getPortalMenus(companyId).then((remoteMenus) => {
        if (Array.isArray(remoteMenus) && remoteMenus.length > 0) {
          setData((prev) => {
            if (!prev) return prev;
            const updated = {
              ...prev,
              portalMenus: remoteMenus,
            };
            saveCompanyState(companyId, updated);
            return updated;
          });
        }
      }).catch((err) => {
        console.warn('Could not fetch D1 portal_menu_settings:', err);
      });

      // 2e5. Hydrate vendor types from Cloudflare remote D1 table 'vendor_types'
      d1Api.getVendorTypes(companyId).then((remoteVendorTypes) => {
        if (Array.isArray(remoteVendorTypes) && remoteVendorTypes.length > 0) {
          setData((prev) => {
            if (!prev) return prev;
            const updated = {
              ...prev,
              vendorTypes: remoteVendorTypes,
            };
            saveCompanyState(companyId, updated);
            return updated;
          });
        }
      }).catch((err) => {
        console.warn('Could not fetch D1 vendor_types:', err);
      });

      // 2e6. Hydrate vendor categories from Cloudflare remote D1 table 'vendor_categories'
      d1Api.getVendorCategories(companyId).then((remoteVendorCats) => {
        if (Array.isArray(remoteVendorCats) && remoteVendorCats.length > 0) {
          setData((prev) => {
            if (!prev) return prev;
            const updated = {
              ...prev,
              vendorCategories: remoteVendorCats,
            };
            saveCompanyState(companyId, updated);
            return updated;
          });
        }
      }).catch((err) => {
        console.warn('Could not fetch D1 vendor_categories:', err);
      });

      // 2f-1. Hydrate company roles from Cloudflare remote D1 table 'company_roles'
      d1Api.getCompanyRoles(companyId).then((remoteRoles) => {
        if (Array.isArray(remoteRoles) && remoteRoles.length > 0) {
          setData((prev) => {
            if (!prev) return prev;
            const updated = {
              ...prev,
              roles: remoteRoles.map((r) => ({
                id: Number(r.id),
                name: r.name,
                permissions: Array.isArray(r.permissions) ? r.permissions : [],
                is_system: Boolean(r.is_system),
              })),
            };
            saveCompanyState(companyId, updated);
            return updated;
          });
        }
      }).catch((err) => {
        console.warn('Could not fetch D1 company_roles:', err);
      });

      // 2f. Hydrate staff users from Cloudflare remote D1 table 'company_users'
      d1Api.getCompanyUsers(companyId).then((remoteUsers) => {
        if (Array.isArray(remoteUsers) && remoteUsers.length > 0) {
          setData((prev) => {
            if (!prev) return prev;
            const updated = {
              ...prev,
              users: remoteUsers.map((u) => ({
                id: Number(u.id),
                name: u.name,
                username: u.username,
                password: u.password,
                role_id: Number(u.role_id) || 1,
                role_name: u.role_name || 'Staff',
                email: u.email || '',
                phone: u.phone || '',
                active: u.active !== 0 && u.active !== false,
                avatar_url: u.avatar_url || '',
              })),
            };
            saveCompanyState(companyId, updated);
            return updated;
          });
        }
      }).catch((err) => {
        console.warn('Could not fetch D1 company_users:', err);
      });

      // 3. Hydrate live branches from Cloudflare remote D1 table 'branches'
      d1Api.getBranches(companyId).then((remoteBranches) => {
        if (Array.isArray(remoteBranches) && remoteBranches.length > 0) {
          setData((prev) => {
            if (!prev) return prev;
            const formattedRemote = remoteBranches.map((b) => {
              const district = b.district || b.address?.district;
              const isLocal = b.branch_type === 'local_branch' || b.tier === 3 || (!b.branch_type && !b.tier);
              if (isLocal && district && b.name && !b.name.includes('(')) {
                return { ...b, name: `${b.name} ( ${district} )` };
              }
              return b;
            });
            const maxBranchId = Math.max(...formattedRemote.map((b) => Number(b.id) || 1), prev.nextId?.branch || 1);
            const updated = {
              ...prev,
              branches: formattedRemote,
              nextId: {
                ...prev.nextId,
                branch: maxBranchId + 1,
              },
            };
            saveCompanyState(companyId, updated);
            return updated;
          });
        }
      }).catch((err) => {
        console.warn('Could not fetch D1 branches:', err);
      });

      // 4. Hydrate live riders from Cloudflare remote D1 table 'riders'
      d1Api.getRiders(companyId).then((remoteRiders) => {
        if (Array.isArray(remoteRiders)) {
          setData((prev) => {
            if (!prev) return prev;
            const maxRiderId = remoteRiders.length > 0
              ? Math.max(...remoteRiders.map((r) => Number(r.id) || 1), prev.nextId?.courier || 1)
              : (prev.nextId?.courier || 1);
            const updated = {
              ...prev,
              couriers: remoteRiders,
              nextId: {
                ...prev.nextId,
                courier: maxRiderId + 1,
              },
            };
            saveCompanyState(companyId, updated);
            return updated;
          });
        }
      }).catch((err) => {
        console.warn('Could not fetch D1 riders:', err);
      });

      // 5. Hydrate live vendors from Cloudflare remote D1 table 'vendors'
      d1Api.getVendors(companyId).then((remoteVendors) => {
        if (Array.isArray(remoteVendors)) {
          setData((prev) => {
            if (!prev) return prev;
            const maxCustomerId = remoteVendors.length > 0
              ? Math.max(...remoteVendors.map((v) => Number(v.id) || 1), prev.nextId?.customer || 1)
              : (prev.nextId?.customer || 1);
            const updated = {
              ...prev,
              customers: remoteVendors,
              nextId: {
                ...prev.nextId,
                customer: maxCustomerId + 1,
              },
            };
            saveCompanyState(companyId, updated);
            return updated;
          });
        }
      }).catch((err) => {
        console.warn('Could not fetch D1 vendors:', err);
      });

      // 6. Hydrate live shipments ONLY from Cloudflare remote D1 table 'shipments'
      const hydrateLiveShipments = () => {
        d1Api.getShipments(companyId).then((remoteShipments) => {
          if (Array.isArray(remoteShipments)) {
            setData((prev) => {
              if (!prev) return prev;
              const maxShipmentId = remoteShipments.length > 0
                ? Math.max(...remoteShipments.map((s) => Number(s.id) || 1), prev.nextId?.shipment || 1)
                : (prev.nextId?.shipment || 1);
              const updated = {
                ...prev,
                shipments: remoteShipments,
                nextId: {
                  ...prev.nextId,
                  shipment: maxShipmentId + 1,
                },
              };
              saveCompanyState(companyId, updated);
              return updated;
            });
          }
        }).catch((err) => {
          console.warn('Could not fetch D1 shipments:', err);
        });
      };
      hydrateLiveShipments();

      // 7. Hydrate live COD settlements from Cloudflare remote D1 table 'cod_settlements'
      d1Api.getSettlements(companyId).then((remoteSettlements) => {
        if (Array.isArray(remoteSettlements)) {
          setData((prev) => {
            if (!prev) return prev;
            const updated = {
              ...prev,
              settlements: remoteSettlements,
            };
            saveCompanyState(companyId, updated);
            return updated;
          });
        }
      }).catch((err) => {
        console.warn('Could not fetch D1 settlements:', err);
      });

      // 8. Hydrate live COD requests from Cloudflare remote D1 table 'cod_requests'
      d1Api.getCodRequests(companyId).then((remoteCodReqs) => {
        if (Array.isArray(remoteCodReqs)) {
          setData((prev) => {
            if (!prev) return prev;
            const updated = {
              ...prev,
              codRequests: remoteCodReqs,
            };
            saveCompanyState(companyId, updated);
            return updated;
          });
        }
      }).catch((err) => {
        console.warn('Could not fetch D1 cod_requests:', err);
      });
    } else {
      setData(null);
    }
  }, [companyId]);

  // Persist whenever data changes
  const updateData = (updater) => {
    setData((prev) => {
      if (!prev || !companyId) return prev;
      const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
      saveCompanyState(companyId, next);
      return next;
    });
  };

  // Safe lookups
  const findCustomer = (id) => (data?.customers || []).find((c) => c.id === Number(id));
  const findCourier = (id) => (data?.couriers || []).find((c) => c.id === Number(id));
  const findShipment = (id) => (data?.shipments || []).find((s) => s.id === Number(id));
  const findBranch = (id) => {
    if (!id) return null;
    if (id === 'hq' || id === 'HQ') {
      const hq = (data?.branches || []).find((b) => /head office|hq/i.test(b.name));
      return hq || { id: 'hq', name: 'Head Office (HQ)' };
    }
    return (data?.branches || []).find((b) => b.id === Number(id));
  };
  const findLandmark = (id) => (data?.landmarks || []).find((l) => l.id === Number(id));
  const findRole = (id) => (data?.roles || []).find((r) => r.id === Number(id));
  const findCompanyUser = (id) => (data?.users || []).find((u) => u.id === Number(id));
  const findOrderType = (id) => (data?.orderTypes || []).find((t) => t.id === Number(id));
  const findDeliveryServiceType = (id) => (data?.deliveryServiceTypes || []).find((t) => t.id === Number(id));
  const findProductCategory = (id) => (data?.productCategories || []).find((t) => t.id === Number(id));
  const findCustomStatus = (key) => (data?.customShipmentStatuses || []).find((s) => s.key === key);
  const findSettlement = (id) => (data?.settlements || []).find((st) => st.id === Number(id) || st.settlement_number === String(id));
  const findCustomerSettlements = (customerId) => (data?.settlements || []).filter((st) => Number(st.customer_id) === Number(customerId));

  const chargeSettings = () => data?.deliveryChargeSettings || defaultDeliveryChargeSettings();

  const shipmentStatusSettingFor = (status) => {
    const defaults = defaultShipmentStatusSettings();
    const savedSettings = data?.shipmentStatusSettings || {};
    return savedSettings[status] || defaults[status] || findCustomStatus(status);
  };

  const shipmentStatusLabel = (status) => {
    const settings = shipmentStatusSettingFor(status);
    return settings ? settings.label : (status || '').replace(/_/g, ' ');
  };

  // Actions
  const addShipment = (shipmentPayload) => {
    let tempId;
    let newShipmentObj = null;

    updateData((prev) => {
      const newId = prev.nextId.shipment;
      tempId = newId;
      const originBranchId = shipmentPayload.branch_id || null;
      const destBranchId = shipmentPayload.destination_branch_id || null;
      const transitBranchId = shipmentPayload.transit_branch_id || null;
      const isOriginHq = originBranchId === 'hq' || originBranchId === 'HQ';
      const isDestHq = destBranchId === 'hq' || destBranchId === 'HQ';
      const hqBranch = (prev.branches || []).find((b) => /head office|hq/i.test(b.name));

      const finalOriginId = isOriginHq ? (hqBranch ? hqBranch.id : null) : (originBranchId ? Number(originBranchId) : null);
      const finalDestId = isDestHq ? (hqBranch ? hqBranch.id : null) : (destBranchId ? Number(destBranchId) : null);
      const finalTransitId = transitBranchId ? (transitBranchId === 'hq' ? (hqBranch ? hqBranch.id : null) : Number(transitBranchId)) : null;

      const distance = parseFloat(shipmentPayload.distance_km) || 0;
      const fee = shipmentPayload.delivery_fee !== undefined
        ? shipmentPayload.delivery_fee
        : calcFee(distance, shipmentPayload.priority, prev.deliveryChargeSettings);

      const now = new Date().toISOString();
      const payloadTrk = (shipmentPayload.tracking_number || '').trim();
      const trNum = payloadTrk && /^RTC-\d{8}-\d+$/i.test(payloadTrk)
        ? payloadTrk
        : trackingNumber(prev.shipments || []);

      const newShipment = {
        id: newId,
        tracking_number: trNum,
        customer_id: shipmentPayload.customer_id ? Number(shipmentPayload.customer_id) : null,
        client_type: shipmentPayload.client_type || (shipmentPayload.customer_id ? 'vendor' : 'walk_in'),
        branch_id: finalOriginId,
        current_branch_id: finalOriginId,
        destination_branch_id: finalDestId,
        transit_branch_id: finalTransitId,
        origin_branch_name: isOriginHq ? (hqBranch ? hqBranch.name : 'Head Office (HQ)') : undefined,
        dest_branch_name: isDestHq ? (hqBranch ? hqBranch.name : 'Head Office (HQ)') : undefined,
        received_by_destination: !finalDestId || finalDestId === finalOriginId,
        courier_id: shipmentPayload.courier_id ? Number(shipmentPayload.courier_id) : null,
        sender_name: shipmentPayload.sender_name || '',
        sender_phone: shipmentPayload.sender_phone || '',
        pickup_address: shipmentPayload.pickup_address || '',
        receiver_name: shipmentPayload.receiver_name || '',
        receiver_phone: shipmentPayload.receiver_phone || '',
        alt_phone: shipmentPayload.alt_phone || '',
        vendor_reference_id: shipmentPayload.vendor_reference_id || '',
        delivery_address: shipmentPayload.delivery_address || '',
        order_type: shipmentPayload.order_type || '',
        service_type: shipmentPayload.service_type || '',
        weight_kg: parseFloat(shipmentPayload.weight_kg) || 0,
        package_description: shipmentPayload.package_description || '',
        product_category: shipmentPayload.product_category || '',
        package_type: shipmentPayload.package_type || '',
        item_value: parseFloat(shipmentPayload.item_value) || 0,
        promo_code: shipmentPayload.promo_code || '',
        priority: shipmentPayload.priority || 'normal',
        status: shipmentPayload.status || 'pending',
        custom_status: shipmentPayload.custom_status || null,
        cod_amount: parseFloat(shipmentPayload.cod_amount) || 0,
        distance_km: distance,
        delivery_fee: fee,
        invoice_id: null,
        notes: shipmentPayload.notes || '',
        created_at: now,
        delivered_at: null,
        tracking_events: [
          { status: shipmentPayload.status || 'pending', location: null, notes: shipmentPayload.notes || 'Shipment booked.', at: now },
        ],
      };

      newShipmentObj = newShipment;

      return {
        ...prev,
        nextId: { ...prev.nextId, shipment: newId + 1 },
        shipments: [newShipment, ...(prev.shipments || [])],
      };
    });

    // Write to Cloudflare remote D1 database
    if (companyId && newShipmentObj) {
      return d1Api.addShipment({
        company_id: Number(companyId),
        ...shipmentPayload,
        ...newShipmentObj,
      }).then((res) => {
        if (res && res.id) {
          updateData((prev) => ({
            ...prev,
            shipments: (prev.shipments || []).map((s) =>
              s.id === tempId ? { ...s, id: res.id, tracking_number: res.tracking_number || s.tracking_number } : s
            ),
          }));
          // Automated SMS dispatch (SMSsarara)
          smsService.notifyOrderCreated({ ...newShipmentObj, id: res.id, tracking_number: res.tracking_number || newShipmentObj.tracking_number }, Number(companyId || 1));
          return { success: true, ...res };
        }
        if (res && (res.success === false || res.error)) {
          // Roll back optimistic shipment when backend rejects (e.g., insufficient branch wallet balance)
          updateData((prev) => ({
            ...prev,
            shipments: (prev.shipments || []).filter((s) => s.id !== tempId),
          }));
          return { success: false, ...res };
        }
        return { success: true, id: tempId, tracking_number: newShipmentObj.tracking_number };
      }).catch((err) => {
        console.warn('Failed to save shipment to D1:', err);
        return { success: false, error: err?.message || 'Failed to save shipment to D1' };
      });
    }
    return Promise.resolve({ success: true, id: tempId, tracking_number: newShipmentObj?.tracking_number });
  };

  const updateShipment = (id, updates) => {
    updateData((prev) => ({
      ...prev,
      shipments: prev.shipments.map((s) => (s.id === Number(id) ? { ...s, ...updates } : s)),
    }));
    if (companyId) {
      d1Api.updateShipment(id, updates).catch((err) => {
        console.warn('Failed to update shipment on D1:', err);
      });
    }
  };

  const updateShipmentStatus = (id, newStatus, notes, location) => {
    updateData((prev) => ({
      ...prev,
      shipments: prev.shipments.map((s) => {
        if (s.id !== Number(id)) return s;
        const now = new Date().toISOString();
        const event = {
          status: newStatus,
          location: location || null,
          notes: notes || `Status changed to ${newStatus.replace(/_/g, ' ')}.`,
          at: now,
        };
        return {
          ...s,
          status: newStatus,
          live_tracking_status: undefined,
          live_tracking_hub: location || s.live_tracking_hub,
          status_updated_at: now,
          updated_at: now,
          delivered_at: newStatus === 'delivered' ? now : s.delivered_at,
          tracking_events: [...(s.tracking_events || []), event],
        };
      }),
    }));
    if (companyId) {
      d1Api.updateShipmentStatus(id, newStatus, notes, location).catch((err) => {
        console.warn('Failed to update shipment status on D1:', err);
      });

      // Dispatch automated event SMS (SMSsarara)
      const targetShipment = (data?.shipments || []).find((s) => Number(s.id) === Number(id));
      if (targetShipment) {
        if (newStatus === 'out_for_delivery') {
          const rider = (data?.couriers || []).find((r) => Number(r.id) === Number(targetShipment.courier_id));
          smsService.notifyOutForDelivery(targetShipment, rider, Number(companyId || 1));
        } else if (newStatus === 'delivered') {
          smsService.notifyDelivered(targetShipment, Number(companyId || 1));
        } else if (newStatus === 'cancelled' || newStatus === 'returned' || newStatus === 'rejected') {
          smsService.notifyOrderCancelled(targetShipment, Number(companyId || 1));
        }
      }
    }
  };

  const assignCourier = (shipmentId, courierId) => {
    const now = new Date().toISOString();
    let riderName = '';
    updateData((prev) => {
      const c = (prev.couriers || []).find((r) => r.id === Number(courierId));
      if (c) riderName = c.name;
      return {
        ...prev,
        shipments: prev.shipments.map((s) => {
          if (s.id !== Number(shipmentId)) return s;
          return {
            ...s,
            courier_id: Number(courierId),
            status: s.status === 'pending' ? 'assigned' : s.status,
            status_updated_at: s.status === 'pending' ? now : (s.status_updated_at || s.created_at),
            updated_at: now,
            tracking_events: [
              ...(s.tracking_events || []),
              {
                status: s.status === 'pending' ? 'assigned' : s.status,
                location: null,
                notes: `Assigned to rider ${c ? c.name : 'ID ' + courierId}.`,
                at: now,
              },
            ],
          };
        }),
      };
    });
    if (companyId) {
      d1Api.assignRider(shipmentId, courierId, riderName).catch((err) => {
        console.warn('Failed to assign rider on D1:', err);
      });
    }
  };

  const bulkAssignCouriers = (shipmentIds, courierId) => {
    const ids = shipmentIds.map(Number);
    const now = new Date().toISOString();
    let riderName = '';
    updateData((prev) => {
      const c = (prev.couriers || []).find((r) => r.id === Number(courierId));
      if (c) riderName = c.name;
      return {
        ...prev,
        shipments: prev.shipments.map((s) => {
          if (!ids.includes(s.id)) return s;
          return {
            ...s,
            courier_id: Number(courierId),
            status: s.status === 'pending' ? 'assigned' : s.status,
            status_updated_at: s.status === 'pending' ? now : (s.status_updated_at || s.created_at),
            updated_at: now,
            tracking_events: [
              ...(s.tracking_events || []),
              {
                status: s.status === 'pending' ? 'assigned' : s.status,
                location: null,
                notes: `Assigned to rider ${c ? c.name : 'ID ' + courierId}.`,
                at: now,
              },
            ],
          };
        }),
      };
    });
    if (companyId) {
      ids.forEach((sId) => {
        d1Api.assignRider(sId, courierId, riderName).catch((err) => {
          console.warn('Failed to assign rider on D1:', err);
        });
      });
    }
  };

  const forwardToBranch = (shipmentId, nextBranchId) => {
    const now = new Date().toISOString();
    const nextId = Number(nextBranchId);
    const existingShipment = (data?.shipments || []).find((s) => Number(s.id) === Number(shipmentId));
    const nextB = (data?.branches || []).find((b) => Number(b.id) === nextId);
    const nextBranchName = nextB ? nextB.name : '';
    const preservedDestId = existingShipment?.destination_branch_id
      ? Number(existingShipment.destination_branch_id)
      : null;
    const finalDestObj = preservedDestId
      ? (data?.branches || []).find((b) => Number(b.id) === preservedDestId)
      : null;
    const finalDestName = finalDestObj ? finalDestObj.name : '';

    updateData((prev) => {
      const targetB = (prev.branches || []).find((b) => Number(b.id) === nextId);
      const tName = targetB ? targetB.name : String(nextId);
      return {
        ...prev,
        shipments: prev.shipments.map((s) => {
          if (Number(s.id) !== Number(shipmentId)) return s;
          const finalDestId = s.destination_branch_id ? Number(s.destination_branch_id) : nextId;
          const destObj = (prev.branches || []).find((b) => Number(b.id) === finalDestId);
          const isTransitHop = finalDestId !== nextId;
          const noteText = isTransitHop
            ? `Forwarded via transit hub ${tName} toward destination ${destObj ? destObj.name : finalDestId} — in transit.`
            : `Forwarded to destination branch ${tName} — in transit.`;
          return {
            ...s,
            // Preserve the original final destination branch when routing via an intermediate transit hub
            destination_branch_id: finalDestId,
            current_branch_id: nextId,
            received_by_destination: false,
            received_branch_id: null,
            courier_id: null,
            status: 'in_transit',
            tracking_events: [
              ...(s.tracking_events || []),
              {
                status: 'in_transit',
                location: targetB ? targetB.name : null,
                notes: noteText,
                at: now,
              },
            ],
          };
        }),
      };
    });
    if (companyId) {
      d1Api
        .forwardShipment(shipmentId, nextId, nextBranchName, {
          finalDestId: preservedDestId,
          finalDestName,
        })
        .catch((err) => {
          console.warn('Failed to forward shipment on D1:', err);
        });
    }
  };

  const bulkForwardToBranch = (shipmentIds, nextBranchId) => {
    const ids = shipmentIds.map(Number);
    const now = new Date().toISOString();
    const nextId = Number(nextBranchId);
    const nextB = (data?.branches || []).find((b) => Number(b.id) === nextId);
    const nextBranchName = nextB ? nextB.name : '';
    const existingMap = new Map((data?.shipments || []).map((s) => [Number(s.id), s]));

    updateData((prev) => {
      const targetB = (prev.branches || []).find((b) => Number(b.id) === nextId);
      const tName = targetB ? targetB.name : String(nextId);
      return {
        ...prev,
        shipments: prev.shipments.map((s) => {
          if (!ids.includes(Number(s.id))) return s;
          const finalDestId = s.destination_branch_id ? Number(s.destination_branch_id) : nextId;
          const destObj = (prev.branches || []).find((b) => Number(b.id) === finalDestId);
          const isTransitHop = finalDestId !== nextId;
          const noteText = isTransitHop
            ? `Forwarded via transit hub ${tName} toward destination ${destObj ? destObj.name : finalDestId} — in transit.`
            : `Forwarded to destination branch ${tName} — in transit.`;
          return {
            ...s,
            // Preserve the original final destination branch when routing via an intermediate transit hub
            destination_branch_id: finalDestId,
            current_branch_id: nextId,
            received_by_destination: false,
            received_branch_id: null,
            courier_id: null,
            status: 'in_transit',
            tracking_events: [
              ...(s.tracking_events || []),
              {
                status: 'in_transit',
                location: targetB ? targetB.name : null,
                notes: noteText,
                at: now,
              },
            ],
          };
        }),
      };
    });
    if (companyId) {
      ids.forEach((sId) => {
        const sObj = existingMap.get(sId);
        const preservedDestId = sObj?.destination_branch_id ? Number(sObj.destination_branch_id) : null;
        const destObj = preservedDestId
          ? (data?.branches || []).find((b) => Number(b.id) === preservedDestId)
          : null;
        d1Api
          .forwardShipment(sId, nextId, nextBranchName, {
            finalDestId: preservedDestId,
            finalDestName: destObj ? destObj.name : '',
          })
          .catch((err) => {
            console.warn('Failed to forward shipment on D1:', err);
          });
      });
    }
  };

  const receiveShipment = (shipmentId, branchId, shipmentSnapshot = null) => {
    const now = new Date().toISOString();
    const bIdNum = branchId ? Number(branchId) : null;
    const targetBranch = bIdNum ? (data?.branches || []).find((b) => Number(b.id) === bIdNum) : null;
    const bName = targetBranch?.name || '';
    const existingShipment =
      (data?.shipments || []).find((s) => Number(s.id) === Number(shipmentId)) || shipmentSnapshot || null;

    const getReceiptDetails = (sObj, branchesList, resolvedBranchName) => {
      const st = String(sObj?.status || '').toLowerCase();
      const isFromAnotherBranch = bIdNum && sObj?.branch_id && Number(sObj.branch_id) !== bIdNum;
      const finalDestId = sObj?.destination_branch_id ? Number(sObj.destination_branch_id) : null;
      const isFinalDest = !finalDestId || finalDestId === bIdNum;
      const finalDestBranch = finalDestId
        ? (branchesList || []).find((b) => Number(b.id) === finalDestId)
        : null;

      let nextStatus = sObj?.status || 'received_at_branch';
      if (!['delivered', 'out_for_delivery', 'cancelled', 'returned'].includes(st)) {
        if (isFromAnotherBranch && isFinalDest) {
          nextStatus = 'arrived_at_destination';
        } else if (isFromAnotherBranch && !isFinalDest) {
          nextStatus = 'received_at_branch';
        } else if (['in_transit', 'pending', 'picked_up', ''].includes(st)) {
          nextStatus = 'received_at_branch';
        }
      }

      let noteText = `Received at branch ${resolvedBranchName}. Ready for hub dispatch or delivery.`;
      if (isFromAnotherBranch && isFinalDest) {
        noteText = `Received at destination branch ${resolvedBranchName}. Ready for last-mile delivery.`;
      } else if (isFromAnotherBranch && !isFinalDest) {
        noteText = `Received at transit hub ${resolvedBranchName} (en route to ${finalDestBranch?.name || `Branch #${finalDestId}`}).`;
      }

      return { nextStatus, noteText };
    };

    const { nextStatus: nextStatusForD1, noteText: receiptNote } = getReceiptDetails(
      existingShipment,
      data?.branches || [],
      bName
    );

    updateData((prev) => {
      const bObj = bIdNum ? (prev.branches || []).find((b) => Number(b.id) === bIdNum) : null;
      const resolvedName = bObj ? bObj.name : bName;
      const prevShipments = prev.shipments || [];
      const existsInState = prevShipments.some((s) => Number(s.id) === Number(shipmentId));

      const applyReceipt = (s) => {
        const { nextStatus, noteText } = getReceiptDetails(s, prev.branches || [], resolvedName);
        return {
          ...s,
          status: nextStatus,
          received_by_destination: true,
          received_at: now,
          received_branch_id: bIdNum || s.current_branch_id,
          received_branch_name: resolvedName || null,
          current_branch_id: bIdNum || s.current_branch_id,
          tracking_events: [
            ...(Array.isArray(s.tracking_events) ? s.tracking_events : []),
            {
              status: nextStatus,
              location: resolvedName || null,
              notes: noteText,
              at: now,
            },
          ],
        };
      };

      const nextList = existsInState
        ? prevShipments.map((s) => (Number(s.id) === Number(shipmentId) ? applyReceipt(s) : s))
        : shipmentSnapshot
          ? [applyReceipt(shipmentSnapshot), ...prevShipments]
          : prevShipments;

      return {
        ...prev,
        shipments: nextList,
      };
    });

    if (companyId) {
      const payload = {
        received_by_destination: 1,
        current_branch_id: bIdNum || undefined,
        status: nextStatusForD1,
        location: bName || undefined,
        notes: receiptNote,
        event: {
          status: nextStatusForD1,
          location: bName || null,
          notes: receiptNote,
          at: now,
        },
      };
      return d1Api.updateShipment(shipmentId, payload).catch((err) => {
        console.warn('Failed to receive shipment on D1:', err);
        return null;
      });
    }
    return Promise.resolve(null);
  };

  const setCustomStatus = (shipmentId, customStatusKey) => {
    updateData((prev) => ({
      ...prev,
      shipments: prev.shipments.map((s) =>
        s.id === Number(shipmentId) ? { ...s, custom_status: customStatusKey || null } : s
      ),
    }));
  };

  const generateInvoice = (customerId) => {
    let newInvoice = null;
    updateData((prev) => {
      const unbilled = (prev.shipments || []).filter(
        (s) => s.customer_id === Number(customerId) && s.status === 'delivered' && !s.invoice_id
      );
      if (unbilled.length === 0) {
        throw new Error('This vendor has no delivered, un-invoiced shipments to bill.');
      }

      const settings = prev.deliveryChargeSettings || defaultDeliveryChargeSettings();
      const p = settings?.pricing || settings || {};
      const isTaxEnabled = p.tax?.enabled !== undefined
        ? Boolean(p.tax.enabled)
        : (p.tax_enabled !== undefined
          ? Boolean(p.tax_enabled)
          : (settings.tax_enabled !== undefined ? Boolean(settings.tax_enabled) : true));
      const taxRate = isTaxEnabled
        ? Number(p.tax?.percent !== undefined ? p.tax.percent : (p.tax_percent !== undefined ? p.tax_percent : (settings.tax_percent || 13)))
        : 0;

      const subtotal = unbilled.reduce((sum, s) => sum + (s.delivery_fee || 0), 0);
      const tax_amount = isTaxEnabled ? (Math.round(subtotal * (taxRate / 100) * 100) / 100) : 0;
      const total_amount = Math.round((subtotal + tax_amount) * 100) / 100;

      const invoiceId = prev.nextId.invoice;
      newInvoice = {
        id: invoiceId,
        invoice_number: invoiceNumber(),
        customer_id: Number(customerId),
        subtotal,
        tax_amount,
        total_amount,
        status: 'unpaid',
        created_at: new Date().toISOString(),
        paid_at: null,
      };

      const unbilledIds = unbilled.map((s) => s.id);
      const updatedShipments = prev.shipments.map((s) =>
        unbilledIds.includes(s.id) ? { ...s, invoice_id: invoiceId } : s
      );

      return {
        ...prev,
        nextId: { ...prev.nextId, invoice: invoiceId + 1 },
        invoices: [newInvoice, ...(prev.invoices || [])],
        shipments: updatedShipments,
      };
    });
    return newInvoice;
  };

  const payInvoice = (invoiceId) => {
    updateData((prev) => ({
      ...prev,
      invoices: (prev.invoices || []).map((inv) =>
        inv.id === Number(invoiceId)
          ? { ...inv, status: 'paid', paid_at: new Date().toISOString() }
          : inv
      ),
    }));
  };

  const createCodSettlement = async (payload) => {
    const {
      customerId,
      shipmentIds = [],
      paymentMethod = 'Bank Transfer',
      paymentReference = '',
      notes = '',
      deductDeliveryFee = true,
      branchId = null,
      customSettlementNumber = null,
    } = payload;

    const vendor = (data?.customers || []).find((c) => Number(c.id) === Number(customerId)) ||
                   (data?.vendors || []).find((v) => Number(v.id) === Number(customerId));

    const selectedShipments = (data?.shipments || []).filter((s) =>
      shipmentIds.map(Number).includes(Number(s.id))
    );

    const totalCod = selectedShipments.reduce((sum, s) => sum + (Number(s.cod_amount) || 0), 0);
    const totalFees = selectedShipments.reduce((sum, s) => sum + (Number(s.delivery_fee) || 0), 0);
    const feeDeducted = deductDeliveryFee ? totalFees : 0;
    const netPayable = Math.max(0, totalCod - feeDeducted);

    const now = new Date().toISOString();
    const settlementNumber = customSettlementNumber || `SET-${new Date().getFullYear()}${pad(new Date().getMonth() + 1, 2)}-${pad(Math.floor(1000 + Math.random() * 9000), 4)}`;

    let newSettlement = null;

    updateData((prev) => {
      const newId = (prev.nextId?.settlement || (prev.settlements?.length || 0) + 1);
      newSettlement = {
        id: newId,
        settlement_number: settlementNumber,
        company_id: Number(companyId || 1),
        customer_id: Number(customerId),
        branch_id: branchId ? Number(branchId) : (vendor?.branch_id ? Number(vendor.branch_id) : null),
        vendor_name: vendor?.name || 'Vendor',
        vendor_phone: vendor?.phone || '',
        bank_details: vendor?.bank_details || {},
        total_cod: totalCod,
        delivery_charges_deducted: feeDeducted,
        other_deductions: 0,
        net_payable: netPayable,
        parcels_count: selectedShipments.length,
        shipment_ids: shipmentIds.map(Number),
        payment_method: paymentMethod,
        payment_reference: paymentReference || `TXN-${Date.now().toString().slice(-6)}`,
        notes: notes || 'Delivery charge settlement from COD amount.',
        status: 'completed',
        settled_at: now,
      };

      const updatedShipments = (prev.shipments || []).map((s) => {
        if (!shipmentIds.map(Number).includes(Number(s.id))) return s;
        return {
          ...s,
          cod_settled: true,
          cod_settlement_status: 'settled',
          cod_settlement_id: newId,
          cod_settlement_ref: settlementNumber,
          cod_settled_at: now,
          cod_settlement_method: paymentMethod,
          cod_settlement_notes: notes,
        };
      });

      return {
        ...prev,
        nextId: { ...(prev.nextId || {}), settlement: newId + 1 },
        settlements: [newSettlement, ...(prev.settlements || [])],
        shipments: updatedShipments,
      };
    });

    // Remote sync
    if (companyId && newSettlement) {
      d1Api.createSettlement({
        ...newSettlement,
        bank_details_json: JSON.stringify(newSettlement.bank_details || {}),
        shipment_ids_json: JSON.stringify(newSettlement.shipment_ids || []),
      }).catch((err) => console.warn('D1 settlement sync error:', err));
    }

    return newSettlement;
  };

  const settleShipmentsCOD = (shipmentIds, settlementData = {}) => {
    const now = new Date().toISOString();
    const ids = (shipmentIds || []).map(Number);
    const ref = settlementData.reference || `SETTLE-${Date.now().toString().slice(-6)}`;
    const method = settlementData.method || 'Bank Transfer';
    const notes = settlementData.notes || '';

    // If all shipments belong to one customer, create a formal settlement statement
    const targetShipments = (data?.shipments || []).filter((s) => ids.includes(Number(s.id)));
    const custIds = Array.from(new Set(targetShipments.map((s) => s.customer_id).filter(Boolean)));
    if (custIds.length === 1) {
      createCodSettlement({
        customerId: custIds[0],
        shipmentIds: ids,
        paymentMethod: method,
        paymentReference: ref,
        notes: notes,
        deductDeliveryFee: settlementData.deductDeliveryFee !== false,
      });
      return;
    }

    updateData((prev) => ({
      ...prev,
      shipments: (prev.shipments || []).map((s) => {
        if (!ids.includes(Number(s.id))) return s;
        return {
          ...s,
          cod_settled: true,
          cod_settlement_status: 'settled',
          cod_settled_at: now,
          cod_settlement_ref: ref,
          cod_settlement_method: method,
          cod_settlement_notes: notes,
        };
      }),
    }));
    if (companyId) {
      ids.forEach((id) => {
        d1Api.updateShipment(id, {
          cod_settled: 1,
          cod_settlement_status: 'settled',
          cod_settled_at: now,
          cod_settlement_ref: ref,
        }).catch((err) => console.warn('Failed to sync COD settlement to D1:', err));
      });
    }
  };

  const unsettleShipmentsCOD = (shipmentIds) => {
    const ids = (shipmentIds || []).map(Number);
    updateData((prev) => ({
      ...prev,
      shipments: (prev.shipments || []).map((s) => {
        if (!ids.includes(Number(s.id))) return s;
        return {
          ...s,
          cod_settled: false,
          cod_settlement_status: 'unsettled',
          cod_settled_at: null,
          cod_settlement_ref: null,
        };
      }),
    }));
    if (companyId) {
      ids.forEach((id) => {
        d1Api.updateShipment(id, {
          cod_settled: 0,
          cod_settlement_status: 'unsettled',
          cod_settled_at: null,
          cod_settlement_ref: null,
        }).catch((err) => console.warn('Failed to sync COD revert to D1:', err));
      });
    }
  };

  const loadCodRequests = async () => {
    if (!companyId) return [];
    try {
      const res = await d1Api.getCodRequests(companyId);
      if (Array.isArray(res)) {
        setData((prev) => {
          if (!prev) return prev;
          const updated = { ...prev, codRequests: res };
          saveCompanyState(companyId, updated);
          return updated;
        });
        return res;
      }
    } catch (e) {
      console.warn('loadCodRequests failed:', e);
    }
    return [];
  };

  // Customers (Vendors)
  const addCustomer = (customerPayload) => {
    let tempId;
    updateData((prev) => {
      const id = prev.nextId.customer;
      tempId = id;
      const newCustomer = {
        id,
        vendor_id: String(id).padStart(2, '0'),
        name: customerPayload.name,
        phone: customerPayload.phone,
        phone2: customerPayload.phone2 || '',
        password: customerPayload.password,
        email: customerPayload.email || '',
        contact_person: customerPayload.contact_person || '',
        address: customerPayload.address || {},
        bank_details: customerPayload.bank_details || {},
        documents: customerPayload.documents || {},
        branch_id: customerPayload.branch_id ? Number(customerPayload.branch_id) : null,
        staffRoles: customerPayload.staffRoles || [],
        staffUsers: customerPayload.staffUsers || [],
        staffNextId: { role: 1, user: 1 },
        vendorCustomers: [],
        vendorCustomersNextId: 1,
        vendor_type: customerPayload.vendor_type || 'E-Commerce / Online Store',
        vendor_category: customerPayload.vendor_category || 'General Merchandise',
        verified: customerPayload.verified ?? false,
        verification_status: customerPayload.verification_status || (customerPayload.verified ? 'verified' : 'unverified'),
        status: customerPayload.status || (customerPayload.verified ? 'active' : 'unverified'),
      };
      return {
        ...prev,
        nextId: { ...prev.nextId, customer: id + 1 },
        customers: [...(prev.customers || []), newCustomer],
      };
    });

    if (companyId) {
      d1Api.addVendor({
        company_id: Number(companyId),
        branch_id: customerPayload.branch_id ? Number(customerPayload.branch_id) : null,
        registered_by_type: customerPayload.branch_id ? 'branch' : 'company',
        vendor_code: String(tempId).padStart(2, '0'),
        name: customerPayload.name,
        phone: customerPayload.phone,
        phone2: customerPayload.phone2 || '',
        password: customerPayload.password,
        email: customerPayload.email || '',
        contact_person: customerPayload.contact_person || '',
        vendor_type: customerPayload.vendor_type || 'E-Commerce / Online Store',
        vendor_category: customerPayload.vendor_category || 'General Merchandise',
        address: customerPayload.address || {},
        bank_details: customerPayload.bank_details || {},
        documents: customerPayload.documents || {},
        verified: customerPayload.verified ?? false,
        verification_status: customerPayload.verification_status || (customerPayload.verified ? 'verified' : 'unverified'),
        status: customerPayload.status || (customerPayload.verified ? 'active' : 'unverified'),
      }).then((res) => {
        if (res && res.id) {
          updateData((prev) => ({
            ...prev,
            customers: (prev.customers || []).map((c) =>
              c.id === tempId ? { ...c, id: res.id, vendor_id: c.vendor_id || String(res.id).padStart(2, '0') } : c
            ),
          }));
        }
      }).catch((err) => {
        console.warn('Failed to save vendor to D1:', err);
      });
    }
  };

  const updateCustomer = async (id, updates) => {
    const numId = Number(id);
    updateData((prev) => ({
      ...prev,
      customers: prev.customers.map((c) => (Number(c.id) === numId ? { ...c, ...updates } : c)),
    }));
    if (companyId) {
      try {
        const res = await d1Api.updateVendor(numId, updates);
        if (res && res.success === false) {
          console.warn('Failed to update vendor on D1:', res.error);
          return res;
        }
        return res || { success: true };
      } catch (err) {
        console.warn('Failed to update vendor on D1:', err);
        return { success: false, error: err?.message || 'Network error while saving vendor' };
      }
    }
    return { success: true };
  };

  // Couriers (Riders)
  const addCourier = (courierPayload) => {
    // 1. Optimistic local state update
    let tempId;
    updateData((prev) => {
      const id = prev.nextId.courier;
      tempId = id;
      const newCourier = {
        id,
        rider_id: String(id).padStart(2, '0'),
        name: courierPayload.name,
        phone: courierPayload.phone,
        email: courierPayload.email || '',
        password: courierPayload.password,
        vehicle_type: courierPayload.vehicle_type || 'bike',
        status: 'pending_verification',
        active: false,
        verified: false,
        verification_status: 'pending',
        branch_id: courierPayload.branch_id ? Number(courierPayload.branch_id) : null,
        address: courierPayload.address || {},
        photo: courierPayload.photo || null,
        license_photo: courierPayload.license_photo || null,
      };
      return {
        ...prev,
        nextId: { ...prev.nextId, courier: id + 1 },
        couriers: [...(prev.couriers || []), newCourier],
      };
    });

    // 2. Persist to Cloudflare D1 table 'riders'
    if (companyId) {
      d1Api.addRider({
        company_id: Number(companyId),
        rider_id: String(tempId).padStart(2, '0'),
        name: courierPayload.name,
        phone: courierPayload.phone,
        email: courierPayload.email || '',
        password: courierPayload.password,
        vehicle_type: courierPayload.vehicle_type || 'bike',
        status: 'pending_verification',
        active: false,
        verified: false,
        verification_status: 'pending',
        branch_id: courierPayload.branch_id ? Number(courierPayload.branch_id) : null,
        address: courierPayload.address || {},
        photo: courierPayload.photo || null,
        license_photo: courierPayload.license_photo || null,
      }).then((res) => {
        if (res && res.id) {
          updateData((prev) => ({
            ...prev,
            couriers: (prev.couriers || []).map((c) =>
              c.id === tempId ? { ...c, id: res.id, rider_id: c.rider_id || String(res.id).padStart(2, '0') } : c
            ),
          }));
        }
      }).catch((err) => {
        console.warn('Failed to save rider to D1:', err);
      });
    }
  };

  const updateCourier = (id, updates) => {
    // If request originates from branch session, disallow editing if rider is verified
    if (session?.type === 'branch' && !session?.viewingBranchAsAdmin) {
      const existing = (data?.couriers || []).find((c) => c.id === Number(id));
      if (existing && (existing.verified === true || existing.verification_status === 'verified')) {
        console.warn('Branch cannot edit verified rider details');
        return;
      }
    }

    // 1. Optimistic local state update
    updateData((prev) => ({
      ...prev,
      couriers: prev.couriers.map((c) => (c.id === Number(id) ? { ...c, ...updates } : c)),
    }));

    // 2. Persist to Cloudflare D1 table 'riders'
    if (companyId) {
      d1Api.updateRider(id, {
        company_id: Number(companyId),
        ...updates,
      }).catch((err) => {
        console.warn('Failed to update rider in D1:', err);
      });
    }
  };

  const toggleCourierActive = (id) => {
    let nextActive = true;
    updateData((prev) => {
      const current = (prev.couriers || []).find((c) => c.id === Number(id));
      nextActive = current ? !current.active : false;
      return {
        ...prev,
        couriers: prev.couriers.map((c) =>
          c.id === Number(id) ? { ...c, active: nextActive } : c
        ),
      };
    });

    if (companyId) {
      d1Api.updateRider(id, {
        company_id: Number(companyId),
        active: nextActive,
      }).catch((err) => {
        console.warn('Failed to toggle rider active in D1:', err);
      });
    }
  };

  // Branches
  const addBranch = async (branchPayload) => {
    let tempId;
    const cid = companyId ? Number(companyId) : 1;

    const sanitizedPayload = {
      company_id: cid,
      name: branchPayload.name,
      name_np: branchPayload.name_np || null,
      branch_code: branchPayload.branch_code || '',
      tier: branchPayload.tier || 'MUNICIPALITY_BRANCH',
      model_type: branchPayload.model_type || 'OWNED',
      parent_branch_id: branchPayload.parent_branch_id ? Number(branchPayload.parent_branch_id) : null,
      phone: branchPayload.phone,
      email: branchPayload.email || '',
      contact_person: branchPayload.contact_person || '',
      password: branchPayload.password,
      province_id: branchPayload.province_id ? Number(branchPayload.province_id) : null,
      district_id: branchPayload.district_id ? Number(branchPayload.district_id) : null,
      local_level_id: branchPayload.local_level_id ? Number(branchPayload.local_level_id) : null,
      ward_number: branchPayload.ward_number ? Number(branchPayload.ward_number) : null,
      address: branchPayload.address || {},
      province: branchPayload.address?.province || branchPayload.province || '',
      district: branchPayload.address?.district || branchPayload.district || '',
      municipality: branchPayload.address?.municipality || branchPayload.municipality || '',
      staffRoles: branchPayload.staffRoles || [],
      staffUsers: branchPayload.staffUsers || [],
      bank_details: branchPayload.bank_details || {},
      bank_name: branchPayload.bank_name || branchPayload.bank_details?.bank_name || null,
      bank_branch: branchPayload.bank_branch || branchPayload.bank_details?.branch_name || null,
      account_number: branchPayload.account_number || branchPayload.bank_details?.account_number || null,
      account_holder_name: branchPayload.account_holder_name || branchPayload.bank_details?.account_holder_name || null,
      documents: branchPayload.documents || {},
      doc_citizenship: branchPayload.doc_citizenship || (typeof branchPayload.documents?.citizenship === 'string' ? branchPayload.documents.citizenship : branchPayload.documents?.citizenship?.file) || null,
      doc_vat_pan: branchPayload.doc_vat_pan || (typeof branchPayload.documents?.vat_pan === 'string' ? branchPayload.documents.vat_pan : branchPayload.documents?.vat_pan?.file) || null,
      doc_registration: branchPayload.doc_registration || (typeof branchPayload.documents?.registration === 'string' ? branchPayload.documents.registration : branchPayload.documents?.registration?.file) || null,
      doc_kyc: branchPayload.doc_kyc || (typeof branchPayload.documents?.kyc === 'string' ? branchPayload.documents.kyc : branchPayload.documents?.kyc?.file) || null,
      doc_agreement: branchPayload.doc_agreement || (typeof branchPayload.documents?.agreement === 'string' ? branchPayload.documents.agreement : branchPayload.documents?.agreement?.file) || null,
      verified: true,
      verification_status: 'verified',
      status: branchPayload.status || 'active',
    };

    // 1. Optimistic local state update
    updateData((prev) => {
      const id = prev.nextId.branch;
      tempId = id;
      const newBranch = {
        ...sanitizedPayload,
        id,
        branch_code: sanitizedPayload.branch_code || `RTC-BR-${String(id).padStart(3, '0')}`,
        staffNextId: { role: 1, user: 1 },
      };
      return {
        ...prev,
        nextId: { ...prev.nextId, branch: id + 1 },
        branches: [...(prev.branches || []), newBranch],
        allBranches: [...(prev.allBranches || []), newBranch],
      };
    });

    // 2. Persist to Cloudflare D1 table 'branches'
    try {
      const res = await d1Api.addBranch(sanitizedPayload);
      if (res && res.id) {
        updateData((prev) => ({
          ...prev,
          branches: (prev.branches || []).map((b) =>
            b.id === tempId ? { ...b, id: res.id, branch_code: res.branch_code || b.branch_code } : b
          ),
          allBranches: (prev.allBranches || []).map((b) =>
            b.id === tempId ? { ...b, id: res.id, branch_code: res.branch_code || b.branch_code } : b
          ),
        }));
      }
      return res;
    } catch (err) {
      console.warn('Failed to save branch to D1:', err);
      throw err;
    }
  };

  const updateBranch = async (id, updates) => {
    // If request originates from branch session, disallow editing core verified branch info
    if (session?.type === 'branch' && !session?.viewingBranchAsAdmin) {
      const existing = (data?.branches || []).find((b) => b.id === Number(id));
      if (existing && (existing.verified === true || existing.verification_status === 'verified')) {
        const restricted = ['name', 'phone', 'email', 'contact_person', 'address', 'password', 'code'];
        const touchesRestricted = restricted.some((f) => updates[f] !== undefined);
        if (touchesRestricted) {
          throw new Error('Branch cannot modify verified branch profile info');
        }
      }
    }

    const sanitizedUpdates = {
      ...updates,
      company_id: companyId ? Number(companyId) : 1,
      parent_branch_id: updates.parent_branch_id !== undefined ? (updates.parent_branch_id ? Number(updates.parent_branch_id) : null) : undefined,
      province_id: updates.province_id !== undefined ? (updates.province_id ? Number(updates.province_id) : null) : undefined,
      district_id: updates.district_id !== undefined ? (updates.district_id ? Number(updates.district_id) : null) : undefined,
      local_level_id: updates.local_level_id !== undefined ? (updates.local_level_id ? Number(updates.local_level_id) : null) : undefined,
      ward_number: updates.ward_number !== undefined ? (updates.ward_number ? Number(updates.ward_number) : null) : undefined,
    };

    // 1. Persist to Cloudflare D1 table 'branches' first so failed saves never leave stale UI state
    try {
      const res = await d1Api.updateBranch(id, sanitizedUpdates);
      const updatedFields = {
        ...sanitizedUpdates,
        ...(res?.branch_code ? { branch_code: res.branch_code } : {}),
      };
      updateData((prev) => ({
        ...prev,
        branches: (prev.branches || []).map((b) => (Number(b.id) === Number(id) ? { ...b, ...updatedFields } : b)),
        allBranches: (prev.allBranches || []).map((b) => (Number(b.id) === Number(id) ? { ...b, ...updatedFields } : b)),
      }));
      return res;
    } catch (err) {
      console.warn('Failed to update branch in D1:', err);
      throw err;
    }
  };

  // Toggle single branch active / disabled
  const toggleBranchActive = (id) => {
    const existing = (data?.branches || []).find((b) => b.id === Number(id));
    if (!existing) return;
    const isCurrentlyActive = existing.status !== 'inactive' && existing.status !== 'disabled';
    const newStatus = isCurrentlyActive ? 'inactive' : 'active';
    updateBranch(id, { status: newStatus });
    return newStatus;
  };

  // Bulk enable or disable multiple branches
  const bulkUpdateBranchStatus = async (branchIds, status) => {
    const ids = Array.isArray(branchIds) ? branchIds.map(Number).filter(Boolean) : [];
    if (ids.length === 0) return;
    const normStatus = status === 'inactive' || status === 'disabled' ? 'inactive' : 'active';

    // 1. Optimistic local state update
    updateData((prev) => ({
      ...prev,
      branches: (prev.branches || []).map((b) =>
        ids.includes(Number(b.id)) ? { ...b, status: normStatus } : b
      ),
    }));

    // 2. Persist to Cloudflare D1 table 'branches'
    if (companyId) {
      try {
        await d1Api.bulkUpdateBranchStatus(ids, normStatus, companyId);
      } catch (err) {
        console.warn('Failed to bulk update branches in D1:', err);
      }
    }
  };

  // Verification approvals / rejections
  const verifyBranch = (id, status = 'verified') => {
    const isApproved = status === 'verified';
    updateData((prev) => ({
      ...prev,
      branches: (prev.branches || []).map((b) =>
        b.id === Number(id)
          ? {
              ...b,
              verified: isApproved,
              verification_status: status,
              status: isApproved ? 'active' : 'rejected',
            }
          : b
      ),
    }));
    if (companyId) {
      d1Api.verifyEntity('branch', id, isApproved, status).catch((err) => {
        console.warn('Failed to verify branch on D1:', err);
      });
    }
  };

  const verifyRider = (id, status = 'verified') => {
    const isApproved = status === 'verified';
    updateData((prev) => ({
      ...prev,
      couriers: (prev.couriers || []).map((c) =>
        c.id === Number(id)
          ? {
              ...c,
              verified: isApproved,
              verification_status: status,
              active: isApproved,
              status: isApproved ? 'available' : 'rejected',
            }
          : c
      ),
    }));
    if (companyId) {
      d1Api.verifyEntity('rider', id, isApproved, status).catch((err) => {
        console.warn('Failed to verify rider on D1:', err);
      });
    }
  };

  const verifyVendor = (id, status = 'verified') => {
    const isApproved = status === 'verified';
    let targetVendor = null;
    updateData((prev) => {
      targetVendor = (prev.customers || []).find((c) => Number(c.id) === Number(id)) ||
                     (prev.vendors || []).find((v) => Number(v.id) === Number(id));
      return {
        ...prev,
        customers: (prev.customers || []).map((c) =>
          c.id === Number(id)
            ? {
                ...c,
                verified: isApproved,
                verification_status: status,
                status: isApproved ? 'active' : 'rejected',
              }
            : c
        ),
      };
    });

    if (companyId) {
      d1Api.verifyEntity('vendor', id, isApproved, status).catch((err) => {
        console.warn('Failed to verify vendor on D1:', err);
      });

      if (isApproved) {
        const vendor = targetVendor || (data?.customers || []).find((c) => Number(c.id) === Number(id)) || (data?.vendors || []).find((v) => Number(v.id) === Number(id));
        if (vendor) {
          smsService.notifyVendorVerified(vendor, Number(companyId || 1));
        }
      }
    }
  };

  // Delivery Charges & Shipment Statuses Settings
  const saveDeliveryCharges = async (settings) => {
    updateData((prev) => ({
      ...prev,
      deliveryChargeSettings: settings,
    }));
    syncSettingToD1({ delivery_charges: settings });
    try {
      const res = await d1Api.saveDeliveryCharges(companyId, settings);
      return res;
    } catch (err) {
      console.warn('Failed to save delivery charges to dedicated D1 table:', err);
      return null;
    }
  };

  const saveShipmentStatuses = async (settings) => {
    updateData((prev) => ({
      ...prev,
      shipmentStatusSettings: settings,
    }));
    syncSettingToD1({ shipment_statuses: settings });
    if (companyId) {
      try {
        await d1Api.saveShipmentStatuses(companyId, settings);
      } catch (err) {
        console.warn('Failed to save shipment statuses to D1 table:', err);
      }
    }
  };

  const addCustomStatus = async (label, color, description = '') => {
    const key = slugifyStatusLabel(label);
    updateData((prev) => {
      const existing = (prev.customShipmentStatuses || []).filter((s) => s.key !== key);
      const nextCustom = [...existing, { key, label, color, description }];
      syncSettingToD1({ custom_statuses: nextCustom });
      return {
        ...prev,
        customShipmentStatuses: nextCustom,
      };
    });
    if (companyId) {
      try {
        await d1Api.addCustomShipmentStatus(companyId, { label, color, description, key });
      } catch (err) {
        console.warn('Failed to add custom status to D1 table:', err);
      }
    }
  };

  const deleteCustomStatus = async (key) => {
    updateData((prev) => {
      const nextCustom = (prev.customShipmentStatuses || []).filter((s) => s.key !== key);
      syncSettingToD1({ custom_statuses: nextCustom });
      return {
        ...prev,
        customShipmentStatuses: nextCustom,
      };
    });
    if (companyId) {
      try {
        await d1Api.deleteCustomShipmentStatus(companyId, key);
      } catch (err) {
        console.warn('Failed to delete custom status from D1 table:', err);
      }
    }
  };

  const resetShipmentStatuses = async () => {
    if (companyId) {
      try {
        const res = await d1Api.resetShipmentStatuses(companyId);
        if (res && res.statuses) {
          const coreMap = {};
          for (const s of res.statuses) {
            if (s.is_custom === 0) {
              coreMap[s.status_key] = {
                id: s.id,
                key: s.status_key,
                label: s.label,
                color: s.color,
                bg_color: s.bg_color,
                fg_color: s.fg_color,
                is_active: s.is_active === 1,
              };
            }
          }
          updateData((prev) => ({
            ...prev,
            shipmentStatusSettings: coreMap,
          }));
          return coreMap;
        }
      } catch (err) {
        console.warn('Failed to reset shipment statuses in D1:', err);
      }
    }
    const def = defaultShipmentStatusSettings();
    updateData((prev) => ({
      ...prev,
      shipmentStatusSettings: def,
    }));
    return def;
  };

  // Roles & Users (Backed by Cloudflare D1)
  const addRole = async (name, permissions) => {
    let tempId;
    updateData((prev) => {
      const id = prev.nextId.role;
      tempId = id;
      const nextRoles = [...(prev.roles || []), { id, name, permissions }];
      syncSettingToD1({ roles: nextRoles });
      return {
        ...prev,
        nextId: { ...prev.nextId, role: id + 1 },
        roles: nextRoles,
      };
    });

    try {
      const res = await d1Api.addCompanyRole(companyId, {
        name,
        permissions,
        company_id: Number(companyId),
      });
      if (res && res.role && res.role.id) {
        updateData((prev) => ({
          ...prev,
          roles: (prev.roles || []).map((r) => (r.id === tempId ? { ...r, id: res.role.id } : r)),
        }));
      }
      return res;
    } catch (err) {
      console.warn('Failed to save role to D1:', err);
    }
  };

  const updateRole = async (id, name, permissions) => {
    updateData((prev) => {
      const nextRoles = (prev.roles || []).map((r) => (r.id === Number(id) ? { ...r, name, permissions } : r));
      syncSettingToD1({ roles: nextRoles });
      return {
        ...prev,
        roles: nextRoles,
      };
    });

    try {
      const res = await d1Api.updateCompanyRole(id, { name, permissions });
      return res;
    } catch (err) {
      console.warn('Failed to update role in D1:', err);
    }
  };

  const deleteRole = async (id) => {
    updateData((prev) => {
      const nextRoles = (prev.roles || []).filter((r) => r.id !== Number(id));
      syncSettingToD1({ roles: nextRoles });
      return {
        ...prev,
        roles: nextRoles,
      };
    });

    try {
      const res = await d1Api.deleteCompanyRole(id);
      return res;
    } catch (err) {
      console.warn('Failed to delete role in D1:', err);
    }
  };

  const addUser = async (userPayload) => {
    let tempId;
    const role = (data?.roles || []).find((r) => r.id === Number(userPayload.role_id));
    updateData((prev) => {
      const id = prev.nextId.user;
      tempId = id;
      const nextUsers = [
        ...(prev.users || []),
        {
          id,
          name: userPayload.name,
          username: userPayload.username,
          password: userPayload.password,
          role_id: Number(userPayload.role_id),
          role_name: role ? role.name : 'Staff',
          email: userPayload.email || '',
          phone: userPayload.phone || '',
          active: true,
        },
      ];
      syncSettingToD1({ users: nextUsers });
      return {
        ...prev,
        nextId: { ...prev.nextId, user: id + 1 },
        users: nextUsers,
      };
    });

    // Persist directly to Cloudflare D1 company_users table
    try {
      const res = await d1Api.addCompanyUser(companyId, {
        company_id: Number(companyId),
        name: userPayload.name,
        username: userPayload.username,
        password: userPayload.password,
        role_id: Number(userPayload.role_id),
        role_name: role ? role.name : 'Staff',
        email: userPayload.email || '',
        phone: userPayload.phone || '',
        active: 1,
      });
      if (res && (res.user?.id || res.id)) {
        const realId = res.user?.id || res.id;
        updateData((prev) => ({
          ...prev,
          users: (prev.users || []).map((u) => (u.id === tempId ? { ...u, id: realId } : u)),
        }));
      }
      return res;
    } catch (err) {
      console.warn('Failed to save staff user to D1:', err);
    }
  };

  const updateUser = async (id, updates) => {
    let enrichedUpdates = { ...updates };
    if (updates.role_id !== undefined) {
      const role = (data?.roles || []).find((r) => r.id === Number(updates.role_id));
      if (role) enrichedUpdates.role_name = role.name;
    }

    updateData((prev) => {
      const nextUsers = (prev.users || []).map((u) => (u.id === Number(id) ? { ...u, ...enrichedUpdates } : u));
      syncSettingToD1({ users: nextUsers });
      return {
        ...prev,
        users: nextUsers,
      };
    });

    // Persist to Cloudflare D1
    try {
      const res = await d1Api.updateCompanyUser(id, enrichedUpdates);
      return res;
    } catch (err) {
      console.warn('Failed to update staff user in D1:', err);
    }
  };

  const deleteUser = async (id) => {
    updateData((prev) => {
      const nextUsers = (prev.users || []).filter((u) => u.id !== Number(id));
      syncSettingToD1({ users: nextUsers });
      return {
        ...prev,
        users: nextUsers,
      };
    });

    // Delete in Cloudflare D1
    try {
      const res = await d1Api.deleteCompanyUser(id);
      return res;
    } catch (err) {
      console.warn('Failed to delete staff user in D1:', err);
    }
  };

  // Simple lists: orderTypes, deliveryServiceTypes, productCategories, landmarks
  const addOrderType = (payload) => {
    const itemData = typeof payload === 'string'
      ? { name: payload, code: payload.substring(0, 10).toUpperCase(), description: '', status: 'active' }
      : {
          name: payload.name || '',
          code: payload.code || (payload.name ? payload.name.substring(0, 10).toUpperCase() : ''),
          description: payload.description || '',
          status: payload.status || 'active',
        };

    let tempId;
    updateData((prev) => {
      tempId = prev.nextId?.orderType || Date.now();
      const newItem = { id: tempId, company_id: companyId, ...itemData };
      const nextOrderTypes = [...(prev.orderTypes || []), newItem];
      syncSettingToD1({ order_types: nextOrderTypes });
      return {
        ...prev,
        nextId: { ...prev.nextId, orderType: tempId + 1 },
        orderTypes: nextOrderTypes,
      };
    });

    // Write to dedicated D1 table order_types
    d1Api.addOrderType({ company_id: companyId, ...itemData }).then((res) => {
      if (res?.item?.id) {
        updateData((prev) => ({
          ...prev,
          orderTypes: (prev.orderTypes || []).map((t) => (t.id === tempId ? res.item : t)),
        }));
      }
    }).catch((err) => {
      console.warn('Failed to insert order type into D1:', err);
    });
  };

  const updateOrderType = (id, updates) => {
    const numId = Number(id);

    // Write to dedicated D1 table order_types
    d1Api.updateOrderType(numId, updates, companyId).then((res) => {
      if (res?.item) {
        updateData((prev) => ({
          ...prev,
          orderTypes: (prev.orderTypes || []).map((t) => (t.id === numId ? res.item : t)),
        }));
      }
    }).catch((err) => {
      console.warn('Failed to update order type in D1:', err);
    });

    updateData((prev) => {
      const nextOrderTypes = (prev.orderTypes || []).map((t) =>
        t.id === numId ? { ...t, ...updates, updated_at: new Date().toISOString() } : t
      );
      syncSettingToD1({ order_types: nextOrderTypes });
      return {
        ...prev,
        orderTypes: nextOrderTypes,
      };
    });
  };

  const deleteOrderType = (id) => {
    const numId = Number(id);

    // Delete from dedicated D1 table order_types
    d1Api.deleteOrderType(numId, companyId).catch((err) => {
      console.warn('Failed to delete order type from D1:', err);
    });

    updateData((prev) => {
      const nextOrderTypes = (prev.orderTypes || []).filter((t) => t.id !== numId);
      syncSettingToD1({ order_types: nextOrderTypes });
      return {
        ...prev,
        orderTypes: nextOrderTypes,
      };
    });
  };

  const addDeliveryServiceType = (payload) => {
    const itemData = typeof payload === 'string'
      ? { name: payload, code: payload.substring(0, 10).toUpperCase(), description: '', delivery_time: '', status: 'active' }
      : {
          name: payload.name || '',
          code: payload.code || (payload.name ? payload.name.substring(0, 10).toUpperCase() : ''),
          description: payload.description || '',
          delivery_time: payload.delivery_time || '',
          status: payload.status || 'active',
        };

    let tempId;
    updateData((prev) => {
      tempId = prev.nextId?.deliveryServiceType || Date.now();
      const newItem = { id: tempId, company_id: companyId, ...itemData };
      const nextTypes = [...(prev.deliveryServiceTypes || []), newItem];
      syncSettingToD1({ delivery_service_types: nextTypes });
      return {
        ...prev,
        nextId: { ...prev.nextId, deliveryServiceType: tempId + 1 },
        deliveryServiceTypes: nextTypes,
      };
    });

    // Write to dedicated D1 table delivery_service_types
    d1Api.addDeliveryServiceType({ company_id: companyId, ...itemData }).then((res) => {
      if (res?.item?.id) {
        updateData((prev) => ({
          ...prev,
          deliveryServiceTypes: (prev.deliveryServiceTypes || []).map((t) => (t.id === tempId ? res.item : t)),
        }));
      }
    }).catch((err) => {
      console.warn('Failed to insert delivery service type into D1:', err);
    });
  };

  const updateDeliveryServiceType = (id, updates) => {
    const numId = Number(id);

    // Write to dedicated D1 table delivery_service_types
    d1Api.updateDeliveryServiceType(numId, updates, companyId).then((res) => {
      if (res?.item) {
        updateData((prev) => ({
          ...prev,
          deliveryServiceTypes: (prev.deliveryServiceTypes || []).map((t) => (t.id === numId ? res.item : t)),
        }));
      }
    }).catch((err) => {
      console.warn('Failed to update delivery service type in D1:', err);
    });

    updateData((prev) => {
      const nextTypes = (prev.deliveryServiceTypes || []).map((t) =>
        t.id === numId ? { ...t, ...updates, updated_at: new Date().toISOString() } : t
      );
      syncSettingToD1({ delivery_service_types: nextTypes });
      return {
        ...prev,
        deliveryServiceTypes: nextTypes,
      };
    });
  };

  const deleteDeliveryServiceType = (id) => {
    const numId = Number(id);

    // Delete from dedicated D1 table delivery_service_types
    d1Api.deleteDeliveryServiceType(numId, companyId).catch((err) => {
      console.warn('Failed to delete delivery service type from D1:', err);
    });

    updateData((prev) => {
      const nextTypes = (prev.deliveryServiceTypes || []).filter((t) => t.id !== numId);
      syncSettingToD1({ delivery_service_types: nextTypes });
      return {
        ...prev,
        deliveryServiceTypes: nextTypes,
      };
    });
  };

  const addProductCategory = (payload) => {
    const itemData = typeof payload === 'string'
      ? { name: payload, code: payload.substring(0, 10).toUpperCase(), description: '', status: 'active' }
      : {
          name: payload.name || '',
          code: payload.code || (payload.name ? payload.name.substring(0, 10).toUpperCase() : ''),
          description: payload.description || '',
          status: payload.status || 'active',
        };

    let tempId;
    updateData((prev) => {
      tempId = prev.nextId?.productCategory || Date.now();
      const newItem = { id: tempId, company_id: companyId, ...itemData };
      const nextCategories = [...(prev.productCategories || []), newItem];
      syncSettingToD1({ product_categories: nextCategories });
      return {
        ...prev,
        nextId: { ...prev.nextId, productCategory: tempId + 1 },
        productCategories: nextCategories,
      };
    });

    // Write to dedicated D1 table product_categories
    d1Api.addProductCategory({ company_id: companyId, ...itemData }).then((res) => {
      if (res?.item?.id) {
        updateData((prev) => ({
          ...prev,
          productCategories: (prev.productCategories || []).map((c) => (c.id === tempId ? res.item : c)),
        }));
      }
    }).catch((err) => {
      console.warn('Failed to insert product category into D1:', err);
    });
  };

  const updateProductCategory = (id, updates) => {
    const numId = Number(id);

    // Write to dedicated D1 table product_categories
    d1Api.updateProductCategory(numId, updates, companyId).then((res) => {
      if (res?.item) {
        updateData((prev) => ({
          ...prev,
          productCategories: (prev.productCategories || []).map((c) => (c.id === numId ? res.item : c)),
        }));
      }
    }).catch((err) => {
      console.warn('Failed to update product category in D1:', err);
    });

    updateData((prev) => {
      const nextCategories = (prev.productCategories || []).map((c) =>
        c.id === numId ? { ...c, ...updates, updated_at: new Date().toISOString() } : c
      );
      syncSettingToD1({ product_categories: nextCategories });
      return {
        ...prev,
        productCategories: nextCategories,
      };
    });
  };

  const deleteProductCategory = (id) => {
    const numId = Number(id);

    // Delete from dedicated D1 table product_categories
    d1Api.deleteProductCategory(numId, companyId).catch((err) => {
      console.warn('Failed to delete product category from D1:', err);
    });

    updateData((prev) => {
      const nextCategories = (prev.productCategories || []).filter((t) => t.id !== numId);
      syncSettingToD1({ product_categories: nextCategories });
      return {
        ...prev,
        productCategories: nextCategories,
      };
    });
  };

  const addExchangeReason = (payload) => {
    const itemData = typeof payload === 'string'
      ? { name: payload, code: payload.substring(0, 15).toUpperCase().replace(/\s+/g, '_'), description: '', status: 'active', display_order: 0 }
      : {
          name: payload.name || '',
          code: payload.code || (payload.name ? payload.name.substring(0, 15).toUpperCase().replace(/\s+/g, '_') : ''),
          description: payload.description || '',
          status: payload.status || 'active',
          display_order: Number(payload.display_order) || 0,
        };

    let tempId;
    updateData((prev) => {
      tempId = Date.now();
      const newItem = { id: tempId, company_id: companyId, ...itemData };
      const nextReasons = [...(prev.exchangeReasons || []), newItem];
      return {
        ...prev,
        exchangeReasons: nextReasons,
      };
    });

    // Write to dedicated D1 table exchange_reasons
    d1Api.addExchangeReason({ company_id: companyId, ...itemData }).then((res) => {
      if (res?.item?.id) {
        updateData((prev) => ({
          ...prev,
          exchangeReasons: (prev.exchangeReasons || []).map((r) => (r.id === tempId ? res.item : r)),
        }));
      }
    }).catch((err) => {
      console.warn('Failed to insert exchange reason into D1:', err);
    });
  };

  const updateExchangeReason = (id, updates) => {
    const numId = Number(id);

    // Write to dedicated D1 table exchange_reasons
    d1Api.updateExchangeReason(numId, updates, companyId).then((res) => {
      if (res?.item) {
        updateData((prev) => ({
          ...prev,
          exchangeReasons: (prev.exchangeReasons || []).map((r) => (r.id === numId ? res.item : r)),
        }));
      }
    }).catch((err) => {
      console.warn('Failed to update exchange reason in D1:', err);
    });

    updateData((prev) => {
      const nextReasons = (prev.exchangeReasons || []).map((r) =>
        r.id === numId ? { ...r, ...updates, updated_at: new Date().toISOString() } : r
      );
      return {
        ...prev,
        exchangeReasons: nextReasons,
      };
    });
  };

  const deleteExchangeReason = (id) => {
    const numId = Number(id);

    // Delete from dedicated D1 table exchange_reasons
    d1Api.deleteExchangeReason(numId, companyId).catch((err) => {
      console.warn('Failed to delete exchange reason from D1:', err);
    });

    updateData((prev) => {
      const nextReasons = (prev.exchangeReasons || []).filter((r) => r.id !== numId);
      return {
        ...prev,
        exchangeReasons: nextReasons,
      };
    });
  };

  const addReturnReason = (payload) => {
    const itemData = typeof payload === 'string'
      ? { name: payload, code: payload.substring(0, 15).toUpperCase().replace(/\s+/g, '_'), description: '', status: 'active', display_order: 0 }
      : {
          name: payload.name || '',
          code: payload.code || (payload.name ? payload.name.substring(0, 15).toUpperCase().replace(/\s+/g, '_') : ''),
          description: payload.description || '',
          status: payload.status || 'active',
          display_order: Number(payload.display_order) || 0,
        };

    let tempId;
    updateData((prev) => {
      tempId = Date.now();
      const newItem = { id: tempId, company_id: companyId, ...itemData };
      const nextReasons = [...(prev.returnReasons || []), newItem];
      return {
        ...prev,
        returnReasons: nextReasons,
      };
    });

    // Write to dedicated D1 table return_reasons
    d1Api.addReturnReason({ company_id: companyId, ...itemData }).then((res) => {
      if (res?.item?.id) {
        updateData((prev) => ({
          ...prev,
          returnReasons: (prev.returnReasons || []).map((r) => (r.id === tempId ? res.item : r)),
        }));
      }
    }).catch((err) => {
      console.warn('Failed to insert return reason into D1:', err);
    });
  };

  const updateReturnReason = (id, updates) => {
    const numId = Number(id);

    // Write to dedicated D1 table return_reasons
    d1Api.updateReturnReason(numId, updates, companyId).then((res) => {
      if (res?.item) {
        updateData((prev) => ({
          ...prev,
          returnReasons: (prev.returnReasons || []).map((r) => (r.id === numId ? res.item : r)),
        }));
      }
    }).catch((err) => {
      console.warn('Failed to update return reason in D1:', err);
    });

    updateData((prev) => {
      const nextReasons = (prev.returnReasons || []).map((r) =>
        r.id === numId ? { ...r, ...updates, updated_at: new Date().toISOString() } : r
      );
      return {
        ...prev,
        returnReasons: nextReasons,
      };
    });
  };

  const deleteReturnReason = (id) => {
    const numId = Number(id);

    // Delete from dedicated D1 table return_reasons
    d1Api.deleteReturnReason(numId, companyId).catch((err) => {
      console.warn('Failed to delete return reason from D1:', err);
    });

    updateData((prev) => {
      const nextReasons = (prev.returnReasons || []).filter((r) => r.id !== numId);
      return {
        ...prev,
        returnReasons: nextReasons,
      };
    });
  };

  const addLandmark = async (branchId, name) => {
    const trimmed = (name || '').trim();
    if (!trimmed) return;

    let realId;
    try {
      const res = await d1Api.addLandmark(companyId, { branch_id: Number(branchId), name: trimmed });
      realId = res?.landmark?.id || res?.id;
    } catch (e) {
      console.warn('Failed to add landmark to D1:', e);
    }

    updateData((prev) => {
      const id = realId || prev.nextId?.landmark || Date.now();
      const nextLandmarks = [...(prev.landmarks || []), { id, branch_id: Number(branchId), name: trimmed }];
      syncSettingToD1({ landmarks: nextLandmarks });
      return {
        ...prev,
        nextId: { ...prev.nextId, landmark: (Number(id) || 1) + 1 },
        landmarks: nextLandmarks,
      };
    });
  };

  const deleteLandmark = async (id) => {
    try {
      await d1Api.deleteLandmark(id, companyId);
    } catch (e) {
      console.warn('Failed to delete landmark from D1:', e);
    }
    updateData((prev) => {
      const nextLandmarks = (prev.landmarks || []).filter((l) => l.id !== Number(id));
      syncSettingToD1({ landmarks: nextLandmarks });
      return {
        ...prev,
        landmarks: nextLandmarks,
      };
    });
  };

  const refreshRoles = useCallback(async () => {
    try {
      const remoteRoles = await d1Api.getCompanyRoles(companyId);
      if (Array.isArray(remoteRoles) && remoteRoles.length > 0) {
        setData((prev) => {
          if (!prev) return prev;
          const updated = {
            ...prev,
            roles: remoteRoles.map((r) => ({
              id: Number(r.id),
              name: r.name,
              permissions: Array.isArray(r.permissions) ? r.permissions : [],
              is_system: Boolean(r.is_system),
            })),
          };
          saveCompanyState(companyId, updated);
          return updated;
        });
      }
    } catch (e) {
      console.warn('Failed to refresh roles from D1:', e);
    }
  }, [companyId]);

  const refreshUsers = useCallback(async () => {
    try {
      const remoteUsers = await d1Api.getCompanyUsers(companyId);
      if (Array.isArray(remoteUsers)) {
        setData((prev) => {
          if (!prev) return prev;
          const updated = {
            ...prev,
            users: remoteUsers.map((u) => ({
              id: Number(u.id),
              name: u.name,
              username: u.username,
              password: u.password,
              role_id: Number(u.role_id) || 1,
              role_name: u.role_name || 'Staff',
              email: u.email || '',
              phone: u.phone || '',
              active: u.active !== 0 && u.active !== false,
              avatar_url: u.avatar_url || '',
            })),
          };
          saveCompanyState(companyId, updated);
          return updated;
        });
      }
    } catch (e) {
      console.warn('Failed to refresh users from D1:', e);
    }
  }, [companyId]);

  // Portal Menu Settings (D1 Table 'portal_menu_settings')
  const refreshPortalMenus = async () => {
    try {
      const remote = await d1Api.getPortalMenus(companyId);
      if (Array.isArray(remote) && remote.length > 0) {
        updateData((prev) => ({
          ...prev,
          portalMenus: remote,
        }));
      }
    } catch (e) {
      console.warn('Failed to refresh portal menus from D1:', e);
    }
  };

  const togglePortalMenu = async (params) => {
    const { id, portal, menu_key, is_enabled, cascade } = params;

    // Optimistic local update
    updateData((prev) => {
      const currentList = prev.portalMenus && prev.portalMenus.length > 0 ? prev.portalMenus : defaultPortalMenus();
      const targetItem = id 
        ? currentList.find((m) => Number(m.id) === Number(id))
        : currentList.find((m) => m.portal === portal && m.menu_key === menu_key);

      if (!targetItem) return prev;

      const nextState = is_enabled !== undefined ? (is_enabled ? 1 : 0) : (targetItem.is_enabled ? 0 : 1);

      const nextList = currentList.map((m) => {
        if (m.id === targetItem.id || (m.portal === targetItem.portal && m.menu_key === targetItem.menu_key)) {
          return { ...m, is_enabled: nextState };
        }
        // If parent menu toggled and cascade is requested, also toggle child sub-menus
        if (cascade && !targetItem.parent_key && m.parent_key === targetItem.menu_key && m.portal === targetItem.portal) {
          return { ...m, is_enabled: nextState };
        }
        return m;
      });

      return {
        ...prev,
        portalMenus: nextList,
      };
    });

    try {
      const res = await d1Api.togglePortalMenu(params, companyId);
      if (res?.item) {
        updateData((prev) => ({
          ...prev,
          portalMenus: (prev.portalMenus || []).map((m) => (Number(m.id) === Number(res.item.id) ? res.item : m)),
        }));
      }
      return res;
    } catch (e) {
      console.warn('Failed to toggle portal menu in D1:', e);
    }
  };

  const batchUpdatePortalMenus = async (items) => {
    if (!Array.isArray(items) || items.length === 0) return;

    // Optimistic local update
    updateData((prev) => {
      const currentList = prev.portalMenus && prev.portalMenus.length > 0 ? prev.portalMenus : defaultPortalMenus();
      const lookup = new Map();
      items.forEach((it) => {
        if (it.id) lookup.set(`id:${it.id}`, it.is_enabled ? 1 : 0);
        if (it.portal && it.menu_key) lookup.set(`${it.portal}:${it.menu_key}`, it.is_enabled ? 1 : 0);
      });

      const nextList = currentList.map((m) => {
        let matched = false;
        let newState = m.is_enabled;
        if (lookup.has(`id:${m.id}`)) {
          newState = lookup.get(`id:${m.id}`);
          matched = true;
        } else if (lookup.has(`${m.portal}:${m.menu_key}`)) {
          newState = lookup.get(`${m.portal}:${m.menu_key}`);
          matched = true;
        }
        return matched ? { ...m, is_enabled: newState } : m;
      });

      return {
        ...prev,
        portalMenus: nextList,
      };
    });

    try {
      const res = await d1Api.batchUpdatePortalMenus(items, companyId);
      if (res?.menus) {
        updateData((prev) => ({
          ...prev,
          portalMenus: res.menus,
        }));
      }
      return res;
    } catch (e) {
      console.warn('Failed to batch update portal menus in D1:', e);
    }
  };

  const resetPortalMenus = async (portal = 'all') => {
    updateData((prev) => {
      const currentList = prev.portalMenus && prev.portalMenus.length > 0 ? prev.portalMenus : defaultPortalMenus();
      const nextList = currentList.map((m) => {
        if (portal === 'all' || m.portal === portal) {
          return { ...m, is_enabled: 1 };
        }
        return m;
      });
      return {
        ...prev,
        portalMenus: nextList,
      };
    });

    try {
      const res = await d1Api.resetPortalMenus(portal, companyId);
      if (res?.menus) {
        updateData((prev) => ({
          ...prev,
          portalMenus: res.menus,
        }));
      }
      return res;
    } catch (e) {
      console.warn('Failed to reset portal menus in D1:', e);
    }
  };

  const isPortalMenuEnabled = (portal, menuKey) => {
    const list = data?.portalMenus && data.portalMenus.length > 0 ? data.portalMenus : defaultPortalMenus();
    const item = list.find((m) => m.portal === portal && m.menu_key === menuKey);
    if (!item) return true; // Default to enabled if not found
    if (!item.is_enabled || item.is_enabled === 0) return false;

    // If item has a parent_key, also check that parent is enabled
    if (item.parent_key) {
      const parent = list.find((m) => m.portal === portal && m.menu_key === item.parent_key);
      if (parent && (!parent.is_enabled || parent.is_enabled === 0)) return false;
    }

    return true;
  };

  // Vendor Types (D1 Table 'vendor_types')
  const addVendorType = (payload) => {
    const itemData = typeof payload === 'string'
      ? { name: payload, code: payload.substring(0, 15).toUpperCase().replace(/\s+/g, '_'), description: '', status: 'active', display_order: 0 }
      : {
          name: payload.name || '',
          code: payload.code || (payload.name ? payload.name.substring(0, 15).toUpperCase().replace(/\s+/g, '_') : ''),
          description: payload.description || '',
          status: payload.status || 'active',
          display_order: Number(payload.display_order) || 0,
        };

    let tempId;
    updateData((prev) => {
      tempId = Date.now();
      const newItem = { id: tempId, company_id: companyId, ...itemData };
      const nextTypes = [...(prev.vendorTypes || defaultVendorTypes()), newItem];
      return {
        ...prev,
        vendorTypes: nextTypes,
      };
    });

    d1Api.addVendorType({ company_id: companyId, ...itemData }).then((res) => {
      if (res?.item) {
        updateData((prev) => ({
          ...prev,
          vendorTypes: (prev.vendorTypes || defaultVendorTypes()).map((t) => (t.id === tempId ? res.item : t)),
        }));
      }
    }).catch((err) => {
      console.warn('Failed to insert vendor type into D1:', err);
    });
  };

  const updateVendorType = (id, updates) => {
    const numId = Number(id);
    d1Api.updateVendorType(numId, updates, companyId).then((res) => {
      if (res?.item) {
        updateData((prev) => ({
          ...prev,
          vendorTypes: (prev.vendorTypes || defaultVendorTypes()).map((t) => (t.id === numId ? res.item : t)),
        }));
      }
    }).catch((err) => {
      console.warn('Failed to update vendor type in D1:', err);
    });

    updateData((prev) => {
      const nextTypes = (prev.vendorTypes || defaultVendorTypes()).map((t) =>
        t.id === numId ? { ...t, ...updates, updated_at: new Date().toISOString() } : t
      );
      return {
        ...prev,
        vendorTypes: nextTypes,
      };
    });
  };

  const deleteVendorType = (id) => {
    const numId = Number(id);
    d1Api.deleteVendorType(numId, companyId).catch((err) => {
      console.warn('Failed to delete vendor type from D1:', err);
    });

    updateData((prev) => {
      const nextTypes = (prev.vendorTypes || defaultVendorTypes()).filter((t) => t.id !== numId);
      return {
        ...prev,
        vendorTypes: nextTypes,
      };
    });
  };

  // Vendor Categories (D1 Table 'vendor_categories')
  const addVendorCategory = (payload) => {
    const itemData = typeof payload === 'string'
      ? { name: payload, code: payload.substring(0, 15).toUpperCase().replace(/\s+/g, '_'), description: '', status: 'active', display_order: 0 }
      : {
          name: payload.name || '',
          code: payload.code || (payload.name ? payload.name.substring(0, 15).toUpperCase().replace(/\s+/g, '_') : ''),
          description: payload.description || '',
          status: payload.status || 'active',
          display_order: Number(payload.display_order) || 0,
        };

    let tempId;
    updateData((prev) => {
      tempId = Date.now();
      const newItem = { id: tempId, company_id: companyId, ...itemData };
      const nextCats = [...(prev.vendorCategories || defaultVendorCategories()), newItem];
      return {
        ...prev,
        vendorCategories: nextCats,
      };
    });

    d1Api.addVendorCategory({ company_id: companyId, ...itemData }).then((res) => {
      if (res?.item) {
        updateData((prev) => ({
          ...prev,
          vendorCategories: (prev.vendorCategories || defaultVendorCategories()).map((c) => (c.id === tempId ? res.item : c)),
        }));
      }
    }).catch((err) => {
      console.warn('Failed to insert vendor category into D1:', err);
    });
  };

  const updateVendorCategory = (id, updates) => {
    const numId = Number(id);
    d1Api.updateVendorCategory(numId, updates, companyId).then((res) => {
      if (res?.item) {
        updateData((prev) => ({
          ...prev,
          vendorCategories: (prev.vendorCategories || defaultVendorCategories()).map((c) => (c.id === numId ? res.item : c)),
        }));
      }
    }).catch((err) => {
      console.warn('Failed to update vendor category in D1:', err);
    });

    updateData((prev) => {
      const nextCats = (prev.vendorCategories || defaultVendorCategories()).map((c) =>
        c.id === numId ? { ...c, ...updates, updated_at: new Date().toISOString() } : c
      );
      return {
        ...prev,
        vendorCategories: nextCats,
      };
    });
  };

  const deleteVendorCategory = (id) => {
    const numId = Number(id);
    d1Api.deleteVendorCategory(numId, companyId).catch((err) => {
      console.warn('Failed to delete vendor category from D1:', err);
    });

    updateData((prev) => {
      const nextCats = (prev.vendorCategories || defaultVendorCategories()).filter((c) => c.id !== numId);
      return {
        ...prev,
        vendorCategories: nextCats,
      };
    });
  };

  // Vendor Sub-Entities (Saved customers, roles, users)
  const addVendorCustomer = async (customerId, vcPayload) => {
    let tempId;
    updateData((prev) => ({
      ...prev,
      customers: prev.customers.map((c) => {
        if (c.id !== Number(customerId)) return c;
        const nextVcId = c.vendorCustomersNextId || (c.vendorCustomers?.length + 1) || 1;
        tempId = nextVcId;
        const newVc = {
          id: nextVcId,
          name: vcPayload.name,
          phone: vcPayload.phone,
          alt_phone: vcPayload.alt_phone || '',
          email: vcPayload.email || '',
          address: vcPayload.address || '',
          city: vcPayload.city || '',
          province: vcPayload.province || '',
          total_orders: vcPayload.total_orders || 0,
          notes: vcPayload.notes || '',
        };
        return {
          ...c,
          vendorCustomersNextId: nextVcId + 1,
          vendorCustomers: [...(c.vendorCustomers || []), newVc],
        };
      }),
    }));

    if (companyId) {
      try {
        const res = await d1Api.addVendorCustomer({
          company_id: Number(companyId),
          vendor_id: Number(customerId),
          name: vcPayload.name,
          phone: vcPayload.phone,
          alt_phone: vcPayload.alt_phone || '',
          email: vcPayload.email || '',
          address: vcPayload.address || '',
          city: vcPayload.city || '',
          province: vcPayload.province || '',
          total_orders: vcPayload.total_orders || 0,
          notes: vcPayload.notes || '',
        });
        if (res && res.id) {
          updateData((prev) => ({
            ...prev,
            customers: prev.customers.map((c) => {
              if (c.id !== Number(customerId)) return c;
              return {
                ...c,
                vendorCustomers: (c.vendorCustomers || []).map((vc) =>
                  vc.id === tempId ? { ...vc, id: res.id } : vc
                ),
              };
            }),
          }));
        }
        return res;
      } catch (err) {
        console.warn('Failed to save vendor customer to D1:', err);
      }
    }
  };

  const updateVendorCustomer = async (customerId, vcId, updates) => {
    updateData((prev) => ({
      ...prev,
      customers: prev.customers.map((c) => {
        if (c.id !== Number(customerId)) return c;
        return {
          ...c,
          vendorCustomers: (c.vendorCustomers || []).map((vc) =>
            vc.id === Number(vcId) ? { ...vc, ...updates } : vc
          ),
        };
      }),
    }));

    if (companyId) {
      try {
        await d1Api.updateVendorCustomer(vcId, updates);
      } catch (err) {
        console.warn('Failed to update vendor customer on D1:', err);
      }
    }
  };

  const deleteVendorCustomer = async (customerId, vcId) => {
    updateData((prev) => ({
      ...prev,
      customers: prev.customers.map((c) => {
        if (c.id !== Number(customerId)) return c;
        return {
          ...c,
          vendorCustomers: (c.vendorCustomers || []).filter((vc) => vc.id !== Number(vcId)),
        };
      }),
    }));

    if (companyId) {
      try {
        await d1Api.deleteVendorCustomer(vcId);
      } catch (err) {
        console.warn('Failed to delete vendor customer from D1:', err);
      }
    }
  };

  const loadVendorCustomers = useCallback(async (customerId) => {
    if (!companyId || !customerId) return [];
    try {
      const list = await d1Api.getVendorCustomers(customerId, companyId);
      if (Array.isArray(list) && list.length > 0) {
        updateData((prev) => ({
          ...prev,
          customers: (prev.customers || []).map((c) => {
            if (c.id !== Number(customerId)) return c;
            return {
              ...c,
              vendorCustomers: list,
            };
          }),
        }));
        return list;
      }
    } catch (err) {
      console.warn('Failed to fetch vendor customers from D1:', err);
    }
    return [];
  }, [companyId]);

  const loadVendorOrders = useCallback(async (vendorId) => {
    if (!companyId || !vendorId) return [];
    try {
      const [vendorOrders, customerShipments] = await Promise.all([
        d1Api.getVendorOrders(vendorId, companyId).catch(() => []),
        d1Api.getShipments(companyId, { customer_id: vendorId }).catch(() => []),
      ]);

      const mergedMap = new Map();
      (customerShipments || []).forEach((s) => {
        if (s && (s.tracking_number || s.id)) {
          const key = s.tracking_number || `id_${s.id}`;
          mergedMap.set(key, { ...s, customer_id: Number(vendorId), vendor_id: Number(vendorId) });
        }
      });
      (vendorOrders || []).forEach((o) => {
        if (o && (o.tracking_number || o.id)) {
          const key = o.tracking_number || `id_${o.id}`;
          if (!mergedMap.has(key)) {
            mergedMap.set(key, { ...o, customer_id: Number(vendorId), vendor_id: Number(vendorId) });
          } else {
            const existing = mergedMap.get(key);
            mergedMap.set(key, { ...o, ...existing, customer_id: Number(vendorId), vendor_id: Number(vendorId) });
          }
        }
      });

      const allVendorShipments = Array.from(mergedMap.values());

      if (allVendorShipments.length > 0) {
        updateData((prev) => {
          if (!prev) return prev;
          const prevShipments = (prev.shipments || []).filter((s) => s && s.tracking_number && !s.tracking_number.includes('HIST'));
          const map = new Map();
          // Keep all existing shipments
          prevShipments.forEach((s) => {
            if (s) {
              const k = s.tracking_number || `id_${s.id}`;
              map.set(k, s);
            }
          });
          // Merge in fresh vendor shipments
          allVendorShipments.forEach((s) => {
            const k = s.tracking_number || `id_${s.id}`;
            const existing = map.get(k) || {};
            map.set(k, { ...existing, ...s, customer_id: Number(vendorId), vendor_id: Number(vendorId) });
          });
          return {
            ...prev,
            shipments: Array.from(map.values()),
          };
        });
      } else {
        updateData((prev) => {
          if (!prev) return prev;
          const filtered = (prev.shipments || []).filter((s) => {
            if (!s) return false;
            return Number(s.customer_id) !== Number(vendorId) && Number(s.vendor_id) !== Number(vendorId);
          });
          return {
            ...prev,
            shipments: filtered,
          };
        });
      }

      return allVendorShipments;
    } catch (e) {
      console.warn('Failed to load vendor orders from D1:', e);
      return [];
    }
  }, [companyId]);

  const loadAllVendorOrders = useCallback(async () => {
    if (!companyId) return [];
    try {
      const [vendorOrders, allShipments] = await Promise.all([
        d1Api.getAllVendorOrders(companyId).catch(() => []),
        d1Api.getShipments(companyId, { client_type: 'vendor' }).catch(() => []),
      ]);

      const mergedMap = new Map();
      (allShipments || []).forEach((s) => {
        if (s && (s.tracking_number || s.id)) {
          const isVendor = s.client_type === 'vendor' || !!s.customer_id;
          if (isVendor) {
            const key = s.tracking_number || `id_${s.id}`;
            mergedMap.set(key, s);
          }
        }
      });
      (vendorOrders || []).forEach((o) => {
        if (o && (o.tracking_number || o.id)) {
          const key = o.tracking_number || `id_${o.id}`;
          if (!mergedMap.has(key)) {
            mergedMap.set(key, o);
          } else {
            const existing = mergedMap.get(key);
            mergedMap.set(key, { ...existing, ...o });
          }
        }
      });

      const list = Array.from(mergedMap.values());
      if (list.length > 0) {
        updateData((prev) => {
          if (!prev) return prev;
          const prevShipments = (prev.shipments || []).filter((s) => s && s.tracking_number && !s.tracking_number.includes('HIST'));
          const map = new Map();
          prevShipments.forEach((s) => {
            if (s) map.set(s.tracking_number || `id_${s.id}`, s);
          });
          list.forEach((s) => {
            const k = s.tracking_number || `id_${s.id}`;
            const ex = map.get(k) || {};
            map.set(k, { ...ex, ...s });
          });
          return {
            ...prev,
            shipments: Array.from(map.values()),
          };
        });
      }
      return list;
    } catch (e) {
      console.warn('Failed to load all vendor orders from D1:', e);
      return [];
    }
  }, [companyId]);

  const addVendorOrder = async (orderPayload) => {
    return addShipment({
      ...orderPayload,
      customer_id: orderPayload.vendor_id || orderPayload.customer_id,
      client_type: 'vendor',
    });
  };

  const updateVendorOrder = async (orderId, updates) => {
    updateShipment(orderId, updates);
    if (companyId) {
      try {
        await d1Api.updateVendorOrder(orderId, updates);
      } catch (e) {
        console.warn('Failed to update vendor order in D1:', e);
      }
    }
  };

  const deleteVendorOrder = async (orderId) => {
    updateData((prev) => ({
      ...prev,
      shipments: (prev.shipments || []).filter((s) => s.id !== Number(orderId)),
    }));
    if (companyId) {
      try {
        await d1Api.deleteVendorOrder(orderId);
      } catch (e) {
        console.warn('Failed to delete vendor order from D1:', e);
      }
    }
  };

  // =========================================================================
  // Trash / Soft-Delete, Restore & Permanent Purge Actions
  // =========================================================================
  const softDeleteBranch = async (branchId, reason = '', force = false) => {
    const res = await d1Api.softDeleteRecord('branches', branchId, { reason, force, companyId });
    if (res.success) {
      updateData((prev) => ({
        ...prev,
        branches: (prev.branches || []).filter((b) => Number(b.id) !== Number(branchId)),
      }));
    }
    return res;
  };

  const softDeleteCourier = async (courierId, reason = '', force = false) => {
    const res = await d1Api.softDeleteRecord('riders', courierId, { reason, force, companyId });
    if (res.success) {
      updateData((prev) => ({
        ...prev,
        couriers: (prev.couriers || []).filter((c) => Number(c.id) !== Number(courierId)),
      }));
    }
    return res;
  };

  const softDeleteCustomer = async (customerId, reason = '', force = false) => {
    const res = await d1Api.softDeleteRecord('vendors', customerId, { reason, force, companyId });
    if (res.success) {
      updateData((prev) => ({
        ...prev,
        customers: (prev.customers || []).filter((c) => Number(c.id) !== Number(customerId)),
      }));
    }
    return res;
  };

  const softDeleteShipment = async (shipmentId, reason = '', force = false) => {
    const res = await d1Api.softDeleteRecord('shipments', shipmentId, { reason, force, companyId });
    if (res.success) {
      updateData((prev) => ({
        ...prev,
        shipments: (prev.shipments || []).filter((s) => Number(s.id) !== Number(shipmentId)),
      }));
    }
    return res;
  };

  const restoreTrashItem = async (entity, backupId) => {
    const res = await d1Api.restoreTrashRecord(entity, backupId, companyId);
    if (res.success) {
      await refreshData();
    }
    return res;
  };

  const permanentDeleteTrashItem = async (entity, backupId) => {
    return await d1Api.permanentDeleteTrashRecord(entity, backupId, companyId);
  };

  const refreshData = useCallback(async () => {
    if (!companyId) return;
    try {
      const [remoteRiders, remoteBranches, remoteShipments] = await Promise.all([
        d1Api.getRiders(companyId).catch(() => []),
        d1Api.getBranches(companyId).catch(() => []),
        d1Api.getShipments(companyId).catch(() => []),
      ]);

      setData((prev) => {
        if (!prev) return prev;
        const updated = { ...prev };
        if (Array.isArray(remoteRiders) && remoteRiders.length > 0) {
          updated.couriers = remoteRiders;
        }
        if (Array.isArray(remoteBranches) && remoteBranches.length > 0) {
          const formattedRemote = remoteBranches.map((b) => {
            const district = b.district || b.address?.district;
            const isLocal = b.branch_type === 'local_branch' || b.tier === 3 || (!b.branch_type && !b.tier);
            if (isLocal && district && b.name && !b.name.includes('(')) {
              return { ...b, name: `${b.name} ( ${district} )` };
            }
            return b;
          });
          updated.branches = formattedRemote;
        }
        if (Array.isArray(remoteShipments)) {
          updated.shipments = remoteShipments;
        }
        saveCompanyState(companyId, updated);
        return updated;
      });
    } catch (e) {
      console.warn('refreshData error:', e);
    }
  }, [companyId]);

  // Background live shipment status sync (every 60s while tab is visible)
  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    const pollLiveShipments = async () => {
      if (!active || (typeof document !== 'undefined' && document.visibilityState !== 'visible')) return;
      try {
        const remoteShipments = await d1Api.getShipments(companyId);
        if (active && Array.isArray(remoteShipments)) {
          setData((prev) => {
            if (!prev) return prev;
            const updated = { ...prev, shipments: remoteShipments };
            saveCompanyState(companyId, updated);
            return updated;
          });
        }
      } catch {}
    };
    const timer = setInterval(pollLiveShipments, 60000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [companyId]);

  const resetCompanyData = () => {
    if (!companyId) return;
    const fresh = seedCompanyState(companyId);
    saveCompanyState(companyId, fresh);
    setData(fresh);
    syncSettingToD1({
      order_types: fresh.orderTypes,
      delivery_service_types: fresh.deliveryServiceTypes,
      product_categories: fresh.productCategories,
      landmarks: fresh.landmarks,
      delivery_charges: fresh.deliveryChargeSettings,
      shipment_statuses: fresh.shipmentStatusSettings,
      custom_statuses: fresh.customShipmentStatuses,
      roles: fresh.roles,
      users: fresh.users,
    });
  };

  const pendingVerificationsCount = (
    (data?.branches || []).filter((b) => b.verification_status === 'pending' || b.verified === false).length +
    (data?.couriers || []).filter((r) => r.verification_status === 'pending' || r.verified === false).length +
    (data?.customers || []).filter((v) => v.verification_status === 'pending' || v.verified === false).length
  );

  const allBranches = data?.branches || [];
  const activeBranches = (data?.branches || []).filter(
    (b) => b && b.status !== 'inactive' && b.status !== 'disabled'
  );

  // If in vendor (customer), rider, or branch portal, only expose active (enabled) branches
  const isCompanyAdmin = session?.type === 'company' || session?.type === 'admin';
  const portalBranches = isCompanyAdmin ? allBranches : activeBranches;

  return (
    <CompanyContext.Provider
      value={{
        company,
        companyData: data,
        shipments: data?.shipments || [],
        customers: data?.customers || [],
        couriers: data?.couriers || [],
        riders: data?.couriers || [],
        allBranches,
        activeBranches,
        branches: portalBranches,
        landmarks: data?.landmarks || [],
        roles: data?.roles || [],
        users: data?.users || [],
        invoices: data?.invoices || [],
        settlements: data?.settlements || [],
        codRequests: data?.codRequests || [],
        loadCodRequests,
        orderTypes: data?.orderTypes || [],
        deliveryServiceTypes: data?.deliveryServiceTypes || [],
        productCategories: data?.productCategories || [],
        exchangeReasons: data?.exchangeReasons || [],
        returnReasons: data?.returnReasons || [],
        deliveryChargeSettings: data?.deliveryChargeSettings || defaultDeliveryChargeSettings(),
        shipmentStatusSettings: data?.shipmentStatusSettings || defaultShipmentStatusSettings(),
        customShipmentStatuses: data?.customShipmentStatuses || [],
        findCustomer,
        findCourier,
        findRider: findCourier,
        findShipment,
        findBranch,
        findLandmark,
        findRole,
        findCompanyUser,
        findOrderType,
        findDeliveryServiceType,
        findProductCategory,
        findCustomStatus,
        findSettlement,
        findCustomerSettlements,
        chargeSettings,
        shipmentStatusSettingFor,
        shipmentStatusLabel,
        addShipment,
        updateShipment,
        updateShipmentStatus,
        assignCourier,
        bulkAssignCouriers,
        forwardToBranch,
        bulkForwardToBranch,
        receiveShipment,
        setCustomStatus,
        generateInvoice,
        payInvoice,
        createCodSettlement,
        settleShipmentsCOD,
        unsettleShipmentsCOD,
        addCustomer,
        updateCustomer,
        addCourier,
        addRider: addCourier,
        updateCourier,
        updateRider: updateCourier,
        toggleCourierActive,
        toggleRiderActive: toggleCourierActive,
        addBranch,
        updateBranch,
        toggleBranchActive,
        bulkUpdateBranchStatus,
        saveDeliveryCharges,
        saveShipmentStatuses,
        resetShipmentStatuses,
        verifyBranch,
        verifyRider,
        verifyVendor,
        pendingVerificationsCount,
        addCustomStatus,
        deleteCustomStatus,
        addRole,
        updateRole,
        deleteRole,
        refreshRoles,
        addUser,
        updateUser,
        deleteUser,
        refreshUsers,
        addOrderType,
        updateOrderType,
        deleteOrderType,
        addDeliveryServiceType,
        updateDeliveryServiceType,
        deleteDeliveryServiceType,
        addProductCategory,
        updateProductCategory,
        deleteProductCategory,
        addExchangeReason,
        updateExchangeReason,
        deleteExchangeReason,
        addReturnReason,
        updateReturnReason,
        deleteReturnReason,
        vendorTypes: data?.vendorTypes || defaultVendorTypes(),
        vendorCategories: data?.vendorCategories || defaultVendorCategories(),
        addVendorType,
        updateVendorType,
        deleteVendorType,
        addVendorCategory,
        updateVendorCategory,
        deleteVendorCategory,
        portalMenus: data?.portalMenus || defaultPortalMenus(),
        togglePortalMenu,
        batchUpdatePortalMenus,
        resetPortalMenus,
        isPortalMenuEnabled,
        refreshPortalMenus,
        addLandmark,
        deleteLandmark,
        addVendorCustomer,
        updateVendorCustomer,
        deleteVendorCustomer,
        loadVendorCustomers,
        loadVendorOrders,
        loadAllVendorOrders,
        addVendorOrder,
        updateVendorOrder,
        deleteVendorOrder,
        softDeleteBranch,
        softDeleteCourier,
        softDeleteCustomer,
        softDeleteShipment,
        restoreTrashItem,
        permanentDeleteTrashItem,
        resetCompanyData,
        refreshData,
        themeColor: d1Theme?.theme_color || company?.theme_color || '#dc2626',
        logoUrl: d1Theme?.logo_url !== undefined ? d1Theme.logo_url : (company?.logo_url || null),
        helplineNumber:
          (d1Theme?.helpline_number && String(d1Theme.helpline_number).trim()) ||
          (company?.helpline_number && String(company.helpline_number).trim()) ||
          (company?.phone && String(company.phone).trim()) ||
          '9847060846',
        helplineLabel: (d1Theme?.helpline_label && String(d1Theme.helpline_label).trim()) || 'Helpline',
        d1Theme,
        updateCompanyTheme,
      }}
    >
      {children}
    </CompanyContext.Provider>
  );
}

export function useCompany() {
  const context = useContext(CompanyContext);
  if (!context) throw new Error('useCompany must be used within CompanyProvider');
  return context;
}
