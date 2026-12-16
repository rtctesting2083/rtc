// =========================================================================
// functions/api/services/VendorCodSettlementRouter.js
// Isolated HTTP Route Dispatcher for `/api/admin/vendor-cod/*`
// =========================================================================

import * as svc from './VendorCodSettlementService.js';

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

function extractActor(request, body = {}) {
  return {
    userId: body.actor_user_id || request.headers.get('X-RTC-User-Id') || null,
    name: body.actor_name || request.headers.get('X-RTC-Actor') || 'Super Administrator',
    role: body.actor_role || request.headers.get('X-RTC-Role') || 'Super Administrator',
    sessionType: body.session_type || request.headers.get('X-RTC-Session-Type') || 'company',
  };
}

export async function handleVendorCodSettlementRequest({ db, request, url, path, method }) {
  const subPath = path.replace(/^admin\/vendor-cod\/?/, '');
  const cid = Number(url.searchParams.get('company_id') || 1);

  try {
    // 1. GET /api/admin/vendor-cod/dashboard
    if (subPath === 'dashboard' && method === 'GET') {
      const res = await svc.getVendorCodDashboard(db, cid, {
        date_from: url.searchParams.get('date_from') || '',
        date_to: url.searchParams.get('date_to') || '',
        vendor_id: url.searchParams.get('vendor_id') || null,
        branch_id: url.searchParams.get('branch_id') || null,
        status: url.searchParams.get('status') || 'ALL',
        search: url.searchParams.get('search') || '',
        sort_by: url.searchParams.get('sort_by') || 'net_payable_amount',
        sort_dir: url.searchParams.get('sort_dir') || 'desc',
        page: Number(url.searchParams.get('page') || 1),
        limit: Number(url.searchParams.get('limit') || 25),
      });
      return jsonRes(res);
    }

    // 2. GET /api/admin/vendor-cod/vendors/:vendorId/eligible
    const eligMatch = subPath.match(/^vendors\/(\d+)\/eligible$/);
    if (eligMatch && method === 'GET') {
      const res = await svc.getVendorEligibleCodShipments(db, cid, Number(eligMatch[1]), {
        date_from: url.searchParams.get('date_from') || '',
        date_to: url.searchParams.get('date_to') || '',
      });
      return jsonRes(res);
    }

    // 3. POST /api/admin/vendor-cod/preview
    if (subPath === 'preview' && method === 'POST') {
      const body = await readJsonSafe(request);
      const res = await svc.previewVendorCodSettlement(db, Number(body.company_id || cid), body);
      return jsonRes(res, res.status || (res.success ? 200 : 400));
    }

    // 4. GET/POST /api/admin/vendor-cod/batches
    if (subPath === 'batches') {
      if (method === 'GET') {
        const res = await svc.listVendorCodBatches(db, cid, {
          vendor_id: url.searchParams.get('vendor_id') || null,
          branch_id: url.searchParams.get('branch_id') || null,
          status: url.searchParams.get('status') || 'ALL',
          payment_method: url.searchParams.get('payment_method') || 'ALL',
          date_from: url.searchParams.get('date_from') || '',
          date_to: url.searchParams.get('date_to') || '',
          actor: url.searchParams.get('actor') || '',
          search: url.searchParams.get('search') || '',
          page: Number(url.searchParams.get('page') || 1),
          limit: Number(url.searchParams.get('limit') || 20),
        });
        return jsonRes(res);
      }
      if (method === 'POST') {
        const body = await readJsonSafe(request);
        const actor = extractActor(request, body);
        const res = await svc.finalizeVendorCodSettlementBatch(db, Number(body.company_id || cid), body, actor);
        return jsonRes(res, res.status || (res.success ? 201 : 400));
      }
    }

    // 5. POST /api/admin/vendor-cod/batches/:id/reverse
    const revMatch = subPath.match(/^batches\/([^/]+)\/reverse$/);
    if (revMatch && method === 'POST') {
      const body = await readJsonSafe(request);
      const actor = extractActor(request, body);
      const res = await svc.reverseVendorCodBatch(db, Number(body.company_id || cid), decodeURIComponent(revMatch[1]), body, actor);
      return jsonRes(res, res.status || (res.success ? 200 : 400));
    }

    // 6. GET /api/admin/vendor-cod/batches/:id
    const detailMatch = subPath.match(/^batches\/([^/]+)$/);
    if (detailMatch && method === 'GET') {
      const res = await svc.getVendorCodBatchDetail(db, cid, decodeURIComponent(detailMatch[1]));
      return jsonRes(res, res.found ? 200 : 404);
    }

    // 7. POST /api/admin/vendor-cod/holds
    if (subPath === 'holds' && method === 'POST') {
      const body = await readJsonSafe(request);
      const actor = extractActor(request, body);
      const res = await svc.setShipmentCodHold(db, Number(body.company_id || cid), body, actor);
      return jsonRes(res, res.status || (res.success ? 200 : 400));
    }

    // 8. GET /api/admin/vendor-cod/audit-logs
    if (subPath === 'audit-logs' && method === 'GET') {
      const res = await svc.listVendorCodAuditLogs(db, cid, {
        limit: Number(url.searchParams.get('limit') || 80),
        vendorId: url.searchParams.get('vendor_id') || null,
      });
      return jsonRes(res);
    }

    return jsonRes({ success: false, error: `Unknown Vendor COD Settlement route: /api/${path}` }, 404);
  } catch (err) {
    return jsonRes(
      {
        success: false,
        error: err?.message || 'Unexpected error in Vendor COD Settlement engine.',
      },
      err?.status || 500
    );
  }
}
