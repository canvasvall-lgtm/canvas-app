import { emailjs } from '../emailjs';
import { sb } from '../supabase';

export const EMAILJS_PUBLIC_KEY = 'u8MI4wxwkid6PEkAM';

export const EMAILJS_SERVICE_ID = 'service_canvasapp';

export const EMAILJS_TEMPLATE_ID = 'template_hmg8haw';

export async function sendWelcomeEmail(toEmail, toName) {
  if (!EMAILJS_PUBLIC_KEY || !EMAILJS_SERVICE_ID || !EMAILJS_TEMPLATE_ID) {
    console.warn('EmailJS no está configurado todavía — no se envía email de bienvenida.');
    return {
      ok: false,
      reason: 'no configurado',
    };
  }
  try {
    const welcomeMsg =
      '¡Bienvenida a CANVAS! Ya tienes tu cuenta creada. Entra en la app cuando quieras para elegir tu clase (si no lo has hecho ya), ver tu horario y gestionar tus pagos.';
    const res = await emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, {
      to_email: toEmail,
      to_name: toName,
      message: welcomeMsg,
    });
    console.log('EmailJS respuesta:', res);
    return {
      ok: true,
      res,
    };
  } catch (e) {
    console.warn('No se pudo enviar el email de bienvenida:', e);
    return {
      ok: false,
      reason: (e && (e.text || e.message)) || JSON.stringify(e),
    };
  }
}

export const CEO_NOTIFY_EMAIL = 'canvas.vall@gmail.com';

export async function notifyCEOByEmail(message) {
  if (!EMAILJS_PUBLIC_KEY || !EMAILJS_SERVICE_ID || !EMAILJS_TEMPLATE_ID) return { ok: false };
  try {
    await emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, {
      to_email: CEO_NOTIFY_EMAIL,
      to_name: 'Laura',
      message,
    });
    return { ok: true };
  } catch (e) {
    console.warn('No se pudo avisar por email:', e);
    return { ok: false };
  }
}

export async function notifyTeachersKeyChange() {
  if (!EMAILJS_PUBLIC_KEY || !EMAILJS_SERVICE_ID || !EMAILJS_TEMPLATE_ID) return;
  try {
    const { data } = await sb.from('profiles').select('display_name,email').eq('role', 'teacher');
    for (const t of data || []) {
      if (!t.email) continue;
      try {
        await emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, {
          to_email: t.email,
          to_name: t.display_name || '',
          message:
            '🔑 Dirección ha cambiado el código del cajetín de llaves. Entra en la app → pestaña «Llaves» para ver el código nuevo.',
        });
      } catch (e) {
        console.warn('Email de llaves no enviado a', t.email, e);
      }
    }
  } catch (e) {
    console.warn(e);
  }
}
