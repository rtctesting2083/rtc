// Cloudflare Pages Function for Public Webhook: /webhooks/upaya/:slug
import * as upayaService from '../../api/upayaService.js';

export async function onRequestPost(context) {
  const { request, env, params } = context;
  const db = env.rtc || env.DB || env.DATABASE || env['my-db'] || env.d1;

  if (!db) {
    return new Response(JSON.stringify({ error: 'Database binding not found' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const slug = params.slug;
  let body = {};
  try {
    body = await request.json();
  } catch {}

  return await upayaService.handleUpayaInboundWebhook(db, slug, request, body);
}

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, X-Upaya-Test',
    },
  });
}
