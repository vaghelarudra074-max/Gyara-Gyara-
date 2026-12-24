// Supabase Edge Function: create-mock-order
// Delegates to atomic PostgreSQL RPC public.create_mock_order_atomic

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const DEFAULT_ORIGINS = [
  'https://gyara-gyara.vercel.app',
  'http://127.0.0.1:5500',
  'http://localhost:5500',
];

function getAllowedOrigins(): Set<string> {
  const extra = (Deno.env.get('ALLOWED_ORIGINS') || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  return new Set([...DEFAULT_ORIGINS, ...extra]);
}

const DEFAULT_ALLOW_HEADERS =
  'authorization, x-client-info, apikey, content-type, x-supabase-api-version, accept';

function buildCorsHeaders(req: Request): { headers: Record<string, string>; allowed: boolean } {
  const origin = req.headers.get('origin');
  const allowlist = getAllowedOrigins();
  const isAllowed = !origin || allowlist.has(origin);
  const requestedHeaders = req.headers.get('access-control-request-headers');

  const headers: Record<string, string> = {
    'Access-Control-Allow-Headers': requestedHeaders
      ? `${DEFAULT_ALLOW_HEADERS}, ${requestedHeaders}`
      : DEFAULT_ALLOW_HEADERS,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };

  if (origin && allowlist.has(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }

  return { headers, allowed: isAllowed };
}

function jsonResponse(body: unknown, status: number, corsHeaders: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });
}

Deno.serve(async (req: Request) => {
  const { headers: corsHeaders, allowed } = buildCorsHeaders(req);

  // Handle CORS preflight before any auth or database work
  if (req.method === 'OPTIONS') {
    if (!allowed) return new Response('Origin not allowed', { status: 403, headers: corsHeaders });
    return new Response('ok', { status: 200, headers: corsHeaders });
  }

  if (!allowed) {
    return jsonResponse({ error: 'Origin not allowed' }, 403, corsHeaders);
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, corsHeaders);
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return jsonResponse({ error: 'Missing authentication token' }, 401, corsHeaders);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      return jsonResponse({ error: 'Server environment is not configured' }, 500, corsHeaders);
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) {
      return jsonResponse({ error: 'Unauthorized' }, 401, corsHeaders);
    }

    const body = await req.json().catch(() => ({}));
    const addressId = typeof body?.address_id === 'string' ? body.address_id.trim() : '';
    const checkoutRequestId = typeof body?.checkout_request_id === 'string'
      ? body.checkout_request_id.trim()
      : '';

    if (!addressId || !checkoutRequestId) {
      return jsonResponse({ error: 'address_id and checkout_request_id are required' }, 400, corsHeaders);
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);
    const { data, error } = await admin.rpc('create_mock_order_atomic', {
      p_user_id: userData.user.id,
      p_address_id: addressId,
      p_checkout_request_id: checkoutRequestId,
    });

    if (error) {
      return jsonResponse({ error: error.message }, 400, corsHeaders);
    }

    return jsonResponse(data, 201, corsHeaders);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    return jsonResponse({ error: message }, 400, corsHeaders);
  }
});
