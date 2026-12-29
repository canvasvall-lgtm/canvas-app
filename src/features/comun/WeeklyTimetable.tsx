import { useMemo, useState } from 'react';
import { DNF } from '../../domain/dates';
import { capOf, classColor } from '../../domain/groups';

export function WeeklyTimetable({ groups: allGroupsIn, profiles, onSelect, selectedId }: any) {
  const groups = allGroupsIn.filter((g) => g.active !== false);
  const slotsByDay = useMemo(() => {
    const byDay = {};
    for (let d = 1; d <= 5; d++) {
      const daySlots = new Set(groups.filter((g) => g.day === d).map((g) => g.time_start));
      byDay[d] = Array.from(daySlots).sort();
    }
    return byDay;
  }, [groups]);
  const daysWithClasses = DNF.map((_, i) => i + 1).filter(
    (d) => slotsByDay[d] && slotsByDay[d].length > 0,
  );
  const [activeDay, setActiveDay] = useState(() => {
    if (selectedId) {
      const g = groups.find((gg) => String(gg.id) === String(selectedId));
      if (g) return g.day;
    }
    return daysWithClasses[0] || 1;
  });
  function cellGroups(day, slot) {
    return groups.filter((g) => g.day === day && g.time_start === slot);
  }
  function renderCard(g) {
    const count = g.current_count || 0;
    const cap = capOf(g);
    const full = count >= cap;
    const selected = String(selectedId) === String(g.id);
    const clr = classColor(g.name);
    return (
      <div
        key={g.id}
        onClick={() => !full && onSelect && onSelect(g)}
        style={{
          cursor: full ? 'not-allowed' : onSelect ? 'pointer' : 'default',
        }}
      >
        <div
          style={{
            background: selected ? '#FFF3D6' : full ? '#F0F0F0' : '#fff',
            border: `2px solid ${selected ? 'var(--mostaza)' : clr}`,
            boxShadow: selected ? '0 0 0 3px rgba(233,168,0,0.25)' : 'none',
            borderRadius: 10,
            padding: '8px 10px',
            marginBottom: 8,
            opacity: full ? 0.6 : 1,
            position: 'relative',
          }}
        >
          {selected && (
            <div
              style={{
                position: 'absolute',
                top: -8,
                right: -8,
                background: 'var(--mostaza)',
                color: '#fff',
                borderRadius: '50%',
                width: 20,
                height: 20,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 12,
                fontWeight: 900,
                boxShadow: '0 1px 4px rgba(0,0,0,.25)',
              }}
            >
              ✓
            </div>
          )}
          <div
            style={{
              fontWeight: 700,
              fontSize: 14,
            }}
          >
            {g.name}
          </div>
          <div
            style={{
              fontSize: 12,
              color: clr,
            }}
          >
            {g.teacher} · {g.time_start}-{g.time_end}
          </div>
          {g.level && (
            <div
              style={{
                fontSize: 11,
                color: 'var(--gris)',
                fontWeight: 600,
              }}
            >
              {g.level}
            </div>
          )}
          <div
            style={{
              fontSize: 12,
              color: full ? 'var(--rojo)' : 'var(--gris)',
            }}
          >
            {full ? 'Completa' : `${count}/${cap} plazas`}
          </div>
          <div
            style={{
              display: 'flex',
              gap: 1,
              marginTop: 4,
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
                    background: i < count ? (full ? 'var(--rojo)' : clr) : '#E5EAF2',
                  }}
                />
              ),
            )}
          </div>
        </div>
      </div>
    );
  }
  if (daysWithClasses.length === 0)
    return <div className="empty">Todavía no hay clases publicadas.</div>;
  const slots = slotsByDay[activeDay] || [];
  return (
    <div>
      <div
        style={{
          display: 'flex',
          gap: 4,
          marginBottom: 12,
          overflowX: 'auto',
        }}
      >
        {daysWithClasses.map((d) => (
          <button
            key={d}
            onClick={() => setActiveDay(d)}
            style={{
              flex: '1 0 auto',
              padding: '7px 4px',
              borderRadius: 8,
              border: 'none',
              fontSize: 12,
              fontWeight: 700,
              cursor: 'pointer',
              background: activeDay === d ? 'var(--azul-oscuro)' : '#EEF2F8',
              color: activeDay === d ? '#fff' : 'var(--azul-oscuro)',
            }}
          >
            {DNF[d - 1]}
          </button>
        ))}
      </div>
      {slots.map((slot) => cellGroups(activeDay, slot).map((g) => renderCard(g)))}
    </div>
  );
}
