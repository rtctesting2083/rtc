// =========================================================================
// functions/api/carriers/dhl/errorMapper.js
// Normalized Error & Warning Catalog for MyDHL API v3.4.1 (Sections 16-32)
// Maps HTTP statuses, network/timeout faults, and DHL codes into structured
// API & UI-friendly responses so failed calls never crash the application.
// =========================================================================

// Section 16: HTTP Status Code Semantics
export const DHL_HTTP_STATUS_MAP = {
  200: { category: 'SUCCESS', retryable: false, summary: 'Request succeeded.' },
  201: { category: 'SUCCESS', retryable: false, summary: 'Resource created successfully.' },
  400: { category: 'VALIDATION', retryable: false, summary: 'Malformed request syntax or invalid parameter(s).' },
  401: {
    category: 'AUTH',
    retryable: false,
    summary: 'Authentication failed. Check DHL_API_KEY / DHL_API_SECRET (if password was recently rotated in DHL Developer Portal, update the secret immediately).',
  },
  403: {
    category: 'AUTHORIZATION',
    retryable: false,
    summary: 'Access forbidden. Your DHL API user or account is not authorized for this endpoint or service.',
  },
  404: { category: 'NOT_FOUND', retryable: false, summary: 'Requested DHL resource, shipment, or pickup was not found.' },
  422: {
    category: 'BUSINESS_RULE',
    retryable: false,
    summary: 'Request format was valid, but DHL Express rejected it due to semantic/business validation rules.',
  },
  429: {
    category: 'RATE_LIMIT',
    retryable: true,
    summary: 'MyDHL API rate limit exceeded (UAT sandbox allows 500 calls/day). Retry later.',
  },
  500: { category: 'SERVER_ERROR', retryable: true, summary: 'DHL Express server encountered an unexpected error. Retry shortly.' },
  502: { category: 'UPSTREAM_ERROR', retryable: true, summary: 'DHL API gateway bad response. Retry shortly.' },
  503: { category: 'UNAVAILABLE', retryable: true, summary: 'DHL Express service temporarily unavailable. Retry shortly.' },
  504: { category: 'TIMEOUT', retryable: true, summary: 'DHL Express gateway timed out. Retry shortly.' },
};

