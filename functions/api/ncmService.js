// =========================================================================
// functions/api/ncmService.js
// Isolated NCM (Nepal Can Move) 3PL Full Integration Service for Cloudflare D1
// Full functional & reporting parity with Upaya Client API v1
// R.T.C. Courier Pvt. Ltd.
// =========================================================================

export const FINAL_NCM_STATUSES = [
  'delivered',
  'returned-to-vendor',
  'rtv-delivered',
  'cancelled',
  'refunded',
  'disposed',
  'lost-damaged',
];

export const NCM_DELIVERY_TYPES = [
  { id: 'Door2Door', title: 'Door To Door (Door2Door)', desc: 'Pickup from sender and deliver to customer doorstep' },
  { id: 'Door2Branch', title: 'Door To Branch (Door2Branch)', desc: 'Pickup from sender and deliver to destination NCM branch' },
  { id: 'Branch2Door', title: 'Branch To Door (Branch2Door)', desc: 'Drop-off at origin branch and deliver to customer doorstep' },
  { id: 'Branch2Branch', title: 'Branch To Branch (Branch2Branch)', desc: 'Drop-off at origin branch for recipient branch pickup' },
];

export const DEFAULT_NCM_BRANCHES = [
  { branch_name: 'TINKUNE', branch_code: 'KTM-TIN', district: 'Kathmandu', municipality: 'Kathmandu Metropolitan', province: 'Bagmati', phone: '01-5970736', areas_covered: 'Tinkune, Koteshwor, Baneshwor, Sinamangal, Airport' },
  { branch_name: 'KALANKI', branch_code: 'KTM-KAL', district: 'Kathmandu', municipality: 'Kathmandu Metropolitan', province: 'Bagmati', phone: '01-5970736', areas_covered: 'Kalanki, Balkhu, Sitapaila, Thankot, Kalimati' },
  { branch_name: 'GONGABU', branch_code: 'KTM-GON', district: 'Kathmandu', municipality: 'Tokha / Kathmandu', province: 'Bagmati', phone: '01-5970736', areas_covered: 'Gongabu, Samakhusi, Maharajgunj, Balaju, Tokha' },
  { branch_name: 'CHABAHIL', branch_code: 'KTM-CHA', district: 'Kathmandu', municipality: 'Kathmandu Metropolitan', province: 'Bagmati', phone: '01-5970736', areas_covered: 'Chabahil, Boudha, Jorpati, Kapan, Gaushala' },
  { branch_name: 'LALITPUR', branch_code: 'LAL-PAT', district: 'Lalitpur', municipality: 'Lalitpur Metropolitan', province: 'Bagmati', phone: '01-5970736', areas_covered: 'Patan, Jawalakhel, Pulchowk, Satdobato, Gwarko, Imadol' },
  { branch_name: 'BHAKTAPUR', branch_code: 'BKT-SUR', district: 'Bhaktapur', municipality: 'Bhaktapur / Madhyapur Thimi', province: 'Bagmati', phone: '01-5970736', areas_covered: 'Suryabinayak, Sallaghari, Thimi, Lokanthali, Gatthaghar' },
  { branch_name: 'BUTWAL', branch_code: 'RUP-BTL', district: 'Rupandehi', municipality: 'Butwal Sub-Metropolitan', province: 'Lumbini', phone: '071-547000', areas_covered: 'Traffic Chowk, Milan Chowk, Golpark, Kalikanagar, Devinagar, Tilottama' },
  { branch_name: 'BHAIRAHAWA', branch_code: 'RUP-BHW', district: 'Rupandehi', municipality: 'Siddharthanagar', province: 'Lumbini', phone: '071-521000', areas_covered: 'Bhairahawa, Belahiya, Lumbini Road, Manigram' },
  { branch_name: 'POKHARA', branch_code: 'KAS-PKR', district: 'Kaski', municipality: 'Pokhara Metropolitan', province: 'Gandaki', phone: '061-530000', areas_covered: 'Lakeside, Mahendrapool, Prithvi Chowk, Chipledhunga, New Road, Birauta' },
  { branch_name: 'NARAYANGARH', branch_code: 'CHT-NGR', district: 'Chitwan', municipality: 'Bharatpur Metropolitan', province: 'Bagmati', phone: '056-570000', areas_covered: 'Narayangarh, Bharatpur, Chaubiskothi, Pulchowk, Gaindakot' },
  { branch_name: 'TANDI', branch_code: 'CHT-TND', district: 'Chitwan', municipality: 'Ratnanagar', province: 'Bagmati', phone: '056-560000', areas_covered: 'Tandi, Sauraha, Parsa, Khairahani' },
  { branch_name: 'BIRATNAGAR', branch_code: 'MOR-BRT', district: 'Morang', municipality: 'Biratnagar Metropolitan', province: 'Koshi', phone: '021-510000', areas_covered: 'Main Road, Traffic Chowk, Bargachhi, Kanchanbari, Rani' },
  { branch_name: 'ITAHARI', branch_code: 'SUN-ITH', district: 'Sunsari', municipality: 'Itahari Sub-Metropolitan', province: 'Koshi', phone: '025-580000', areas_covered: 'Itahari Chowk, Tarahara, Duhabi, Inaruwa' },
  { branch_name: 'DHARAN', branch_code: 'SUN-DHR', district: 'Sunsari', municipality: 'Dharan Sub-Metropolitan', province: 'Koshi', phone: '025-520000', areas_covered: 'Bhanu Chowk, Putali Line, Ghopa Camp, Chatara Line' },
  { branch_name: 'BIRGUNJ', branch_code: 'PAR-BRJ', district: 'Parsa', municipality: 'Birgunj Metropolitan', province: 'Madhesh', phone: '051-520000', areas_covered: 'Adarshanagar, Ghantaghar, Maisthan, Powerhouse, Dry Port' },
  { branch_name: 'HETAUDA', branch_code: 'MAK-HTD', district: 'Makwanpur', municipality: 'Hetauda Sub-Metropolitan', province: 'Bagmati', phone: '057-520000', areas_covered: 'Hetauda Bazar, Buddha Chowk, Chaughada, Industrial Area' },
  { branch_name: 'JANAKPUR', branch_code: 'DHA-JNK', district: 'Dhanusha', municipality: 'Janakpurdham Sub-Metropolitan', province: 'Madhesh', phone: '041-520000', areas_covered: 'Janak Chowk, Ramananda Chowk, Pidari Chowk, Mujelia' },
  { branch_name: 'NEPALGUNJ', branch_code: 'BAN-NPG', district: 'Banke', municipality: 'Nepalgunj Sub-Metropolitan', province: 'Lumbini', phone: '081-520000', areas_covered: 'Dhamboji, Tribhuvan Chowk, Birendra Chowk, Pushpalal Chowk' },
  { branch_name: 'KOHALPUR', branch_code: 'BAN-KHL', district: 'Banke', municipality: 'Kohalpur', province: 'Lumbini', phone: '081-540000', areas_covered: 'Kohalpur Chauraha, Pipari, Chisapani' },
  { branch_name: 'DHANGADHI', branch_code: 'KAI-DHG', district: 'Kailali', municipality: 'Dhangadhi Sub-Metropolitan', province: 'Sudurpashchim', phone: '091-520000', areas_covered: 'Main Road, Chauraha, Campus Road, Hasanpur' },
  { branch_name: 'ATTARIYA', branch_code: 'KAI-ATT', district: 'Kailali', municipality: 'Godawari', province: 'Sudurpashchim', phone: '091-550000', areas_covered: 'Attariya, Godawari, Geta' },
  { branch_name: 'MAHENDRANAGAR', branch_code: 'KAN-MNR', district: 'Kanchanpur', municipality: 'Bhimdatta', province: 'Sudurpashchim', phone: '099-520000', areas_covered: 'Mahendranagar Bazar, Gaddachauki, Jhalari' },
  { branch_name: 'DAMAK', branch_code: 'JHA-DMK', district: 'Jhapa', municipality: 'Damak', province: 'Koshi', phone: '023-580000', areas_covered: 'Damak Chowk, Beldangi, Urlabari' },
  { branch_name: 'BIRTAMOD', branch_code: 'JHA-BTM', district: 'Jhapa', municipality: 'Birtamod', province: 'Koshi', phone: '023-540000', areas_covered: 'Birtamod, Charpane, Sanischare, Arjundhara' },
  { branch_name: 'KAKARBHITTA', branch_code: 'JHA-KKV', district: 'Jhapa', municipality: 'Mechinagar', province: 'Koshi', phone: '023-560000', areas_covered: 'Kakarbhitta, Dhulabari, Chandragadhi, Bhadrapur' },
  { branch_name: 'BANEPA', branch_code: 'KAV-BNP', district: 'Kavrepalanchok', municipality: 'Banepa', province: 'Bagmati', phone: '011-660000', areas_covered: 'Banepa, Dhulikhel, Panauti, Sanga' },
  { branch_name: 'GHORAHI', branch_code: 'DNG-GHR', district: 'Dang', municipality: 'Ghorahi Sub-Metropolitan', province: 'Lumbini', phone: '082-560000', areas_covered: 'Ghorahi Bazar, Narayanpur, Lamahi' },
  { branch_name: 'TULSIPUR', branch_code: 'DNG-TLS', district: 'Dang', municipality: 'Tulsipur Sub-Metropolitan', province: 'Lumbini', phone: '082-520000', areas_covered: 'Tulsipur, Bijauri, Salyan Road' },
  { branch_name: 'SURKHET', branch_code: 'SUR-BIR', district: 'Surkhet', municipality: 'Birendranagar', province: 'Karnali', phone: '083-520000', areas_covered: 'Birendranagar, Mangalgadhi, Bangesimal, Chhinchu' },
  { branch_name: 'TANSEN', branch_code: 'PAL-TNS', district: 'Palpa', municipality: 'Tansen', province: 'Lumbini', phone: '075-520000', areas_covered: 'Tansen, Bartung, Prabhas, Rampur' },
  { branch_name: 'BAGLUNG', branch_code: 'BAG-BGL', district: 'Baglung', municipality: 'Baglung', province: 'Gandaki', phone: '068-520000', areas_covered: 'Baglung Bazar, Kushma, Beni' },
  { branch_name: 'DAMAULI', branch_code: 'TAN-DML', district: 'Tanahun', municipality: 'Byas', province: 'Gandaki', phone: '065-560000', areas_covered: 'Damauli, Dumre, Khairenitar, Shuklagandaki' },
  { branch_name: 'GORKHA', branch_code: 'GOR-GRK', district: 'Gorkha', municipality: 'Gorkha', province: 'Gandaki', phone: '064-420000', areas_covered: 'Gorkha Bazar, Abu Khaireni, Palungtar' },
  { branch_name: 'SYANGJA', branch_code: 'SYA-PUT', district: 'Syangja', municipality: 'Putalibazar', province: 'Gandaki', phone: '063-420000', areas_covered: 'Putalibazar, Waling, Galyang' },
  { branch_name: 'KAWASOTI', branch_code: 'NWP-KWS', district: 'Nawalpur', municipality: 'Kawasoti', province: 'Gandaki', phone: '078-540000', areas_covered: 'Kawasoti, Danda, Chormara, Bardaghat' },
  { branch_name: 'PARASI', branch_code: 'NWP-PRS', district: 'Parasi', municipality: 'Ramgram', province: 'Lumbini', phone: '078-520000', areas_covered: 'Parasi, Sunwal, Bhumahi, Bardaghat' },
  { branch_name: 'TAULIHAWA', branch_code: 'KAP-TLH', district: 'Kapilvastu', municipality: 'Kapilvastu', province: 'Lumbini', phone: '076-560000', areas_covered: 'Taulihawa, Jitpur, Chandrauta, Krishnanagar' },
  { branch_name: 'LAHAN', branch_code: 'SIR-LHN', district: 'Siraha', municipality: 'Lahan', province: 'Madhesh', phone: '033-560000', areas_covered: 'Lahan, Mirchaiya, Golbazar, Siraha' },
  { branch_name: 'RAJBIRAJ', branch_code: 'SAP-RBR', district: 'Saptari', municipality: 'Rajbiraj', province: 'Madhesh', phone: '031-520000', areas_covered: 'Rajbiraj, Rupani, Kanchanpur' },
  { branch_name: 'GAIGHAT', branch_code: 'UDA-GGT', district: 'Udayapur', municipality: 'Triyuga', province: 'Koshi', phone: '035-420000', areas_covered: 'Gaighat, Katari, Beltar' },
  { branch_name: 'BARDIBAS', branch_code: 'MAH-BDB', district: 'Mahottari', municipality: 'Bardibas', province: 'Madhesh', phone: '044-550000', areas_covered: 'Bardibas, Gaushala, Jaleshwor, Lalbandi' },
  { branch_name: 'SIMARA', branch_code: 'BAR-SMR', district: 'Bara', municipality: 'Jitpur Simara', province: 'Madhesh', phone: '053-520000', areas_covered: 'Simara, Jitpur, Kalaiya, Nijgadh' },
  { branch_name: 'CHANDRANIGAHAPUR', branch_code: 'RAU-CDP', district: 'Rautahat', municipality: 'Chandrapur', province: 'Madhesh', phone: '055-540000', areas_covered: 'Chandranigahapur, Garuda, Gaur' },
  { branch_name: 'ILAM', branch_code: 'ILA-ILM', district: 'Ilam', municipality: 'Ilam', province: 'Koshi', phone: '027-520000', areas_covered: 'Ilam Bazar, Fikkal, Phidim' },
  { branch_name: 'DHANKUTA', branch_code: 'DHK-DHK', district: 'Dhankuta', municipality: 'Dhankuta', province: 'Koshi', phone: '026-520000', areas_covered: 'Dhankuta, Hile, Bhedetar' },
  { branch_name: 'TIKAPUR', branch_code: 'KAI-TKP', district: 'Kailali', municipality: 'Tikapur', province: 'Sudurpashchim', phone: '091-560000', areas_covered: 'Tikapur, Lamki, Chisapani' },
  { branch_name: 'TRISHULI', branch_code: 'NUW-TRS', district: 'Nuwakot', municipality: 'Bidur', province: 'Bagmati', phone: '010-560000', areas_covered: 'Bidur, Trishuli, Battar' },
  { branch_name: 'DHADING BESI', branch_code: 'DHA-DBS', district: 'Dhading', municipality: 'Nilkantha', province: 'Bagmati', phone: '010-520000', areas_covered: 'Dhading Besi, Malekhu, Gajuri' },
  { branch_name: 'CHARIKOT', branch_code: 'DOL-CHK', district: 'Dolakha', municipality: 'Bhimeshwor', province: 'Bagmati', phone: '049-420000', areas_covered: 'Charikot, Jiri, Khadichaur' },
  { branch_name: 'SINDHULI', branch_code: 'SIN-SDM', district: 'Sindhuli', municipality: 'Kamalamai', province: 'Bagmati', phone: '047-520000', areas_covered: 'Sindhulimadi, Khurkot, Bhiman' },
  { branch_name: 'TAMGHAS', branch_code: 'GUL-TMG', district: 'Gulmi', municipality: 'Resunga', province: 'Lumbini', phone: '079-520000', areas_covered: 'Tamghas, Ridi, Wami' },
  { branch_name: 'SANDHIKHARKA', branch_code: 'ARG-SDK', district: 'Arghakhanchi', municipality: 'Sandhikharka', province: 'Lumbini', phone: '077-420000', areas_covered: 'Sandhikharka, Chutrabesi' },
  { branch_name: 'DADELDHURA', branch_code: 'DAD-DDL', district: 'Dadeldhura', municipality: 'Amargadhi', province: 'Sudurpashchim', phone: '096-420000', areas_covered: 'Dadeldhura, Dipayal, Baitadi' },
];

// ───────────────────────────────────────────────────────────────────────────
// Utilities
// ───────────────────────────────────────────────────────────────────────────

function maskTokenValue(tok) {
  if (!tok) return '';
  const s = String(tok).trim();
  if (s.length <= 8) return '********';
  return s.substring(0, 4) + '•'.repeat(Math.max(4, s.length - 8)) + s.substring(s.length - 4);
}

export function normalizeNcmStatus(rawStatus) {
  if (!rawStatus) return 'pickup-order-created';
  const clean = String(rawStatus).trim().toLowerCase();
  if (clean.includes('rtv') && clean.includes('deliver')) return 'rtv-delivered';
  if (clean.includes('return') && clean.includes('vendor')) return 'returned-to-vendor';
  if (clean === 'order_marked_rtv' || clean.includes('marked rtv')) return 'marked-for-rtv';
  if (clean === 'send_to_vendor' || clean.includes('send to vendor')) return 'send-to-vendor';
  if (clean === 'returned_to_warehouse' || clean.includes('returned to warehouse')) return 'returned-to-warehouse';
  if (clean === 'delivery_completed' || clean === 'delivered') return 'delivered';
  if (clean === 'sent_for_delivery' || clean.includes('sent for delivery') || clean.includes('out for delivery')) return 'sent-for-delivery';
  if (clean === 'order_arrived' || clean.includes('arrived')) return 'arrived-at-destination';
  if (clean === 'order_dispatched' || clean.includes('dispatched') || clean.includes('transit')) return 'dispatched';
  if (clean === 'pickup_completed' || clean === 'dropoff_collected' || clean.includes('pickup complete') || clean.includes('picked up')) return 'pickup-completed';
  if (clean === 'refund_initiated' || clean.includes('refund')) return 'refunded';
  if (clean === 'exchange_initiated' || clean.includes('exchange')) return 'exchange-initiated';
  if (clean.includes('cancel')) return 'cancelled';
  if (clean.includes('hold')) return 'on-hold';
  if (clean.includes('pickup') || clean.includes('created') || clean.includes('pending')) return 'pickup-order-created';
  return clean.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'pickup-order-created';
}

export function mapNcmStatusToInternal(ncmStatus) {
  const s = normalizeNcmStatus(ncmStatus);
  if (s === 'delivered') return 'delivered';
  if (s === 'sent-for-delivery') return 'out_for_delivery';
  if (s === 'dispatched') return 'in_transit';
  if (s === 'arrived-at-destination' || s === 'returned-to-warehouse') return 'received_at_branch';
  if (s === 'pickup-completed') return 'picked_up';
  if (s === 'returned-to-vendor' || s === 'rtv-delivered' || s === 'marked-for-rtv' || s === 'send-to-vendor') return 'returned';
  if (s === 'cancelled' || s === 'refunded') return 'cancelled';
  return null;
}

