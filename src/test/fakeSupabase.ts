import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';

/**
 * The real Supabase client, talking to an in-memory server that behaves like PostgREST where
 * the sync depends on it: rows of the signed-in user only, capped responses, exact counts,
 * duplicate keys. Sessions are the client's own, stored in localStorage.
 */

type Row = Record<string, unknown> & { id: string; user_id: string };
type Failure = { status: number; message?: string } | 'network' | 'response-lost';

export const SESSION_KEY = 'sb-mock-auth-token';

const encode = (value: object) => btoa(JSON.stringify(value)).replace(/=+$/, '');

export const server = {
  trades: new Map<string, Row>(),
  goals: new Map<string, Record<string, unknown>>(),
  maxRows: 1000,
  online: true,
  requests: [] as { method: string; table: string; body: unknown }[],
  /** Return a failure to make a request fail. */
  intercept: null as null | ((request: { method: string; table: string; body: Row | null }) => Failure | undefined),

  reset() {
    this.trades.clear();
    this.goals.clear();
    this.maxRows = 1000;
    this.online = true;
    this.requests = [];
    this.intercept = null;
  },

  writes() {
    return this.requests.filter(r => r.method !== 'GET').map(r => `${r.method} ${r.table}`);
  },
};

export function makeSession(userId: string, { expired = false } = {}) {
  const expires_at = Math.floor(Date.now() / 1000) + (expired ? -60 : 3600);
  return {
    access_token: `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: userId, exp: expires_at })}.c2ln`,
    refresh_token: `refresh-${userId}`,
    token_type: 'bearer',
    expires_in: 3600,
    expires_at,
    user: { id: userId, email: `${userId}@test.io`, aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '' },
  };
}

export function storeSession(userId: string, options?: { expired?: boolean }) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(makeSession(userId, options)));
}

const json = (status: number, body?: unknown, headers: Record<string, string> = {}) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });

const eq = (params: URLSearchParams, key: string) => params.get(key)?.replace(/^eq\./, '');

async function handle(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const url = new URL(String(input));
  const method = init.method ?? 'GET';
  const body = typeof init.body === 'string' ? JSON.parse(init.body) : null;
  if (!server.online) throw new TypeError('Failed to fetch');

  if (url.pathname === '/auth/v1/token') {
    const userId = body.email?.split('@')[0] ?? body.refresh_token.replace('refresh-', '');
    return json(200, makeSession(userId));
  }
  if (url.pathname === '/auth/v1/logout') return json(204);

  const headers = new Headers(init.headers);
  let userId: string | null = null; // anonymous: sees nothing, like with row level security
  try {
    userId = JSON.parse(atob(headers.get('authorization')!.split('.')[1])).sub;
  } catch { /* no session */ }

  const table = url.pathname.replace('/rest/v1/', '');
  server.requests.push({ method, table, body });
  const failure = server.intercept?.({ method, table, body });
  if (failure === 'network') throw new TypeError('Failed to fetch');
  if (failure && failure !== 'response-lost') return json(failure.status, { message: failure.message ?? 'error' });

  if (table === 'rpc/delete_my_account') {
    server.trades.forEach(t => { if (t.user_id === userId) server.trades.delete(t.id); });
    server.goals.delete(userId!);
    return json(204);
  }

  const response = table === 'trades'
    ? handleTrades(method, url.searchParams, body, headers, userId)
    : handleGoals(method, body, userId);
  if (failure === 'response-lost') throw new TypeError('Failed to fetch');
  return response;
}

function handleTrades(method: string, params: URLSearchParams, body: Row, headers: Headers, userId: string | null) {
  const visible = [...server.trades.values()].filter(t => t.user_id === userId);
  const target = visible.find(t => t.id === eq(params, 'id'));
  switch (method) {
    case 'GET': {
      const after = params.get('id')?.replace(/^gt\./, '') ?? '';
      const matching = visible.filter(t => t.id > after).sort((a, b) => (a.id < b.id ? -1 : 1));
      const page = matching.slice(0, Math.min(server.maxRows, Number(params.get('limit') ?? Infinity)));
      const last = page.length ? `0-${page.length - 1}` : '*';
      return json(200, page, { 'content-range': `${last}/${matching.length}` });
    }
    case 'POST':
      if (body.user_id !== userId) return json(403, { message: 'new row violates row-level security policy' });
      if (!server.trades.has(body.id)) server.trades.set(body.id, body);
      else if (!headers.get('prefer')?.includes('resolution=ignore-duplicates')) return json(409, { message: 'duplicate key' });
      return json(201);
    case 'PATCH':
      if (target) server.trades.set(target.id, { ...target, ...body });
      return json(204);
    case 'DELETE':
      if (target) server.trades.delete(target.id);
      return json(204);
  }
  return json(405);
}

function handleGoals(method: string, body: Record<string, unknown>, userId: string | null) {
  if (method === 'GET') {
    const goals = server.goals.get(userId ?? '');
    return json(200, goals ? [goals] : []);
  }
  if (body.user_id !== userId) return json(403, { message: 'new row violates row-level security policy' });
  server.goals.set(userId!, body);
  return json(201);
}

export const supabase = createClient<Database>('http://mock', 'anon-key', {
  auth: { storageKey: SESSION_KEY, autoRefreshToken: false },
  global: { fetch: handle },
});