// Sections 17-32: Official MyDHL API v3.4.1 Error & Warning Code Catalog
export const DHL_ERROR_CATALOG = {
  // Section 17: General Errors
  '999': { category: 'SERVER_ERROR', retryable: true, userMessage: 'DHL internal process failure occurred. Save the Process ID for DHL support.' },
  '9001': { category: 'VALIDATION', retryable: false, userMessage: 'Invalid x-version header value. Expected MyDHL API version (e.g. 3.4.1).' },

  // Sections 18, 21, 23, 25, 26, 27, 28, 29, 32: Auth & Account Errors
  '801': { category: 'ACCOUNT', retryable: false, userMessage: 'DHL account number is not found or invalid. Check the 9-digit shipper/payer account.' },
  '803': { category: 'AUTHORIZATION', retryable: false, userMessage: 'Account is not allowed for this DHL service. Contact your DHL Express representative.' },
  '996': { category: 'PRODUCT', retryable: false, userMessage: 'Requested DHL product(s) are not available for your search criteria.' },
  '997': { category: 'VALIDATION', retryable: false, userMessage: 'Invalid registration number typeCode for this party or country.' },
  '998': {
    category: 'ACCOUNT_OR_DATE',
    retryable: false,
    userMessage: 'Invalid DHL account number, account not enabled for Paperless Trade (PLT), or shipment date is in the past / >10 days in the future.',
  },
  '8001': { category: 'ACCOUNT', retryable: false, userMessage: 'DHL account number is not found or invalid.' },
  '8003': { category: 'AUTHORIZATION', retryable: false, userMessage: 'Account not allowed for this DHL service. Contact your DHL Express representative.' },
  '8007': { category: 'ACCOUNT', retryable: false, userMessage: 'The Shipper Account number is invalid.' },
  '8032': { category: 'AUTHORIZATION', retryable: false, userMessage: 'API credentials are not authorized to use this DHL service. Contact your DHL Express representative.' },
  '8035': { category: 'ACCOUNT', retryable: false, userMessage: 'Product code does not match the account network type code.' },
  '8036': { category: 'ACCOUNT', retryable: false, userMessage: 'Product code is not allowed for this account network type.' },
  '8037': { category: 'BILLING', retryable: false, userMessage: 'Provided billing term is not allowed for this shipment.' },
  '8038': { category: 'BILLING', retryable: false, userMessage: 'Duties/Taxes (DUT) purpose account cannot be used as the Freight Payer account.' },

  // Sections 18 & 21: Product, Rating, Value-Added Service Errors
  '1001': { category: 'PRODUCT', retryable: false, userMessage: 'No DHL Express products are available based on your shipment criteria.' },
  '1003': { category: 'PICKUP', retryable: false, userMessage: 'DHL pickup service is not provided on the requested day.' },
  '1004': { category: 'ROUTE', retryable: false, userMessage: 'Selected DHL product is not available between this origin and destination.' },
  '6016': { category: 'VALIDATION', retryable: false, userMessage: 'Invalid combination of value-added services request parameters.' },
  '6017': { category: 'VALIDATION', retryable: false, userMessage: 'Selected DHL value-added services cannot be combined together.' },
  '6018': { category: 'VALIDATION', retryable: false, userMessage: 'A requested DHL value-added service requires an additional dependent service.' },
  '6019': { category: 'VALIDATION', retryable: false, userMessage: 'Value-added service group cannot be used when required services are specified.' },
  '6020': { category: 'VALIDATION', retryable: false, userMessage: 'DHL strict schema/business validation failed.' },
  '6021': { category: 'VALIDATION', retryable: false, userMessage: 'Service dependency rule violated — choose exactly one service from the required group.' },
  '6022': { category: 'VALIDATION', retryable: false, userMessage: 'Invalid manufacturerCountry code on a line item.' },
  '6023': { category: 'VALIDATION', retryable: false, userMessage: 'Provide exactly one product code when requesting sortCodes.' },

  // Section 20: ePOD Errors
  '100000': { category: 'SUCCESS', retryable: false, userMessage: 'ePOD operation finished successfully.' },
  '100002': { category: 'VALIDATION', retryable: false, userMessage: 'Request validation failed (check Dangerous Goods Content ID / Dry Ice weight / UN code or ePOD fields).' },
  '100010': { category: 'VALIDATION', retryable: false, userMessage: 'Account number and customer role are required to retrieve ePOD details.' },

  // Section 21, 23, 24: Create Shipment, PLT, Document Upload & Invoice Errors
  '7003': { category: 'DOCUMENT', retryable: false, userMessage: 'Invalid document image content. Provide valid base64-encoded PDF/image data.' },
  '7004': { category: 'DOCUMENT', retryable: false, userMessage: 'Invalid signature image data. Provide valid base64 image.' },
  '7005': { category: 'DOCUMENT', retryable: false, userMessage: 'Invalid customer logo image data.' },
  '7007': { category: 'PLT', retryable: false, userMessage: 'Paperless Trade (PLT) requires valueAddedServices serviceCode "WY" or "PK".' },
  '7008': { category: 'PRODUCT', retryable: false, userMessage: 'Requested product is not compatible with one or more selected value-added services.' },
  '7009': { category: 'DOCUMENT', retryable: false, userMessage: 'Customer logo image exceeds maximum allowed size.' },
  '7011': { category: 'VALIDATION', retryable: false, userMessage: 'Email address is required for shipment email notification.' },
  '7012': { category: 'PLT', retryable: false, userMessage: 'Your account is not authorized for Paperless Trade (PLT). Contact DHL account manager.' },
  '7013': { category: 'PICKUP', retryable: false, userMessage: 'Pickup is unavailable for the requested date/time due to local cutoff or non-operating hours. Use the next earliest available pickup window.' },
  '7014': { category: 'AUTHORIZATION', retryable: false, userMessage: 'Shipment consolidation / multi-piece addition is not enabled for the shipper country.' },
  '7015': { category: 'PLT', retryable: false, userMessage: 'DocumentImages cannot be combined with Packages in this request.' },
  '7017': { category: 'VALIDATION', retryable: false, userMessage: 'Exceeded maximum pieces allowed for a single DHL shipment.' },
  '7018': { category: 'PLT', retryable: false, userMessage: 'Image upload is only supported for Paperless Trade (PLT) shipments.' },
  '7019': { category: 'VALIDATION', retryable: false, userMessage: 'Invalid email address format provided.' },
  '7021': { category: 'VALIDATION', retryable: false, userMessage: 'Invalid piece customerReference typeCode.' },
  '7022': { category: 'VALIDATION', retryable: false, userMessage: 'Piece weight is below the DHL minimum weight.' },
  '7023': { category: 'CUSTOMS', retryable: false, userMessage: 'Declared customs value is below the minimum required value.' },
  '7024': { category: 'PLT', retryable: false, userMessage: 'PLT document file is too large or unsupported format (use PDF, JPG, or PNG).' },
  '7025': { category: 'PLT', retryable: false, userMessage: 'Document image exceeds maximum allowed file size.' },
  '7027': { category: 'PLT', retryable: true, userMessage: 'Failed to upload Paperless Trade (PLT) document image. Check file and retry.' },
  '7028': { category: 'CUSTOMS', retryable: false, userMessage: 'Line item net weight is below minimum allowed weight.' },
  '7030': { category: 'LABEL', retryable: false, userMessage: 'allDocumentsInOneImage is only supported for PDF encodingFormat.' },
  '7031': { category: 'PLT', retryable: false, userMessage: 'Document image upload is no longer possible for this shipment at its current stage.' },
  '7032': { category: 'CUSTOMS', retryable: false, userMessage: 'Commercial invoice image requested, so exportDeclaration.invoice fields must be provided.' },
  '7034': { category: 'VALIDATION', retryable: false, userMessage: 'Line item unit price is below minimum value, or shipment was already scanned by DHL (cannot add piece).' },
  '7036': { category: 'LABEL', retryable: false, userMessage: 'A4 label fitting is only available when encodingFormat is PDF.' },
  '7037': { category: 'PICKUP', retryable: false, userMessage: 'Customer account is not authorized to request courier pickup.' },
  '7069': { category: 'CUSTOMS', retryable: false, userMessage: 'Invalid line item unitOfMeasurement code.' },
  '7070': { category: 'VALIDATION', retryable: false, userMessage: 'Invalid business party or shipment reference typeCode.' },
  '7071': { category: 'CUSTOMS', retryable: false, userMessage: 'Invalid invoice customs document typeCode.' },
  '7072': { category: 'CUSTOMS', retryable: false, userMessage: 'Invalid exportReasonType value.' },
  '7073': { category: 'CUSTOMS', retryable: false, userMessage: 'Duplicate invoice customerReference typeCode (only MRN permits multiples).' },
  '7074': { category: 'CUSTOMS', retryable: false, userMessage: 'Invalid invoice customerReference typeCode.' },
  '7075': { category: 'CUSTOMS', retryable: false, userMessage: 'Duplicate additionalCharges typeCode.' },
  '7076': { category: 'CUSTOMS', retryable: false, userMessage: 'Invalid additionalCharges typeCode.' },
  '7077': { category: 'CUSTOMS', retryable: false, userMessage: 'Duplicate line item customerReference typeCode.' },
  '7078': { category: 'CUSTOMS', retryable: false, userMessage: 'Invalid line item customerReference typeCode.' },
  '7079': { category: 'CUSTOMS', retryable: false, userMessage: 'Invalid line item customs document typeCode.' },
  '7080': { category: 'CUSTOMS', retryable: false, userMessage: 'placeOfIncoterm is required in exportDeclaration.' },
  '7096': { category: 'NOT_FOUND', retryable: false, userMessage: 'Provided Shipment Identification / Waybill Number is invalid.' },
  '7097': { category: 'CUSTOMS', retryable: false, userMessage: 'Exceeded maximum number of invoices allowed for a single shipment.' },
  '7098': { category: 'CUSTOMS', retryable: false, userMessage: 'Duplicate invoice number found in request.' },
  '7099': { category: 'CUSTOMS', retryable: false, userMessage: 'Missing Shipper Reference (typeCode = "CU") in invoice customerReferences.' },
  '7114': { category: 'CUSTOMS', retryable: false, userMessage: 'Missing line item Net Weight or Gross Weight.' },
  '7115': { category: 'AUTHORIZATION', retryable: false, userMessage: 'Upload Invoice Data is not enabled for your DHL API username.' },
  '7116': { category: 'VALIDATION', retryable: false, userMessage: 'Duplicate registration number typeCode for customer party.' },
  '7119': { category: 'CUSTOMS', retryable: false, userMessage: 'Invalid Incoterm value provided.' },
  '7120': { category: 'PLT', retryable: false, userMessage: 'Paperless Trade requires either Commercial Invoice generation (imageOptions typeCode="invoice") or attached documentImages.' },
  '7121': { category: 'CUSTOMS', retryable: false, userMessage: 'Export Declaration is mandatory because the selected DHL product is dutiable.' },
  '7122': { category: 'LABEL', retryable: false, userMessage: 'Invalid Commercial Invoice templateName.' },
  '7126': { category: 'LABEL', retryable: false, userMessage: 'Use COMMERCIAL_INVOICE_P_10 or COMMERCIAL_INVOICE_L_10 to display Import Duties/Taxes.' },
  '7128': { category: 'VALIDATION', retryable: false, userMessage: 'Invalid registration number issuerCountryCode.' },
  '7129': { category: 'CUSTOMS', retryable: false, userMessage: 'Invalid manufacturerCountry code on export line item.' },
  '7132': { category: 'DANGEROUS_GOODS', retryable: false, userMessage: 'Combined dangerous goods custom descriptions exceed 1000 characters.' },
  '7136': { category: 'CUSTOMS', retryable: false, userMessage: 'Duplicate line item number in exportDeclaration.' },
  '7139': { category: 'CUSTOMS', retryable: false, userMessage: 'declaredValueCurrency is required for customs declarable shipments.' },
  '7140': { category: 'CUSTOMS', retryable: false, userMessage: 'Incoterm is required for customs declarable shipments.' },
  '7143': { category: 'VALIDATION', retryable: false, userMessage: 'Shipment description must contain at least 3 characters.' },
  '7144': { category: 'CUSTOMS', retryable: false, userMessage: 'Export line item description must contain at least 3 characters.' },
  '7145': { category: 'CUSTOMS', retryable: false, userMessage: 'declaredValueCurrency is required when declaredValue or exportDeclaration is provided.' },
  '7156': { category: 'CUSTOMS', retryable: false, userMessage: 'Line item description contains disallowed special characters.' },
  '7160': { category: 'VALIDATION', retryable: false, userMessage: 'Each package must include either a DHL package typeCode or positive dimensions (L×W×H).' },
  '7162': { category: 'CUSTOMS', retryable: false, userMessage: 'Missing Net Weight or Gross Weight on an export line item.' },
  '7163': { category: 'NOT_FOUND', retryable: false, userMessage: 'Add Piece failed: shipment information not found.' },
  '7164': { category: 'ACCOUNT', retryable: false, userMessage: 'Add Piece failed: shipper account number does not match the original shipment.' },
  '7165': { category: 'VALIDATION', retryable: false, userMessage: 'Add Piece failed: productCode does not match the original shipment.' },
  '7167': { category: 'VALIDATION', retryable: false, userMessage: 'Add Piece failed: only one package may have isThisTheLastPackageAdded=true.' },
  '7168': { category: 'VALIDATION', retryable: false, userMessage: 'Add Piece failed: isThisTheLastPackageAdded=true must be on the package with the largest referenceNumber.' },
  '7170': { category: 'AUTHORIZATION', retryable: false, userMessage: 'Add Piece API is not enabled for your DHL API username.' },
  '7182': { category: 'ADDRESS', retryable: false, userMessage: 'Provided address does not meet DHL minimum address validation requirements.' },

  // Section 25: Get Image Errors
  '1501': { category: 'NOT_FOUND', retryable: false, userMessage: 'Invalid Shipment Identification Number for image retrieval.' },
  '1502': { category: 'VALIDATION', retryable: false, userMessage: 'Too many document typeCode parameters requested.' },
  '1504': { category: 'NOT_FOUND', retryable: false, userMessage: 'No document images found for this shipment and criteria.' },
  '1505': { category: 'NOT_FOUND', retryable: false, userMessage: 'Unable to query document because shipment data was not found.' },
  '1506': { category: 'VALIDATION', retryable: false, userMessage: 'TIFF format cannot be combined with allInOnePDF=true.' },
  '1507': { category: 'VALIDATION', retryable: false, userMessage: 'Invalid DocumentTypeName requested.' },
  '1509': { category: 'AUTHORIZATION', retryable: false, userMessage: 'Requested DocumentTypeName is not allowed for your API user.' },
  '1511': { category: 'ACCOUNT', retryable: false, userMessage: 'Either Shipper Account Number or Payer Account Number must be provided.' },

  // Section 26: Tracking Errors
  '1011': { category: 'AUTHORIZATION', retryable: false, userMessage: 'Insufficient permissions to view controlled access tracking data.' },
  '1012': { category: 'AUTHORIZATION', retryable: false, userMessage: 'requestControlledAccessData is not enabled for your username.' },
  '1013': { category: 'ACCOUNT', retryable: false, userMessage: 'Either Shipper Account Number or Payer Account Number is required for this tracking query.' },

  // Section 27: Pickup Errors
  '5001': { category: 'PICKUP', retryable: false, userMessage: 'Pickup request is past the local booking cutoff time.' },
  '5002': { category: 'PICKUP', retryable: false, userMessage: 'Pickup time window is too narrow between ready time and close time.' },
  '5003': { category: 'PICKUP', retryable: false, userMessage: 'Pickup time window overlap with courier window is too small.' },
  '5004': { category: 'PICKUP', retryable: false, userMessage: 'Pickup request must allow enough lead time before location close time.' },
  '5005': { category: 'PICKUP', retryable: false, userMessage: 'Pickup window outside available cutoff. Check the next earliest available pickup date/time.' },
  '5006': { category: 'PICKUP', retryable: false, userMessage: 'Pickup is not allowed on the selected date (weekend/holiday).' },
  '5007': { category: 'PICKUP', retryable: false, userMessage: 'Recipient address is required for remote pickup booking.' },
  '5013': { category: 'PICKUP', retryable: false, userMessage: 'At least one package detail is required to schedule a pickup.' },
  '5018': { category: 'PICKUP', retryable: false, userMessage: 'Shipper account number is required for pickup booking.' },
  '5019': { category: 'PICKUP', retryable: false, userMessage: 'Pickup / shipment date cannot be in the past.' },
  '5020': { category: 'PICKUP', retryable: false, userMessage: 'Pickup / shipment date cannot be more than 10 days in the future.' },
  '5021': { category: 'PICKUP', retryable: false, userMessage: 'Pickup location close time must be formatted as HH:MM (e.g. 17:30).' },
  '5022': { category: 'PICKUP', retryable: false, userMessage: 'Pickup timestamp format is invalid (expected ISO-8601 with GMT offset).' },
  '5023': { category: 'PICKUP', retryable: false, userMessage: 'Pickup close time cannot be earlier than ready/shipment time.' },
  '5555': { category: 'NOT_FOUND', retryable: false, userMessage: 'Pickup update failed: dispatch confirmation number was not found.' },
  '5556': { category: 'ACCOUNT', retryable: false, userMessage: 'Original shipper account number does not match the pickup booking.' },
  '5557': { category: 'VALIDATION', retryable: false, userMessage: 'Original shipper account number is required to update a pickup.' },

  // Section 29: Address API Errors
  '3001': { category: 'ADDRESS', retryable: false, userMessage: 'DHL service area for this address is currently suspended.' },
  '3002': { category: 'ADDRESS', retryable: false, userMessage: 'DHL service area for this address is currently unavailable.' },
  '3003': { category: 'ADDRESS', retryable: false, userMessage: 'DHL service area for this address is not yet open.' },
  '3004': { category: 'ADDRESS', retryable: false, userMessage: 'DHL service area for this address is closed.' },
  '3006': { category: 'ADDRESS', retryable: false, userMessage: 'Origin country code could not be found.' },
  '3007': { category: 'ADDRESS', retryable: false, userMessage: 'Origin or destination location is invalid. Verify city and postal code.' },
  '3008': { category: 'ADDRESS', retryable: false, userMessage: 'Postal code not found. Check the country-specific postcode format (Section 1).' },
  '3009': { category: 'ADDRESS', retryable: false, userMessage: 'DHL address validation failed for this location.' },
  '3010': { category: 'ADDRESS', retryable: false, userMessage: 'At least a city name or postal code is required.' },
  '3011': { category: 'ADDRESS', retryable: false, userMessage: 'DHL Express service is unavailable for the given origin address.' },

  // Landed Cost / GTS Errors (200000 - 210000)
  '200000': { category: 'LANDED_COST', retryable: false, userMessage: 'Invalid Landed Cost / GTS request field (check country, currency, dimensions, HS code, or shipment purpose).' },
  '200001': { category: 'LANDED_COST', retryable: false, userMessage: 'At least one item has an invalid HS / commodity code.' },
  '200002': { category: 'LANDED_COST', retryable: false, userMessage: 'At least one item is prohibited for the destination country.' },
  '200003': { category: 'LANDED_COST', retryable: false, userMessage: 'Required Landed Cost field is missing or UOM is unsupported.' },
  '200004': { category: 'LANDED_COST', retryable: false, userMessage: 'Requested preferential tariff rate was not found for this lane/HS code.' },
  '200005': { category: 'LANDED_COST', retryable: false, userMessage: 'Requested trade regime rate not found or expired.' },
  '200101': { category: 'LANDED_COST', retryable: true, userMessage: 'GTS duty & tax calculation failed (or full import HS code is required).' },
  '200102': { category: 'LANDED_COST', retryable: false, userMessage: 'At least one line item encountered an issue during landed cost estimation.' },
  '210000': { category: 'LANDED_COST', retryable: true, userMessage: 'DHL DCT failed to calculate freight charge for landed cost.' },

  // Rating / Create Shipment Limits & Capabilities (410101 - 420506)
  '410101': { category: 'LIMIT', retryable: false, userMessage: 'Total shipment weight exceeds DHL maximum limit for this product.' },
  '410102': { category: 'LIMIT', retryable: false, userMessage: 'Shipment height exceeds maximum limit.' },
  '410103': { category: 'LIMIT', retryable: false, userMessage: 'Shipment length exceeds maximum limit.' },
  '410104': { category: 'LIMIT', retryable: false, userMessage: 'Shipment width exceeds maximum limit (or invalid parameter combination).' },
  '410105': { category: 'PRODUCT', retryable: false, userMessage: 'Requested DHL product(s) are not available.' },
  '410106': { category: 'LIMIT', retryable: false, userMessage: 'Individual piece weight exceeds maximum limit.' },
  '410107': { category: 'LIMIT', retryable: false, userMessage: 'Individual piece height exceeds maximum limit.' },
  '410108': { category: 'LIMIT', retryable: false, userMessage: 'Individual piece length exceeds maximum limit.' },
  '410109': { category: 'LIMIT', retryable: false, userMessage: 'Individual piece width exceeds maximum limit.' },
  '410118': { category: 'LIMIT', retryable: false, userMessage: 'Maximum number of pieces exceeded.' },
  '410123': { category: 'LIMIT', retryable: false, userMessage: 'Maximum shipment declared value exceeded.' },
  '410135': { category: 'PRODUCT', retryable: false, userMessage: 'Requested product is not available at the origin location.' },
  '410136': { category: 'PRODUCT', retryable: false, userMessage: 'Requested product is not available at the destination location.' },
  '410201': { category: 'PICKUP', retryable: false, userMessage: 'Pickup service is not provided on this day.' },
  '410202': { category: 'PICKUP', retryable: false, userMessage: 'Pickup date is outside the allowed booking window.' },
  '410203': { category: 'PICKUP', retryable: false, userMessage: 'Ready time is outside the local DHL pickup window.' },
  '410301': { category: 'ROUTE', retryable: false, userMessage: 'DHL Express product is not available between this origin and destination.' },
  '410304': { category: 'PRODUCT', retryable: false, userMessage: 'No DHL Express products are available for this lane and package.' },
  '410928': { category: 'PICKUP', retryable: false, userMessage: 'Pickup booking adapter error (cutoff, holiday, weekend, credit standing, or insufficient notice).' },
  '420501': { category: 'ADDRESS', retryable: false, userMessage: 'Origin country code could not be found.' },
  '420502': { category: 'ADDRESS', retryable: false, userMessage: 'Destination country code could not be found.' },
  '420503': { category: 'ACCOUNT', retryable: false, userMessage: 'Payment country code could not be found.' },
  '420504': { category: 'ADDRESS', retryable: false, userMessage: 'Origin location (city/postcode) is invalid.' },
  '420505': { category: 'ADDRESS', retryable: false, userMessage: 'Destination location (city/postcode) is invalid.' },
  '420506': { category: 'ADDRESS', retryable: false, userMessage: 'Postcode not found. Verify the country-specific postal code format (Section 1).' },
};

