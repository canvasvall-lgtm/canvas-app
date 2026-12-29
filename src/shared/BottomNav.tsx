export function BottomNav({ items, active, onSelect }) {
  return (
    <div className="bottomnav">
      {items.map((it) => (
        <button
          key={it.key}
          className={'bottomnav-item' + (active === it.key ? ' active' : '')}
          onClick={() => onSelect(it.key)}
        >
          <span className="bottomnav-icon">{it.icon}</span>
          <span className="bottomnav-label">{it.label}</span>
        </button>
      ))}
    </div>
  );
}
