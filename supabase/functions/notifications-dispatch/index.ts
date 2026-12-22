import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from '@supabase/supabase-js';

type JsonRecord = Record<string, unknown>;
type IntegrationConfig = Record<string, string>;

function json(data: JsonRecord, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

function requiredEnv(name: string) {
  const value = Deno.env.get(name);
  if (!value) throw new Error('La configuración del servidor está incompleta.');
  return value;
}

function isRecord(value: unknown): value is JsonRecord {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function nestedData(value: unknown): JsonRecord {
  if (!isRecord(value)) return {};
  return isRecord(value.data) ? value.data : value;
}

function safeText(value: unknown, fallback = '') {
  return String(value ?? fallback).replace(/[\r\n\t]+/g, ' ').trim().slice(0, 800);
}

function money(value: unknown, currency: unknown) {
  const amount = Number(value);
  const code = String(currency || 'USD').toUpperCase();
  if (!Number.isFinite(amount) || !/^[A-Z]{3}$/.test(code)) return `${code} ${safeText(value, '0')}`;
  try {
    return new Intl.NumberFormat('es-CO', { style: 'currency', currency: code }).format(amount);
  } catch {
    return `${code} ${amount.toFixed(2)}`;
  }
}

function notificationText(type: string, payload: unknown, recipientName: unknown) {
  const data = nestedData(payload);
  const name = safeText(recipientName, 'estudiante') || 'estudiante';
  const course = safeText(data.courseTitle, 'tu curso');

  if (type === 'free_enrollment') {
    return `Hola ${name}, ya tienes acceso al curso “${course}” en ADN Music. Puedes abrirlo desde tu panel de estudiante.`;
  }
  if (type === 'coupon_applied') {
    return `Hola ${name}, el cupón ${safeText(data.code, 'registrado')} se aplicó a “${course}”. Precio original: ${money(data.originalAmount, data.currency)}. Descuento: ${money(data.discountAmount, data.currency)}. Total: ${money(data.finalAmount, data.currency)}.`;
  }
  if (type === 'payment_success') {
    const purchase = safeText(data.courseTitle || data.customClassTopic, 'tu compra');
    return `Hola ${name}, confirmamos tu pago de ${money(data.amount, data.currency)} por ${purchase} en ADN Music. Gracias por estudiar con nosotros.`;
  }
  if (type === 'subscription_notice') {
    return `Hola ${name}: ${safeText(data.text)}\n\nCurso: ${course}`;
  }
  return `Hola ${name}, tienes una nueva notificación de ADN Music.`;
}

function classReminderText(reminder: JsonRecord) {
  const context = safeText(reminder.course_title || reminder.custom_topic, 'tu clase personalizada');
  const start = new Date(String(reminder.starts_at));
  const date = Number.isNaN(start.valueOf())
    ? 'próximamente'
    : new Intl.DateTimeFormat('es-CO', { dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Bogota' }).format(start);
  return `ADN Music: tienes la clase “${safeText(reminder.session_title, 'Clase en vivo')}” de ${context} el ${date}.`;
}

async function loadIntegration(service: ReturnType<typeof createClient>, provider: string) {
  const [{ data: config, error: configError }, { data: row, error: rowError }] = await Promise.all([
    service.rpc('get_integration_runtime_config', { p_provider: provider }),
    service.from('integration_credentials').select('is_enabled').eq('provider', provider).maybeSingle(),
  ]);
  if (configError || rowError) throw new Error(`No se pudo leer la configuración de ${provider}.`);
  return {
    enabled: row?.is_enabled === true,
    config: isRecord(config) ? config as IntegrationConfig : {} as IntegrationConfig,
  };
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

async function sendResend(config: IntegrationConfig, to: string, subject: string, text: string, idempotencyKey: string) {
  if (!config.apiKey || !config.from || !config.from.includes('@')) throw new Error('El correo Resend no está configurado.');
  if (!isValidEmail(to)) throw new Error('El destinatario no tiene un formato válido.');
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': idempotencyKey,
    },
    body: JSON.stringify({ from: config.from, to: [to], subject: safeText(subject, 'ADN Music'), text }),
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error(`Resend respondió con HTTP ${response.status}.`);
}

async function sendWhatsApp(config: IntegrationConfig, to: string, message: string, idempotencyKey: string) {
  const { accountSid, authToken, from } = config;
  if (!accountSid || !authToken || !from) throw new Error('WhatsApp no está configurado.');
  const phone = to.replace(/^whatsapp:/i, '').replace(/[\s()-]/g, '');
  if (!/^\+?[1-9]\d{7,14}$/.test(phone)) throw new Error('El teléfono no tiene un formato internacional válido.');
  const body = new URLSearchParams({
    From: from.startsWith('whatsapp:') ? from : `whatsapp:${from}`,
    To: `whatsapp:${phone}`,
    Body: message,
  });
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${btoa(`${accountSid}:${authToken}`)}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      'Idempotency-Key': idempotencyKey,
    },
    body,
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error(`Twilio respondió con HTTP ${response.status}.`);
}

async function setEmailStatus(service: ReturnType<typeof createClient>, id: string, status: 'sent' | 'failed', message?: string) {
  const { error } = await service.rpc('complete_email_notification', {
    p_notification_id: id,
    p_status: status,
    p_error: message || null,
  });
  if (error) throw new Error('No se pudo actualizar el estado del correo.');
}

async function setReminderStatus(service: ReturnType<typeof createClient>, id: string, status: 'sent' | 'failed', message?: string) {
  const { error } = await service.rpc('complete_class_reminder', {
    p_reminder_id: id,
    p_status: status,
    p_error: message || null,
  });
  if (error) throw new Error('No se pudo actualizar el estado del recordatorio.');
}

function errorMessage(error: unknown) {
  if (error instanceof Error && error.message.startsWith('Resend respondió con HTTP ')) return error.message;
  if (error instanceof Error && error.message.startsWith('Twilio respondió con HTTP ')) return error.message;
  if (error instanceof Error && error.message.includes('formato')) return error.message;
  return 'No se pudo entregar el mensaje. Se volverá a intentar automáticamente.';
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return json({ error: 'Método no permitido.' }, 405);
  const rawBody = new Uint8Array(await request.arrayBuffer());
  if (rawBody.length > 4096) return json({ error: 'Solicitud demasiado grande.' }, 413);

  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder().decode(rawBody));
  } catch {
    return json({ error: 'El cuerpo no contiene JSON válido.' }, 400);
  }
  if (!isRecord(body) || body.task !== 'notifications-dispatch') return json({ error: 'Tarea no válida.' }, 400);

  try {
    const supabaseUrl = requiredEnv('SUPABASE_URL');
    const service = createClient(supabaseUrl, requiredEnv('SUPABASE_SERVICE_ROLE_KEY'), {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const timestamp = request.headers.get('x-cron-timestamp') || '';
    const bodyHash = request.headers.get('x-cron-body-sha256') || '';
    const signature = request.headers.get('x-cron-signature') || '';
    const calculatedHash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', rawBody)))
      .map((byte) => byte.toString(16).padStart(2, '0')).join('');
    if (calculatedHash !== bodyHash) return json({ error: 'Firma de ejecución no válida.' }, 401);
    const { data: signatureValid, error: signatureError } = await service.rpc('verify_notifications_cron_signature', {
      p_timestamp: timestamp,
      p_body_hash: bodyHash,
      p_signature: signature,
    });
    if (signatureError || signatureValid !== true) return json({ error: 'Firma de ejecución no válida.' }, 401);

    const [email, whatsapp] = await Promise.all([loadIntegration(service, 'email'), loadIntegration(service, 'whatsapp')]);
    const emailReady = email.enabled && Boolean(email.config.apiKey && email.config.from);
    const whatsappReady = whatsapp.enabled && Boolean(whatsapp.config.accountSid && whatsapp.config.authToken && whatsapp.config.from);
    const { error: syncError } = await service.rpc('sync_upcoming_class_reminders');
    if (syncError) throw new Error('No se pudieron sincronizar los recordatorios.');

    let emailsSent = 0;
    let emailFailures = 0;
    if (emailReady) {
      const { data: queued, error: claimError } = await service.rpc('claim_due_email_notifications', { p_limit: 25 });
      if (claimError) throw new Error('No se pudo reclamar la cola de correos.');
      for (const notification of Array.isArray(queued) ? queued : []) {
        const id = String(notification.id);
        try {
          await sendResend(
            email.config,
            String(notification.recipient_email || ''),
            String(notification.subject || 'ADN Music'),
            notificationText(String(notification.notification_type || ''), notification.payload, notification.recipient_name),
            `adn-notification-${id}`,
          );
          await setEmailStatus(service, id, 'sent');
          emailsSent += 1;
        } catch (error) {
          await setEmailStatus(service, id, 'failed', errorMessage(error));
          emailFailures += 1;
        }
      }
    }

    const { data: reminders, error: reminderError } = await service.rpc('claim_due_class_reminders', {
      p_email_enabled: emailReady,
      p_whatsapp_enabled: whatsappReady,
      p_limit: 25,
    });
    if (reminderError) throw new Error('No se pudo reclamar la cola de recordatorios.');
    let remindersSent = 0;
    let reminderFailures = 0;
    for (const reminder of Array.isArray(reminders) ? reminders as JsonRecord[] : []) {
      const id = String(reminder.reminder_id || '');
      try {
        const message = classReminderText(reminder);
        if (reminder.channel === 'email') {
          await sendResend(email.config, String(reminder.recipient_email || ''), 'Recordatorio de clase en ADN Music', message, `adn-reminder-${id}`);
        } else if (reminder.channel === 'whatsapp') {
          await sendWhatsApp(whatsapp.config, String(reminder.recipient_phone || ''), message, `adn-reminder-${id}`);
        } else {
          throw new Error('Canal de recordatorio no válido.');
        }
        await setReminderStatus(service, id, 'sent');
        remindersSent += 1;
      } catch (error) {
        await setReminderStatus(service, id, 'failed', errorMessage(error));
        reminderFailures += 1;
      }
    }

    return json({ ok: true, emailsSent, emailFailures, remindersSent, reminderFailures });
  } catch (error) {
    console.error('[notifications-dispatch]', error instanceof Error ? error.message : 'error');
    return json({ error: 'No se pudo procesar la cola de notificaciones.' }, 500);
  }
});
