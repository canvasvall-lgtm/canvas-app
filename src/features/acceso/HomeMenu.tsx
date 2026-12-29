import { quoteOfTheWeek } from '../../domain/quotes';

export function HomeMenu({
  onRegalo,
  onLogin,
  onRegister,
  onTalleres,
  onHorario,
  onCumpleanos,
  onCondiciones,
}) {
  const aq = quoteOfTheWeek();
  const tiles = [
    {
      icon: '🔑',
      label: 'Entra en tu cuenta',
      sub: 'Alumnas, familias y equipo',
      onClick: onLogin,
    },
    {
      icon: '🎨',
      label: 'Inscríbete',
      sub: 'Empieza en CANVAS',
      onClick: onRegister,
    },
    {
      icon: '🖼️',
      label: 'Talleres',
      sub: 'Monográficos y campamentos',
      onClick: onTalleres,
    },
    {
      icon: '🎂',
      label: 'Cumpleaños',
      sub: 'Celebra con nosotras',
      onClick: onCumpleanos,
    },
    {
      icon: '📅',
      label: 'Horario',
      sub: 'Ver clases disponibles',
      onClick: onHorario,
    },
    {
      icon: '📋',
      label: 'Precios y condiciones',
      sub: 'Toda la info',
      onClick: onCondiciones,
    },
  ];
  return (
    <div>
      <div
        style={{
          background: 'var(--fondo)',
          borderRadius: 12,
          padding: 14,
          marginBottom: 18,
          borderLeft: '4px solid var(--mostaza)',
        }}
      >
        <div
          style={{
            fontSize: 13,
            fontStyle: 'italic',
            color: '#333',
          }}
        >
          "{aq.quote}"
        </div>
        <div
          style={{
            fontSize: 12,
            color: 'var(--gris)',
            marginTop: 6,
            fontWeight: 700,
          }}
        >
          — {aq.author}
        </div>
      </div>
      <button
        onClick={onRegalo}
        style={{
          display: 'block',
          width: '100%',
          textAlign: 'left',
          background: 'linear-gradient(135deg,var(--mostaza),#F5C542)',
          color: '#fff',
          borderRadius: 14,
          padding: '14px 16px',
          marginBottom: 12,
          boxShadow: '0 4px 14px rgba(233,168,0,.35)',
        }}
      >
        <div
          style={{
            fontSize: 18,
            fontWeight: 800,
          }}
        >
          🎁 Regala arte
        </div>
        <div
          style={{
            fontSize: 13,
            fontWeight: 600,
            opacity: 0.95,
            marginTop: 2,
          }}
        >
          Bonos regalo digitales, los recibes por email
        </div>
      </button>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 12,
        }}
      >
        {tiles.map((t) => (
          <button
            key={t.label}
            onClick={t.onClick}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              gap: 4,
              padding: '18px 10px',
              borderRadius: 14,
              border: '2px solid var(--azul-claro)',
              background: '#fff',
              cursor: 'pointer',
              fontFamily: 'inherit',
            }}
          >
            <div
              style={{
                fontSize: 30,
              }}
            >
              {t.icon}
            </div>
            <div
              style={{
                fontWeight: 700,
                fontSize: 14,
                color: 'var(--azul-oscuro)',
              }}
            >
              {t.label}
            </div>
            <div
              style={{
                fontSize: 11,
                color: 'var(--gris)',
              }}
            >
              {t.sub}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
