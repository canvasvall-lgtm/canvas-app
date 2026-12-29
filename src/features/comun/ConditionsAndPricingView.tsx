import { useMemo } from 'react';
import { CONDITIONS_TEXT } from '../../domain/conditions';
import {
  BONO_PRICES,
  FLEX_MONTHLY_FEE,
  FLEX_MONTHLY_SESSIONS,
  MULTI_CLASS_DISCOUNT,
  PLAN_DISCOUNT,
} from '../../domain/fees';
import { MAX, classColor } from '../../domain/groups';
import { STANDARD_ENROLLMENT_FEE } from '../../domain/settings';
import { ConditionRow } from './ConditionRow';

export function ConditionsAndPricingView({ groups }) {
  const byName = useMemo(() => {
    const map = {};
    (groups || []).forEach((g) => {
      if (!map[g.name]) map[g.name] = new Set();
      map[g.name].add(g.fee);
    });
    return Object.entries(map).sort((a, b) => a[0].localeCompare(b[0]));
  }, [groups]);
  return (
    <div>
      <div
        className="card"
        style={{
          marginBottom: 14,
        }}
      >
        <h3
          style={{
            marginTop: 0,
            color: 'var(--azul-oscuro)',
          }}
        >
          💶 Cuota mensual por tipo de clase
        </h3>
        {byName.length === 0 && (
          <p
            style={{
              fontSize: 13,
              color: 'var(--gris)',
            }}
          >
            Cargando…
          </p>
        )}
        {byName.map(([name, fees]) => (
          <div
            key={name}
            style={{
              borderLeft: `4px solid ${classColor(name)}`,
              paddingLeft: 8,
              marginBottom: 8,
            }}
          >
            {name} —{' '}
            <b>
              {Array.from(fees as any)
                .sort((a, b) => (a as any) - (b as any))
                .join(' / ')}
              €/mes
            </b>
          </div>
        ))}
      </div>
      <div
        className="card"
        style={{
          marginBottom: 14,
        }}
      >
        <h3
          style={{
            marginTop: 0,
            color: 'var(--azul-oscuro)',
          }}
        >
          💶 Cuotas y descuentos
        </h3>
        <ConditionRow label="Matrícula">
          <b>{STANDARD_ENROLLMENT_FEE}€</b> (gratis si te inscribes en agosto)
        </ConditionRow>
        <ConditionRow label="Aforo por clase">
          <b>{MAX} alumnos</b> (Aerografía: 6, por seguridad del material)
        </ConditionRow>
        <ConditionRow label="Varias clases a la vez">
          <b>{Math.round(MULTI_CLASS_DISCOUNT * 100)}% de descuento</b> sobre el total desde la 2ª
          clase
        </ConditionRow>
        <ConditionRow label="Pago trimestral">
          <b>{Math.round(PLAN_DISCOUNT.quarterly * 100)}% de descuento</b> — cubre el trimestre real
          del curso (sept-dic, ene-mar o abr-jun)
        </ConditionRow>
        <ConditionRow label="Pago del curso completo">
          <b>{Math.round(PLAN_DISCOUNT.annual * 100)}% de descuento</b> — cubre todo el curso
          (sept-jun)
        </ConditionRow>
        <p
          style={{
            fontSize: 12,
            color: 'var(--gris)',
            marginTop: 10,
          }}
        >
          La cuota mensual concreta depende de la clase (varía entre clases infantiles, juveniles,
          adultos y talleres específicos como aerografía o acuarela).
        </p>
      </div>
      <div
        className="card"
        style={{
          marginBottom: 14,
        }}
      >
        <h3
          style={{
            marginTop: 0,
            color: 'var(--azul-oscuro)',
          }}
        >
          🔄 Suscripción flexible y bonos
        </h3>
        <ConditionRow label="Suscripción flexible">
          <b>{FLEX_MONTHLY_FEE}€/mes</b> — {FLEX_MONTHLY_SESSIONS} clases al mes, reservando cada
          semana el día y hora que mejor venga (sin grupo fijo)
        </ConditionRow>
        <ConditionRow label="Bono de 5 clases">
          <b>{BONO_PRICES.bono5.price}€</b> — válido hasta el final del curso, sin mensualidad (
          {(BONO_PRICES.bono5.price / BONO_PRICES.bono5.sessions).toFixed(1)}€/clase)
        </ConditionRow>
        <ConditionRow label="Bono de 10 clases">
          <b>{BONO_PRICES.bono10.price}€</b> — válido hasta el final del curso, sin mensualidad (
          {(BONO_PRICES.bono10.price / BONO_PRICES.bono10.sessions).toFixed(1)}€/clase)
        </ConditionRow>
        <p
          style={{
            fontSize: 12,
            color: 'var(--gris)',
            marginTop: 10,
          }}
        >
          Las reservas de suscripción flexible y bonos se hacen desde la pestaña "Recuperaciones"
          del perfil, hasta 3 horas antes de cada clase, según plazas disponibles.
        </p>
      </div>
      <div className="card">
        <h3
          style={{
            marginTop: 0,
            color: 'var(--azul-oscuro)',
          }}
        >
          📋 Condiciones de la academia
        </h3>
        {CONDITIONS_TEXT.map(([title, body], i) => (
          <div
            key={i}
            style={{
              marginBottom: 10,
              fontSize: 14,
            }}
          >
            <b>{title}.</b> {body}
          </div>
        ))}
      </div>
    </div>
  );
}