// Sections 19, 22, 30: Official DHL Warning Codes
export const DHL_WARNING_CATALOG = {
  '3998': 'Address partial match found — verify suggested DHL service area.',
  '3999': 'Multiple address matches found — review candidate postal codes/cities.',
  '6994': 'Account-specific pickup functionality skipped due to duplicated shipper/payer account.',
  '6995': 'Account-specific pickup cutoff time is invalid.',
  '6996': 'Account-specific pickup cutoff time is before pickup window start.',
  '6997': 'Outbound and inbound sort codes could not be found.',
  '7978': 'Export declaration data was ignored because PM service code was used.',
  '7986': 'BypassPLTError ignored or shipment description was not validated.',
  '7987': 'BypassPLTError ignored — service code WY is required to bypass PLT lane validation.',
  '7988': 'Hardcopy customs paperwork must be printed and affixed to the package.',
  '7989': 'Piece Identification Number Data Identifier ignored (set UseOwnPieceIdentificationNumber=Y).',
  '7990': 'Rendered commercial invoice PDF may omit additional shipping roles.',
  '7991': 'Rate lookup unavailable during shipment creation; no charges returned in response.',
  '7992': 'State/Province code was automatically normalized to valid GREF code.',
  '7993': 'No estimated delivery date was returned by DHL.',
  '7995': 'No shipping charges returned in shipment response.',
  '7996': 'Destination country does not support On Demand Delivery (ODD).',
  '200030': 'Standard duty not applicable for the supplied HS code.',
  '200031': 'Standard duty not applicable — tariff code may be prohibited at destination.',
  '200200': 'Duty calculation skipped because full import HS code was not available.',
  '200201': 'Landed cost estimated using full import HS code retrieved from product catalog.',
  '200202': 'Ballpark landed cost estimate returned.',
  '200203': 'Provided HS code is not a full import HS code; ballpark landed cost estimated using 6-digit HS code.',
  '200204': 'Provided HS code invalid; landed cost estimated using catalog HS code.',
  '200205': 'Provided HS code invalid; ballpark landed cost returned.',
};