/**
 * Pure parser for all official NCM Webhook Integration Documentation v1.4 payloads.
 * Handles Delivery Journey (7 events), Return Journey RTV (3 events),
 * Refunds & Exchanges (2 events), Comment Events (comment_added & exchange_initiated),
 * Test Webhooks, and unknown future events gracefully.
 */
export function parseNcmWebhookPayload(endpointType = 'DELIVERY', payload = {}) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const ep = String(endpointType || 'DELIVERY').toUpperCase();
  const event = String(p.event || (ep === 'COMMENT' ? 'comment_added' : 'order.status.changed')).trim();
  const statusLabel = String(p.status || '').trim();
  const timestamp = String(p.timestamp || new Date().toISOString()).trim();

  // Order IDs extraction (supports both order_id and order_ids per v1.4 spec)
  let orderIds = [];
  if (Array.isArray(p.order_ids) && p.order_ids.length > 0) {
    orderIds = p.order_ids.map((x) => String(x).trim()).filter(Boolean);
  } else if (p.order_id !== undefined && p.order_id !== null && String(p.order_id).trim() !== '') {
    orderIds = [String(p.order_id).trim()];
  }

  // Test webhook detection (v1.4 Page 8-9)
  const isTest =
    Boolean(p.test) ||
    event === 'order.status.changed' ||
    orderIds.some((id) => /^TEST/i.test(id));

  // Parse decimal string or null safely (e.g. "1500.00", "-1500.00", "127.50", null)
  const parseMoney = (val) => {
    if (val === null || val === undefined || val === '') return null;
    const n = Number(val);
    return Number.isFinite(n) ? n : null;
  };

  // Per-order charges for rtv_delivery (v1.4 Page 5: orders: [{ order_id, delivery_charge }])
  const rtvOrders = Array.isArray(p.orders)
    ? p.orders
        .filter((o) => o && o.order_id !== undefined && o.order_id !== null)
        .map((o) => ({
          order_id: String(o.order_id).trim(),
          delivery_charge: parseMoney(o.delivery_charge),
        }))
    : [];

  // Refund & Exchange child orders (v1.4 Page 5-6)
  const customerOrder = p.customer_order && p.customer_order.order_id
    ? {
        order_id: String(p.customer_order.order_id).trim(),
        cod_charge: parseMoney(p.customer_order.cod_charge),
        delivery_charge: parseMoney(p.customer_order.delivery_charge),
      }
    : null;

  const secondaryRaw = p.refund_order || p.exchange_order || null;
  const secondaryOrder = secondaryRaw && secondaryRaw.order_id
    ? {
        relation_type: p.refund_order ? 'REFUND_ORDER' : 'EXCHANGE_ORDER',
        order_id: String(secondaryRaw.order_id).trim(),
        cod_charge: parseMoney(secondaryRaw.cod_charge),
        delivery_charge: parseMoney(secondaryRaw.delivery_charge),
      }
    : null;

  // Comment fields (v1.4 Page 6-7: comment_type is Action|Info, status is None|Pending|Completed for comment_added)
  const rawCommentType = String(p.comment_type || p.type || 'Info').trim();
  const commentType = rawCommentType.toLowerCase() === 'action' ? 'Action' : 'Info';
  const commentFollowup =
    event === 'comment_added' && ['None', 'Pending', 'Completed'].includes(statusLabel)
      ? statusLabel
      : p.followup_status && ['None', 'Pending', 'Completed'].includes(String(p.followup_status))
      ? String(p.followup_status)
      : 'None';

  const commentText = String(p.comment || p.comment_text || '').trim();
  const commentId = p.comment_id !== undefined && p.comment_id !== null ? String(p.comment_id).trim() : '';
  const display = String(p.display || 'External').trim();
  const returnReason = p.returnReason !== undefined && p.returnReason !== null && String(p.returnReason).trim() !== ''
    ? String(p.returnReason).trim()
    : null;

  // Idempotency key deterministic per endpoint, event, order(s), comment_id & timestamp
  const idempotencyKey =
    ep === 'COMMENT'
      ? `COMMENT_${event}_${orderIds.join(',')}_${commentId || commentText.slice(0, 32)}_${timestamp}`
      : `DELIVERY_${event}_${orderIds.join(',')}_${timestamp}`;

  const KNOWN_DELIVERY_EVENTS = new Set([
    'pickup_completed',
    'dropoff_collected',
    'order_dispatched',
    'order_arrived',
    'sent_for_delivery',
    'returned_to_warehouse',
    'delivery_completed',
    'order_marked_rtv',
    'send_to_vendor',
    'rtv_delivery',
    'refund_initiated',
    'exchange_initiated',
  ]);
  const KNOWN_COMMENT_EVENTS = new Set(['comment_added', 'exchange_initiated']);
  const isKnownEvent = ep === 'COMMENT' ? KNOWN_COMMENT_EVENTS.has(event) : KNOWN_DELIVERY_EVENTS.has(event);

  return {
    endpointType: ep,
    event,
    statusLabel,
    normalizedStatus: normalizeNcmStatus(event || statusLabel),
    timestamp,
    orderIds,
    isTest,
    isKnownEvent,
    codCharge: parseMoney(p.cod_charge),
    deliveryCharge: parseMoney(p.delivery_charge),
    returnReason,
    rtvOrders,
    customerOrder,
    secondaryOrder,
    commentId,
    commentText,
    commentType,
    commentFollowup,
    display,
    idempotencyKey,
  };
}

export function isNcmFinalStatus(ncmStatus) {
  return FINAL_NCM_STATUSES.includes(normalizeNcmStatus(ncmStatus));
}

function sanitizeNcmPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.startsWith('977') && digits.length >= 13) return digits.slice(3, 13);
  if (digits.length > 10) return digits.slice(-10);
  return digits;
}

/**
 * Safely converts any NCM API error response shape (string, array, or nested object
 * such as {"Message": {}, "Error": {"branch": "Invalid/Empty Branch"}}) into a clean,
 * human-readable message — never returning "[object Object]".
 */
export function formatNcmApiError(parsed, status = 0) {
  const flatten = (val) => {
    if (val === null || val === undefined) return '';
    if (typeof val === 'string') return val.trim();
    if (typeof val === 'number' || typeof val === 'boolean') return String(val);
    if (Array.isArray(val)) {
      return val.map(flatten).filter(Boolean).join('; ');
    }
    if (typeof val === 'object') {
      const entries = Object.entries(val)
        .map(([k, v]) => {
          const text = flatten(v);
          return text ? `${k}: ${text}` : '';
        })
        .filter(Boolean);
      return entries.join('; ');
    }
    return '';
  };

  if (!parsed) return status ? `NCM API HTTP ${status}` : 'Unknown NCM API error';
  if (typeof parsed === 'string') return parsed.trim() || (status ? `NCM API HTTP ${status}` : 'Unknown NCM API error');

  const candidates = [
    parsed.Error,
    parsed.error,
    parsed.errors,
    parsed.detail,
    parsed.message,
    parsed.Message,
    parsed.non_field_errors,
    parsed.raw,
  ];
  for (const c of candidates) {
    const msg = flatten(c);
    if (msg) return msg;
  }

  const whole = flatten(parsed);
  if (whole) return whole;
  return status ? `NCM API HTTP ${status}` : 'Unknown NCM API error';
}

/**
 * Builds the exact JSON payload required by NCM POST /api/v1/order/create.
 * Note: NCM expects `fbranch` (origin) and `branch` (destination) — NOT `tbranch`.
 */
export function buildNcmCreateOrderPayload(item = {}, { isPrepaid = false, defaultFromBranch = 'BUTWAL', defaultDeliveryType = 'Door2Door' } = {}) {
  const internalId = String(item.internal_shipment_id || item.shipment_id || '').trim();
  const refId = String(item.order_reference_id || item.vref_id || item.tracking_number || `RTC-${internalId}`).trim();
  const orderType = ['delivery_order', 'return_order', 'exchange_order'].includes(item.order_type)
    ? item.order_type
    : 'delivery_order';
  const fromBranch = String(item.from_branch || item.fbranch || defaultFromBranch || 'BUTWAL').trim().toUpperCase();
  const toBranch = String(item.to_branch || item.branch || item.tbranch || '').trim().toUpperCase();
  const deliveryType = String(item.delivery_type || defaultDeliveryType || 'Door2Door').trim();
  const codAmount =
    isPrepaid || orderType === 'return_order'
      ? 0
      : Math.max(0, Number(item.cod_amount ?? item.cod_charge ?? 0));
  const weight = Math.max(0.1, Number(item.weight || 1));

  return {
    name: String(item.receiver_name || item.name || 'Customer').trim(),
    phone: sanitizeNcmPhone(item.receiver_phone || item.phone),
    phone2: sanitizeNcmPhone(item.receiver_phone2 || item.phone2 || ''),
    cod_charge: String(codAmount),
    address: String(item.delivery_address || item.address || toBranch).trim(),
    fbranch: fromBranch,
    branch: toBranch,
    package: String(item.package_description || item.package || 'Parcel').trim(),
    vref_id: refId,
    instruction: String(item.instruction || item.client_note || '').trim(),
    delivery_type: deliveryType,
    weight: String(weight),
  };
}

// ───────────────────────────────────────────────────────────────────────────
// 1. Idempotent D1 Schema Bootstrap
// ───────────────────────────────────────────────────────────────────────────

let _ncmTablesEnsured = false;

