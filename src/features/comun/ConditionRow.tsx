export function ConditionRow({ label, children }) {
  return (
    <div
      style={{
        marginBottom: 10,
        paddingBottom: 10,
        borderBottom: '1px solid #EEF2F8',
      }}
    >
      <div
        style={{
          fontWeight: 700,
          fontSize: 14,
        }}
      >
        {label}
      </div>
      <div
        style={{
          fontSize: 13,
          color: 'var(--gris)',
          marginTop: 2,
        }}
      >
        {children}
      </div>
    </div>
  );
}
