import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from '@supabase/supabase-js';

function json(data: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

function hex(bytes: Uint8Array) {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function fromHex(value: string) {
  if (!/^[a-f0-9]+$/i.test(value) || value.length % 2) return null;
  const bytes = new Uint8Array(value.length / 2);
  for (let index = 0; index < bytes.length; index += 1) bytes[index] = Number.parseInt(value.slice(index * 2, index * 2 + 2), 16);
  return bytes;
}

async function verifyStripeSignature(rawBody: string, header: string | null, secret: string) {
  if (!header) return false;
  const pieces = header.split(',').map((part) => part.split('=', 2));
  const timestamp = Number(pieces.find(([key]) => key === 't')?.[1]);
  const signatures = pieces.filter(([key]) => key === 'v1').map(([, value]) => value);
  if (!Number.isInteger(timestamp) || Math.abs(Date.now() / 1000 - timestamp) > 300 || !signatures.length) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const signed = new TextEncoder().encode(`${timestamp}.${rawBody}`);
  for (const signature of signatures) {
    const bytes = fromHex(signature);
    if (bytes && await crypto.subtle.verify('HMAC', key, bytes, signed)) return true;
  }
  return false;
}

function nestedValue(data: unknown, path: string) {
  return path.split('.').reduce<unknown>((value, key) => {
    if (!value || typeof value !== 'object') return undefined;
    return (value as Record<string, unknown>)[key];
  }, data);
}

async function verifyWompiSignature(body: Record<string, unknown>, headerChecksum: string | null, secret: string) {
  const signature = body.signature as { properties?: unknown; checksum?: unknown } | undefined;
  const timestamp = body.timestamp;
  const checksum = String(headerChecksum || signature?.checksum || '');
  if (!Array.isArray(signature?.properties) || !Number.isInteger(timestamp) || !/^[a-f0-9]{64}$/i.test(checksum)) return false;
  const values: string[] = [];
  for (const path of signature.properties) {
    if (typeof path !== 'string') return false;
    const value = nestedValue(body.data, path);
    if (value === undefined || value === null || typeof value === 'object') return false;
    values.push(String(value));
  }
  const source = `${values.join('')}${timestamp}${secret}`;
  const calculated = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(source))));
  const expected = checksum.toLowerCase();
  let difference = calculated.length ^ expected.length;
  for (let index = 0; index < Math.min(calculated.length, expected.length); index += 1) difference |= calculated.charCodeAt(index) ^ expected.charCodeAt(index);
  return difference === 0;
}

function requiredEnv(name: string) {
  const value = Deno.env.get(name);
  if (!value) throw new Error('La configuración del servidor está incompleta.');
  return value;
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return json({ error: 'Método no permitido.' }, 405);
  const provider = new URL(request.url).searchParams.get('provider');
  if (provider !== 'stripe' && provider !== 'wompi') return json({ error: 'Proveedor de eventos no válido.' }, 400);

  try {
    const supabaseUrl = requiredEnv('SUPABASE_URL');
    const serviceKey = requiredEnv('SUPABASE_SERVICE_ROLE_KEY');
    const service = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: config, error: configError } = await service.rpc('get_integration_runtime_config', { p_provider: provider });
    if (configError) throw new Error('No se pudo verificar la integración del webhook.');
    if (provider === 'stripe' && !config?.webhookSecret) return json({ error: 'El webhook de Stripe no está configurado.' }, 503);
    if (provider === 'wompi' && !config?.eventsSecret) return json({ error: 'El webhook de Wompi no está configurado.' }, 503);

    const rawBody = await request.text();
    let body: Record<string, unknown>;
    try { body = JSON.parse(rawBody); } catch { return json({ error: 'El evento no contiene JSON válido.' }, 400); }
    let event: Record<string, unknown>;

    if (provider === 'stripe') {
      if (!await verifyStripeSignature(rawBody, request.headers.get('stripe-signature'), config.webhookSecret)) {
        return json({ error: 'Firma de Stripe inválida.' }, 400);
      }
      const type = String(body.type || '');
      const data = body.data as { object?: Record<string, unknown> } | undefined;
      const session = data?.object;
      if (!session || !['checkout.session.completed', 'checkout.session.async_payment_succeeded', 'checkout.session.async_payment_failed', 'checkout.session.expired'].includes(type)) {
        return json({ received: true, ignored: true });
      }
      let status: string;
      if (type === 'checkout.session.async_payment_failed' || type === 'checkout.session.expired') status = 'failed';
      else {
        const paymentStatus = String(session.payment_status || '');
        if (!['paid', 'no_payment_required'].includes(paymentStatus)) return json({ received: true, pending: true });
        status = 'paid';
      }
      event = {
        provider: 'stripe',
        eventId: String(body.id || ''),
        externalId: String(session.id || ''),
        paymentReference: String(session.client_reference_id || ''),
        providerTransactionId: String(session.payment_intent || session.id || ''),
        paymentStatus: status,
        amountMinor: Number(session.amount_total),
        currency: String(session.currency || '').toUpperCase(),
      };
    } else {
      if (!await verifyWompiSignature(body, request.headers.get('x-event-checksum'), config.eventsSecret)) {
        return json({ error: 'Firma de Wompi inválida.' }, 400);
      }
      if (body.event !== 'transaction.updated') return json({ received: true, ignored: true });
      const data = body.data as { transaction?: Record<string, unknown> } | undefined;
      const transaction = data?.transaction;
      if (!transaction) return json({ error: 'El evento Wompi no contiene una transacción.' }, 400);
      const wompiStatus = String(transaction.status || '').toUpperCase();
      const status = wompiStatus === 'APPROVED' ? 'paid'
        : ['DECLINED', 'ERROR'].includes(wompiStatus) ? 'failed'
        : wompiStatus === 'VOIDED' ? 'refunded' : null;
      if (!status) return json({ received: true, ignored: true });
      event = {
        provider: 'wompi',
        eventId: `wompi-${String((body.signature as { checksum?: string })?.checksum || '')}`,
        externalId: String(transaction.id || ''),
        paymentReference: String(transaction.reference || ''),
        providerTransactionId: String(transaction.id || ''),
        paymentStatus: status,
        amountMinor: Number(transaction.amount_in_cents),
        currency: String(transaction.currency || '').toUpperCase(),
      };
    }

    if (!event.eventId || !event.externalId || !Number.isSafeInteger(event.amountMinor) || !event.currency) {
      return json({ error: 'El evento de pago está incompleto.' }, 400);
    }
    const { data: result, error } = await service.rpc('process_payment_webhook', {
      p_provider: event.provider,
      p_event_id: event.eventId,
      p_external_id: event.externalId,
      p_payment_reference: event.paymentReference,
      p_provider_transaction_id: event.providerTransactionId,
      p_payment_status: event.paymentStatus,
      p_amount_minor: event.amountMinor,
      p_currency: event.currency,
    });
    if (error) throw new Error('No se pudo aplicar el resultado del pago a la factura.');
    return json(result || { received: true });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'No se pudo procesar el evento de pago.' }, 500);
  }
});