export async function ensureNcmTables(db) {
  if (_ncmTablesEnsured) return;

  // Base settings table (compatible with migration 0005)
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS integration_ncm_settings (
      id INTEGER PRIMARY KEY DEFAULT 1,
      company_id INTEGER NOT NULL DEFAULT 1 UNIQUE,
      is_enabled INTEGER NOT NULL DEFAULT 0,
      webhook_secret_token TEXT,
      auto_sync_order_status INTEGER NOT NULL DEFAULT 1,
      auto_sync_cod_charges INTEGER NOT NULL DEFAULT 1,
      ncm_api_token TEXT,
      delivery_webhook_url TEXT,
      comment_webhook_url TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `).run().catch(() => {});

  // Add additive v2 columns safely if missing
  const { results: cols = [] } = await db.prepare('PRAGMA table_info(integration_ncm_settings)').all().catch(() => ({ results: [] }));
  const colSet = new Set(cols.map((c) => c.name));
  const additiveCols = [
    ['environment', "TEXT NOT NULL DEFAULT 'PRODUCTION'"],
    ['staging_base_url', "TEXT NOT NULL DEFAULT 'https://demo.nepalcanmove.com/api'"],
    ['production_base_url', "TEXT NOT NULL DEFAULT 'https://portal.nepalcanmove.com/api'"],
    ['staging_api_token', "TEXT DEFAULT ''"],
    ['production_api_token', "TEXT DEFAULT ''"],
    ['default_delivery_type', "TEXT NOT NULL DEFAULT 'Door2Door'"],
    ['default_from_branch', "TEXT DEFAULT 'BUTWAL'"],
    ['is_prepaid_account', 'INTEGER NOT NULL DEFAULT 0'],
    ['last_reference_sync_at', 'TEXT'],
  ];
  for (const [name, def] of additiveCols) {
    if (!colSet.has(name)) {
      await db.prepare(`ALTER TABLE integration_ncm_settings ADD COLUMN ${name} ${def}`).run().catch(() => {});
    }
  }

  // Ensure default row exists
  await db.prepare(`
    INSERT OR IGNORE INTO integration_ncm_settings (
      id, company_id, is_enabled, webhook_secret_token, auto_sync_order_status,
      auto_sync_cod_charges, ncm_api_token, environment, staging_base_url,
      production_base_url, default_delivery_type, default_from_branch, is_prepaid_account, updated_at
    ) VALUES (
      1, 1, 1, 'rtc_ncm_sec_8f912e7a3b4c', 1, 1, '', 'PRODUCTION',
      'https://demo.nepalcanmove.com/api', 'https://portal.nepalcanmove.com/api',
      'Door2Door', 'BUTWAL', 0, datetime('now')
    )
  `).run().catch(() => {});

  // Sync legacy ncm_api_token -> production_api_token if empty
  await db.prepare(`
    UPDATE integration_ncm_settings
    SET production_api_token = ncm_api_token
    WHERE (production_api_token IS NULL OR production_api_token = '')
      AND ncm_api_token IS NOT NULL AND ncm_api_token != ''
  `).run().catch(() => {});

  // Cached branches
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS ncm_cached_branches (
      branch_name TEXT PRIMARY KEY,
      branch_code TEXT,
      district TEXT,
      municipality TEXT,
      province TEXT,
      phone TEXT,
      areas_covered TEXT,
      is_pickup_branch INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `).run().catch(() => {});

  // Seed default NCM branches if table is empty
  const cntRow = await db.prepare('SELECT COUNT(*) as cnt FROM ncm_cached_branches').first().catch(() => ({ cnt: 0 }));
  if (!cntRow || Number(cntRow.cnt || 0) === 0) {
    for (const b of DEFAULT_NCM_BRANCHES) {
      await db.prepare(`
        INSERT OR IGNORE INTO ncm_cached_branches (
          branch_name, branch_code, district, municipality, province, phone, areas_covered, is_pickup_branch, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, datetime('now'))
      `).bind(
        b.branch_name,
        b.branch_code,
        b.district,
        b.municipality,
        b.province,
        b.phone,
        b.areas_covered
      ).run().catch(() => {});
    }
  }

  // Multi-branch sender accounts
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS ncm_sender_accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      environment TEXT NOT NULL DEFAULT 'PRODUCTION' CHECK (environment IN ('STAGING', 'PRODUCTION')),
      branch_name TEXT NOT NULL,
      account_label TEXT,
      api_token TEXT NOT NULL,
      verified_branch_name TEXT,
      is_prepaid_account INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      last_verified_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(environment, branch_name)
    )
  `).run().catch(() => {});

  // Shipment links
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS ncm_shipment_links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      internal_shipment_id TEXT UNIQUE NOT NULL,
      order_reference_id TEXT UNIQUE NOT NULL,
      ncm_order_id TEXT UNIQUE,
      order_type TEXT NOT NULL DEFAULT 'delivery_order' CHECK (order_type IN ('delivery_order', 'return_order', 'exchange_order')),
      from_branch TEXT NOT NULL DEFAULT 'BUTWAL',
      to_branch TEXT NOT NULL,
      delivery_type TEXT NOT NULL DEFAULT 'Door2Door',
      sender_account_id INTEGER,
      sender_branch_name TEXT,
      cod_amount REAL NOT NULL DEFAULT 0,
      estimated_delivery_charge REAL NOT NULL DEFAULT 0,
      final_delivery_charge REAL NOT NULL DEFAULT 0,
      current_status TEXT NOT NULL DEFAULT 'pickup-order-created',
      cod_settlement_status TEXT,
      is_final_status INTEGER NOT NULL DEFAULT 0,
      return_reason TEXT,
      raw_details_json TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_synced_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `).run().catch(() => {});

  // API & Webhook logs
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS ncm_api_and_webhook_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL CHECK (type IN ('OUTBOUND_API', 'INBOUND_WEBHOOK')),
      endpoint TEXT NOT NULL,
      ncm_order_id TEXT,
      http_status INTEGER NOT NULL,
      payload_json TEXT,
      error_detail TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `).run().catch(() => {});

  // COD requests
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS ncm_cod_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_code TEXT UNIQUE NOT NULL,
      ncm_order_ids_json TEXT NOT NULL DEFAULT '[]',
      order_count INTEGER NOT NULL DEFAULT 0,
      total_cod_amount REAL NOT NULL DEFAULT 0,
      total_service_charge REAL NOT NULL DEFAULT 0,
      net_receivable_amount REAL NOT NULL DEFAULT 0,
      sender_account_id INTEGER,
      sender_branch_name TEXT,
      payment_method TEXT DEFAULT 'Bank Transfer',
      bank_name TEXT,
      bank_branch TEXT,
      account_holder_name TEXT,
      account_number TEXT,
      ncm_ticket_ref TEXT,
      notify_via_comments INTEGER NOT NULL DEFAULT 0,
      comment_sync_summary TEXT,
      status TEXT NOT NULL DEFAULT 'requested',
      bank_reference_no TEXT,
      received_amount REAL,
      variance_amount REAL DEFAULT 0,
      settlement_remarks TEXT,
      settled_by TEXT,
      order_snapshot_json TEXT,
      notes TEXT,
      requested_by TEXT,
      settled_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `).run().catch(() => {});

  // COD bank profiles
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS ncm_cod_bank_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      label TEXT NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'Bank Transfer',
      bank_name TEXT,
      bank_branch TEXT,
      account_holder_name TEXT NOT NULL,
      account_number TEXT NOT NULL,
      sender_branch_name TEXT,
      is_default INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `).run().catch(() => {});

  // COD audit events
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS ncm_cod_request_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id INTEGER NOT NULL,
      request_code TEXT NOT NULL,
      event_type TEXT NOT NULL,
      description TEXT NOT NULL,
      meta_json TEXT,
      actor TEXT DEFAULT 'Admin',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `).run().catch(() => {});

  // Legacy tables safeguard
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS ncm_webhook_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER NOT NULL DEFAULT 1,
      endpoint_type TEXT NOT NULL,
      event TEXT NOT NULL,
      order_ids_json TEXT,
      payload_json TEXT NOT NULL,
      is_test INTEGER NOT NULL DEFAULT 0,
      processing_status TEXT NOT NULL DEFAULT 'PROCESSED',
      error_message TEXT,
      idempotency_key TEXT,
      received_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `).run().catch(() => {});

  await db.prepare(`
    CREATE TABLE IF NOT EXISTS shipment_external_links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER NOT NULL DEFAULT 1,
      internal_shipment_id INTEGER,
      partner_name TEXT NOT NULL DEFAULT 'NCM',
      external_order_id TEXT NOT NULL,
      ncm_status TEXT,
      ncm_cod_charge REAL,
      ncm_delivery_charge REAL,
      return_reason TEXT,
      parent_external_order_id TEXT,
      order_relation_type TEXT DEFAULT 'PRIMARY',
      raw_details_json TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_synced_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `).run().catch(() => {});

  await db.prepare(`
    CREATE TABLE IF NOT EXISTS shipment_external_comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER NOT NULL DEFAULT 1,
      partner_name TEXT NOT NULL DEFAULT 'NCM',
      external_order_id TEXT NOT NULL,
      internal_shipment_id INTEGER,
      comment_id TEXT,
      comment_text TEXT NOT NULL,
      comment_type TEXT NOT NULL DEFAULT 'Info',
      followup_status TEXT NOT NULL DEFAULT 'None',
      display TEXT DEFAULT 'External',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `).run().catch(() => {});

  _ncmTablesEnsured = true;
}

// ───────────────────────────────────────────────────────────────────────────
// 2. Unified API & Webhook Audit Logger
// ───────────────────────────────────────────────────────────────────────────

export async function recordNcmApiLog(db, {
  type = 'OUTBOUND_API',
  endpoint = '',
  ncmOrderId = null,
  httpStatus = 200,
  payload = null,
  errorDetail = null,
}) {
  try {
    await ensureNcmTables(db);
    const serialized =
      payload === null || payload === undefined
        ? null
        : typeof payload === 'string'
        ? payload.slice(0, 16000)
        : JSON.stringify(payload).slice(0, 16000);
    await db.prepare(`
      INSERT INTO ncm_api_and_webhook_logs (type, endpoint, ncm_order_id, http_status, payload_json, error_detail, created_at)
      VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
    `).bind(
      type === 'INBOUND_WEBHOOK' ? 'INBOUND_WEBHOOK' : 'OUTBOUND_API',
      String(endpoint || ''),
      ncmOrderId ? String(ncmOrderId) : null,
      Number(httpStatus || 0),
      serialized,
      errorDetail ? String(errorDetail).slice(0, 1000) : null
    ).run();
  } catch (e) {
    console.warn('recordNcmApiLog failed:', e.message);
  }
}

export async function getNcmLogs(db, { type = '', status = '', ncm_order_id = '', limit = 50, offset = 0 } = {}) {
  await ensureNcmTables(db);
  const lim = Math.min(200, Math.max(1, Number(limit || 50)));
  const off = Math.max(0, Number(offset || 0));

  let q = 'SELECT * FROM ncm_api_and_webhook_logs WHERE 1=1';
  const params = [];
  if (type) {
    q += ' AND type = ?';
    params.push(type);
  }
  if (status) {
    q += ' AND http_status = ?';
    params.push(Number(status));
  }
  if (ncm_order_id) {
    q += ' AND (ncm_order_id LIKE ? OR endpoint LIKE ? OR payload_json LIKE ?)';
    const term = `%${ncm_order_id}%`;
    params.push(term, term, term);
  }
  q += ' ORDER BY id DESC LIMIT ? OFFSET ?';
  params.push(lim, off);

  const { results: apiLogs = [] } = await db.prepare(q).bind(...params).all().catch(() => ({ results: [] }));

  // Also include legacy ncm_webhook_logs if not filtering strictly to OUTBOUND_API
  let legacyMerged = [];
  if (!type || type === 'INBOUND_WEBHOOK') {
    let lq = 'SELECT * FROM ncm_webhook_logs WHERE 1=1';
    const lp = [];
    if (ncm_order_id) {
      lq += ' AND (order_ids_json LIKE ? OR payload_json LIKE ? OR event LIKE ?)';
      const term = `%${ncm_order_id}%`;
      lp.push(term, term, term);
    }
    lq += ' ORDER BY id DESC LIMIT ?';
    lp.push(lim);
    const { results: wLogs = [] } = await db.prepare(lq).bind(...lp).all().catch(() => ({ results: [] }));
    legacyMerged = wLogs.map((w) => {
      let parsedIds = [];
      try { parsedIds = JSON.parse(w.order_ids_json || '[]'); } catch {}
      const httpCode = w.processing_status === 'FAILED' ? 500 : 200;
      return {
        id: `wh_${w.id}`,
        type: 'INBOUND_WEBHOOK',
        endpoint: `/api/webhooks/ncm/${String(w.endpoint_type || 'delivery').toLowerCase()} (${w.event || 'event'})`,
        ncm_order_id: parsedIds[0] ? String(parsedIds[0]) : null,
        http_status: httpCode,
        payload_json: w.payload_json,
        error_detail: w.error_message || (w.is_test ? 'Test Webhook Ping' : w.processing_status),
        created_at: w.received_at,
        _source: 'legacy_webhook',
      };
    });
    if (status) {
      legacyMerged = legacyMerged.filter((x) => Number(x.http_status) === Number(status));
    }
  }

  const combined = [...apiLogs, ...legacyMerged]
    .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
    .slice(0, lim);

  return combined;
}

// ───────────────────────────────────────────────────────────────────────────
// 3. Settings & Environment Config
// ───────────────────────────────────────────────────────────────────────────

export async function getNcmSettings(db, includeSecrets = false, companyId = 1) {
  await ensureNcmTables(db);
  const row = await db
    .prepare('SELECT * FROM integration_ncm_settings WHERE company_id = ? LIMIT 1')
    .bind(Number(companyId || 1))
    .first()
    .catch(() => null);

  const countRow = await db.prepare('SELECT COUNT(*) as cnt FROM ncm_cached_branches').first().catch(() => ({ cnt: 0 }));

  const prodToken = (row?.production_api_token || row?.ncm_api_token || '').trim();
  const stagToken = (row?.staging_api_token || '').trim();

  return {
    id: row?.id || 1,
    company_id: row?.company_id || 1,
    is_enabled: Boolean(row?.is_enabled),
    environment: row?.environment === 'STAGING' ? 'STAGING' : 'PRODUCTION',
    staging_base_url: row?.staging_base_url || 'https://demo.nepalcanmove.com/api',
    production_base_url: row?.production_base_url || 'https://portal.nepalcanmove.com/api',
    staging_api_token: includeSecrets ? stagToken : maskTokenValue(stagToken),
    production_api_token: includeSecrets ? prodToken : maskTokenValue(prodToken),
    has_staging_token: stagToken.length > 0,
    has_production_token: prodToken.length > 0,
    default_delivery_type: row?.default_delivery_type || 'Door2Door',
    default_from_branch: row?.default_from_branch || 'BUTWAL',
    is_prepaid_account: Boolean(row?.is_prepaid_account),
    auto_sync_order_status: row?.auto_sync_order_status !== 0,
    auto_sync_cod_charges: row?.auto_sync_cod_charges !== 0,
    webhook_secret_token: row?.webhook_secret_token || 'rtc_ncm_sec_8f912e7a3b4c',
    last_reference_sync_at: row?.last_reference_sync_at || null,
    cached_branches_count: Number(countRow?.cnt || 0),
    updated_at: row?.updated_at || null,
  };
}

export async function updateNcmSettings(db, body = {}, companyId = 1) {
  await ensureNcmTables(db);
  const current = await getNcmSettings(db, true, companyId);

  const isEnabled = body.is_enabled !== undefined ? (body.is_enabled ? 1 : 0) : (current.is_enabled ? 1 : 0);
  const environment = body.environment === 'STAGING' ? 'STAGING' : (body.environment === 'PRODUCTION' ? 'PRODUCTION' : current.environment);
  const stagingBaseUrl = String(body.staging_base_url || current.staging_base_url || 'https://demo.nepalcanmove.com/api').trim();
  const productionBaseUrl = String(body.production_base_url || current.production_base_url || 'https://portal.nepalcanmove.com/api').trim();
  const defaultDeliveryType = String(body.default_delivery_type || current.default_delivery_type || 'Door2Door').trim();
  const defaultFromBranch = String(body.default_from_branch || current.default_from_branch || 'BUTWAL').trim().toUpperCase();
  const isPrepaid = body.is_prepaid_account !== undefined ? (body.is_prepaid_account ? 1 : 0) : (current.is_prepaid_account ? 1 : 0);
  const autoSyncStatus = body.auto_sync_order_status !== undefined ? (body.auto_sync_order_status ? 1 : 0) : (current.auto_sync_order_status ? 1 : 0);
  const autoSyncCod = body.auto_sync_cod_charges !== undefined ? (body.auto_sync_cod_charges ? 1 : 0) : (current.auto_sync_cod_charges ? 1 : 0);
  const webhookToken = body.webhook_secret_token !== undefined && String(body.webhook_secret_token).trim()
    ? String(body.webhook_secret_token).trim()
    : current.webhook_secret_token;

  let stagingToken = current.staging_api_token || '';
  if (body.staging_api_token !== undefined && !String(body.staging_api_token).includes('•')) {
    stagingToken = String(body.staging_api_token).trim();
  }

  let productionToken = current.production_api_token || '';
  const rawProd = body.production_api_token !== undefined ? body.production_api_token : body.ncm_api_token;
  if (rawProd !== undefined && !String(rawProd).includes('•')) {
    productionToken = String(rawProd).trim();
  }

  await db.prepare(`
    UPDATE integration_ncm_settings SET
      is_enabled = ?,
      environment = ?,
      staging_base_url = ?,
      production_base_url = ?,
      staging_api_token = ?,
      production_api_token = ?,
      ncm_api_token = ?,
      default_delivery_type = ?,
      default_from_branch = ?,
      is_prepaid_account = ?,
      auto_sync_order_status = ?,
      auto_sync_cod_charges = ?,
      webhook_secret_token = ?,
      updated_at = datetime('now')
    WHERE company_id = ?
  `).bind(
    isEnabled,
    environment,
    stagingBaseUrl,
    productionBaseUrl,
    stagingToken,
    productionToken,
    productionToken,
    defaultDeliveryType,
    defaultFromBranch,
    isPrepaid,
    autoSyncStatus,
    autoSyncCod,
    webhookToken,
    Number(companyId || 1)
  ).run();

  return getNcmSettings(db, false, companyId);
}

export async function regenerateNcmWebhookToken(db, companyId = 1) {
  await ensureNcmTables(db);
  const newToken = 'rtc_ncm_sec_' + Math.random().toString(36).substring(2, 10) + Date.now().toString(36);
  await db.prepare(`
    UPDATE integration_ncm_settings
    SET webhook_secret_token = ?, updated_at = datetime('now')
    WHERE company_id = ?
  `).bind(newToken, Number(companyId || 1)).run();
  return newToken;
}

export async function getActiveNcmConfig(db, { requireToken = true } = {}) {
  const settings = await getNcmSettings(db, true);
  const isProd = settings.environment === 'PRODUCTION';
  const baseUrl = (isProd ? settings.production_base_url : settings.staging_base_url).replace(/\/+$/, '');
  const apiToken = (isProd ? settings.production_api_token : settings.staging_api_token) || '';

  if (requireToken && !apiToken.trim()) {
    throw new Error(`NCM ${settings.environment} API Token is not configured. Please add your NCM Vendor API Token in Configuration & Keys.`);
  }

  return {
    settings,
    environment: settings.environment,
    baseUrl,
    apiToken: apiToken.trim(),
    isEnabled: Boolean(settings.is_enabled),
    isPrepaid: Boolean(settings.is_prepaid_account),
    defaultDeliveryType: settings.default_delivery_type || 'Door2Door',
    defaultFromBranch: settings.default_from_branch || 'BUTWAL',
  };
}

// Low-level authenticated NCM HTTP request with automatic logging
async function callNcmApi(db, {
  baseUrl,
  apiToken,
  endpoint,
  method = 'GET',
  body = null,
  ncmOrderId = null,
}) {
  const url = `${String(baseUrl).replace(/\/+$/, '')}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  const headers = {
    Accept: 'application/json',
    'User-Agent': 'RTC-Courier-NCM-Bridge/2.0',
  };
  if (apiToken) {
    headers.Authorization = `Token ${apiToken}`;
  }
  const fetchOpts = { method, headers };
  if (body !== null && method !== 'GET' && method !== 'HEAD') {
    headers['Content-Type'] = 'application/json';
    fetchOpts.body = JSON.stringify(body);
  }

  let status = 0;
  let parsed = null;
  let rawText = '';
  try {
    const resp = await fetch(url, fetchOpts);
    status = resp.status;
    rawText = await resp.text();
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = { raw: rawText.slice(0, 2000) };
    }

    const errMsg = !resp.ok ? formatNcmApiError(parsed, status) : null;

    await recordNcmApiLog(db, {
      type: 'OUTBOUND_API',
      endpoint: `${method} ${endpoint}`,
      ncmOrderId,
      httpStatus: status,
      payload: { request: body, response: parsed },
      errorDetail: errMsg,
    });

    if (!resp.ok) {
      const err = new Error(errMsg || `NCM API error (HTTP ${status})`);
      err.status = status;
      err.data = parsed;
      throw err;
    }

    return { ok: true, status, data: parsed };
  } catch (err) {
    if (!status) {
      await recordNcmApiLog(db, {
        type: 'OUTBOUND_API',
        endpoint: `${method} ${endpoint}`,
        ncmOrderId,
        httpStatus: 502,
        payload: { request: body },
        errorDetail: err.message,
      });
    }
    throw err;
  }
}

// ───────────────────────────────────────────────────────────────────────────
// 4. Multi-Branch NCM Sender Accounts
// ───────────────────────────────────────────────────────────────────────────

export async function listNcmSenderAccounts(db, { environment = null, includeSecrets = false } = {}) {
  await ensureNcmTables(db);
  const settings = await getNcmSettings(db, false);
  const env = environment || settings.environment || 'PRODUCTION';
  const { results = [] } = await db
    .prepare('SELECT * FROM ncm_sender_accounts WHERE environment = ? ORDER BY branch_name ASC, id ASC')
    .bind(env)
    .all()
    .catch(() => ({ results: [] }));

  return results.map((r) => ({
    ...r,
    api_token: includeSecrets ? r.api_token : maskTokenValue(r.api_token),
    has_api_token: Boolean(r.api_token && r.api_token.trim().length > 0),
  }));
}

async function probeNcmAssignedBranch(db, { baseUrl, apiToken }) {
  try {
    const res = await callNcmApi(db, {
      baseUrl,
      apiToken,
      endpoint: '/v2/vendor/assigned-branches',
      method: 'GET',
    });
    const d = res.data;
    const list = Array.isArray(d) ? d : Array.isArray(d?.branches) ? d.branches : Array.isArray(d?.data) ? d.data : [];
    const first = list[0];
    const branchName =
      typeof first === 'string'
        ? first
        : first?.name || first?.branch_name || first?.branch || d?.branch || d?.default_branch || null;
    return { verified: true, branchName: branchName ? String(branchName).toUpperCase() : null, assignedBranches: list };
  } catch (e) {
    // Fallback check against v1/shipping-rate or v1/branchlist to verify token validity
    try {
      await callNcmApi(db, {
        baseUrl,
        apiToken,
        endpoint: '/v1/branchlist',
        method: 'GET',
      });
      return { verified: true, branchName: null, assignedBranches: [] };
    } catch (e2) {
      throw new Error(`NCM API Token verification failed: ${e2.message || e.message}`);
    }
  }
}

export async function detectDefaultNcmOrigin(db) {
  const cfg = await getActiveNcmConfig(db, { requireToken: true });
  const probed = await probeNcmAssignedBranch(db, { baseUrl: cfg.baseUrl, apiToken: cfg.apiToken });
  const detectedBranch = probed.branchName || cfg.defaultFromBranch || 'BUTWAL';
  if (probed.branchName) {
    await db.prepare(`
      UPDATE integration_ncm_settings
      SET default_from_branch = ?, updated_at = datetime('now')
      WHERE company_id = 1
    `).bind(probed.branchName).run().catch(() => {});
  }
  return {
    branchName: detectedBranch,
    assignedBranches: probed.assignedBranches || [],
    environment: cfg.environment,
  };
}

export async function upsertNcmSenderAccount(db, body = {}) {
  await ensureNcmTables(db);
  const settings = await getNcmSettings(db, true);
  const environment = body.environment === 'STAGING' ? 'STAGING' : (body.environment === 'PRODUCTION' ? 'PRODUCTION' : settings.environment);
  const baseUrl = (environment === 'PRODUCTION' ? settings.production_base_url : settings.staging_base_url).replace(/\/+$/, '');

  const branchName = String(body.branch_name || '').trim().toUpperCase();
  const accountLabel = String(body.account_label || `${branchName} NCM Account`).trim();
  const isPrepaid = body.is_prepaid_account ? 1 : 0;
  const isActive = body.is_active === false || body.is_active === 0 ? 0 : 1;

  if (!branchName) {
    throw new Error('NCM Sender Branch name is required.');
  }

  let existing = null;
  if (body.id) {
    existing = await db.prepare('SELECT * FROM ncm_sender_accounts WHERE id = ?').bind(Number(body.id)).first().catch(() => null);
  }
  if (!existing) {
    existing = await db
      .prepare('SELECT * FROM ncm_sender_accounts WHERE environment = ? AND branch_name = ?')
      .bind(environment, branchName)
      .first()
      .catch(() => null);
  }

  let finalToken = existing?.api_token || '';
  if (body.api_token && !String(body.api_token).includes('•') && String(body.api_token).trim()) {
    finalToken = String(body.api_token).trim();
  }
  if (!finalToken || finalToken.length < 10) {
    throw new Error('A valid NCM Vendor API Token is required for this Sender Branch.');
  }

  let verifiedBranchName = branchName;
  let verificationWarning = null;
  if (body.skip_verification !== true) {
    try {
      const probed = await probeNcmAssignedBranch(db, { baseUrl, apiToken: finalToken });
      if (probed.branchName) {
        verifiedBranchName = probed.branchName;
        if (verifiedBranchName !== branchName) {
          verificationWarning = `NCM reports this API token is assigned to "${verifiedBranchName}", not "${branchName}".`;
        }
      }
    } catch (e) {
      verificationWarning = `Saved token, but live verification returned: ${e.message}`;
    }
  }

  if (existing) {
    await db.prepare(`
      UPDATE ncm_sender_accounts SET
        environment = ?, branch_name = ?, account_label = ?, api_token = ?,
        verified_branch_name = ?, is_prepaid_account = ?, is_active = ?,
        last_verified_at = datetime('now'), updated_at = datetime('now')
      WHERE id = ?
    `).bind(environment, branchName, accountLabel, finalToken, verifiedBranchName, isPrepaid, isActive, existing.id).run();
  } else {
    await db.prepare(`
      INSERT INTO ncm_sender_accounts (
        environment, branch_name, account_label, api_token, verified_branch_name,
        is_prepaid_account, is_active, last_verified_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
    `).bind(environment, branchName, accountLabel, finalToken, verifiedBranchName, isPrepaid, isActive).run();
  }

  const saved = await db
    .prepare('SELECT * FROM ncm_sender_accounts WHERE environment = ? AND branch_name = ?')
    .bind(environment, branchName)
    .first();

  return {
    account: saved ? { ...saved, api_token: maskTokenValue(saved.api_token), has_api_token: true } : null,
    verifiedBranchName,
    verificationWarning,
  };
}

