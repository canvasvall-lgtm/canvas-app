const LOGO_URL = '/icons/logo.jpg';

export function Logo({ size = 40, dark = false }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
      }}
    >
      <div
        style={{
          width: size,
          height: size,
          borderRadius: size * 0.28,
          background: '#fff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          boxShadow: dark ? '0 1px 4px rgba(0,0,0,.2)' : 'none',
        }}
      >
        <img
          src={LOGO_URL}
          alt="CANVAS"
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
          }}
        />
      </div>
      <div
        style={{
          fontWeight: 800,
          fontSize: size * 0.45,
          color: dark ? '#fff' : 'var(--azul-oscuro)',
          letterSpacing: 0.5,
        }}
      >
        CANVAS
      </div>
    </div>
  );
}
