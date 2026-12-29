export function LoadingScreen() {
  return (
    <div className="container">
      <div className="loader" />
      <p
        style={{
          textAlign: 'center',
          color: 'var(--gris)',
        }}
      >
        Cargando CANVAS…
      </p>
    </div>
  );
}