export async function deleteNcmSenderAccount(db, id) {
  await ensureNcmTables(db);
  await db.prepare('DELETE FROM ncm_sender_accounts WHERE id = ?').bind(Number(id)).run();
  return { deleted: true, id: Number(id) };
}

export async function resolveNcmConfigForSender(db, { senderBranchName = '', senderAccountId = null, ncmOrderId = null } = {}) {
  const baseCfg = await getActiveNcmConfig(db, { requireToken: false });
  const env = baseCfg.environment;

  let resolvedAccountId = senderAccountId ? Number(senderAccountId) : null;
  let resolvedBranch = String(senderBranchName || '').trim().toUpperCase();

  if (ncmOrderId && !resolvedAccountId) {
    const link = await db
      .prepare('SELECT sender_account_id, sender_branch_name, from_branch FROM ncm_shipment_links WHERE ncm_order_id = ? LIMIT 1')
      .bind(String(ncmOrderId))
      .first()
      .catch(() => null);
    if (link) {
      resolvedAccountId = link.sender_account_id ? Number(link.sender_account_id) : null;
      if (!resolvedBranch) resolvedBranch = String(link.sender_branch_name || link.from_branch || '').trim().toUpperCase();
    }
  }

  let acc = null;
  if (resolvedAccountId) {
    acc = await db
      .prepare('SELECT * FROM ncm_sender_accounts WHERE id = ? AND is_active = 1 LIMIT 1')
      .bind(resolvedAccountId)
      .first()
      .catch(() => null);
  }
  if (!acc && resolvedBranch) {
    acc = await db
      .prepare('SELECT * FROM ncm_sender_accounts WHERE environment = ? AND UPPER(branch_name) = ? AND is_active = 1 LIMIT 1')
      .bind(env, resolvedBranch)
      .first()
      .catch(() => null);
  }

  const finalToken = (acc?.api_token || baseCfg.apiToken || '').trim();
  if (!finalToken) {
    throw new Error(`NCM ${env} API Token is not configured. Please add your token in NCM Settings.`);
  }

  return {
    ...baseCfg,
    apiToken: finalToken,
    isPrepaid: acc ? Boolean(acc.is_prepaid_account) : baseCfg.isPrepaid,
    senderAccountId: acc?.id || null,
    senderBranchName: acc?.branch_name || resolvedBranch || baseCfg.defaultFromBranch || 'BUTWAL',
  };
}

// ───────────────────────────────────────────────────────────────────────────
// 5. Branch Directory Sync & Search
// ───────────────────────────────────────────────────────────────────────────

export async function syncNcmBranches(db) {
  await ensureNcmTables(db);
  const cfg = await getActiveNcmConfig(db, { requireToken: false });

  let rawList = [];
  let endpointUsed = '/v2/branches';
  try {
    const res = await callNcmApi(db, {
      baseUrl: cfg.baseUrl,
      apiToken: cfg.apiToken || '',
      endpoint: '/v2/branches',
      method: 'GET',
    });
    const d = res.data;
    rawList = Array.isArray(d) ? d : Array.isArray(d?.data) ? d.data : Array.isArray(d?.branches) ? d.branches : [];
  } catch {
    endpointUsed = '/v1/branchlist';
    const res2 = await callNcmApi(db, {
      baseUrl: cfg.baseUrl,
      apiToken: cfg.apiToken || '',
      endpoint: '/v1/branchlist',
      method: 'GET',
    });
    const d2 = res2.data;
    if (typeof d2?.data === 'string') {
      try { rawList = JSON.parse(d2.data); } catch {}
    } else if (Array.isArray(d2?.data)) {
      rawList = d2.data;
    } else if (Array.isArray(d2)) {
      rawList = d2;
    }
  }

  const syncStamp = new Date().toISOString();
  let synced = 0;
  const statements = [];

  for (const item of rawList) {
    let branchName = '';
    let branchCode = '';
    let district = '';
    let municipality = '';
    let province = '';
    let phone = '';
    let areas = '';

    if (Array.isArray(item)) {
      // NCM /v1/branchlist returns array tuples: [name, code, areas, district, phone, ...]
      branchName = String(item[0] || '').trim().toUpperCase();
      branchCode = String(item[1] || '').trim();
      areas = String(item[2] || '').trim();
      district = String(item[3] || '').trim();
      phone = String(item[4] || '').trim();
      municipality = String(item[5] || '').trim();
      province = String(item[6] || '').trim();
    } else if (item && typeof item === 'object') {
      branchName = String(item.name || item.branch_name || item.branch || '').trim().toUpperCase();
      branchCode = String(item.code || item.branch_code || '').trim();
      district = String(item.district_name || item.district || '').trim();
      municipality = String(item.municipality || item.local_level || item.address || '').trim();
      province = String(item.province_name || item.province || item.state || '').trim();
      phone = String(item.phone || item.contact || '').trim();
      areas = Array.isArray(item.areas)
        ? item.areas.join(', ')
        : String(item.areas_covered || item.covered_areas || item.areas || '').trim();
    } else if (typeof item === 'string') {
      branchName = item.trim().toUpperCase();
    }

    if (!branchName) continue;

    statements.push(
      db.prepare(`
        INSERT INTO ncm_cached_branches (
          branch_name, branch_code, district, municipality, province, phone, areas_covered, is_pickup_branch, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
        ON CONFLICT(branch_name) DO UPDATE SET
          branch_code = COALESCE(NULLIF(excluded.branch_code, ''), ncm_cached_branches.branch_code),
          district = COALESCE(NULLIF(excluded.district, ''), ncm_cached_branches.district),
          municipality = COALESCE(NULLIF(excluded.municipality, ''), ncm_cached_branches.municipality),
          province = COALESCE(NULLIF(excluded.province, ''), ncm_cached_branches.province),
          phone = COALESCE(NULLIF(excluded.phone, ''), ncm_cached_branches.phone),
          areas_covered = COALESCE(NULLIF(excluded.areas_covered, ''), ncm_cached_branches.areas_covered),
          updated_at = excluded.updated_at
      `).bind(branchName, branchCode, district, municipality, province, phone, areas, syncStamp)
    );
    synced++;
  }

  // Execute in fast D1 batches of 100
  if (typeof db.batch === 'function') {
    for (let i = 0; i < statements.length; i += 100) {
      await db.batch(statements.slice(i, i + 100)).catch(() => {});
    }
  } else {
    for (const stmt of statements) {
      await stmt.run().catch(() => {});
    }
  }

  // Purge stale seed/deprecated branches when a full live NCM directory was synced
  let pruned = 0;
  if (synced >= 50) {
    const delRes = await db
      .prepare('DELETE FROM ncm_cached_branches WHERE updated_at != ?')
      .bind(syncStamp)
      .run()
      .catch(() => null);
    pruned = Number(delRes?.meta?.changes || 0);
  }

  const syncedAt = syncStamp;
  await db.prepare(`
    UPDATE integration_ncm_settings SET last_reference_sync_at = ?, updated_at = datetime('now') WHERE company_id = 1
  `).bind(syncedAt).run().catch(() => {});

  const totalRow = await db.prepare('SELECT COUNT(*) as cnt FROM ncm_cached_branches').first().catch(() => ({ cnt: synced }));
  return {
    success: true,
    endpointUsed,
    branchesSynced: synced,
    prunedStaleBranches: pruned,
    totalBranches: Number(totalRow?.cnt || synced),
    syncedAt,
    message: `Synced ${synced} live branches from NCM (${endpointUsed}) into Cloudflare D1${pruned ? ` (removed ${pruned} obsolete entries)` : ''}.`,
  };
}

export async function listNcmBranches(db, { search = '', province = '', limit = 1000 } = {}) {
  await ensureNcmTables(db);
  let q = 'SELECT * FROM ncm_cached_branches WHERE 1=1';
  const params = [];
  if (search) {
    q += ' AND (branch_name LIKE ? OR branch_code LIKE ? OR district LIKE ? OR municipality LIKE ? OR areas_covered LIKE ?)';
    const t = `%${search}%`;
    params.push(t, t, t, t, t);
  }
  if (province && province !== 'all') {
    q += ' AND UPPER(province) = UPPER(?)';
    params.push(province);
  }
  q += ` ORDER BY branch_name ASC LIMIT ${Math.min(2000, Math.max(1, Number(limit || 1000)))}`;
  const { results = [] } = await db.prepare(q).bind(...params).all().catch(() => ({ results: [] }));
  return results;
}

// ───────────────────────────────────────────────────────────────────────────
// 6. Shipping Rate Estimator
// ───────────────────────────────────────────────────────────────────────────

export async function estimateNcmRate(db, body = {}) {
  const fromBranch = String(body.from_branch || body.creation || '').trim().toUpperCase();
  const toBranch = String(body.to_branch || body.destination || '').trim().toUpperCase();
  const deliveryType = String(body.delivery_type || body.type || 'Door2Door').trim();

  if (!fromBranch || !toBranch) {
    throw new Error('Both From Branch (creation) and To Branch (destination) are required.');
  }

  const cfg = await resolveNcmConfigForSender(db, {
    senderBranchName: fromBranch,
    senderAccountId: body.sender_account_id,
  });

  // NCM /v1/shipping-rate accepts type: Pickup/Collect (Door2Door) or Collect (Door2Branch) / Door2Door / Door2Branch
  const ncmTypeParam = deliveryType === 'Door2Branch' || deliveryType === 'Branch2Branch' ? 'Collect' : 'Pickup/Collect';
  const qs = new URLSearchParams({
    creation: fromBranch,
    destination: toBranch,
    type: ncmTypeParam,
  }).toString();

  const res = await callNcmApi(db, {
    baseUrl: cfg.baseUrl,
    apiToken: cfg.apiToken,
    endpoint: `/v1/shipping-rate?${qs}`,
    method: 'GET',
  });

  const d = res.data || {};
  const charge = Number(d.charge ?? d.delivery_charge ?? d.rate ?? d.data?.charge ?? 0);
  return {
    charge,
    estimatedCharge: charge,
    creation: fromBranch,
    destination: toBranch,
    delivery_type: deliveryType,
    raw: d,
  };
}

// ───────────────────────────────────────────────────────────────────────────
// 7. Duplicate-Safe Order Dispatch to NCM
// ───────────────────────────────────────────────────────────────────────────

export async function dispatchOrdersToNcm(db, ordersInput) {
  await ensureNcmTables(db);
  const orders = Array.isArray(ordersInput) ? ordersInput : [ordersInput];
  const results = [];
  const errors = [];

  for (const item of orders) {
    const internalId = String(item.internal_shipment_id || item.shipment_id || '').trim();
    const refId = String(item.order_reference_id || item.vref_id || item.tracking_number || `RTC-${internalId}`).trim();
    const orderType = ['delivery_order', 'return_order', 'exchange_order'].includes(item.order_type)
      ? item.order_type
      : 'delivery_order';
    const fromBranch = String(item.from_branch || item.fbranch || 'BUTWAL').trim().toUpperCase();
    const toBranch = String(item.to_branch || item.branch || item.tbranch || '').trim().toUpperCase();
    const deliveryType = String(item.delivery_type || 'Door2Door').trim();

    if (!internalId || !toBranch) {
      errors.push({ refId, error: 'internal_shipment_id and to_branch are required.' });
      continue;
    }

    // Duplicate protection
    const existing = await db
      .prepare('SELECT * FROM ncm_shipment_links WHERE internal_shipment_id = ? OR order_reference_id = ? LIMIT 1')
      .bind(internalId, refId)
      .first()
      .catch(() => null);

    if (existing && existing.ncm_order_id) {
      errors.push({
        refId,
        error: `Order ${refId} is already dispatched to NCM (Order #${existing.ncm_order_id}). Unlink first to re-dispatch.`,
      });
      continue;
    }

    const cfg = await resolveNcmConfigForSender(db, {
      senderBranchName: fromBranch,
      senderAccountId: item.sender_account_id,
    });

    const ncmPayload = buildNcmCreateOrderPayload(item, {
      isPrepaid: cfg.isPrepaid,
      defaultFromBranch: fromBranch,
      defaultDeliveryType: deliveryType,
    });
    const codAmount = Number(ncmPayload.cod_charge || 0);

    try {
      let endpoint = '/v1/order/create';
      if (orderType === 'exchange_order') {
        endpoint = '/v2/vendor/order/exchange-create';
      }

      let apiRes;
      try {
        apiRes = await callNcmApi(db, {
          baseUrl: cfg.baseUrl,
          apiToken: cfg.apiToken,
          endpoint,
          method: 'POST',
          body: ncmPayload,
        });
      } catch (e) {
        if (endpoint !== '/v1/order/create' && (e.status === 404 || e.status === 405)) {
          apiRes = await callNcmApi(db, {
            baseUrl: cfg.baseUrl,
            apiToken: cfg.apiToken,
            endpoint: '/v1/order/create',
            method: 'POST',
            body: ncmPayload,
          });
        } else {
          throw e;
        }
      }

      const respData = apiRes.data || {};
      const ncmOrderId = String(
        respData.orderid || respData.order_id || respData.id || respData.data?.orderid || respData.data?.id || ''
      ).trim();

      if (!ncmOrderId) {
        throw new Error(formatNcmApiError(respData, apiRes.status) || 'NCM did not return an order ID.');
      }

      const estCharge = Number(item.estimated_delivery_charge || respData.delivery_charge || 0);

      // Save into ncm_shipment_links
      await db.prepare(`
        INSERT INTO ncm_shipment_links (
          internal_shipment_id, order_reference_id, ncm_order_id, order_type,
          from_branch, to_branch, delivery_type, sender_account_id, sender_branch_name,
          cod_amount, estimated_delivery_charge, final_delivery_charge,
          current_status, is_final_status, raw_details_json, created_at, last_synced_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pickup-order-created', 0, ?, datetime('now'), datetime('now'))
        ON CONFLICT(internal_shipment_id) DO UPDATE SET
          ncm_order_id = excluded.ncm_order_id,
          from_branch = excluded.from_branch,
          to_branch = excluded.to_branch,
          delivery_type = excluded.delivery_type,
          sender_account_id = excluded.sender_account_id,
          sender_branch_name = excluded.sender_branch_name,
          cod_amount = excluded.cod_amount,
          estimated_delivery_charge = excluded.estimated_delivery_charge,
          current_status = 'pickup-order-created',
          is_final_status = 0,
          raw_details_json = excluded.raw_details_json,
          last_synced_at = datetime('now')
      `).bind(
        internalId,
        refId,
        ncmOrderId,
        orderType,
        fromBranch,
        toBranch,
        deliveryType,
        cfg.senderAccountId,
        cfg.senderBranchName,
        codAmount,
        estCharge,
        estCharge,
        JSON.stringify({
          ...respData,
          receiver_name: ncmPayload.name,
          receiver_phone: ncmPayload.phone,
          delivery_address: ncmPayload.address,
          from_branch: fromBranch,
          to_branch: toBranch,
          delivery_type: deliveryType,
        })
      ).run();

      // Mirror into legacy shipment_external_links for full webhook backward compatibility
      await db.prepare(`
        INSERT INTO shipment_external_links (
          company_id, internal_shipment_id, partner_name, external_order_id,
          ncm_status, ncm_cod_charge, ncm_delivery_charge, order_relation_type, raw_details_json, last_synced_at
        ) VALUES (1, ?, 'NCM', ?, 'Pickup Order Created', ?, ?, 'PRIMARY', ?, datetime('now'))
        ON CONFLICT(partner_name, external_order_id) DO UPDATE SET
          internal_shipment_id = excluded.internal_shipment_id,
          ncm_cod_charge = excluded.ncm_cod_charge,
          ncm_delivery_charge = excluded.ncm_delivery_charge,
          raw_details_json = excluded.raw_details_json,
          last_synced_at = datetime('now')
      `).bind(
        Number(internalId) || null,
        ncmOrderId,
        codAmount,
        estCharge,
        JSON.stringify(respData)
      ).run().catch(() => {});

      // Update internal shipment row with 3PL courier name & external order ID
      if (Number(internalId)) {
        await db.prepare(`
          UPDATE shipments
          SET third_party_courier_name = 'NCM',
              third_party_order_id = ?,
              updated_at = datetime('now')
          WHERE id = ?
        `).bind(ncmOrderId, Number(internalId)).run().catch(() => {});
      }

      results.push({
        internal_shipment_id: internalId,
        order_reference_id: refId,
        ncm_order_id: ncmOrderId,
        from_branch: fromBranch,
        to_branch: toBranch,
        delivery_type: deliveryType,
        cod_amount: codAmount,
        estimated_delivery_charge: estCharge,
      });
    } catch (err) {
      errors.push({ refId, error: err.message });
    }
  }

  return {
    success: results.length > 0 && errors.length === 0,
    partial: results.length > 0 && errors.length > 0,
    dispatched: results,
    errors,
    message:
      results.length > 0
        ? `Dispatched ${results.length} order(s) to NCM.${errors.length ? ` ${errors.length} failed.` : ''}`
        : errors[0]?.error || 'Failed to dispatch order to NCM.',
  };
}

// ───────────────────────────────────────────────────────────────────────────
// 8. Live Tracking, Comments, Core Sync, Enrichment, Return & Reconciliation
// ───────────────────────────────────────────────────────────────────────────

