import { emailjs } from '../emailjs';
import { giftDateES } from '../../domain/dates';
import { giftTypeLabel } from '../../domain/gift-vouchers';
import { sb } from '../supabase';
import { EMAILJS_PUBLIC_KEY, EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID } from './email';

export function giftLink(code) {
  return window.location.origin + '/?bono=' + encodeURIComponent(code);
}

export function giftWrapText(ctx, text, maxWidth) {
  const words = String(text || '').split(/\s+/);
  const lines = [];
  let line = '';
  words.forEach((w) => {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else line = test;
  });
  if (line) lines.push(line);
  return lines;
}

// Dibuja el bono como imagen (para descargar/compartir por WhatsApp)
export function drawGiftVoucherImage(v) {
  const W = 1200,
    H = 800;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d');
  const NAVY = '#1E3A8A',
    MUST = '#DDAF45',
    SKY = '#9CCBEA',
    CREAM = '#F6F1E7';
  const circle = (cx, cy, r, col) => {
    x.fillStyle = col;
    x.beginPath();
    x.arc(cx, cy, r, 0, Math.PI * 2);
    x.fill();
  };
  x.fillStyle = CREAM;
  x.fillRect(0, 0, W, H);
  circle(1130, 40, 230, MUST);
  circle(960, -40, 150, SKY);
  circle(1110, 560, 80, SKY);
  circle(1010, 640, 42, MUST);
  x.fillStyle = NAVY;
  x.fillRect(0, 0, 18, H);
  x.textBaseline = 'alphabetic';
  x.fillStyle = NAVY;
  x.font = 'italic 700 38px Georgia, serif';
  x.fillText('CANVAS · La casa del arte', 70, 90);
  x.font = '900 86px Georgia, serif';
  x.fillText('Bono regalo', 70, 190);
  x.font = '900 130px Georgia, serif';
  x.fillText(v.amount + ' €', 70, 330);
  x.font = '600 34px Arial, sans-serif';
  x.fillText(giftTypeLabel(v.voucher_type), 70, 385);
  x.font = '600 30px Arial, sans-serif';
  x.fillStyle = '#6b5a1c';
  x.fillText('PARA', 70, 455);
  x.fillStyle = NAVY;
  x.font = '700 46px Georgia, serif';
  x.fillText(v.recipient_name || '', 70, 505);
  if (v.message) {
    x.font = 'italic 30px Georgia, serif';
    giftWrapText(x, '«' + v.message + '»', 780)
      .slice(0, 3)
      .forEach((l, i) => x.fillText(l, 70, 560 + i * 40));
  }
  if (v.buyer_name) {
    x.font = '600 28px Arial, sans-serif';
    x.fillStyle = '#6b5a1c';
    x.fillText('De ' + v.buyer_name, 70, 700);
  }
  x.fillStyle = NAVY;
  x.font = '700 34px Arial, sans-serif';
  x.fillText('Código: ' + v.code, 70, 755);
  x.font = '26px Arial, sans-serif';
  x.textAlign = 'right';
  if (v.expires_at) x.fillText('Válido hasta el ' + giftDateES(v.expires_at), 1140, 755);
  x.textAlign = 'left';
  return c.toDataURL('image/png');
}

export function downloadGiftVoucher(v) {
  const a = document.createElement('a');
  a.href = drawGiftVoucherImage(v);
  a.download = 'bono-regalo-canvas-' + v.code + '.png';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function buildGiftEmail(v) {
  const dest = v.recipient_name || 'la persona a quien lo regalas';
  return (
    '¡Gracias por regalar arte! 🎁\n\n' +
    'Hemos recibido tu pago y ya tienes listo el bono regalo de CANVAS para ' +
    dest +
    '.\n\n' +
    '👉 Ábrelo, descárgalo o compártelo aquí: ' +
    giftLink(v.code) +
    '\n\n' +
    'Código: ' +
    v.code +
    ' · Importe: ' +
    v.amount +
    ' € · Válido hasta el ' +
    giftDateES(v.expires_at) +
    '.\n\n' +
    'Para canjearlo, ' +
    dest +
    ' solo tiene que apuntarse a un taller desde la app (opción «Tengo un bono regalo») o escribirnos por WhatsApp diciendo el código.\n\n' +
    'Un abrazo,\nEl equipo de CANVAS · La casa del arte'
  );
}

export async function sendGiftVoucherEmail(v) {
  if (!EMAILJS_PUBLIC_KEY || !EMAILJS_SERVICE_ID || !EMAILJS_TEMPLATE_ID)
    return { ok: false, reason: 'EmailJS no configurado' };
  try {
    await emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, {
      to_email: v.buyer_email,
      to_name: v.buyer_name,
      message: buildGiftEmail(v),
    });
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: (e && (e.text || e.message)) || JSON.stringify(e) };
  }
}

export async function resendGiftVoucher(v, reload) {
  if (!confirm('¿Reenviar el bono por email a ' + v.buyer_email + '?')) return;
  const res = await sendGiftVoucherEmail(v);
  if (res.ok) {
    await sb.from('gift_vouchers').update({ sent_at: new Date().toISOString() }).eq('id', v.id);
    alert('Enviado ✅');
    reload();
  } else alert('No se ha podido enviar (' + res.reason + '). Enlace del bono: ' + giftLink(v.code));
}
