import * as React from 'react';
import { ageFromBirthdate } from '../../../domain/dates';
import { ageWarningForGroup } from '../../../domain/groups';

export function StudentContactRow({ name, p, group, onEdit, onRemoveFamily, extra }: any) {
  const age = p?.birthdate ? ageFromBirthdate(p.birthdate) : null;
  const isMin = age !== null && age < 18;
  const ageWarn = group ? ageWarningForGroup(p?.birthdate, group) : null;
  return (
    <div
      style={{
        padding: '10px 0',
        borderBottom: '1px solid #EEF2F8',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: 8,
        }}
      >
        <div
          style={{
            fontWeight: 700,
          }}
        >
          {name}{' '}
          {isMin && (
            <span
              className="badge badge-warn"
              style={{
                marginLeft: 4,
              }}
            >
              menor
            </span>
          )}{' '}
          {p?._isFamily && (
            <span
              className="badge badge-ok"
              style={{
                marginLeft: 4,
              }}
            >
              familiar de {p.display_name}
            </span>
          )}
          {extra && (
            <span
              className="badge"
              style={{ marginLeft: 4, background: '#E4F7EC', color: 'var(--verde)' }}
            >
              {extra}
            </span>
          )}
        </div>
        {p && !p._isFamily && (
          <button
            className="btn-ghost"
            style={{
              padding: '4px 10px',
              fontSize: 12,
              flexShrink: 0,
            }}
            onClick={() => onEdit(p)}
          >
            Editar
          </button>
        )}
        {p?._isFamily && onRemoveFamily && (
          <button
            className="btn-ghost"
            style={{
              padding: '4px 10px',
              fontSize: 12,
              flexShrink: 0,
              color: 'var(--rojo)',
            }}
            onClick={onRemoveFamily}
          >
            Quitar
          </button>
        )}
      </div>
      <div
        style={{
          fontSize: 13,
          color: 'var(--gris)',
          marginTop: 4,
          display: 'grid',
          gridTemplateColumns: 'auto 1fr',
          gap: '2px 8px',
        }}
      >
        <span>Edad:</span>
        <span
          style={{
            color: ageWarn ? 'var(--rojo)' : 'inherit',
            fontWeight: ageWarn ? 700 : 'normal',
          }}
        >
          {age ?? '—'}
          {ageWarn ? ' ⚠️' : ''}
        </span>
        {isMin && (
          <React.Fragment>
            <span>Adulto:</span>
            <span>
              {p?.guardian_name || (
                <span
                  style={{
                    color: 'var(--rojo)',
                  }}
                >
                  falta
                </span>
              )}
            </span>
          </React.Fragment>
        )}
        <span>Tel.:</span>
        <span>
          {p?.guardian_phone || (
            <span
              style={{
                color: 'var(--rojo)',
              }}
            >
              falta
            </span>
          )}
        </span>
        <span>Email:</span>
        <span
          style={{
            wordBreak: 'break-all',
          }}
        >
          {p?.email || p?.guardian_email || '—'}
        </span>
      </div>
      {ageWarn && (
        <div
          style={{
            marginTop: 6,
            background: '#FCE7E7',
            border: '2px solid var(--rojo)',
            borderRadius: 8,
            padding: 8,
            fontSize: 12,
            color: 'var(--rojo)',
          }}
        >
          {ageWarn}
        </div>
      )}
    </div>
  );
}