const NCM_STATUS_LABELS = {
  'pickup-order-created': 'Pickup Order Created',
  'pickup-completed': 'Pickup Completed',
  'dispatched': 'Dispatched (In Transit)',
  'arrived-at-destination': 'Arrived At Destination Hub',
  'sent-for-delivery': 'Sent For Delivery',
  'returned-to-warehouse': 'Returned To Warehouse',
  'delivered': 'Delivered',
  'marked-for-rtv': 'Marked For Return',
  'send-to-vendor': 'Returning To Vendor',
  'returned-to-vendor': 'Returned To Vendor',
  'rtv-delivered': 'RTV Delivered',
  'cancelled': 'Cancelled',
  'refunded': 'Refund Initiated',
  'exchange-initiated': 'Exchange Initiated',
  'on-hold': 'On Hold',
};

export function formatNcmStatusLabel(rawStatusOrSlug) {
  const raw = String(rawStatusOrSlug || '').trim();
  if (!raw) return 'Pickup Order Created';
  const norm = normalizeNcmStatus(raw);
  if (NCM_STATUS_LABELS[norm]) return NCM_STATUS_LABELS[norm];
  return raw
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : ''))
    .join(' ');
}

export function normalizeNcmTimestampToNepalISO(raw) {
  if (!raw) return new Date().toISOString();
  const str = String(raw).trim();
  if (!str) return new Date().toISOString();

  // Already ISO with explicit timezone
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/.test(str)) {
    return str;
  }

  // "YYYY-MM-DD HH:MM:SS" or "YYYY-MM-DDTHH:MM:SS" -> Nepal +05:45
  const ymd = str.match(/^(\d{4}-\d{2}-\d{2})[T\s](\d{2}:\d{2}(?::\d{2})?)(?:\.\d+)?$/);
  if (ymd) {
    const timePart = ymd[2].length === 5 ? `${ymd[2]}:00` : ymd[2];
    return `${ymd[1]}T${timePart}+05:45`;
  }

  // "03-Dec-2026, 10:29:47" or "03 Dec 2026 10:29:47"
  const dmy = str.match(/^(\d{1,2})[-\s]([A-Za-z]{3})[-\s](\d{4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (dmy) {
    const months = { jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06', jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12' };
    const mStr = months[dmy[2].toLowerCase()];
    if (mStr) {
      const dd = String(dmy[1]).padStart(2, '0');
      const hh = String(dmy[4]).padStart(2, '0');
      const mm = String(dmy[5]).padStart(2, '0');
      const ss = String(dmy[6] || '00').padStart(2, '0');
      return `${dmy[3]}-${mStr}-${dd}T${hh}:${mm}:${ss}+05:45`;
    }
  }

  return str;
}

function sanitizeNcmRemark(text, fallbackHub = '') {
  const raw = String(text || '').trim();
  if (raw && !/\bncm\b|nepal\s*can\s*move|3pl|third[- ]?party|waybill|external/i.test(raw)) {
    return fallbackHub ? `${fallbackHub} — ${raw}` : raw;
  }
  return fallbackHub ? `Processed at ${fallbackHub}` : '';
}

function sanitizeNcmAuthorName(rawAuthor, isClient = false) {
  const raw = String(rawAuthor || '').trim();
  if (isClient) {
    return raw && !/\bncm\b|nepal\s*can\s*move/i.test(raw) ? raw : 'R.T.C. Operations';
  }
  if (!raw || /^(ncm\s*staff|ncm\s*operations|ncm\s*courier.*|ncm)$/i.test(raw)) {
    return 'Delivery Hub Operations';
  }
  return raw.replace(/\bncm\b|nepal\s*can\s*move/gi, 'Hub').replace(/\s+/g, ' ').trim() || 'Delivery Hub Operations';
}

/**
 * Build chronological (oldest -> newest) clean tracking events from NCM trackingHistory
 * so Branch, Vendor, Admin, and Public Tracking all render live checkpoints cleanly.
 */
export function buildSanitizedNcmEvents(rawDetails, fallbackStatus = '', fallbackUpdatedAt = '', baseEvents = []) {
  const history = Array.isArray(rawDetails?.trackingHistory) ? rawDetails.trackingHistory : [];

  const carrierEvents = history
    .map((item, idx) => {
      const rawStatus = item.status || item.last_delivery_status || 'Update';
      const title = formatNcmStatusLabel(rawStatus);
      const internalStatus = mapNcmStatusToInternal(rawStatus) || 'assigned';
      const hub = String(item.hubName || item.location || item.branch || rawDetails?.toBranch || rawDetails?.fromBranch || '').trim();
      const notes = sanitizeNcmRemark(item.actionRemarks || item.remarks || item.description, hub);
      const isoAt = normalizeNcmTimestampToNepalISO(item.createdAt || item.added_time || fallbackUpdatedAt || new Date().toISOString());
      const ms = Date.parse(isoAt);
      return {
        ev: {
          status: internalStatus,
          title,
          preserve_title: true,
          source: 'carrier_tracking',
          location: hub,
          notes,
          at: isoAt,
        },
        ms: Number.isFinite(ms) ? ms : null,
        idx,
      };
    })
    .sort((a, b) => {
      if (a.ms !== null && b.ms !== null && a.ms !== b.ms) return a.ms - b.ms;
      // NCM usually returns newest-first -> reverse original order if timestamps equal/missing
      return b.idx - a.idx;
    })
    .map((x) => x.ev);

  if (carrierEvents.length === 0 && (rawDetails?.status || fallbackStatus)) {
    const rawSt = rawDetails?.status || fallbackStatus;
    const title = formatNcmStatusLabel(rawSt);
    const hub = String(rawDetails?.toBranch || rawDetails?.fromBranch || '').trim();
    carrierEvents.push({
      status: mapNcmStatusToInternal(rawSt) || 'assigned',
      title,
      preserve_title: true,
      source: 'carrier_tracking',
      location: hub,
      notes: hub ? `Updated at ${hub}` : 'Order status updated.',
      at: normalizeNcmTimestampToNepalISO(rawDetails?.latestUpdateDate || fallbackUpdatedAt || new Date().toISOString()),
    });
  }

  const preservedBase = (Array.isArray(baseEvents) ? baseEvents : []).filter((ev) => {
    if (!ev) return false;
    if (ev.source === 'carrier_tracking' || ev.partner) return false;
    const notes = String(ev.notes || '');
    if (/3pl|third[- ]?party|\bncm\b|nepal\s*can\s*move|external courier|external waybill/i.test(notes)) return false;
    if (carrierEvents.length > 0) {
      const st = String(ev.status || '').toLowerCase().trim();
      return (
        st === 'pending' ||
        /order created|shipment booked|order received in system|booked via/i.test(notes)
      );
    }
    return true;
  });

  return [...preservedBase, ...carrierEvents];
}

async function ensureOrderCommentsTable(db) {
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS order_comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shipment_id INTEGER,
      tracking_number TEXT NOT NULL,
      company_id INTEGER DEFAULT 1,
      author_type TEXT NOT NULL,
      author_id INTEGER,
      author_name TEXT NOT NULL,
      comment TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      created_at_formatted TEXT,
      external_source TEXT
    )
  `).run().catch(() => {});
  await db.prepare('ALTER TABLE order_comments ADD COLUMN external_source TEXT').run().catch(() => {});
}

async function resolveNcmLinkForOrder(db, { trackingNumber = '', shipmentId = null, sourceTable = '' } = {}) {
  await ensureNcmTables(db);
  const trk = String(trackingNumber || '').trim();
  const trkUnderscore = trk.replace(/[^a-zA-Z0-9_ ]/g, '_');

  let link = null;
  if (trk) {
    link = await db.prepare(`
      SELECT * FROM ncm_shipment_links
      WHERE order_reference_id = ? OR order_reference_id = ? OR internal_shipment_id = ?
      ORDER BY id DESC LIMIT 1
    `).bind(trk, trkUnderscore, trk).first().catch(() => null);
  }

  if (!link && shipmentId && sourceTable !== 'vendor_order') {
    const cand = await db.prepare(`
      SELECT * FROM ncm_shipment_links WHERE internal_shipment_id = ? ORDER BY id DESC LIMIT 1
    `).bind(String(shipmentId)).first().catch(() => null);
    if (cand) {
      const candRef = String(cand.order_reference_id || '').trim().replace(/_/g, '-').toUpperCase();
      const reqRef = trk.replace(/_/g, '-').toUpperCase();
      if (!reqRef || !candRef || candRef === reqRef) {
        link = cand;
      }
    }
  }

  if (!link && trk) {
    const ship = await db.prepare(`
      SELECT id, third_party_courier_name, third_party_order_id FROM shipments WHERE tracking_number = ? LIMIT 1
    `).bind(trk).first().catch(() => null);
    if (ship?.third_party_order_id && /ncm|nepal\s*can/i.test(String(ship.third_party_courier_name || ''))) {
      link = await db.prepare(`
        SELECT * FROM ncm_shipment_links WHERE ncm_order_id = ? ORDER BY id DESC LIMIT 1
      `).bind(String(ship.third_party_order_id)).first().catch(() => null);
      if (!link) {
        // Synthesize lightweight link for manually linked NCM orders
        link = {
          internal_shipment_id: String(ship.id),
          order_reference_id: trk,
          ncm_order_id: String(ship.third_party_order_id),
          is_final_status: 0,
          current_status: 'pickup-order-created',
        };
      }
    }
    if (!link && ship?.id) {
      link = await db.prepare(`
        SELECT * FROM ncm_shipment_links WHERE internal_shipment_id = ? ORDER BY id DESC LIMIT 1
      `).bind(String(ship.id)).first().catch(() => null);
    }
  }

  return link;
}

/**
 * Sync NCM live status & sanitized tracking timeline into core D1 tables ('shipments' & 'vendor_order')
 */
export async function syncNcmTrackingToCoreTables(db, ncmOrderId, trackingData = {}) {
  const orderId = String(ncmOrderId || '').trim();
  if (!orderId) return;

  const normalizedStatus = normalizeNcmStatus(trackingData.normalizedStatus || trackingData.status || '');
  const internalStatus = mapNcmStatusToInternal(normalizedStatus);
  const latestUpdate = normalizeNcmTimestampToNepalISO(
    trackingData.latestUpdateDate ||
    trackingData.trackingHistory?.[0]?.createdAt ||
    new Date().toISOString()
  );

  const link = await db
    .prepare('SELECT internal_shipment_id, order_reference_id FROM ncm_shipment_links WHERE ncm_order_id = ? LIMIT 1')
    .bind(orderId)
    .first()
    .catch(() => null);

  let shipmentRow = await db
    .prepare("SELECT id, company_id, tracking_number, status, branch_id, destination_branch_id, delivery_fee, tracking_events_json FROM shipments WHERE third_party_order_id = ? AND UPPER(COALESCE(third_party_courier_name, 'NCM')) LIKE '%NCM%' LIMIT 1")
    .bind(orderId)
    .first()
    .catch(() => null);

  if (!shipmentRow && link?.internal_shipment_id) {
    shipmentRow = await db
      .prepare('SELECT id, company_id, tracking_number, status, branch_id, destination_branch_id, delivery_fee, tracking_events_json FROM shipments WHERE id = ? OR tracking_number = ? LIMIT 1')
      .bind(link.internal_shipment_id, link.internal_shipment_id)
      .first()
      .catch(() => null);
  }

  const refWithDash = link?.order_reference_id ? String(link.order_reference_id).replace(/_/g, '-') : null;
  const targetTrackingNumber = shipmentRow?.tracking_number || trackingData.refId || refWithDash || link?.order_reference_id || null;

  // 1. Update 'shipments' table
  if (shipmentRow?.id) {
    let existingShipEvents = [];
    if (shipmentRow.tracking_events_json) {
      try { existingShipEvents = JSON.parse(shipmentRow.tracking_events_json); } catch {}
    }
    const mergedShipEvents = buildSanitizedNcmEvents(trackingData, normalizedStatus, latestUpdate, existingShipEvents);
    const latestMergedEv = mergedShipEvents.length > 0 ? mergedShipEvents[mergedShipEvents.length - 1] : null;
    const resolvedStatusUpdatedAt = normalizeNcmTimestampToNepalISO(latestMergedEv?.at || latestUpdate);
    const effectiveStatus = internalStatus || shipmentRow.status || 'assigned';
    const carrierDeliveredEv = [...mergedShipEvents]
      .reverse()
      .find((ev) => String(ev?.status || '').toLowerCase() === 'delivered');
    const resolvedDeliveredAt = carrierDeliveredEv?.at || resolvedStatusUpdatedAt;

    try {
      if (effectiveStatus === 'delivered') {
        await db.prepare(`
          UPDATE shipments SET
            status = ?,
            tracking_events_json = ?,
            status_updated_at = ?,
            delivered_at = COALESCE(delivered_at, ?),
            updated_at = datetime('now')
          WHERE id = ?
        `).bind(effectiveStatus, JSON.stringify(mergedShipEvents), resolvedStatusUpdatedAt, resolvedDeliveredAt, shipmentRow.id).run();

        if (String(shipmentRow.status || '').toLowerCase() !== 'delivered' && Number(shipmentRow.delivery_fee || 0) > 0) {
          try {
            const bw = await import('./services/BranchWalletLedgerService.js');
            await bw.recordBranchShipmentDeliveredCommissions(db, {
              companyId: shipmentRow.company_id || 1,
              shipmentId: shipmentRow.id,
              trackingNumber: shipmentRow.tracking_number,
              originBranchId: shipmentRow.branch_id,
              destinationBranchId: shipmentRow.destination_branch_id || shipmentRow.branch_id,
              deliveryFee: Number(shipmentRow.delivery_fee || 0),
              actor: 'NCM_LIVE_DELIVERED',
            });
          } catch {}
        }
      } else {
        await db.prepare(`
          UPDATE shipments SET
            status = CASE WHEN status IN ('delivered', 'cancelled') THEN status ELSE ? END,
            tracking_events_json = ?,
            status_updated_at = ?,
            updated_at = datetime('now')
          WHERE id = ?
        `).bind(effectiveStatus, JSON.stringify(mergedShipEvents), resolvedStatusUpdatedAt, shipmentRow.id).run();
      }
    } catch (e) {
      console.warn('Could not sync NCM tracking into shipments:', e.message);
    }
  }

  // 2. Update 'vendor_order' table
  try {
    let voRow = null;
    if (targetTrackingNumber) {
      voRow = await db
        .prepare('SELECT id, status, tracking_events_json FROM vendor_order WHERE tracking_number = ? OR third_party_order_id = ? LIMIT 1')
        .bind(targetTrackingNumber, orderId)
        .first()
        .catch(() => null);
    } else {
      voRow = await db
        .prepare('SELECT id, status, tracking_events_json FROM vendor_order WHERE third_party_order_id = ? LIMIT 1')
        .bind(orderId)
        .first()
        .catch(() => null);
    }

    if (voRow?.id) {
      let existingVoEvents = [];
      if (voRow.tracking_events_json) {
        try { existingVoEvents = JSON.parse(voRow.tracking_events_json); } catch {}
      }
      const mergedVoEvents = buildSanitizedNcmEvents(trackingData, normalizedStatus, latestUpdate, existingVoEvents);
      const effectiveVoStatus = internalStatus || voRow.status || 'assigned';
      if (effectiveVoStatus === 'delivered') {
        await db.prepare(`
          UPDATE vendor_order SET
            status = ?,
            tracking_events_json = ?,
            status_updated_at = ?,
            delivered_at = COALESCE(delivered_at, datetime('now')),
            updated_at = datetime('now')
          WHERE id = ?
        `).bind(effectiveVoStatus, JSON.stringify(mergedVoEvents), latestUpdate, voRow.id).run();
      } else {
        await db.prepare(`
          UPDATE vendor_order SET
            status = CASE WHEN status IN ('delivered', 'cancelled') THEN status ELSE ? END,
            tracking_events_json = ?,
            status_updated_at = ?,
            updated_at = datetime('now')
          WHERE id = ?
        `).bind(effectiveVoStatus, JSON.stringify(mergedVoEvents), latestUpdate, voRow.id).run();
      }
    }
  } catch (e) {
    console.warn('Could not sync NCM tracking into vendor_order:', e.message);
  }
}

/**
 * Sync NCM comments into unified D1 'order_comments' table idempotently (no duplicates),
 * making them immediately visible on Admin, Branch, and Vendor order comment views.
 */
export async function syncNcmCommentsToOrderComments(db, ncmOrderId, commentsArray = [], fallbackTrackingNumber = null) {
  const orderId = String(ncmOrderId || '').trim();
  if (!orderId || !Array.isArray(commentsArray) || commentsArray.length === 0) return;

  try {
    await ensureOrderCommentsTable(db);

    const link = await db
      .prepare('SELECT internal_shipment_id, order_reference_id FROM ncm_shipment_links WHERE ncm_order_id = ? LIMIT 1')
      .bind(orderId)
      .first()
      .catch(() => null);

    let shipmentRow = await db
      .prepare("SELECT id, tracking_number, company_id FROM shipments WHERE third_party_order_id = ? AND UPPER(COALESCE(third_party_courier_name, 'NCM')) LIKE '%NCM%' LIMIT 1")
      .bind(orderId)
      .first()
      .catch(() => null);

    if (!shipmentRow && link?.internal_shipment_id) {
      shipmentRow = await db
        .prepare('SELECT id, tracking_number, company_id FROM shipments WHERE id = ? OR tracking_number = ? LIMIT 1')
        .bind(link.internal_shipment_id, link.internal_shipment_id)
        .first()
        .catch(() => null);
    }

    const refWithDash = link?.order_reference_id ? String(link.order_reference_id).replace(/_/g, '-') : null;
    const targetTrackingNumber =
      shipmentRow?.tracking_number || fallbackTrackingNumber || refWithDash || link?.order_reference_id || null;
    const targetShipmentId =
      shipmentRow?.id ||
      (link?.internal_shipment_id && /^\d+$/.test(String(link.internal_shipment_id)) ? Number(link.internal_shipment_id) : null);
    const companyId = shipmentRow?.company_id || 1;

    if (!targetTrackingNumber) return;

    const { results: existingRows = [] } = await db
      .prepare('SELECT comment FROM order_comments WHERE tracking_number = ?')
      .bind(targetTrackingNumber)
      .all()
      .catch(() => ({ results: [] }));

    const existingTexts = new Set(
      existingRows.map((r) => String(r.comment || '').trim().toLowerCase())
    );

    let latestCommentText = null;
    for (const c of commentsArray) {
      const commentText = String(c?.comment || c?.comments || c?.comment_text || c?.text || '').trim();
      if (!commentText) continue;

      const normKey = commentText.toLowerCase();
      if (existingTexts.has(normKey)) continue;
      existingTexts.add(normKey);

      const isClient = Boolean(c?.isClient);
      const authorType = isClient ? 'admin' : 'branch';
      const authorName = sanitizeNcmAuthorName(c?.userName || c?.addedBy || c?.added_by || '', isClient);
      const createdAtRaw = c?.commentedAt || c?.added_time || c?.created_at || null;
      const isoCreatedAt = createdAtRaw ? normalizeNcmTimestampToNepalISO(createdAtRaw) : null;

      await db.prepare(`
        INSERT INTO order_comments (
          shipment_id, tracking_number, company_id,
          author_type, author_id, author_name,
          comment, created_at, created_at_formatted, external_source
        ) VALUES (?, ?, ?, ?, NULL, ?, ?, COALESCE(?, datetime('now')), ?, 'ncm')
      `).bind(
        targetShipmentId,
        targetTrackingNumber,
        companyId,
        authorType,
        authorName,
        commentText,
        isoCreatedAt,
        createdAtRaw || new Date().toISOString()
      ).run().catch(() => {});

      latestCommentText = commentText;
    }

    if (latestCommentText) {
      await db.prepare(`
        UPDATE vendor_order SET notes = ?, updated_at = datetime('now') WHERE tracking_number = ?
      `).bind(latestCommentText, targetTrackingNumber).run().catch(() => {});
      await db.prepare(`
        UPDATE shipments SET notes = ?, updated_at = datetime('now') WHERE tracking_number = ?
      `).bind(latestCommentText, targetTrackingNumber).run().catch(() => {});
    }
  } catch (err) {
    console.warn('syncNcmCommentsToOrderComments warning:', err.message);
  }
}

/**
 * Pull live NCM comments for an order when opening Order Comments on Admin, Branch, or Vendor portal
 */
export async function getSyncedNcmCommentsForOrder(db, { trackingNumber = '', shipmentId = null, refreshLive = true } = {}) {
  try {
    const link = await resolveNcmLinkForOrder(db, { trackingNumber, shipmentId });
    if (!link || !link.ncm_order_id) return null;

    let fetchedLive = false;
    if (refreshLive) {
      try {
        await trackNcmOrder(db, link.ncm_order_id);
        fetchedLive = true;
      } catch (e) {
        console.warn('Live NCM comment sync fell back to cached D1 data:', e.message);
      }
    }

    if (!fetchedLive) {
      // Fallback 1: cached comments from raw_details_json
      if (link.raw_details_json) {
        try {
          const parsed = JSON.parse(link.raw_details_json);
          if (Array.isArray(parsed?.comments) && parsed.comments.length > 0) {
            await syncNcmCommentsToOrderComments(db, link.ncm_order_id, parsed.comments, trackingNumber);
          }
        } catch {}
      }
      // Fallback 2: webhook-ingested comments from shipment_external_comments
      const { results: extComments = [] } = await db.prepare(`
        SELECT comment_text, comment_type, display, created_at
        FROM shipment_external_comments
        WHERE partner_name = 'NCM' AND external_order_id = ?
        ORDER BY id ASC
      `).bind(String(link.ncm_order_id)).all().catch(() => ({ results: [] }));
      if (extComments.length > 0) {
        await syncNcmCommentsToOrderComments(
          db,
          link.ncm_order_id,
          extComments.map((c) => ({
            comment: c.comment_text,
            userName: c.comment_type === 'Action' ? 'Delivery Hub (Action Required)' : 'Delivery Hub Operations',
            isClient: c.display === 'Outbound',
            commentedAt: c.created_at,
          })),
          trackingNumber
        );
      }
    }

    return { ncmOrderId: link.ncm_order_id, synced: true };
  } catch (err) {
    console.warn('getSyncedNcmCommentsForOrder warning:', err.message);
    return null;
  }
}

/**
 * Forward a comment posted from Admin, Branch, or Vendor portal to NCM if order is linked & active
 */
export async function forwardCommentToNcmIfLinked(db, { trackingNumber = '', shipmentId = null, comment = '', authorName = '', authorType = '' } = {}) {
  const text = String(comment || '').trim();
  if (!text) return null;
  try {
    const link = await resolveNcmLinkForOrder(db, { trackingNumber, shipmentId });
    if (!link?.ncm_order_id || link.is_final_status) return null;

    const prefix = authorType === 'vendor' && authorName
      ? `[Vendor: ${authorName}] `
      : authorType === 'branch' && authorName
      ? `[Branch: ${authorName}] `
      : '';
    return await addNcmOrderComment(db, link.ncm_order_id, `${prefix}${text}`, { skipLocalSync: true });
  } catch (err) {
    console.warn('Forwarding comment to NCM skipped:', err.message);
    return null;
  }
}

/**
 * Batch-enrich a list of shipments or vendor_order rows with live NCM tracking status, hub & sanitized timeline.
 * Mirrors Upaya's enrichOrdersWithUpayaTracking so Branch, Vendor, and Admin portals display live NCM status automatically.
 */
export async function enrichOrdersWithNcmTracking(
  db,
  rows = [],
  { isSingleLookup = false, stripThirdParty = false, waitUntil = null, forceLive = false, sourceTable = 'shipments' } = {}
) {
  if (!Array.isArray(rows) || rows.length === 0) return rows;
  const sanitizeOutput = (r) =>
    stripThirdParty ? { ...r, third_party_courier_name: null, third_party_order_id: null } : r;

  try {
    await ensureNcmTables(db);
    const { results: links = [] } = await db
      .prepare(`
        SELECT id, internal_shipment_id, order_reference_id, ncm_order_id,
               from_branch, to_branch, current_status, is_final_status,
               raw_details_json, last_synced_at
        FROM ncm_shipment_links
        ORDER BY id DESC
        LIMIT 500
      `)
      .all()
      .catch(() => ({ results: [] }));

    if (!links || links.length === 0) return rows.map(sanitizeOutput);

    const normalizeRefKey = (val) =>
      String(val || '')
        .trim()
        .replace(/[^a-zA-Z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .toUpperCase();

    const byRef = new Map();
    const byShipId = new Map();
    const byNcmOrderId = new Map();

    for (const l of links) {
      if (l.order_reference_id) {
        const ref = String(l.order_reference_id).trim();
        byRef.set(ref, l);
        byRef.set(ref.replace(/_/g, '-'), l);
        byRef.set(ref.replace(/[^a-zA-Z0-9_ ]/g, '_'), l);
        const normKey = normalizeRefKey(ref);
        if (normKey) byRef.set(normKey, l);
      }
      if (l.internal_shipment_id) {
        byShipId.set(String(l.internal_shipment_id).trim(), l);
      }
      if (l.ncm_order_id) {
        byNcmOrderId.set(String(l.ncm_order_id).trim(), l);
      }
    }

    const matchedPairs = rows.map((row) => {
      const trk = String(row.tracking_number || '').trim();
      const trkUnderscore = trk.replace(/[^a-zA-Z0-9_ ]/g, '_');
      const trkNorm = normalizeRefKey(trk);
      const isNcmRow = !row.third_party_courier_name || /ncm|nepal\s*can/i.test(String(row.third_party_courier_name));
      const byWaybill = isNcmRow && row.third_party_order_id ? byNcmOrderId.get(String(row.third_party_order_id).trim()) : null;
      const byReference = trk
        ? (byRef.get(trk) || byRef.get(trkUnderscore) || (trkNorm ? byRef.get(trkNorm) : null) || byShipId.get(trk))
        : null;

      let link = byWaybill || byReference || null;

      if (!link && sourceTable === 'shipments' && row.id) {
        const candidateById = byShipId.get(String(row.id));
        if (candidateById) {
          const candRefNorm = normalizeRefKey(candidateById.order_reference_id);
          if (!trkNorm || !candRefNorm || candRefNorm === trkNorm) {
            link = candidateById;
          }
        }
      }
      return { row, link };
    });

    const nowMs = Date.now();
    const toRefresh = [];
    const seenIds = new Set();
    for (const { link } of matchedPairs) {
      if (!link || !link.ncm_order_id || seenIds.has(link.ncm_order_id)) continue;
      let hasHistory = false;
      if (link.raw_details_json) {
        try {
          const parsed = JSON.parse(link.raw_details_json);
          hasHistory = Array.isArray(parsed?.trackingHistory) && parsed.trackingHistory.length > 0;
        } catch {}
      }
      const lastSyncMs = link.last_synced_at
        ? Date.parse(String(link.last_synced_at).replace(' ', 'T') + (String(link.last_synced_at).includes('Z') ? '' : 'Z'))
        : 0;
      const staleWindowMs = isSingleLookup || forceLive ? 45 * 1000 : 3 * 60 * 1000;
      const isStale = !lastSyncMs || Number.isNaN(lastSyncMs) || nowMs - lastSyncMs > staleWindowMs;

      if ((isSingleLookup || forceLive) && (!link.is_final_status || !hasHistory || forceLive)) {
        seenIds.add(link.ncm_order_id);
        toRefresh.push(link);
      } else if (!isSingleLookup && !link.is_final_status && (isStale || !hasHistory) && toRefresh.length < 6) {
        seenIds.add(link.ncm_order_id);
        toRefresh.push(link);
      }
    }

    if (toRefresh.length > 0) {
      const runRefresh = () =>
        Promise.allSettled(
          toRefresh.map(async (lnk) => {
            try {
              const live = await trackNcmOrder(db, lnk.ncm_order_id);
              if (live) {
                lnk.current_status = live.normalizedStatus || lnk.current_status;
                lnk.is_final_status = isNcmFinalStatus(lnk.current_status) ? 1 : 0;
                lnk.raw_details_json = JSON.stringify(live);
                lnk.last_synced_at = new Date().toISOString();
              }
            } catch (err) {
              console.warn(`Live NCM refresh skipped for #${lnk.ncm_order_id}:`, err.message);
            }
          })
        );

      if (isSingleLookup || forceLive) {
        await runRefresh();
      } else if (typeof waitUntil === 'function') {
        waitUntil(runRefresh());
      }
    }

    return matchedPairs.map(({ row, link }) => {
      if (!link) return sanitizeOutput(row);

      let rawDetails = null;
      if (link.raw_details_json) {
        try { rawDetails = JSON.parse(link.raw_details_json); } catch {}
      }

      const rawNorm = normalizeNcmStatus(rawDetails?.normalizedStatus || rawDetails?.status || '');
      const linkNorm = normalizeNcmStatus(link.current_status || '');
      const normalizedStatus = linkNorm && linkNorm !== rawNorm ? linkNorm : (rawNorm || linkNorm || 'pickup-order-created');
      const liveStatusLabel = formatNcmStatusLabel(
        linkNorm && linkNorm !== rawNorm ? linkNorm : (rawDetails?.status || link.current_status || 'Pickup Order Created')
      );
      const internalStatus = mapNcmStatusToInternal(normalizedStatus) || row.status || 'assigned';
      const latestHistoryItem = Array.isArray(rawDetails?.trackingHistory) && rawDetails.trackingHistory.length > 0
        ? rawDetails.trackingHistory[0]
        : null;
      const latestUpdateDate = normalizeNcmTimestampToNepalISO(
        latestHistoryItem?.createdAt || rawDetails?.latestUpdateDate || link.last_synced_at || row.status_updated_at || ''
      );
      const currentHub = String(
        latestHistoryItem?.hubName || rawDetails?.toBranch || link.to_branch || rawDetails?.fromBranch || link.from_branch || ''
      ).trim();

      const existingEvents = Array.isArray(row.tracking_events) ? row.tracking_events : [];
      const mergedEvents = buildSanitizedNcmEvents(
        {
          ...(rawDetails || {}),
          fromBranch: rawDetails?.fromBranch || link.from_branch || '',
          toBranch: rawDetails?.toBranch || link.to_branch || '',
        },
        normalizedStatus,
        latestUpdateDate,
        existingEvents
      );

      const enrichedRow = {
        ...row,
        status: internalStatus,
        live_tracking_status: liveStatusLabel,
        live_tracking_hub: currentHub || undefined,
        status_updated_at: latestUpdateDate || row.status_updated_at,
        tracking_events: mergedEvents,
      };

      if (stripThirdParty) {
        enrichedRow.third_party_courier_name = null;
        enrichedRow.third_party_order_id = null;
      }

      return enrichedRow;
    });
  } catch (err) {
    console.warn('enrichOrdersWithNcmTracking warning:', err.message);
    return rows.map(sanitizeOutput);
  }
}

