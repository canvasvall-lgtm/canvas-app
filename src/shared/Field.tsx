export function Field({ label, children }) {
  return (
    <div
      style={{
        marginBottom: 12,
      }}
    >
      <label
        style={{
          display: 'block',
          fontSize: 13,
          fontWeight: 700,
          color: 'var(--gris)',
          marginBottom: 5,
        }}
      >
        {label}
      </label>
      {children}
    </div>
  );
}
