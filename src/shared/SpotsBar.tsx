export function SpotsBar({ spots, cap, color }) {
  const filled = Math.max(0, cap - spots);
  return (
    <div
      style={{
        display: 'flex',
        gap: 1,
        marginTop: 3,
      }}
    >
      {Array.from(
        {
          length: cap,
        },
        (_, i) => (
          <div
            key={i}
            style={{
              flex: 1,
              height: 4,
              borderRadius: 2,
              background: i < filled ? color || 'var(--azul-oscuro)' : '#E5EAF2',
            }}
          />
        ),
      )}
    </div>
  );
}