export async function trackNcmOrder(db, ncmOrderId) {
  await ensureNcmTables(db);
  const orderId = String(ncmOrderId || '').trim();
  if (!orderId) throw new Error('NCM Order ID is required.');

  const cfg = await resolveNcmConfigForSender(db, { ncmOrderId: orderId });
  const link = await db
    .prepare('SELECT * FROM ncm_shipment_links WHERE ncm_order_id = ? LIMIT 1')
    .bind(orderId)
    .first()
    .catch(() => null);

  // Parallel live calls to NCM order details, status timeline, and comments
  const [detailRes, statusRes, commentRes] = await Promise.allSettled([
    callNcmApi(db, { baseUrl: cfg.baseUrl, apiToken: cfg.apiToken, endpoint: `/v1/order?id=${encodeURIComponent(orderId)}`, method: 'GET', ncmOrderId: orderId }),
    callNcmApi(db, { baseUrl: cfg.baseUrl, apiToken: cfg.apiToken, endpoint: `/v1/order/status?id=${encodeURIComponent(orderId)}`, method: 'GET', ncmOrderId: orderId }),
    callNcmApi(db, { baseUrl: cfg.baseUrl, apiToken: cfg.apiToken, endpoint: `/v1/order/comment?id=${encodeURIComponent(orderId)}`, method: 'GET', ncmOrderId: orderId }),
  ]);

  const detail = detailRes.status === 'fulfilled' ? detailRes.value.data || {} : {};
  const statusHistoryRaw = statusRes.status === 'fulfilled' ? statusRes.value.data : [];
  const commentsRaw = commentRes.status === 'fulfilled' ? commentRes.value.data : [];

  if (detailRes.status === 'rejected' && statusRes.status === 'rejected') {
    throw new Error(detailRes.reason?.message || statusRes.reason?.message || 'Unable to fetch tracking details from NCM.');
  }

  const historyList = Array.isArray(statusHistoryRaw)
    ? statusHistoryRaw
    : Array.isArray(statusHistoryRaw?.data)
    ? statusHistoryRaw.data
    : [];

  const commentsList = Array.isArray(commentsRaw)
    ? commentsRaw
    : Array.isArray(commentsRaw?.data)
    ? commentsRaw.data
    : [];

  const latestStatusStr =
    detail.last_delivery_status ||
    detail.status ||
    historyList[0]?.status ||
    historyList[historyList.length - 1]?.status ||
    link?.current_status ||
    'Pickup Order Created';

  const normalizedStatus = normalizeNcmStatus(latestStatusStr);
  const finalFlag = isNcmFinalStatus(normalizedStatus) ? 1 : 0;
  const codAmount = Number(detail.cod_charge ?? link?.cod_amount ?? 0);
  const deliveryCharge = Number(detail.delivery_charge ?? link?.final_delivery_charge ?? link?.estimated_delivery_charge ?? 0);
  const paymentStatus = detail.payment_status || detail.cod_settlement_status || link?.cod_settlement_status || null;

  const normalizedHistory = historyList.map((h) => ({
    status: h.status || h.last_delivery_status || 'Update',
    createdAt: h.added_time || h.created_at || h.date || '',
    hubName: h.location || h.branch || detail.destination_branch || link?.to_branch || '',
    activityBy: h.added_by || 'Hub Operations',
    actionRemarks: h.remarks || h.description || '',
  }));

  const normalizedComments = commentsList.map((c) => ({
    id: c.id || null,
    comment: c.comments || c.comment || '',
    userName: c.addedBy || c.added_by || 'NCM Staff',
    isClient: /vendor|client|rtc/i.test(String(c.addedBy || c.added_by || '')),
    commentedAt: c.added_time || c.created_at || '',
  }));

  const latestUpdateDate =
    normalizedHistory[0]?.createdAt ||
    detail.updated_at ||
    new Date().toISOString();

  const mergedPayload = {
    orderId,
    ncmOrderId: orderId,
    refId: detail.vendor_reference_id || detail.vref_id || link?.order_reference_id || '',
    status: latestStatusStr,
    normalizedStatus,
    latestUpdateDate,
    codAmount,
    serviceCharge: deliveryCharge,
    codSettlementStatus: paymentStatus,
    fromBranch: detail.fbranch || link?.from_branch || '',
    toBranch: detail.destination_branch || detail.branch || detail.tbranch || link?.to_branch || '',
    receiverName: detail.customer_name || detail.name || '',
    receiverPhone: detail.customer_phone || detail.phone || '',
    deliveryAddress: detail.address || '',
    deliveryType: detail.delivery_type || link?.delivery_type || 'Door2Door',
    trackingHistory: normalizedHistory,
    comments: normalizedComments,
    labelUrl: `${cfg.baseUrl}/v2/vendor/order/label/${encodeURIComponent(orderId)}`,
    raw: detail,
  };

  // Update ncm_shipment_links if linked
  if (link) {
    await db.prepare(`
      UPDATE ncm_shipment_links SET
        current_status = ?,
        cod_amount = ?,
        final_delivery_charge = ?,
        cod_settlement_status = COALESCE(?, cod_settlement_status),
        is_final_status = ?,
        raw_details_json = ?,
        last_synced_at = datetime('now')
      WHERE id = ?
    `).bind(
      normalizedStatus,
      codAmount,
      deliveryCharge,
      paymentStatus,
      finalFlag,
      JSON.stringify(mergedPayload),
      link.id
    ).run().catch(() => {});

    // Sync status & sanitized tracking timeline into core shipments & vendor_order tables
    if (cfg.settings.auto_sync_order_status) {
      await syncNcmTrackingToCoreTables(db, orderId, mergedPayload);
    }
  }

  // Sync live NCM comments into unified order_comments table (for Admin, Branch & Vendor portals)
  if (normalizedComments.length > 0) {
    await syncNcmCommentsToOrderComments(db, orderId, normalizedComments, mergedPayload.refId);
  }

  return mergedPayload;
}

