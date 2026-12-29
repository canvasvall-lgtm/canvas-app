import { useEffect, useState } from 'react';
import { downloadGiftVoucher } from '../../core/services/gift-voucher';
import { sb } from '../../core/supabase';
import { Logo } from '../../shared/Logo';
import { GiftVoucherCard } from '../comun/GiftVoucherCard';

// Página pública del bono: /?bono=CODIGO
export function GiftVoucherPublicPage({ code }) {
  const [v, setV] = useState(undefined);
  useEffect(() => {
    sb.rpc('get_gift_voucher', { p_code: code }).then(({ data }) =>
      setV(data && data[0] ? data[0] : null),
    );
  }, [code]);
  return (
    <div className="container" style={{ maxWidth: 480, paddingTop: 30 }}>
      <div style={{ textAlign: 'center', marginBottom: 18 }}>
        <Logo size={56} />
      </div>
      {v === undefined && <div className="loader" />}
      {v === null && (
        <div className="card">
          <h2 style={{ marginTop: 0, color: 'var(--azul-oscuro)' }}>No encontramos este bono</h2>
          <p style={{ fontSize: 14, color: 'var(--gris)' }}>
            Puede que el código esté mal escrito o que el pago aún no esté confirmado. Si acabas de
            comprarlo, te llegará un email en cuanto lo validemos. ¿Dudas? Escríbenos por WhatsApp.
          </p>
        </div>
      )}
      {v && (
        <div>
          <GiftVoucherCard v={v} />
          {v.redeemed && (
            <div
              style={{
                background: '#FFF3D6',
                borderRadius: 10,
                padding: 12,
                marginTop: 12,
                fontSize: 14,
              }}
            >
              Este bono ya se ha canjeado.
            </div>
          )}
          {v.expired && !v.redeemed && (
            <div
              style={{
                background: '#FCE7E7',
                borderRadius: 10,
                padding: 12,
                marginTop: 12,
                fontSize: 14,
              }}
            >
              Este bono ha caducado. Escríbenos y lo vemos.
            </div>
          )}
          <button
            className="btn-primary"
            style={{ width: '100%', marginTop: 14 }}
            onClick={() => downloadGiftVoucher(v)}
          >
            Descargar imagen
          </button>
          <p style={{ fontSize: 13, color: 'var(--gris)', marginTop: 12 }}>
            Para canjearlo, apúntate a un taller desde la app (opción «Tengo un bono regalo») o
            escríbenos por WhatsApp diciendo el código.
          </p>
          <a
            href={window.location.origin}
            style={{ display: 'block', textAlign: 'center', marginTop: 10, fontSize: 14 }}
          >
            Ir a la app de CANVAS
          </a>
        </div>
      )}
    </div>
  );
}
