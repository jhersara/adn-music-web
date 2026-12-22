// Suscripción mensual con Wompi.
// - Estudiante (con su sesión): guardar medio de pago, suscribirse, pagar, cambiar de medio y ver el resultado.
// - Tarea programada (firmada por la base): confirmar pagos pendientes y hacer los cobros del día.
// Los precios y las reglas viven en la base; aquí solo se habla con Wompi. Nunca se reciben datos de tarjetas.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

type Json = Record<string, unknown>;
type Service = SupabaseClient;
type Invoice = { id: string; status: string; channel: string | null; amount: number; currency: string; payment_reference: string; created_at: string; subscription_id: string | null };
type Charge = { invoiceId: string; reference: string; amount: number; currency: string; subscriptionId: string; kind: string | null; sourceId: number | null; environment: string | null; email: string; name: string };
type Tx = { id: string; status: string; reference: string; amount_in_cents: number; currency: string; status_message?: string | null };
type Outcome = 'paid' | 'pending' | 'failed';

/** Debe decir lo mismo que las casillas de la página de inscripción. */
const CONSENT_AUTO = 'v1 · Acepto que ADN Music cobre cada mes, el mismo día, el valor de mi modalidad a este medio de pago hasta que yo cancele. Me avisan por correo 3 días antes y puedo cancelar cuando quiera.';
const CONSENT_MANUAL = 'v1 · Acepto la suscripción mensual sin cobro automático: pago cada mes por mi cuenta para conservar el acceso y puedo cancelar cuando quiera.';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (data: Json, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

/** Error con un mensaje que el estudiante puede leer. */
class Friendly extends Error {}
const OWN_CODES = new Set(['22023', '42501', 'P0001', 'P0002', '55000', '28000']);

function env(name: string) {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Falta ${name}`);
  return value;
}
const isUuid = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(v);
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function sha256(value: string | Uint8Array<ArrayBuffer>) {
  const bytes = typeof value === 'string' ? new TextEncoder().encode(value) : value;
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function rpc<T>(service: Service, name: string, args: Json): Promise<T> {
  const { data, error } = await service.rpc(name, args);
  if (!error) return data as T;
  if (OWN_CODES.has(error.code)) throw new Friendly(error.message);
  throw new Error(`${name}: ${error.code} ${error.message}`);
}

// ───────────── Wompi ─────────────

class WompiError extends Error {
  readonly status: number;
  readonly messages: Json;
  constructor(status: number, messages: Json) {
    super(`Wompi HTTP ${status} ${JSON.stringify(messages).slice(0, 300)}`);
    this.status = status;
    this.messages = messages;
  }
}

class Wompi {
  readonly environment: 'test' | 'prod';
  private readonly base: string;
  private readonly config: Record<string, string>;
  constructor(config: Record<string, string>) {
    this.config = config;
    const match = /^pub_(test|prod)_/.exec(config.publicKey ?? '');
    if (!match || !config.integritySecret || !(config.privateKey ?? '').startsWith(`prv_${match[1]}_`)) {
      throw new Friendly('Los pagos en línea todavía no están activos. Escríbenos y te ayudamos.');
    }
    this.environment = match[1] as 'test' | 'prod';
    this.base = this.environment === 'test' ? 'https://sandbox.wompi.co/v1' : 'https://production.wompi.co/v1';
  }
  get publicKey() {
    return this.config.publicKey;
  }
  private async call(path: string, init: { method?: string; body?: Json; auth: 'public' | 'private' | 'merchant' }) {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (init.auth === 'merchant') headers['x-merchant-public-key'] = this.config.publicKey;
    else headers.Authorization = `Bearer ${init.auth === 'public' ? this.config.publicKey : this.config.privateKey}`;
    if (init.body) headers['Content-Type'] = 'application/json';
    const response = await fetch(`${this.base}${path}`, {
      method: init.method ?? 'GET',
      headers,
      body: init.body ? JSON.stringify(init.body) : undefined,
      signal: AbortSignal.timeout(15_000),
    });
    const payload = (await response.json().catch(() => ({}))) as { data?: unknown; error?: { messages?: Json; type?: string; reason?: string } };
    if (!response.ok) throw new WompiError(response.status, payload.error?.messages ?? { type: payload.error?.type, reason: payload.error?.reason });
    return payload.data as Json;
  }
  async contracts() {
    const data = await this.call('/merchants/info', { auth: 'merchant' });
    const pick = (key: string) => {
      const c = data[key] as { acceptance_token?: string; permalink?: string } | undefined;
      if (!c?.acceptance_token || !c.permalink) throw new Error(`Wompi no devolvió ${key}`);
      return { token: c.acceptance_token, url: c.permalink };
    };
    return { terms: pick('presigned_acceptance'), personal: pick('presigned_personal_data_auth') };
  }
  nequiStart = (phone: string) => this.call('/tokens/nequi', { method: 'POST', auth: 'public', body: { phone_number: phone } });
  nequiStatus = (token: string) => this.call(`/tokens/nequi/${encodeURIComponent(token)}`, { auth: 'public' });
  createSource = (body: Json) => this.call('/payment_sources', { method: 'POST', auth: 'private', body });
  source = (id: number) => this.call(`/payment_sources/${id}`, { auth: 'private' });
  transaction = async (id: string) => (await this.call(`/transactions/${encodeURIComponent(id)}`, { auth: 'private' })) as unknown as Tx;
  async byReference(reference: string) {
    const data = await this.call(`/transactions?reference=${encodeURIComponent(reference)}`, { auth: 'private' });
    return (Array.isArray(data) ? data : []).filter((t) => t?.reference === reference) as Tx[];
  }
  async charge(c: Charge) {
    const amount = Math.round(Number(c.amount) * 100);
    return (await this.call('/transactions', {
      method: 'POST',
      auth: 'private',
      body: {
        amount_in_cents: amount,
        currency: c.currency,
        signature: await sha256(`${c.reference}${amount}${c.currency}${this.config.integritySecret}`),
        customer_email: c.email,
        reference: c.reference,
        payment_source_id: c.sourceId,
        recurrent: true,
        ...(c.kind === 'CARD' ? { payment_method: { installments: 1 } } : {}),
      },
    })) as unknown as Tx;
  }
  async checkoutUrl(c: { reference: string; amount: number; currency: string; email: string; name?: string }, origin: string) {
    const amount = Math.round(Number(c.amount) * 100);
    const url = new URL('https://checkout.wompi.co/p/');
    url.searchParams.set('public-key', this.config.publicKey);
    url.searchParams.set('currency', c.currency);
    url.searchParams.set('amount-in-cents', String(amount));
    url.searchParams.set('reference', c.reference);
    url.searchParams.set('signature:integrity', await sha256(`${c.reference}${amount}${c.currency}${this.config.integritySecret}`));
    url.searchParams.set('redirect-url', `${origin}/pago/resultado`);
    url.searchParams.set('customer-data:email', c.email);
    if (c.name) url.searchParams.set('customer-data:full-name', c.name);
    return url.toString();
  }
}

async function loadWompi(service: Service) {
  const [{ data: row, error }, config] = await Promise.all([
    service.from('integration_credentials').select('is_enabled').eq('provider', 'wompi').maybeSingle(),
    rpc<Record<string, string>>(service, 'get_integration_runtime_config', { p_provider: 'wompi' }),
  ]);
  if (error) throw new Error(error.message);
  if (!row?.is_enabled) throw new Friendly('Los pagos en línea todavía no están activos. Escríbenos y te ayudamos.');
  return new Wompi(config ?? {});
}

// ───────────── Resultado de un cobro ─────────────

const FINAL: Record<string, 'paid' | 'failed' | 'refunded'> = { APPROVED: 'paid', DECLINED: 'failed', ERROR: 'failed', VOIDED: 'refunded' };

/** Aplica en la base el estado de una transacción leída directamente de Wompi. Repetirlo no cambia nada. */
async function settle(service: Service, tx: Tx): Promise<Outcome> {
  const status = FINAL[tx.status];
  if (!status) return 'pending';
  await rpc(service, 'process_payment_webhook', {
    p_provider: 'wompi',
    p_event_id: `wompi-api-${tx.id}-${tx.status}`,
    p_external_id: tx.id,
    p_payment_reference: tx.reference,
    p_provider_transaction_id: tx.id,
    p_payment_status: status,
    p_amount_minor: tx.amount_in_cents,
    p_currency: tx.currency,
  });
  return status === 'paid' ? 'paid' : 'failed';
}

/** Mira en Wompi qué pasó con un recibo. null = Wompi confirma que nadie intentó pagarlo. */
async function reconcile(service: Service, wompi: Wompi, reference: string): Promise<Outcome | null> {
  const list = await wompi.byReference(reference);
  const tx = list.find((t) => t.status === 'APPROVED') ?? list.find((t) => t.status === 'PENDING') ?? list[0];
  // El recibo sigue pendiente: si el cobro ya está anulado, para nosotros es un pago que no se hizo.
  return tx ? settle(service, tx.status === 'VOIDED' ? { ...tx, status: 'ERROR' } : tx) : null;
}

const release = (service: Service, invoiceId: string) => rpc<boolean>(service, 'release_subscription_invoice', { p_invoice_id: invoiceId });

/** Cobra un medio guardado. Ante la duda (se cortó la conexión) queda pendiente y se confirma después: nunca se cobra dos veces. */
async function chargeSaved(service: Service, wompi: Wompi, c: Charge, wait: boolean): Promise<Outcome> {
  if (c.environment !== wompi.environment || !c.sourceId) {
    await release(service, c.invoiceId);
    console.error('[subscriptions] medio de pago de otro ambiente', c.invoiceId);
    throw new Friendly('Tu medio de pago ya no es válido. Guarda uno nuevo para continuar.');
  }
  let tx: Tx;
  try {
    tx = await wompi.charge(c);
  } catch (error) {
    if (!(error instanceof WompiError) || error.status >= 500 || error.status === 408) {
      console.error('[subscriptions] cobro sin respuesta', c.invoiceId, String(error));
      return 'pending';
    }
    // Wompi rechazó la solicitud, así que no hay cobro. Solo cuenta como fallo del estudiante si el problema es su medio de pago.
    console.error('[subscriptions] cobro rechazado', c.invoiceId, String(error));
    if (error.status === 422 && 'payment_source_id' in error.messages) {
      return settle(service, { id: `local-${c.invoiceId}`, status: 'ERROR', reference: c.reference, amount_in_cents: Math.round(Number(c.amount) * 100), currency: c.currency });
    }
    if (error.status === 422 && 'reference' in error.messages) return (await reconcile(service, wompi, c.reference)) ?? 'pending';
    await release(service, c.invoiceId);
    throw new Friendly('No pudimos hacer el cobro en este momento. No se cobró nada: intenta de nuevo más tarde.');
  }
  for (let i = 0; wait && tx.status === 'PENDING' && i < 8; i += 1) {
    await sleep(1_500);
    tx = await wompi.transaction(tx.id).catch(() => tx);
  }
  return settle(service, tx);
}

// ───────────── Tarea programada ─────────────

async function runCharges(service: Service) {
  const wompi = await loadWompi(service);
  const { data, error } = await service
    .from('invoices')
    .select('id,status,channel,amount,currency,payment_reference,created_at,subscription_id')
    .eq('status', 'pending')
    .not('subscription_id', 'is', null)
    .lt('created_at', new Date(Date.now() - 3 * 60_000).toISOString())
    .order('created_at')
    .limit(50);
  if (error) throw new Error(error.message);
  const totals = { confirmed: 0, released: 0, charged: 0, errors: 0 };

  await pool((data ?? []) as unknown as Invoice[], async (inv) => {
    const outcome = await reconcile(service, wompi, inv.payment_reference);
    if (outcome) {
      if (outcome !== 'pending') totals.confirmed += 1;
      return;
    }
    const age = Date.now() - Date.parse(inv.created_at);
    if (age > (inv.channel === 'checkout' ? 24 * 3_600_000 : 30 * 60_000)) {
      await release(service, inv.id);
      totals.released += 1;
    }
  }, () => (totals.errors += 1));

  const charges = await rpc<Charge[]>(service, 'claim_due_subscription_charges', { p_limit: 20 });
  await pool(charges ?? [], async (c) => {
    await chargeSaved(service, wompi, c, false);
    totals.charged += 1;
  }, () => (totals.errors += 1));
  return totals;
}

async function pool<T>(items: T[], work: (item: T) => Promise<void>, onError: () => void) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: Math.min(4, queue.length) }, async () => {
      for (let item = queue.shift(); item !== undefined; item = queue.shift()) {
        try {
          await work(item);
        } catch (error) {
          onError();
          console.error('[subscriptions]', String(error));
        }
      }
    }),
  );
}

async function cronIsValid(service: Service, request: Request, raw: Uint8Array<ArrayBuffer>) {
  const hash = request.headers.get('x-cron-body-sha256') ?? '';
  if (!hash || (await sha256(raw)) !== hash) return false;
  const { data, error } = await service.rpc('verify_notifications_cron_signature', {
    p_timestamp: request.headers.get('x-cron-timestamp') ?? '',
    p_body_hash: hash,
    p_signature: request.headers.get('x-cron-signature') ?? '',
  });
  return !error && data === true;
}

// ───────────── Estudiante ─────────────

type User = { id: string; email: string };

async function saveMethod(service: Service, wompi: Wompi, user: User, input: unknown): Promise<string> {
  const m = (input ?? {}) as Json;
  const type = m.type === 'CARD' || m.type === 'NEQUI' ? m.type : null;
  const token = text(m.token, 300);
  const terms = text(m.terms, 4000);
  const personal = text(m.personal, 4000);
  if (!type || !token || !terms || !personal) throw new Friendly('Faltan datos del medio de pago. Vuelve a intentarlo.');
  let source: Json;
  try {
    source = await wompi.createSource({ type, token, customer_email: user.email, acceptance_token: terms, accept_personal_auth: personal });
    for (let i = 0; source.status === 'PENDING' && i < 6; i += 1) {
      await sleep(1_500);
      source = await wompi.source(Number(source.id));
    }
  } catch (error) {
    console.error('[subscriptions] medio de pago', String(error));
    throw new Friendly('Wompi no aceptó este medio de pago. Revisa los datos o usa otro.');
  }
  if (source.status !== 'AVAILABLE' || !Number.isSafeInteger(Number(source.id))) throw new Friendly('Wompi no aceptó este medio de pago. Revisa los datos o usa otro.');
  const pub = (source.public_data ?? {}) as Json;
  const last = String(pub.last_four ?? pub.phone_number ?? '').replace(/\D/g, '').slice(-4);
  const brand = type === 'NEQUI' ? 'Nequi' : text(pub.brand, 20) || 'Tarjeta';
  return rpc<string>(service, 'save_subscription_method', {
    p_user_id: user.id,
    p_kind: type,
    p_source_id: Number(source.id),
    p_label: last ? `${brand} ···· ${last}` : brand,
    p_environment: wompi.environment,
  });
}

async function ownSubscription(service: Service, userId: string, id: unknown) {
  if (!isUuid(id)) throw new Friendly('No encontramos esa suscripción.');
  const { data } = await service.from('subscriptions').select('id,status,payment_method_id').eq('id', id).eq('student_id', userId).maybeSingle();
  if (!data) throw new Friendly('No encontramos esa suscripción.');
  return data as { id: string; status: string; payment_method_id: string | null };
}

/** Deja libre la suscripción para un pago nuevo. Devuelve el recibo si se puede reusar o el resultado si ya se había pagado. */
async function clearPending(service: Service, wompi: Wompi, subscriptionId: string, reuse: boolean): Promise<{ outcome?: Outcome; invoice?: Invoice }> {
  const { data } = await service
    .from('invoices')
    .select('id,status,channel,amount,currency,payment_reference,created_at,subscription_id')
    .eq('subscription_id', subscriptionId)
    .eq('status', 'pending')
    .maybeSingle();
  const inv = data as unknown as Invoice | null;
  if (!inv) return {};
  const outcome = await reconcile(service, wompi, inv.payment_reference);
  if (outcome === 'failed') return {};
  if (outcome) return { outcome };
  if (inv.channel === 'checkout' && reuse) return { invoice: inv };
  if (inv.channel !== 'checkout' && Date.now() - Date.parse(inv.created_at) < 3 * 60_000) return { outcome: 'pending' };
  await release(service, inv.id);
  return {};
}

async function pay(service: Service, wompi: Wompi, user: User, subscriptionId: string, channel: 'checkout' | 'saved', origin: string): Promise<Json> {
  const before = await clearPending(service, wompi, subscriptionId, channel === 'checkout');
  if (before.outcome) return { status: before.outcome, subscriptionId };
  if (before.invoice) {
    const i = before.invoice;
    return { status: 'redirect', subscriptionId, url: await wompi.checkoutUrl({ reference: i.payment_reference, amount: i.amount, currency: i.currency, email: user.email }, origin) };
  }
  const charge = await rpc<Charge>(service, 'create_subscription_invoice', { p_user_id: user.id, p_subscription_id: subscriptionId, p_channel: channel });
  if (channel === 'checkout') return { status: 'redirect', subscriptionId, url: await wompi.checkoutUrl(charge, origin) };
  return { status: await chargeSaved(service, wompi, charge, true), subscriptionId };
}

async function student(service: Service, wompi: Wompi, user: User, body: Json, origin: string): Promise<Json> {
  switch (body.action) {
    case 'config':
      return { publicKey: wompi.publicKey, environment: wompi.environment, contracts: await wompi.contracts() };

    case 'nequi_start': {
      const phone = text(body.phone, 20).replace(/\D/g, '').replace(/^57(?=3\d{9}$)/, '');
      if (!/^3\d{9}$/.test(phone)) throw new Friendly('Escribe un celular colombiano de 10 números.');
      const token = await wompi.nequiStart(phone).catch((error) => {
        console.error('[subscriptions] nequi', String(error));
        throw new Friendly('Nequi no respondió. Revisa el número e intenta de nuevo.');
      });
      return { token: token.id, status: token.status };
    }
    case 'nequi_status':
      return { status: (await wompi.nequiStatus(text(body.token, 300))).status };

    case 'subscribe': {
      if (body.accepted !== true) throw new Friendly('Acepta las condiciones de la suscripción para continuar.');
      if (!isUuid(body.courseId)) throw new Friendly('No pudimos identificar el curso. Recarga la página.');
      const auto = body.method != null;
      const { data: open } = await service
        .from('subscriptions')
        .select('id')
        .eq('student_id', user.id)
        .eq('course_id', body.courseId)
        .in('status', ['waiting', 'pending'])
        .maybeSingle();
      if (open) {
        const before = await clearPending(service, wompi, String(open.id), false);
        if (before.outcome) return { status: before.outcome, subscriptionId: open.id };
      }
      const methodId = auto ? await saveMethod(service, wompi, user, body.method) : null;
      let sub: { id: string; status: string };
      try {
        sub = await rpc(service, 'start_subscription', {
          p_user_id: user.id,
          p_course_id: body.courseId,
          p_modality: text(body.modality, 20),
          p_code: text(body.code, 40) || null,
          p_payment_method_id: methodId,
          p_consent_text: auto ? CONSENT_AUTO : CONSENT_MANUAL,
        });
      } catch (error) {
        if (methodId) await service.from('payment_methods').update({ status: 'removed' }).eq('id', methodId);
        throw error;
      }
      if (sub.status === 'waiting') return { status: 'waiting', subscriptionId: sub.id };
      return pay(service, wompi, user, sub.id, auto ? 'saved' : 'checkout', origin);
    }

    case 'pay': {
      const sub = await ownSubscription(service, user.id, body.subscriptionId);
      const channel = body.channel === 'saved' && sub.payment_method_id ? 'saved' : 'checkout';
      return pay(service, wompi, user, sub.id, channel, origin);
    }

    case 'change_method': {
      const sub = await ownSubscription(service, user.id, body.subscriptionId);
      if (body.method != null && body.accepted !== true) throw new Friendly('Acepta el cobro automático para continuar.');
      const methodId = body.method != null ? await saveMethod(service, wompi, user, body.method) : null;
      await rpc(service, 'set_subscription_method', { p_user_id: user.id, p_subscription_id: sub.id, p_method_id: methodId, p_consent_text: CONSENT_AUTO });
      return { status: 'saved', subscriptionId: sub.id };
    }

    case 'result': {
      const id = text(body.transactionId, 80);
      if (!/^[0-9a-z-]{6,80}$/i.test(id)) return { status: 'UNKNOWN' };
      const tx = await wompi.transaction(id).catch(() => null);
      if (!tx) return { status: 'UNKNOWN' };
      const { data: invoice } = await service.from('invoices').select('id,subscription_id').eq('payment_reference', tx.reference).eq('user_id', user.id).maybeSingle();
      if (!invoice) return { status: 'UNKNOWN' };
      await settle(service, tx);
      return { status: tx.status, amountInCents: tx.amount_in_cents, currency: tx.currency, subscription: Boolean(invoice.subscription_id) };
    }
  }
  throw new Friendly('Solicitud no válida.');
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (request.method !== 'POST') return json({ error: 'Método no permitido.' }, 405);
  const raw = new Uint8Array(await request.arrayBuffer());
  if (raw.length > 20_000) return json({ error: 'Solicitud demasiado grande.' }, 413);
  let body: Json;
  try {
    const parsed = JSON.parse(new TextDecoder().decode(raw));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error();
    body = parsed as Json;
  } catch {
    return json({ error: 'La solicitud no es válida.' }, 400);
  }

  try {
    const url = env('SUPABASE_URL');
    const options = { auth: { persistSession: false, autoRefreshToken: false } };
    const service = createClient(url, env('SUPABASE_SERVICE_ROLE_KEY'), options);

    if (body.task === 'subscriptions-charge') {
      if (!(await cronIsValid(service, request, raw))) return json({ error: 'Firma de ejecución no válida.' }, 401);
      return json({ ok: true, ...(await runCharges(service)) });
    }

    const jwt = /^Bearer (.+)$/.exec(request.headers.get('authorization') ?? '')?.[1];
    if (!jwt) return json({ error: 'Inicia sesión para continuar.' }, 401);
    const { data: auth, error: authError } = await service.auth.getUser(jwt);
    if (authError || !auth.user?.email) return json({ error: 'Tu sesión terminó. Vuelve a iniciar sesión.' }, 401);

    const origin = request.headers.get('origin') ?? '';
    const { data: settings } = await service.from('app_settings').select('frontend_origins').eq('key', 'main').maybeSingle();
    if (!((settings?.frontend_origins ?? []) as string[]).includes(origin)) return json({ error: 'Los pagos todavía no están habilitados en esta dirección del sitio.' }, 403);

    const wompi = await loadWompi(service);
    return json(await student(service, wompi, { id: auth.user.id, email: auth.user.email }, body, origin));
  } catch (error) {
    if (error instanceof Friendly) return json({ error: error.message }, 400);
    console.error('[subscriptions]', String(error));
    return json({ error: 'No pudimos completar la operación. Intenta de nuevo en un momento.' }, 500);
  }
});
