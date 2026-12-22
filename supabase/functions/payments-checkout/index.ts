import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from '@supabase/supabase-js';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

type PaymentConfig = Record<string, string>;
type CheckoutData = Record<string, unknown> & {
  invoiceId: string;
  claimReference: string;
  paymentProvider: 'stripe' | 'wompi';
  amount: number;
  currency: string;
};

function json(data: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

function requiredEnv(name: string) {
  const value = Deno.env.get(name);
  if (!value) throw new Error('La configuración del servidor está incompleta.');
  return value;
}

async function runtimeConfig(service: ReturnType<typeof createClient>, provider: string) {
  const { data, error } = await service.rpc('get_integration_runtime_config', { p_provider: provider });
  if (error) throw new Error('No se pudo cargar la integración de pagos.');
  return (data || {}) as PaymentConfig;
}

async function getEnabledProvider(service: ReturnType<typeof createClient>) {
  const { data: rows, error } = await service
    .from('integration_credentials')
    .select('provider,is_enabled')
    .in('provider', ['wompi', 'stripe']);
  if (error) throw new Error('No se pudo consultar la configuración de pagos.');
  const enabled = new Set((rows || []).filter((row) => row.is_enabled).map((row) => row.provider));

  if (enabled.has('wompi')) {
    const config = await runtimeConfig(service, 'wompi');
    if (!config.publicKey || !config.integritySecret || !config.eventsSecret) {
      throw new Error('La integración Wompi requiere llave pública y secretos de integridad y eventos.');
    }
    return { name: 'wompi' as const, config };
  }
  if (enabled.has('stripe')) {
    const config = await runtimeConfig(service, 'stripe');
    if (!config.secretKey) throw new Error('La integración Stripe no tiene una llave secreta configurada.');
    return { name: 'stripe' as const, config };
  }
  return null;
}

function formBody(values: Record<string, string>) {
  const body = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) body.set(key, value);
  return body;
}

function stripeForm(data: CheckoutData, origin: string, path: string) {
  const isCustom = data.purchaseType === 'custom_class';
  const productName = isCustom
    ? `Clase personalizada: ${String(data.topic || 'Sesión individual de música')}`
    : String(data.courseTitle || 'Curso de música');
  const description = String(data.description || '').slice(0, 500);
  const values: Record<string, string> = {
    mode: 'payment',
    customer_email: String(data.customerEmail || ''),
    'line_items[0][price_data][currency]': data.currency.toLowerCase(),
    'line_items[0][price_data][unit_amount]': String(Math.round(Number(data.amount) * 100)),
    'line_items[0][price_data][product_data][name]': productName.slice(0, 250),
    'line_items[0][quantity]': '1',
    success_url: `${origin}${path}?payment=${isCustom ? 'custom_class_success' : 'success'}&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}${path}?payment=${isCustom ? 'custom_class_cancelled' : 'cancelled'}`,
    'metadata[invoiceId]': data.invoiceId,
    'metadata[type]': isCustom ? 'custom_class' : 'course',
    'metadata[userId]': String(data.userId || ''),
    client_reference_id: data.claimReference,
  };
  if (description) values['line_items[0][price_data][product_data][description]'] = description;
  if (isCustom) {
    values['metadata[customClassRequestId]'] = String(data.customClassRequestId || '');
    values['metadata[teacherId]'] = String(data.teacherId || '');
  } else {
    values['metadata[courseId]'] = String(data.courseId || '');
    values['metadata[discountCode]'] = String(data.discountCode || '');
  }
  return formBody(values);
}

async function createStripeCheckout(data: CheckoutData, config: PaymentConfig, origin: string) {
  const isCustom = data.purchaseType === 'custom_class';
  const path = isCustom ? '/dashboard' : '/dashboard/explorar';
  const response = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.secretKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      'Idempotency-Key': `adn-checkout-${data.invoiceId}`,
    },
    body: stripeForm(data, origin, path),
    signal: AbortSignal.timeout(15_000),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || typeof payload.url !== 'string' || typeof payload.id !== 'string') {
    throw new Error('Stripe no pudo preparar la sesión de pago. Revisa las credenciales y la moneda del curso.');
  }
  return { url: payload.url as string, sessionId: payload.id as string };
}

