import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from '@supabase/supabase-js';
import { HeadBucketCommand, S3Client } from '@aws-sdk/client-s3';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(data: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

function requireFields(config: Record<string, unknown>, fields: string[]) {
  if (fields.some((field) => !String(config[field] ?? '').trim())) {
    throw new Error('Faltan credenciales obligatorias para esta integración.');
  }
}

async function testProvider(provider: string, config: Record<string, unknown>) {
  const fetchWithTimeout = (input: string, init: RequestInit = {}) => fetch(input, {
    ...init,
    signal: AbortSignal.timeout(10_000),
  });

  if (provider === 'stripe') {
    requireFields(config, ['secretKey']);
    const response = await fetchWithTimeout('https://api.stripe.com/v1/balance', {
      headers: { Authorization: `Bearer ${config.secretKey}` },
    });
    if (!response.ok) throw new Error('Stripe rechazó la clave secreta o no permitió consultar el saldo.');
    return 'Conexión con Stripe verificada correctamente.';
  }

  if (provider === 'wompi') {
    const publicKey = String(config.publicKey ?? '');
    const environment = /^pub_(test|prod)_/.exec(publicKey)?.[1];
    if (!environment) throw new Error('La llave pública de Wompi debe comenzar por pub_test_ o pub_prod_.');
    requireFields(config, ['privateKey', 'integritySecret', 'eventsSecret']);
    const expected = { privateKey: `prv_${environment}_`, integritySecret: `${environment}_integrity_`, eventsSecret: `${environment}_events_` };
    const names = { privateKey: 'llave privada', integritySecret: 'secreto de integridad', eventsSecret: 'secreto de eventos' };
    for (const key of Object.keys(expected) as (keyof typeof expected)[]) {
      if (!String(config[key]).startsWith(expected[key])) throw new Error(`El campo ${names[key]} debe comenzar por ${expected[key]}: revisa que todo sea del mismo ambiente.`);
    }
    const base = environment === 'test' ? 'https://sandbox.wompi.co/v1' : 'https://production.wompi.co/v1';
    const merchant = await fetchWithTimeout(`${base}/merchants/info`, { headers: { 'x-merchant-public-key': publicKey } });
    if (!merchant.ok) throw new Error(`Wompi rechazó la llave pública (${merchant.status}).`);
    // Consulta sin efectos: solo comprueba que la llave privada tiene acceso.
    const access = await fetchWithTimeout(`${base}/transactions?reference=adn-prueba-de-conexion`, { headers: { Authorization: `Bearer ${config.privateKey}` } });
    if (access.status === 401 || access.status === 403) throw new Error('Wompi rechazó la llave privada.');
    return environment === 'test' ? 'Conexión con Wompi verificada en modo de prueba: no se cobra dinero real.' : 'Conexión con Wompi verificada en producción.';
  }

  if (provider === 'email') {
    if (config.apiKey || String(config.provider ?? '').toLowerCase() === 'resend') {
      requireFields(config, ['apiKey', 'from', 'testRecipient']);
      if (!String(config.from).includes('@') || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(config.testRecipient))) {
        throw new Error('Configura un remitente y destinatario válidos para Resend.');
      }
      const response = await fetchWithTimeout('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${config.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: config.from,
          to: [config.testRecipient],
          subject: 'Prueba de correo · ADN Music',
          text: 'Este mensaje confirma que Resend está conectado a ADN Music.',
          html: '<p>Este mensaje confirma que <strong>Resend</strong> está conectado a ADN Music.</p>',
        }),
      });
      if (!response.ok) throw new Error(`Resend rechazó la prueba de correo (${response.status}).`);
      return `Correo de prueba enviado a ${config.testRecipient}.`;
    }
    if (!/^https?:\/\//i.test(String(config.webhookUrl ?? ''))) throw new Error('El webhook de correo no tiene una URL válida.');
    return 'Webhook de correo configurado. No se envió un mensaje de prueba.';
  }

  if (provider === 'whatsapp') {
    requireFields(config, ['accountSid', 'authToken', 'from']);
    const credentials = btoa(`${config.accountSid}:${config.authToken}`);
    const response = await fetchWithTimeout(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(String(config.accountSid))}.json`, {
      headers: { Authorization: `Basic ${credentials}` },
    });
    if (!response.ok) throw new Error('Twilio rechazó las credenciales proporcionadas.');
    return 'Conexión con Twilio verificada correctamente.';
  }

  if (provider === 'storage') {
    const providerName = String(config.provider ?? '');
    if (!providerName || providerName === 'local') return 'El almacenamiento privado de Supabase está activo.';
    requireFields(config, ['bucket', 'region', 'accessKeyId', 'secretAccessKey']);
    const client = new S3Client({
      region: String(config.region),
      endpoint: config.endpoint ? String(config.endpoint) : undefined,
      forcePathStyle: Boolean(config.endpoint),
      credentials: { accessKeyId: String(config.accessKeyId), secretAccessKey: String(config.secretAccessKey) },
    });
    try {
      await client.send(new HeadBucketCommand({ Bucket: String(config.bucket) }));
    } catch {
      throw new Error('El proveedor de almacenamiento rechazó las credenciales o el bucket.');
    } finally {
      client.destroy();
    }
    return `Conexión con ${providerName} verificada correctamente.`;
  }

  if (provider === 'video') {
    const hasSettings = Object.values(config).some((value) => Boolean(value));
    if (!hasSettings) return 'WebRTC nativo listo para clases individuales; añade TURN para mejorar la conexión entre redes.';
    if (!/^turns?:\/\//i.test(String(config.turnUrl ?? '')) || !config.turnUsername || !config.turnCredential) {
      throw new Error('La configuración TURN requiere URL, usuario y credencial.');
    }
    return 'Configuración TURN lista. Las clases individuales podrán usar relay cuando la conexión directa falle.';
  }

  throw new Error('Proveedor de integración no soportado.');
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return json({ error: 'Método no permitido.' }, 405);

  const authorization = request.headers.get('Authorization');
  const apiKey = request.headers.get('apikey');
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!authorization || !apiKey || !supabaseUrl || !serviceRoleKey) return json({ error: 'No se pudo validar la sesión del administrador.' }, 401);

  try {
    const userClient = createClient(supabaseUrl, apiKey, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: providerList, error: adminError } = await userClient.rpc('get_admin_integrations');
    if (adminError || !Array.isArray(providerList)) return json({ error: 'Se requiere una cuenta administradora activa.' }, 403);

    const body = await request.json().catch(() => ({}));
    const provider = String(body?.provider ?? '');
    if (!providerList.some((item: { provider: string }) => item.provider === provider)) return json({ error: 'Proveedor de integración no válido.' }, 400);

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: config, error: configError } = await adminClient.rpc('get_integration_runtime_config', { p_provider: provider });
    if (configError) throw new Error('No se pudo leer la configuración segura del proveedor.');

    let status: 'success' | 'failed' = 'success';
    let message: string;
    try {
      message = await testProvider(provider, (config || {}) as Record<string, unknown>);
    } catch (error) {
      status = 'failed';
      message = error instanceof Error ? error.message : 'No se pudo verificar la integración.';
    }

    const { error: saveError } = await userClient.rpc('record_admin_integration_test', {
      p_provider: provider,
      p_status: status,
      p_message: message.slice(0, 500),
    });
    if (saveError) return json({ error: 'No se pudo registrar el resultado de la prueba.' }, 500);
    return json({ provider, status, message });
  } catch (error) {
    console.error('integration-test failed', error);
    return json({ error: error instanceof Error ? error.message : 'No se pudo probar la integración.' }, 500);
  }
});