/**
 * Extracts and enriches warning arrays from any MyDHL API v3.4.1 JSON response.
 */
export function normalizeDhlWarnings(responseData) {
  if (!responseData || typeof responseData !== 'object') return [];
  const rawWarnings = Array.isArray(responseData.warnings) ? responseData.warnings : [];
  return rawWarnings.map((w) => {
    const text = typeof w === 'string' ? w : w?.message || w?.detail || JSON.stringify(w);
    const codeMatch = String(text).match(/^(\d{4,6})\s*[:\-–]?\s*(.*)$/);
    const code = (typeof w === 'object' && w?.code ? String(w.code) : codeMatch?.[1]) || null;
    return {
      code,
      message: text,
      hint: code && DHL_WARNING_CATALOG[code] ? DHL_WARNING_CATALOG[code] : null,
    };
  });
}

/**
 * Normalizes any MyDHL API error payload, HTTP status, or network/timeout exception
 * into a safe, predictable error object that never crashes callers.
 */
export function normalizeDhlError({
  httpStatus = 500,
  responseBody = null,
  networkError = null,
  operation = 'dhl_request',
  messageReference = null,
} = {}) {
  // Handle network / AbortController timeout errors
  if (networkError) {
    const isTimeout =
      networkError.name === 'AbortError' ||
      /timeout|timed out|aborted/i.test(String(networkError.message || ''));
    return {
      success: false,
      operation,
      httpStatus: isTimeout ? 504 : 502,
      category: isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR',
      retryable: true,
      dhlErrorCode: isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR',
      title: isTimeout ? 'DHL API Request Timed Out' : 'DHL API Network Error',
      error: isTimeout
        ? 'The MyDHL API request timed out. Existing domestic workflows are unaffected; please retry shortly.'
        : `Unable to reach MyDHL API: ${networkError.message || 'Network failure'}.`,
      additionalDetails: [],
      messageReference,
    };
  }

  const httpMeta = DHL_HTTP_STATUS_MAP[httpStatus] || {
    category: 'UNKNOWN_ERROR',
    retryable: httpStatus >= 500,
    summary: `DHL API returned HTTP ${httpStatus}.`,
  };

  // Parse standard MyDHL Problem Details payload:
  // { instance, detail, title, message, status, additionalDetails: [...] }
  const body = responseBody && typeof responseBody === 'object' ? responseBody : {};
  const rawDetail = String(body.detail || body.message || body.title || '').trim();
  const additionalDetails = Array.isArray(body.additionalDetails)
    ? body.additionalDetails.map((d) => String(d))
    : [];

  // Extract DHL numeric error code from body.status, body.code, rawDetail, or additionalDetails
  let dhlCode = body.code ? String(body.code) : null;
  if (!dhlCode && body.status && String(body.status).length >= 3 && String(body.status) !== String(httpStatus)) {
    dhlCode = String(body.status);
  }
  if (!dhlCode) {
    const joined = [rawDetail, ...additionalDetails].join(' | ');
    const m = joined.match(/\b(\d{3,6})\b/);
    if (m && DHL_ERROR_CATALOG[m[1]]) dhlCode = m[1];
  }

  const catalogEntry = dhlCode ? DHL_ERROR_CATALOG[dhlCode] : null;

  const userMessage =
    catalogEntry?.userMessage && rawDetail
      ? `${catalogEntry.userMessage} (${rawDetail})`
      : rawDetail || catalogEntry?.userMessage || httpMeta.summary;

  return {
    success: false,
    operation,
    httpStatus,
    category: catalogEntry?.category || httpMeta.category,
    retryable: catalogEntry?.retryable ?? httpMeta.retryable,
    dhlErrorCode: dhlCode || String(httpStatus),
    title: body.title || httpMeta.category,
    error: userMessage,
    rawDetail: rawDetail || null,
    additionalDetails,
    instance: body.instance || null,
    messageReference,
  };
}
