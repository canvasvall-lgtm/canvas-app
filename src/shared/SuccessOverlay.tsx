export function SuccessOverlay({ title, text, onClose }) {
  return (
    <div className="modal-bg" style={{ zIndex: 10000 }} onClick={onClose}>
      <div className="modal" style={{ textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
        <div style={{ fontSize: 56 }}>✅</div>
        <h3 style={{ color: 'var(--verde)', margin: '8px 0' }}>{title || '¡Listo!'}</h3>
        <p style={{ fontSize: 15 }}>{text}</p>
        <button className="btn-primary" style={{ width: '100%', marginTop: 10 }} onClick={onClose}>
          Entendido
        </button>
      </div>
    </div>
  );
}