export async function addNcmOrderComment(db, ncmOrderId, commentText, { skipLocalSync = false } = {}) {
  await ensureNcmTables(db);
  const orderId = String(ncmOrderId || '').trim();
  const text = String(commentText || '').trim();
  if (!orderId || !text) throw new Error('NCM Order ID and comment text are required.');

  const cfg = await resolveNcmConfigForSender(db, { ncmOrderId: orderId });
  const res = await callNcmApi(db, {
    baseUrl: cfg.baseUrl,
    apiToken: cfg.apiToken,
    endpoint: '/v1/comment',
    method: 'POST',
    body: { orderid: orderId, comments: text },
    ncmOrderId: orderId,
  });

  // Record locally in shipment_external_comments too
  const link = await db
    .prepare('SELECT internal_shipment_id, order_reference_id FROM ncm_shipment_links WHERE ncm_order_id = ? LIMIT 1')
    .bind(orderId)
    .first()
    .catch(() => null);

  await db.prepare(`
    INSERT INTO shipment_external_comments (
      company_id, partner_name, external_order_id, internal_shipment_id,
      comment_text, comment_type, followup_status, display, created_at
    ) VALUES (1, 'NCM', ?, ?, ?, 'Info', 'None', 'Outbound', datetime('now'))
  `).bind(orderId, link?.internal_shipment_id ? Number(link.internal_shipment_id) : null, text).run().catch(() => {});

  if (!skipLocalSync) {
    await syncNcmCommentsToOrderComments(
      db,
      orderId,
      [
        {
          userName: 'R.T.C. Operations',
          comment: text,
          isClient: true,
          commentedAt: new Date().toISOString(),
        },
      ],
      link?.order_reference_id || null
    );
  }

  return res.data;
}

export async function initiateNcmReturn(db, ncmOrderId, reason = 'Requested by RTC Admin') {
  await ensureNcmTables(db);
  const orderId = String(ncmOrderId || '').trim();
  if (!orderId) throw new Error('NCM Order ID is required.');

  const cfg = await resolveNcmConfigForSender(db, { ncmOrderId: orderId });
  const res = await callNcmApi(db, {
    baseUrl: cfg.baseUrl,
    apiToken: cfg.apiToken,
    endpoint: '/v2/vendor/order/return',
    method: 'POST',
    body: { order_id: orderId, orderid: orderId, reason: String(reason || 'Return requested').trim() },
    ncmOrderId: orderId,
  });

  await db.prepare(`
    UPDATE ncm_shipment_links
    SET current_status = 'marked-for-rtv', return_reason = ?, last_synced_at = datetime('now')
    WHERE ncm_order_id = ?
  `).bind(String(reason || 'Return requested').trim(), orderId).run().catch(() => {});

  return res.data;
}

export async function unlinkNcmOrderForRedispatch(db, ncmOrderId) {
  await ensureNcmTables(db);
  const orderId = String(ncmOrderId || '').trim();
  const link = await db
    .prepare('SELECT * FROM ncm_shipment_links WHERE ncm_order_id = ? LIMIT 1')
    .bind(orderId)
    .first()
    .catch(() => null);

  if (!link) throw new Error(`No linked NCM order found for #${orderId}.`);

  const allowedStatuses = ['pickup-order-created', 'cancelled', 'on-hold'];
  if (!allowedStatuses.includes(normalizeNcmStatus(link.current_status))) {
    throw new Error(`Order #${orderId} is already "${link.current_status}" and cannot be unlinked for re-dispatch.`);
  }

  await db.prepare('DELETE FROM ncm_shipment_links WHERE id = ?').bind(link.id).run();
  await db.prepare("DELETE FROM shipment_external_links WHERE partner_name = 'NCM' AND external_order_id = ?").bind(orderId).run().catch(() => {});
  if (Number(link.internal_shipment_id)) {
    await db.prepare(`
      UPDATE shipments
      SET third_party_courier_name = NULL, third_party_order_id = NULL, updated_at = datetime('now')
      WHERE id = ? AND third_party_order_id = ?
    `).bind(Number(link.internal_shipment_id), orderId).run().catch(() => {});
  }

  return {
    success: true,
    message: `Unlinked NCM order #${orderId} from ${link.order_reference_id}. It is now back in the Pending Dispatch Queue.`,
  };
}

export async function reconcileNcmStaleOrders(db, limit = 50) {
  await ensureNcmTables(db);
  const lim = Math.min(100, Math.max(1, Number(limit || 50)));
  const { results: links = [] } = await db
    .prepare(`
      SELECT * FROM ncm_shipment_links
      WHERE is_final_status = 0 AND ncm_order_id IS NOT NULL AND ncm_order_id != ''
      ORDER BY last_synced_at ASC
      LIMIT ?
    `)
    .bind(lim)
    .all()
    .catch(() => ({ results: [] }));

  let reconciledCount = 0;
  const failures = [];
  for (const link of links) {
    try {
      const before = link.current_status;
      const tracked = await trackNcmOrder(db, link.ncm_order_id);
      if (tracked.normalizedStatus !== before) {
        reconciledCount++;
      }
    } catch (e) {
      failures.push({ ncm_order_id: link.ncm_order_id, error: e.message });
    }
  }

  return {
    totalChecked: links.length,
    reconciledCount,
    failures,
  };
}

export async function registerNcmWebhookOnRemote(db, { deliveryWebhookUrl, commentWebhookUrl, companyId = 1 } = {}) {
  const cfg = await getActiveNcmConfig(db, { requireToken: true });
  // Per NCM Webhook Documentation v1.4 (Page 3):
  // POST /api/v2/vendor/webhook sets or removes the Order Delivery Webhook URL.
  // The Order Comment Webhook URL is configured separately in the NCM Vendor Portal (/accounts/vendor/api).
  const payload = { webhook_url: deliveryWebhookUrl || '' };

  const res = await callNcmApi(db, {
    baseUrl: cfg.baseUrl,
    apiToken: cfg.apiToken,
    endpoint: '/v2/vendor/webhook',
    method: 'POST',
    body: payload,
  });

  await db.prepare(`
    UPDATE integration_ncm_settings
    SET delivery_webhook_url = ?, comment_webhook_url = COALESCE(NULLIF(?, ''), comment_webhook_url), updated_at = datetime('now')
    WHERE company_id = ?
  `).bind(deliveryWebhookUrl || '', commentWebhookUrl || '', Number(companyId || 1)).run().catch(() => {});

  return {
    success: true,
    data: res.data,
    message: 'Order Delivery Webhook URL registered on NCM via POST /api/v2/vendor/webhook! (Note: Order Comment Webhook URL must be pasted in NCM Vendor Portal > Account > API.)',
  };
}

// Mirror inbound NCM v1.4 webhooks into ncm_shipment_links + ncm_api_and_webhook_logs
export async function syncInboundNcmWebhookToSuite(db, {
  endpointType = 'DELIVERY',
  event = '',
  orderIds = [],
  payload = {},
  httpStatus = 200,
  detailOverride = null,
}) {
  try {
    await ensureNcmTables(db);
    const parsed = parseNcmWebhookPayload(endpointType, payload);
    const effectiveOrderIds = orderIds.length > 0 ? orderIds.map(String) : parsed.orderIds;
    const primaryOrderId = effectiveOrderIds[0] || null;

    await recordNcmApiLog(db, {
      type: 'INBOUND_WEBHOOK',
      endpoint: `/api/webhooks/ncm/${parsed.endpointType.toLowerCase()} (${parsed.event || event || 'event'})`,
      ncmOrderId: primaryOrderId,
      httpStatus,
      payload,
      errorDetail: detailOverride || (parsed.isTest ? 'Test Webhook Ping' : parsed.isKnownEvent ? 'Processed' : 'Acknowledged (Unknown Event)'),
    });

    if (parsed.isTest || httpStatus >= 400 || detailOverride === 'Disabled' || detailOverride === 'Duplicate') {
      return;
    }

    if (parsed.endpointType === 'DELIVERY' && parsed.isKnownEvent) {
      const isFinal = isNcmFinalStatus(parsed.normalizedStatus) ? 1 : 0;

      // rtv_delivery carries per-order delivery_charge inside orders[]
      if (parsed.event === 'rtv_delivery' && parsed.rtvOrders.length > 0) {
        for (const item of parsed.rtvOrders) {
          await db.prepare(`
            UPDATE ncm_shipment_links SET
              current_status = 'rtv-delivered',
              final_delivery_charge = COALESCE(?, final_delivery_charge),
              is_final_status = 1,
              last_synced_at = datetime('now')
            WHERE ncm_order_id = ?
          `).bind(item.delivery_charge, item.order_id).run().catch(() => {});
          await syncNcmTrackingToCoreTables(db, item.order_id, {
            status: parsed.statusLabel || 'RTV Delivered',
            normalizedStatus: 'rtv-delivered',
            latestUpdateDate: parsed.timestamp,
          }).catch(() => {});
        }
        return;
      }

      // Standard single, bulk, or parent order update
      for (const oid of effectiveOrderIds) {
        const cleanId = String(oid);
        await db.prepare(`
          UPDATE ncm_shipment_links SET
            current_status = ?,
            cod_amount = COALESCE(?, cod_amount),
            final_delivery_charge = COALESCE(?, final_delivery_charge),
            return_reason = COALESCE(?, return_reason),
            is_final_status = CASE WHEN ? = 1 THEN 1 ELSE is_final_status END,
            last_synced_at = datetime('now')
          WHERE ncm_order_id = ?
        `).bind(
          parsed.normalizedStatus,
          parsed.codCharge,
          parsed.deliveryCharge,
          parsed.returnReason,
          isFinal,
          cleanId
        ).run().catch(() => {});
        await syncNcmTrackingToCoreTables(db, cleanId, {
          status: parsed.statusLabel || parsed.event,
          normalizedStatus: parsed.normalizedStatus,
          latestUpdateDate: parsed.timestamp,
        }).catch(() => {});
      }
    }
  } catch (e) {
    console.warn('syncInboundNcmWebhookToSuite warning:', e.message);
  }
}

// ───────────────────────────────────────────────────────────────────────────
// 9. COD Settlement Requests, Financial Reports & Reconciliation Suite
// ───────────────────────────────────────────────────────────────────────────

function generateNcmCodRequestCode() {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const rnd = Math.floor(1000 + Math.random() * 9000);
  return `NCM-COD-${ymd}-${rnd}`;
}

async function appendNcmCodEvent(db, { requestId, requestCode, eventType, description, meta = null, actor = 'Admin' }) {
  await db.prepare(`
    INSERT INTO ncm_cod_request_events (request_id, request_code, event_type, description, meta_json, actor, created_at)
    VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
  `).bind(
    Number(requestId),
    String(requestCode),
    String(eventType),
    String(description),
    meta ? JSON.stringify(meta) : null,
    String(actor || 'Admin')
  ).run().catch(() => {});
}

export async function listNcmCodBankProfiles(db) {
  await ensureNcmTables(db);
  const { results = [] } = await db
    .prepare('SELECT * FROM ncm_cod_bank_profiles ORDER BY is_default DESC, id DESC')
    .all()
    .catch(() => ({ results: [] }));
  return results;
}

export async function saveNcmCodBankProfile(db, body = {}) {
  await ensureNcmTables(db);
  const label = String(body.label || body.bank_name || 'Primary Payout Account').trim();
  const paymentMethod = String(body.payment_method || 'Bank Transfer').trim();
  const bankName = String(body.bank_name || '').trim();
  const bankBranch = String(body.bank_branch || '').trim();
  const accountHolder = String(body.account_holder_name || 'R.T.C. Courier Pvt. Ltd.').trim();
  const accountNumber = String(body.account_number || '').trim();
  const senderBranch = String(body.sender_branch_name || '').trim() || null;
  const isDefault = body.is_default ? 1 : 0;

  if (!accountNumber) throw new Error('Account / Wallet number is required.');

  if (isDefault) {
    await db.prepare('UPDATE ncm_cod_bank_profiles SET is_default = 0').run().catch(() => {});
  }

  const existing = await db
    .prepare('SELECT id FROM ncm_cod_bank_profiles WHERE account_number = ? AND payment_method = ? LIMIT 1')
    .bind(accountNumber, paymentMethod)
    .first()
    .catch(() => null);

  if (existing) {
    await db.prepare(`
      UPDATE ncm_cod_bank_profiles SET
        label = ?, bank_name = ?, bank_branch = ?, account_holder_name = ?,
        sender_branch_name = ?, is_default = ?, updated_at = datetime('now')
      WHERE id = ?
    `).bind(label, bankName, bankBranch, accountHolder, senderBranch, isDefault, existing.id).run();
  } else {
    await db.prepare(`
      INSERT INTO ncm_cod_bank_profiles (
        label, payment_method, bank_name, bank_branch, account_holder_name,
        account_number, sender_branch_name, is_default, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
    `).bind(label, paymentMethod, bankName, bankBranch, accountHolder, accountNumber, senderBranch, isDefault).run();
  }

  return { profiles: await listNcmCodBankProfiles(db) };
}

export async function deleteNcmCodBankProfile(db, id) {
  await ensureNcmTables(db);
  await db.prepare('DELETE FROM ncm_cod_bank_profiles WHERE id = ?').bind(Number(id)).run();
  return { profiles: await listNcmCodBankProfiles(db) };
}

export async function getNcmCodDashboard(db) {
  await ensureNcmTables(db);
  const settings = await getNcmSettings(db, false);

  const { results: rawLinks = [] } = await db.prepare(`
    SELECT l.*, s.receiver_name AS ship_receiver_name, s.receiver_phone AS ship_receiver_phone,
           s.delivery_address AS ship_delivery_address
    FROM ncm_shipment_links l
    LEFT JOIN shipments s ON CAST(l.internal_shipment_id AS INTEGER) = s.id
    ORDER BY l.id DESC
  `).all().catch(() => ({ results: [] }));

  const { results: rawRequests = [] } = await db
    .prepare('SELECT * FROM ncm_cod_requests ORDER BY id DESC')
    .all()
    .catch(() => ({ results: [] }));

  const { results: allEvents = [] } = await db
    .prepare('SELECT * FROM ncm_cod_request_events ORDER BY id DESC LIMIT 300')
    .all()
    .catch(() => ({ results: [] }));

  const bankProfiles = await listNcmCodBankProfiles(db);

  // Map open & settled request codes per NCM order ID
  const openBatchMap = new Map();
  const settledBatchMap = new Map();
  for (const r of rawRequests) {
    let ids = [];
    try { ids = JSON.parse(r.ncm_order_ids_json || '[]'); } catch {}
    if (r.status === 'requested' || r.status === 'in_review') {
      ids.forEach((id) => openBatchMap.set(String(id), r.request_code));
    } else if (r.status === 'settled') {
      ids.forEach((id) => settledBatchMap.set(String(id), r.request_code));
    }
  }

  const allCodOrders = [];
  const eligibleOrders = [];
  const inTransitOrders = [];
  const settledOrders = [];
  let cancelledOrReturnedCount = 0;

  const senderSummaryMap = new Map();
  const ensureSenderAgg = (branch) => {
    const key = branch || settings.default_from_branch || 'Primary Account';
    if (!senderSummaryMap.has(key)) {
      senderSummaryMap.set(key, {
        sender_branch_name: key,
        eligible_count: 0,
        eligible_gross_cod: 0,
        eligible_service_charge: 0,
        eligible_net_receivable: 0,
        in_transit_count: 0,
        settled_count: 0,
      });
    }
    return senderSummaryMap.get(key);
  };

  for (const l of rawLinks) {
    const cod = Number(l.cod_amount || 0);
    if (cod <= 0) continue;
    const normStatus = normalizeNcmStatus(l.current_status);
    if (['cancelled', 'returned-to-vendor', 'rtv-delivered', 'refunded', 'disposed', 'lost-damaged'].includes(normStatus)) {
      cancelledOrReturnedCount++;
      continue;
    }

    let raw = {};
    try { raw = JSON.parse(l.raw_details_json || '{}'); } catch {}
    const charge = Number(l.final_delivery_charge || l.estimated_delivery_charge || raw.serviceCharge || 0);
    const net = Math.max(0, cod - charge);
    const orderId = String(l.ncm_order_id || '');
    const codSt = String(l.cod_settlement_status || raw.codSettlementStatus || '').trim();
    const settledOnNcm = /settled|paid|completed/i.test(codSt) || settledBatchMap.has(orderId);
    const openReqCode = openBatchMap.get(orderId) || null;
    const senderBranch = l.sender_branch_name || l.from_branch || settings.default_from_branch || 'Primary Account';

    const orderObj = {
      ncm_order_id: orderId,
      tracking_code: orderId,
      order_reference_id: l.order_reference_id,
      internal_shipment_id: l.internal_shipment_id,
      sender_branch_name: senderBranch,
      from_branch: l.from_branch,
      to_branch: l.to_branch,
      delivery_type: l.delivery_type,
      receiver_name: l.ship_receiver_name || raw.receiverName || raw.receiver_name || '',
      receiver_phone: l.ship_receiver_phone || raw.receiverPhone || raw.receiver_phone || '',
      delivery_location: l.to_branch || l.ship_delivery_address || raw.deliveryAddress || '',
      current_status: normStatus,
      cod_amount: cod,
      service_charge: charge,
      net_receivable: net,
      cod_settlement_status: codSt || (settledOnNcm ? 'Settled' : 'Not Settled'),
      is_settled: settledOnNcm,
      open_request_code: openReqCode,
      last_synced_at: l.last_synced_at,
    };

    allCodOrders.push(orderObj);
    const agg = ensureSenderAgg(senderBranch);

    if (settledOnNcm) {
      settledOrders.push(orderObj);
      agg.settled_count++;
    } else if (normStatus === 'delivered') {
      eligibleOrders.push(orderObj);
      if (!openReqCode) {
        agg.eligible_count++;
        agg.eligible_gross_cod += cod;
        agg.eligible_service_charge += charge;
        agg.eligible_net_receivable += net;
      }
    } else {
      inTransitOrders.push(orderObj);
      agg.in_transit_count++;
    }
  }

  const selectableEligible = eligibleOrders.filter((o) => !o.open_request_code);
  const eventsByReqId = new Map();
  for (const ev of allEvents) {
    if (!eventsByReqId.has(ev.request_id)) eventsByReqId.set(ev.request_id, []);
    eventsByReqId.get(ev.request_id).push(ev);
  }

  const requests = rawRequests.map((r) => {
    let ids = [];
    let snapshot = [];
    try { ids = JSON.parse(r.ncm_order_ids_json || '[]'); } catch {}
    try { snapshot = JSON.parse(r.order_snapshot_json || '[]'); } catch {}
    return {
      ...r,
      ncm_order_ids: ids,
      tracking_codes: ids,
      order_details: snapshot,
      events: eventsByReqId.get(r.id) || [],
    };
  });

  const openReqs = requests.filter((r) => r.status === 'requested' || r.status === 'in_review');
  const settledReqs = requests.filter((r) => r.status === 'settled');

  const summary = {
    eligibleOrderCount: selectableEligible.length,
    totalUnsettledDeliveredCount: eligibleOrders.length,
    eligibleGrossCod: selectableEligible.reduce((s, o) => s + o.cod_amount, 0),
    eligibleServiceCharge: selectableEligible.reduce((s, o) => s + o.service_charge, 0),
    eligibleNetReceivable: selectableEligible.reduce((s, o) => s + o.net_receivable, 0),
    inTransitOrderCount: inTransitOrders.length,
    inTransitCod: inTransitOrders.reduce((s, o) => s + o.cod_amount, 0),
    cancelledOrReturnedCount,
    pendingRequestCount: openReqs.length,
    pendingRequestedGrossCod: openReqs.reduce((s, r) => s + Number(r.total_cod_amount || 0), 0),
    pendingRequestedAmount: openReqs.reduce((s, r) => s + Number(r.net_receivable_amount || 0), 0),
    settledRequestCount: settledReqs.length,
    totalSettledAmount: settledReqs.reduce((s, r) => s + Number(r.net_receivable_amount || 0), 0),
    totalReceivedAmount: settledReqs.reduce((s, r) => s + Number(r.received_amount ?? r.net_receivable_amount ?? 0), 0),
    totalVarianceAmount: settledReqs.reduce((s, r) => s + Number(r.variance_amount || 0), 0),
    settledOnNcmCount: settledOrders.length,
    settledOnNcmNet: settledOrders.reduce((s, o) => s + o.net_receivable, 0),
  };

  return {
    environment: settings.environment,
    portalUrl: settings.environment === 'STAGING' ? 'https://demo.nepalcanmove.com' : 'https://portal.nepalcanmove.com',
    defaultOriginName: settings.default_from_branch || 'Primary Account',
    summary,
    senderAccountsSummary: Array.from(senderSummaryMap.values()),
    bankProfiles,
    eligibleOrders,
    inTransitOrders,
    settledOrders,
    allCodOrders,
    requests,
  };
}

