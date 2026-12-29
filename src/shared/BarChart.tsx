export function BarChart({ data, color = 'var(--azul-claro)' }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'flex-end',
        gap: 8,
        height: 130,
        overflowX: 'auto',
        paddingTop: 6,
      }}
    >
      {data.map((d, i) => (
        <div
          key={i}
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'flex-end',
            minWidth: 38,
            height: '100%',
          }}
        >
          <div
            style={{
              fontSize: 11,
              fontWeight: 700,
              marginBottom: 3,
            }}
          >
            {d.value}
          </div>
          <div
            style={{
              width: 20,
              height: `${Math.max(3, (d.value / max) * 90)}%`,
              background: color,
              borderRadius: '4px 4px 0 0',
            }}
          />
          <div
            style={{
              fontSize: 10,
              color: 'var(--gris)',
              marginTop: 4,
              textAlign: 'center',
            }}
          >
            {d.label}
          </div>
        </div>
      ))}
    </div>
  );
}
