import { giftDateES } from '../../domain/dates';
import { giftTypeLabel } from '../../domain/gift-vouchers';

// Tarjeta visual del bono
export function GiftVoucherCard({ v }) {
  return (
    <div
      style={{
        background: '#F6F1E7',
        borderRadius: 18,
        padding: '22px 20px',
        position: 'relative',
        overflow: 'hidden',
        border: '3px solid #1E3A8A',
      }}
    >
      <div
        style={{
          position: 'absolute',
          right: -50,
          top: -50,
          width: 150,
          height: 150,
          borderRadius: '50%',
          background: '#DDAF45',
        }}
      />
      <div
        style={{
          position: 'absolute',
          right: 40,
          top: -60,
          width: 100,
          height: 100,
          borderRadius: '50%',
          background: '#9CCBEA',
        }}
      />
      <div style={{ position: 'relative' }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: '#1E3A8A', letterSpacing: 1 }}>
          CANVAS · LA CASA DEL ARTE
        </div>
        <div
          style={{
            fontFamily: 'Georgia, serif',
            fontWeight: 900,
            fontSize: 30,
            color: '#1E3A8A',
            marginTop: 6,
          }}
        >
          Bono regalo
        </div>
        <div
          style={{
            fontFamily: 'Georgia, serif',
            fontWeight: 900,
            fontSize: 52,
            color: '#1E3A8A',
            lineHeight: 1.05,
          }}
        >
          {v.amount} €
        </div>
        <div style={{ fontWeight: 600, color: '#1E3A8A', marginBottom: 14 }}>
          {giftTypeLabel(v.voucher_type)}
        </div>
        <div style={{ fontSize: 12, fontWeight: 700, color: '#6b5a1c' }}>PARA</div>
        <div
          style={{ fontFamily: 'Georgia, serif', fontWeight: 700, fontSize: 22, color: '#1E3A8A' }}
        >
          {v.recipient_name}
        </div>
        {v.message && (
          <div style={{ fontStyle: 'italic', color: '#1E3A8A', marginTop: 8, fontSize: 14 }}>
            «{v.message}»
          </div>
        )}
        {v.buyer_name && (
          <div style={{ fontSize: 13, color: '#6b5a1c', marginTop: 10, fontWeight: 600 }}>
            De {v.buyer_name}
          </div>
        )}
        <div style={{ marginTop: 14, fontWeight: 700, color: '#1E3A8A' }}>Código: {v.code}</div>
        {v.expires_at && (
          <div style={{ fontSize: 12, color: '#1E3A8A' }}>
            Válido hasta el {giftDateES(v.expires_at)}
          </div>
        )}
      </div>
    </div>
  );
}
