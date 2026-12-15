// =========================================================================
// functions/api/carriers/dhl/router.js
// Isolated HTTP Route Dispatcher for `/api/dhl/*` (MyDHL API v3.4.1)
// Mounted cleanly in `functions/api/[[route]].js` without touching any
// existing domestic, wallet, COD, GPS, NCM, Upaya, or intl_* route.
// =========================================================================

import * as dhlSvc from './dhlService.js';
import { validatePostalCode } from './validators.js';

function jsonRes(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    },
  });
}

async function readJsonSafe(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
}

export async function handleDhlApiRequest({ db, env, request, url, path, method }) {
  const subPath = path.replace(/^dhl\/?/, '');
  const cid = Number(url.searchParams.get('company_id') || 1);
  const actor = request.headers.get('X-RTC-Actor') || 'ADMIN';

  try {
    // 1. Reference Data Bundle (GET /api/dhl/reference-data)
    if (subPath === 'reference-data' && method === 'GET') {
      return jsonRes(dhlSvc.getDhlReferenceDataBundle());
    }

    // 2. Local Postcode Pre-Flight Check (GET /api/dhl/validate-postcode?countryCode=NP&postalCode=...)
    if (subPath === 'validate-postcode' && method === 'GET') {
      const cc = url.searchParams.get('countryCode') || '';
      const pc = url.searchParams.get('postalCode') || '';
      const req = url.searchParams.get('required') === 'true';
      const check = validatePostalCode(cc, pc, { required: req });
      return jsonRes({ success: true, ...check });
    }

    // 3. Settings & Feature Flags (GET/PUT /api/dhl/settings)
    if (subPath === 'settings') {
      if (method === 'GET') {
        const res = await dhlSvc.getSanitizedDhlSettings(db, env, cid);
        return jsonRes(res);
      }
      if (method === 'PUT' || method === 'POST' || method === 'PATCH') {
        const body = await readJsonSafe(request);
        const res = await dhlSvc.updateDhlSettings(db, env, Number(body.company_id || cid), body);
        return jsonRes(res);
      }
    }

    // 4. Credential & Connection Health Check (POST /api/dhl/health-check)
    if (subPath === 'health-check' && (method === 'POST' || method === 'GET')) {
      const res = await dhlSvc.verifyDhlCredentials(db, env, cid, actor);
      return jsonRes(res, res.success ? 200 : res.httpStatus || 502);
    }

    // 5. Audit Logs (GET /api/dhl/logs)
    if (subPath === 'logs' && method === 'GET') {
      const res = await dhlSvc.listDhlApiLogs(db, cid, {
        operation: url.searchParams.get('operation') || '',
        trackingNumber: url.searchParams.get('trackingNumber') || '',
        limit: Number(url.searchParams.get('limit') || 60),
      });
      return jsonRes(res);
    }

    // 6. Rates: GET /api/dhl/rates (single-piece) & POST /api/dhl/rates (multi-piece)
    if (subPath === 'rates') {
      if (method === 'GET') {
        const q = Object.fromEntries(url.searchParams.entries());
        const res = await dhlSvc.quoteDhlRates(db, env, cid, { ...q, mode: 'GET' }, actor);
        return jsonRes(res, res.success ? 200 : res.httpStatus || 400);
      }
      if (method === 'POST') {
        const body = await readJsonSafe(request);
        const res = await dhlSvc.quoteDhlRates(db, env, Number(body.company_id || cid), body, body.created_by || actor);
        return jsonRes(res, res.success ? 200 : res.httpStatus || 400);
      }
    }

    // 7. Landed Cost: POST /api/dhl/landed-cost
    if (subPath === 'landed-cost' && method === 'POST') {
      const body = await readJsonSafe(request);
      const res = await dhlSvc.quoteDhlLandedCost(db, env, Number(body.company_id || cid), body, body.created_by || actor);
      return jsonRes(res, res.success ? 200 : res.httpStatus || 400);
    }

    // 8. Products: GET /api/dhl/products
    if (subPath === 'products' && method === 'GET') {
      const q = Object.fromEntries(url.searchParams.entries());
      const res = await dhlSvc.listDhlProducts(db, env, cid, q, actor);
      return jsonRes(res, res.success ? 200 : res.httpStatus || 400);
    }

    // 9. Address Validate: GET /api/dhl/address-validate
    if (subPath === 'address-validate' && method === 'GET') {
      const q = Object.fromEntries(url.searchParams.entries());
      const res = await dhlSvc.validateDhlAddress(db, env, cid, q, actor);
      return jsonRes(res, res.success ? 200 : res.httpStatus || 400);
    }

    // 10. Service Points: GET /api/dhl/servicepoints
    if (subPath === 'servicepoints' && method === 'GET') {
      const q = Object.fromEntries(url.searchParams.entries());
      const res = await dhlSvc.findDhlServicePoints(db, env, cid, q, actor);
      return jsonRes(res, res.success ? 200 : res.httpStatus || 400);
    }

    // 11. Shipments List & Create: GET/POST /api/dhl/shipments
    if (subPath === 'shipments') {
      if (method === 'GET') {
        const res = await dhlSvc.listDhlShipments(db, cid, {
          environment: url.searchParams.get('environment') || 'ALL',
          origin_branch_id: url.searchParams.get('origin_branch_id') || null,
          vendor_id: url.searchParams.get('vendor_id') || null,
          search: url.searchParams.get('search') || '',
          limit: Number(url.searchParams.get('limit') || 100),
        });
        return jsonRes(res);
      }
      if (method === 'POST') {
        const body = await readJsonSafe(request);
        const res = await dhlSvc.createDhlShipment(db, env, Number(body.company_id || cid), body, body.created_by || actor);
        return jsonRes(res, res.success ? 201 : res.httpStatus || 400);
      }
    }

    // 12. Stored Document Download by ID: GET /api/dhl/documents/:docId
    const docByIdMatch = subPath.match(/^documents\/(\d+)$/);
    if (docByIdMatch && method === 'GET') {
      const res = await dhlSvc.getDhlDocumentById(db, cid, Number(docByIdMatch[1]));
      return jsonRes(res, res.found ? 200 : 404);
    }

    // 13. Shipment-Scoped Endpoints: /api/dhl/shipments/:awb/<action>
    const shipActionMatch = subPath.match(/^shipments\/([^/]+)\/([a-z0-9-]+)$/);
    if (shipActionMatch) {
      const awb = decodeURIComponent(shipActionMatch[1]);
      const action = shipActionMatch[2];
      const q = Object.fromEntries(url.searchParams.entries());

      if (action === 'tracking' && method === 'GET') {
        const res = await dhlSvc.trackDhlShipment(db, env, cid, awb, q, actor);
        return jsonRes(res, res.success ? 200 : res.httpStatus || 400);
      }
      if (action === 'proof-of-delivery' && method === 'GET') {
        const res = await dhlSvc.fetchDhlProofOfDelivery(db, env, cid, awb, q, actor);
        return jsonRes(res, res.success ? 200 : res.httpStatus || 400);
      }
      if (action === 'documents' && method === 'GET') {
        const includeContent = url.searchParams.get('include_content') === '1';
        const res = await dhlSvc.listDhlShipmentDocuments(db, cid, awb, { includeContent });
        return jsonRes(res);
      }
      if (action === 'get-image' && method === 'GET') {
        const res = await dhlSvc.fetchDhlShipmentImage(db, env, cid, awb, q, actor);
        return jsonRes(res, res.success ? 200 : res.httpStatus || 400);
      }
      if (action === 'upload-image' && (method === 'PATCH' || method === 'POST')) {
        const body = await readJsonSafe(request);
        const res = await dhlSvc.uploadDhlDocumentImage(db, env, Number(body.company_id || cid), awb, body, body.created_by || actor);
        return jsonRes(res, res.success ? 200 : res.httpStatus || 400);
      }
      if (action === 'upload-invoice-data' && (method === 'PATCH' || method === 'POST')) {
        const body = await readJsonSafe(request);
        const res = await dhlSvc.uploadDhlInvoiceData(db, env, Number(body.company_id || cid), awb, body, body.created_by || actor);
        return jsonRes(res, res.success ? 200 : res.httpStatus || 400);
      }
      if (action === 'add-piece' && (method === 'PATCH' || method === 'POST')) {
        const body = await readJsonSafe(request);
        const res = await dhlSvc.addPieceToDhlShipment(db, env, Number(body.company_id || cid), awb, body, body.created_by || actor);
        return jsonRes(res, res.success ? 200 : res.httpStatus || 400);
      }
    }

    // 14. Multi-Shipment Tracking: GET /api/dhl/tracking
    if (subPath === 'tracking' && method === 'GET') {
      const q = Object.fromEntries(url.searchParams.entries());
      const res = await dhlSvc.trackDhlShipment(db, env, cid, null, q, actor);
      return jsonRes(res, res.success ? 200 : res.httpStatus || 400);
    }

    // 15. Standalone Invoice Data Upload: POST /api/dhl/invoices/upload-invoice-data
    if (subPath === 'invoices/upload-invoice-data' && method === 'POST') {
      const body = await readJsonSafe(request);
      const res = await dhlSvc.uploadDhlInvoiceData(db, env, Number(body.company_id || cid), null, body, body.created_by || actor);
      return jsonRes(res, res.success ? 200 : res.httpStatus || 400);
    }

    // 16. Pickups: GET/POST /api/dhl/pickups & PATCH/DELETE /api/dhl/pickups/:conf
    if (subPath === 'pickups') {
      if (method === 'GET') {
        const res = await dhlSvc.listDhlPickups(db, cid, Number(url.searchParams.get('limit') || 100));
        return jsonRes(res);
      }
      if (method === 'POST') {
        const body = await readJsonSafe(request);
        const res = await dhlSvc.scheduleDhlPickup(db, env, Number(body.company_id || cid), body, body.created_by || actor);
        return jsonRes(res, res.success ? 201 : res.httpStatus || 400);
      }
    }
    const pickupConfMatch = subPath.match(/^pickups\/([^/]+)$/);
    if (pickupConfMatch) {
      const conf = decodeURIComponent(pickupConfMatch[1]);
      if (method === 'PATCH' || method === 'PUT') {
        const body = await readJsonSafe(request);
        const res = await dhlSvc.updateDhlPickup(db, env, Number(body.company_id || cid), conf, body, body.created_by || actor);
        return jsonRes(res, res.success ? 200 : res.httpStatus || 400);
      }
      if (method === 'DELETE') {
        const q = Object.fromEntries(url.searchParams.entries());
        const res = await dhlSvc.cancelDhlPickup(db, env, cid, conf, q, actor);
        return jsonRes(res, res.success ? 200 : res.httpStatus || 400);
      }
    }

    // 17. Identifiers: GET /api/dhl/identifiers
    if (subPath === 'identifiers' && method === 'GET') {
      const q = Object.fromEntries(url.searchParams.entries());
      const res = await dhlSvc.fetchDhlIdentifiers(db, env, cid, q, actor);
      return jsonRes(res, res.success ? 200 : res.httpStatus || 400);
    }

    return jsonRes({ success: false, error: `Unknown DHL API route: /api/${path}` }, 404);
  } catch (err) {
    return jsonRes(
      {
        success: false,
        category: 'INTERNAL_ERROR',
        error: err?.message || 'Unexpected error in DHL Express module.',
      },
      500
    );
  }
}