function buildNcmTicketSummaryText(req) {
  const lines = [
    `NCM COD SETTLEMENT REQUEST — ${req.request_code}`,
    `Company: R.T.C. Courier Pvt. Ltd.`,
    `Origin Branch Account: ${req.sender_branch_name || 'Primary Account'}`,
    `Order Count: ${req.order_count}`,
    `Gross COD Collected: NPR ${Number(req.total_cod_amount || 0).toLocaleString()}`,
    `Less NCM Delivery Charges: NPR ${Number(req.total_service_charge || 0).toLocaleString()}`,
    `Net COD Receivable: NPR ${Number(req.net_receivable_amount || 0).toLocaleString()}`,
    `--- Payout Details ---`,
    `Method: ${req.payment_method || 'Bank Transfer'}`,
    `Bank / Wallet: ${req.bank_name || '—'}${req.bank_branch ? ` (${req.bank_branch})` : ''}`,
    `Account Holder: ${req.account_holder_name || '—'}`,
    `Account / Wallet No.: ${req.account_number || '—'}`,
  ];
  if (Array.isArray(req.ncm_order_ids) && req.ncm_order_ids.length > 0) {
    lines.push(`--- NCM Order IDs (${req.ncm_order_ids.length}) ---`);
    lines.push(req.ncm_order_ids.join(', '));
  }
  if (req.notes) lines.push(`Notes: ${req.notes}`);
  return lines.join('\n');
}

export async function createNcmCodRequest(db, body = {}) {
  await ensureNcmTables(db);
  const dash = await getNcmCodDashboard(db);
  const requestedIds = Array.isArray(body.ncm_order_ids || body.tracking_codes)
    ? (body.ncm_order_ids || body.tracking_codes).map((x) => String(x).trim()).filter(Boolean)
    : [];

  let orderDetails = [];
  let totalCod = 0;
  let totalCharge = 0;
  let netReceivable = 0;
  let senderBranchName = String(body.sender_branch_name || '').trim() || dash.defaultOriginName;

  if (requestedIds.length > 0) {
    const idSet = new Set(requestedIds);
    orderDetails = dash.allCodOrders.filter((o) => idSet.has(o.ncm_order_id));
    if (orderDetails.length === 0) {
      throw new Error('None of the selected NCM orders were found in the COD ledger.');
    }
    const alreadyInBatch = orderDetails.find((o) => o.open_request_code || o.is_settled);
    if (alreadyInBatch) {
      throw new Error(`Order #${alreadyInBatch.ncm_order_id} is already settled or included in batch ${alreadyInBatch.open_request_code}.`);
    }
    totalCod = orderDetails.reduce((s, o) => s + o.cod_amount, 0);
    totalCharge = orderDetails.reduce((s, o) => s + o.service_charge, 0);
    netReceivable = Math.max(0, totalCod - totalCharge);
    const branches = [...new Set(orderDetails.map((o) => o.sender_branch_name).filter(Boolean))];
    if (branches.length === 1) senderBranchName = branches[0];
  } else {
    totalCod = Math.max(0, Number(body.manual_cod_amount || 0));
    totalCharge = Math.max(0, Number(body.manual_service_charge || 0));
    netReceivable = Math.max(0, totalCod - totalCharge);
    if (totalCod <= 0) {
      throw new Error('Select delivered COD orders or provide a manual Gross COD amount.');
    }
  }

  const requestCode = generateNcmCodRequestCode();
  const actor = String(body.requested_by || 'Super Administrator').trim();

  if (body.save_bank_profile && body.account_number) {
    await saveNcmCodBankProfile(db, {
      label: body.bank_name ? `${body.bank_name} (${body.payment_method || 'Bank Transfer'})` : 'Saved Payout Account',
      payment_method: body.payment_method || 'Bank Transfer',
      bank_name: body.bank_name || '',
      bank_branch: body.bank_branch || '',
      account_holder_name: body.account_holder_name || 'R.T.C. Courier Pvt. Ltd.',
      account_number: body.account_number,
      sender_branch_name: senderBranchName,
      is_default: true,
    }).catch(() => {});
  }

  let commentNotifications = { attempted: 0, succeeded: 0, failed: 0 };
  if (body.notify_via_comments && requestedIds.length > 0) {
    const noteMsg = `COD Settlement Request ${requestCode} raised by R.T.C. Courier (Net NPR ${netReceivable.toLocaleString()}).`;
    for (const oid of requestedIds) {
      commentNotifications.attempted++;
      try {
        await addNcmOrderComment(db, oid, noteMsg);
        commentNotifications.succeeded++;
      } catch {
        commentNotifications.failed++;
      }
    }
  }

  const commentSummary =
    commentNotifications.attempted > 0
      ? `${commentNotifications.succeeded}/${commentNotifications.attempted} NCM order comments posted`
      : null;

  const ins = await db.prepare(`
    INSERT INTO ncm_cod_requests (
      request_code, ncm_order_ids_json, order_count, total_cod_amount, total_service_charge,
      net_receivable_amount, sender_branch_name, payment_method, bank_name, bank_branch,
      account_holder_name, account_number, ncm_ticket_ref, notify_via_comments,
      comment_sync_summary, status, order_snapshot_json, notes, requested_by, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'requested', ?, ?, ?, datetime('now'), datetime('now'))
  `).bind(
    requestCode,
    JSON.stringify(requestedIds),
    orderDetails.length,
    totalCod,
    totalCharge,
    netReceivable,
    senderBranchName,
    String(body.payment_method || 'Bank Transfer'),
    String(body.bank_name || ''),
    String(body.bank_branch || ''),
    String(body.account_holder_name || 'R.T.C. Courier Pvt. Ltd.'),
    String(body.account_number || ''),
    String(body.ncm_ticket_ref || ''),
    body.notify_via_comments ? 1 : 0,
    commentSummary,
    JSON.stringify(orderDetails),
    String(body.notes || ''),
    actor
  ).run();

  const newId = ins?.meta?.last_row_id;
  await appendNcmCodEvent(db, {
    requestId: newId,
    requestCode,
    eventType: 'CREATED',
    description: `Created COD settlement batch for ${orderDetails.length || 'manual'} order(s), Net Receivable NPR ${netReceivable.toLocaleString()}.`,
    meta: { totalCod, totalCharge, netReceivable, commentNotifications },
    actor,
  });

  const savedRow = await db.prepare('SELECT * FROM ncm_cod_requests WHERE id = ?').bind(newId).first();
  const reqObj = {
    ...savedRow,
    ncm_order_ids: requestedIds,
    tracking_codes: requestedIds,
    order_details: orderDetails,
  };
  const ticketSummaryText = buildNcmTicketSummaryText(reqObj);

  return {
    request: { ...reqObj, ticket_summary_text: ticketSummaryText },
    ticketSummaryText,
    commentNotifications,
  };
}

export async function updateNcmCodRequest(db, requestId, body = {}) {
  await ensureNcmTables(db);
  const req = await db.prepare('SELECT * FROM ncm_cod_requests WHERE id = ?').bind(Number(requestId)).first();
  if (!req) throw new Error('NCM COD settlement request not found.');

  const actor = String(body.actor || body.settled_by || 'Super Administrator').trim();
  const nextStatus = body.status || req.status;
  const ticketRef = body.ncm_ticket_ref !== undefined ? String(body.ncm_ticket_ref).trim() : req.ncm_ticket_ref;
  const bankRef = body.bank_reference_no !== undefined ? String(body.bank_reference_no).trim() : req.bank_reference_no;
  const remarks = body.settlement_remarks !== undefined ? String(body.settlement_remarks).trim() : req.settlement_remarks;

  let receivedAmt = req.received_amount;
  let varianceAmt = req.variance_amount || 0;
  let settledAt = req.settled_at;
  let settledBy = req.settled_by;

  if (nextStatus === 'settled') {
    receivedAmt = body.received_amount !== undefined ? Number(body.received_amount) : Number(req.net_receivable_amount || 0);
    varianceAmt = Number((receivedAmt - Number(req.net_receivable_amount || 0)).toFixed(2));
    settledAt = new Date().toISOString();
    settledBy = actor;
  } else if (nextStatus === 'requested' && req.status !== 'requested') {
    settledAt = null;
    settledBy = null;
  }

  await db.prepare(`
    UPDATE ncm_cod_requests SET
      status = ?, ncm_ticket_ref = ?, bank_reference_no = ?, received_amount = ?,
      variance_amount = ?, settlement_remarks = ?, settled_by = ?, settled_at = ?,
      updated_at = datetime('now')
    WHERE id = ?
  `).bind(nextStatus, ticketRef, bankRef, receivedAmt, varianceAmt, remarks, settledBy, settledAt, req.id).run();

  if (nextStatus === 'settled') {
    let ids = [];
    try { ids = JSON.parse(req.ncm_order_ids_json || '[]'); } catch {}
    for (const oid of ids) {
      await db.prepare(`
        UPDATE ncm_shipment_links SET cod_settlement_status = 'Settled', last_synced_at = datetime('now')
        WHERE ncm_order_id = ?
      `).bind(String(oid)).run().catch(() => {});
    }
  }

  await appendNcmCodEvent(db, {
    requestId: req.id,
    requestCode: req.request_code,
    eventType: nextStatus !== req.status ? `STATUS_${String(nextStatus).toUpperCase()}` : 'UPDATED',
    description:
      nextStatus === 'settled'
        ? `Batch reconciled & marked Settled (Received NPR ${Number(receivedAmt || 0).toLocaleString()}, Bank Ref: ${bankRef || '—'}).`
        : nextStatus !== req.status
        ? `Batch status changed from ${req.status} to ${nextStatus}.`
        : `Updated NCM Ticket Ref to "${ticketRef || '—'}".`,
    meta: { status: nextStatus, bankRef, receivedAmt, varianceAmt, ticketRef },
    actor,
  });

  return db.prepare('SELECT * FROM ncm_cod_requests WHERE id = ?').bind(req.id).first();
}

export async function syncNcmCodStatuses(db, limit = 30, { senderBranch = '' } = {}) {
  await ensureNcmTables(db);
  let q = `
    SELECT * FROM ncm_shipment_links
    WHERE cod_amount > 0 AND ncm_order_id IS NOT NULL AND ncm_order_id != ''
      AND COALESCE(cod_settlement_status, '') NOT LIKE '%Settled%'
  `;
  const params = [];
  if (senderBranch) {
    q += ' AND LOWER(COALESCE(sender_branch_name, from_branch)) = LOWER(?)';
    params.push(senderBranch);
  }
  q += ' ORDER BY last_synced_at ASC LIMIT ?';
  params.push(Math.min(100, Math.max(1, Number(limit || 30))));

  const { results: links = [] } = await db.prepare(q).bind(...params).all().catch(() => ({ results: [] }));
  let syncedCount = 0;
  for (const l of links) {
    try {
      await trackNcmOrder(db, l.ncm_order_id);
      syncedCount++;
    } catch {}
  }

  // Check if any open COD requests are now fully settled on NCM
  const autoSettledRequests = [];
  const { results: openReqs = [] } = await db
    .prepare("SELECT * FROM ncm_cod_requests WHERE status IN ('requested', 'in_review')")
    .all()
    .catch(() => ({ results: [] }));

  for (const r of openReqs) {
    let ids = [];
    try { ids = JSON.parse(r.ncm_order_ids_json || '[]'); } catch {}
    if (ids.length === 0) continue;
    const placeholders = ids.map(() => '?').join(',');
    const { results: rows = [] } = await db
      .prepare(`SELECT cod_settlement_status FROM ncm_shipment_links WHERE ncm_order_id IN (${placeholders})`)
      .bind(...ids)
      .all()
      .catch(() => ({ results: [] }));
    if (rows.length === ids.length && rows.every((x) => /settled|paid|completed/i.test(String(x.cod_settlement_status || '')))) {
      await updateNcmCodRequest(db, r.id, {
        status: 'settled',
        received_amount: r.net_receivable_amount,
        settlement_remarks: 'Auto-settled after live NCM payment_status verification.',
        actor: 'NCM Live Sync',
      });
      autoSettledRequests.push(r.request_code);
    }
  }

  return {
    totalChecked: links.length,
    syncedCount,
    autoSettledRequests,
  };
}

export async function syncSingleNcmCodRequest(db, requestId, actor = 'Super Administrator') {
  await ensureNcmTables(db);
  const req = await db.prepare('SELECT * FROM ncm_cod_requests WHERE id = ?').bind(Number(requestId)).first();
  if (!req) throw new Error('COD Request batch not found.');

  let ids = [];
  try { ids = JSON.parse(req.ncm_order_ids_json || '[]'); } catch {}
  let syncedCount = 0;
  let settledCount = 0;

  for (const oid of ids) {
    try {
      const tracked = await trackNcmOrder(db, oid);
      syncedCount++;
      if (/settled|paid|completed/i.test(String(tracked.codSettlementStatus || ''))) {
        settledCount++;
      }
    } catch {}
  }

  let autoSettled = false;
  if (ids.length > 0 && settledCount === ids.length && req.status !== 'settled') {
    await updateNcmCodRequest(db, req.id, {
      status: 'settled',
      received_amount: req.net_receivable_amount,
      settlement_remarks: 'Auto-settled via live NCM batch sync.',
      actor,
    });
    autoSettled = true;
  }

  return { totalChecked: ids.length, syncedCount, settledCount, autoSettled };
}

export async function pushCommentsForNcmCodRequest(db, requestId, body = {}) {
  await ensureNcmTables(db);
  const req = await db.prepare('SELECT * FROM ncm_cod_requests WHERE id = ?').bind(Number(requestId)).first();
  if (!req) throw new Error('COD Request batch not found.');

  let ids = [];
  try { ids = JSON.parse(req.ncm_order_ids_json || '[]'); } catch {}
  const msg = String(body.message || '').trim() ||
    `COD Settlement Follow-up (${req.request_code}): Net NPR ${Number(req.net_receivable_amount || 0).toLocaleString()} — R.T.C. Courier.`;

  const stats = { attempted: 0, succeeded: 0, failed: 0 };
  for (const oid of ids) {
    stats.attempted++;
    try {
      await addNcmOrderComment(db, oid, msg);
      stats.succeeded++;
    } catch {
      stats.failed++;
    }
  }

  const summaryStr = `${stats.succeeded}/${stats.attempted} NCM order comments posted`;
  await db.prepare('UPDATE ncm_cod_requests SET comment_sync_summary = ?, updated_at = datetime(\'now\') WHERE id = ?')
    .bind(summaryStr, req.id)
    .run()
    .catch(() => {});

  await appendNcmCodEvent(db, {
    requestId: req.id,
    requestCode: req.request_code,
    eventType: 'COMMENT_PUSH',
    description: `Pushed NCM order comments: ${summaryStr}.`,
    meta: stats,
    actor: body.actor || 'Super Administrator',
  });

  return { commentNotifications: stats };
}
