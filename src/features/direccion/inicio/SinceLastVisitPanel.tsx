import { useEffect, useState } from 'react';
import { sb } from '../../../core/supabase';

export function SinceLastVisitPanel({ profile, students, payments, withdrawals }) {
  const [lastVisit, setLastVisit] = useState(undefined);
  const [loadError, setLoadError] = useState(null);
  useEffect(() => {
    sb.from('profiles')
      .select('last_dashboard_visit')
      .eq('id', profile.id)
      .single()
      .then(({ data, error }) => {
        if (error) {
          setLoadError(error.message);
          setLastVisit(null);
          return;
        }
        setLastVisit(data?.last_dashboard_visit || null);
        sb.from('profiles')
          .update({
            last_dashboard_visit: new Date().toISOString(),
          })
          .eq('id', profile.id)
          .then(({ error: updErr }) => {
            if (updErr) setLoadError(updErr.message);
          });
      });
  }, []);
  if (lastVisit === undefined) return null;
  if (loadError) {
    return (
      <div
        className="card"
        style={{
          marginBottom: 14,
          borderLeft: '4px solid var(--rojo)',
          background: '#FCE7E7',
        }}
      >
        <h4
          style={{
            marginTop: 0,
          }}
        >
          ⚠️ No se pudo cargar tu última visita
        </h4>
        <p
          style={{
            fontSize: 13,
          }}
        >
          Error: {loadError}. Es posible que falte una columna en la base de datos — ejecuta el Paso
          41 en Supabase (<code>last_dashboard_visit</code>).
        </p>
      </div>
    );
  }
  if (lastVisit === null) {
    return (
      <div
        className="card"
        style={{
          marginBottom: 14,
          borderLeft: '4px solid var(--azul-claro)',
        }}
      >
        <h3
          style={{
            marginTop: 0,
          }}
        >
          👋 ¡Bienvenida de nuevo!
        </h3>
        <p
          style={{
            fontSize: 13,
            color: 'var(--gris)',
          }}
        >
          Es la primera vez que registramos tu visita — a partir de ahora, aquí verás qué ha pasado
          desde la última vez que entraste al dashboard.
        </p>
      </div>
    );
  }
  const since = new Date(lastVisit);
  const newAccounts = students.filter((s) => s.created_at && new Date(s.created_at) > since);
  const completed = newAccounts.filter((s) => s.group_id || s.enrollment_mode === 'flex');
  const incompleteN = newAccounts.length - completed.length;
  const newWithdrawals = (withdrawals || []).filter(
    (w) => w.requested_at && new Date(w.requested_at) > since,
  );
  const newUploads = (payments || []).filter(
    (p) =>
      (p.status === 'uploaded' || p.status === 'whatsapp' || p.status === 'cash_reported') &&
      p.upload_date &&
      new Date(p.upload_date + 'T00:00:00') >= new Date(since.toDateString()),
  );
  const nothingHappened =
    newAccounts.length === 0 && newWithdrawals.length === 0 && newUploads.length === 0;
  return (
    <div
      className="card"
      style={{
        marginBottom: 14,
        borderLeft: '4px solid var(--azul-claro)',
      }}
    >
      <h3
        style={{
          marginTop: 0,
        }}
      >
        👋 Desde tu última visita ({since.toLocaleDateString('es-ES')} a las{' '}
        {since.toLocaleTimeString('es-ES', {
          hour: '2-digit',
          minute: '2-digit',
        })}
        )
      </h3>
      {nothingHappened ? (
        <p
          style={{
            fontSize: 13,
            color: 'var(--gris)',
          }}
        >
          No ha habido novedades desde entonces.
        </p>
      ) : (
        <div
          style={{
            fontSize: 14,
          }}
        >
          {newAccounts.length > 0 && (
            <p
              style={{
                margin: '4px 0',
              }}
            >
              🆕 <b>{newAccounts.length}</b> persona{newAccounts.length !== 1 ? 's' : ''}{' '}
              {newAccounts.length !== 1 ? 'han' : 'ha'} creado una cuenta ({completed.length}{' '}
              completada{completed.length !== 1 ? 's' : ''}
              {incompleteN > 0 && (
                <span
                  style={{
                    color: 'var(--rojo)',
                  }}
                >
                  , {incompleteN} a medias
                </span>
              )}
              )
            </p>
          )}
          {newUploads.length > 0 && (
            <p
              style={{
                margin: '4px 0',
              }}
            >
              📎 <b>{newUploads.length}</b> justificante{newUploads.length !== 1 ? 's' : ''} nuevo
              {newUploads.length !== 1 ? 's' : ''} pendiente{newUploads.length !== 1 ? 's' : ''} de
              validar
            </p>
          )}
          {newWithdrawals.length > 0 && (
            <p
              style={{
                margin: '4px 0',
                color: 'var(--rojo)',
              }}
            >
              🚪 <b>{newWithdrawals.length}</b> baja{newWithdrawals.length !== 1 ? 's' : ''}{' '}
              solicitada{newWithdrawals.length !== 1 ? 's' : ''}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