async function createWompiCheckout(data: CheckoutData, config: PaymentConfig, origin: string) {
  if (data.currency.toUpperCase() !== 'COP') throw new Error('Wompi Colombia solo procesa pagos en COP.');
  const amountInCents = Math.round(Number(data.amount) * 100);
  const raw = `${data.claimReference}${amountInCents}${data.currency.toUpperCase()}${config.integritySecret}`;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
  const integrity = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  const checkout = new URL('https://checkout.wompi.co/p/');
  checkout.searchParams.set('public-key', config.publicKey);
  checkout.searchParams.set('currency', data.currency.toUpperCase());
  checkout.searchParams.set('amount-in-cents', String(amountInCents));
  checkout.searchParams.set('reference', data.claimReference);
  checkout.searchParams.set('signature:integrity', integrity);
  checkout.searchParams.set('redirect-url', `${origin}${data.purchaseType === 'custom_class' ? '/dashboard?payment=custom_class_success' : '/dashboard/explorar?payment=success'}`);
  if (data.customerEmail) checkout.searchParams.set('customer-data:email', String(data.customerEmail));
  if (data.customerName) checkout.searchParams.set('customer-data:full-name', String(data.customerName));
  return checkout.toString();
}

async function failAttempt(userClient: ReturnType<typeof createClient>, data: CheckoutData) {
  await userClient.rpc('fail_payment_checkout', {
    p_invoice_id: data.invoiceId,
    p_claim_reference: data.claimReference,
  });
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return json({ error: 'Método no permitido.' }, 405);

  const authorization = request.headers.get('Authorization');
  const apiKey = request.headers.get('apikey');
  const origin = request.headers.get('origin') || '';
  if (!authorization || !apiKey || !origin) return json({ error: 'Inicia sesión para preparar el pago.' }, 401);

  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return json({ error: 'La solicitud de pago no es válida.' }, 400); }
  const courseId = typeof body.courseId === 'string' ? body.courseId : '';
  const customClassRequestId = typeof body.customClassRequestId === 'string' ? body.customClassRequestId : '';
  const discountCode = typeof body.discountCode === 'string' ? body.discountCode.trim().slice(0, 40) : '';
  if (Boolean(courseId) === Boolean(customClassRequestId) ||
    (courseId && !/^[0-9a-f-]{36}$/i.test(courseId)) ||
    (customClassRequestId && !/^[0-9a-f-]{36}$/i.test(customClassRequestId))) {
    return json({ error: 'Selecciona un curso o una clase personalizada válida.' }, 400);
  }

  const supabaseUrl = requiredEnv('SUPABASE_URL');
  const serviceKey = requiredEnv('SUPABASE_SERVICE_ROLE_KEY');
  const userClient = createClient(supabaseUrl, apiKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const service = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  try {
    const provider = await getEnabledProvider(service);
    const { data: authData, error: authError } = await userClient.auth.getUser();
    if (authError || !authData.user) return json({ error: 'La sesión ya no es válida. Vuelve a iniciar sesión.' }, 401);

    const rpcName = courseId ? 'prepare_course_checkout' : 'prepare_custom_class_checkout';
    const rpcArgs = courseId
      ? { p_course_id: courseId, p_discount_code: discountCode, p_payment_provider: provider?.name || null, p_frontend_origin: origin }
      : { p_request_id: customClassRequestId, p_payment_provider: provider?.name || null, p_frontend_origin: origin };
    const { data: prepared, error: prepareError } = await userClient.rpc(rpcName, rpcArgs);
    if (prepareError) return json({ error: prepareError.message || 'No se pudo preparar el pago.' }, 400);

    const checkoutData = {
      ...prepared,
      courseId: courseId || undefined,
      customClassRequestId: customClassRequestId || undefined,
      purchaseType: courseId ? 'course' : 'custom_class',
      userId: authData.user.id,
    } as CheckoutData;
    if (prepared?.free) return json(prepared, 201);
    if (!provider) return json({ error: 'No hay un proveedor de pagos activo.' }, 503);

    try {
      let url: string;
      let sessionId: string | null = null;
      if (provider.name === 'stripe') {
        const stripe = await createStripeCheckout(checkoutData, provider.config, origin);
        url = stripe.url;
        sessionId = stripe.sessionId;
      } else {
        url = await createWompiCheckout(checkoutData, provider.config, origin);
      }

      const { error: finalizeError } = await userClient.rpc('finalize_payment_checkout', {
        p_invoice_id: checkoutData.invoiceId,
        p_claim_reference: checkoutData.claimReference,
        p_stripe_session_id: sessionId,
      });
      if (finalizeError) throw new Error('No se pudo asociar el pago con la factura. Inicia otro intento.');

      return json({
        url,
        sessionId,
        paymentReference: provider.name === 'wompi' ? checkoutData.claimReference : null,
        paymentProvider: provider.name,
        amount: checkoutData.amount,
        currency: checkoutData.currency,
        subtotalAmount: prepared.subtotalAmount,
        discountAmount: prepared.discountAmount,
        discountCode: prepared.discountCode,
        academyCommissionRate: prepared.academyCommissionRate,
        teacherNetAmount: prepared.teacherNetAmount,
      }, 201);
    } catch (checkoutError) {
      await failAttempt(userClient, checkoutData);
      throw checkoutError;
    }
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'No se pudo iniciar el pago.' }, 400);
  }
});
