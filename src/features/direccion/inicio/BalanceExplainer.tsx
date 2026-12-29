import { useState } from 'react';

export function BalanceExplainer() {
  const [open, setOpen] = useState(false);
  return (
    <div
      className="card"
      style={{
        marginBottom: 14,
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          cursor: 'pointer',
        }}
        onClick={() => setOpen((o) => !o)}
      >
        <h4
          style={{
            margin: 0,
          }}
        >
          ❓ ¿Cómo se calcula el balance?
        </h4>
        <button
          className="btn-ghost"
          style={{
            padding: '4px 10px',
            fontSize: 12,
          }}
        >
          {open ? 'Ocultar' : 'Ver explicación'}
        </button>
      </div>
      {open && (
        <div
          style={{
            fontSize: 13,
            marginTop: 10,
            lineHeight: 1.6,
          }}
        >
          <p>
            Se calcula sobre un "año de negocio" de <b>agosto a julio</b> (12 meses), para no perder
            ningún gasto de agosto ni de julio. Cada mes se calcula en dos partes: lo{' '}
            <b>confirmado</b> y lo <b>previsto</b> (rayado en el gráfico).
          </p>
          <p>
            <b>Ingresos confirmados</b>: pagos de cuotas y matrículas marcados como pagados (los
            planes trimestrales/anuales se reparten a partes iguales entre los meses que cubren),
            bonos validados, inscripciones de talleres validadas y lo ya cobrado de los cumpleaños,
            en el mes del taller o evento.
          </p>
          <p>
            <b>Gastos confirmados</b>: lo que apuntas en Gastos + el pago a profesoras de ese mes
            (clases con asistencia pasada, reparto de ingresos de Aerografía/Manos Creativas/Arte
            Textil, ajustes manuales) + talleres (% de la profesora sobre lo validado y materiales)
            + cumpleaños (75%).
          </p>
          <p>
            <b>Previsto</b>:
          </p>
          <ul
            style={{
              margin: '4px 0 4px 18px',
              padding: 0,
            }}
          >
            <li>
              Pagos subidos o en efectivo todavía sin validar, y talleres/cumpleaños pendientes de
              pago
            </li>
            <li>
              Mes en curso y futuros: la cuota (con descuento de plan) de cada alumno/a activo/a que
              todavía no tiene pago ese mes, sin contar bajas solicitadas ni julio/agosto
            </li>
            <li>
              Gastos fijos recurrentes que aún no has confirmado como reales + una media de tus
              otros gastos (luz, comunidad, limpieza…) calculada con los meses ya cerrados
            </li>
            <li>
              Profesoras: lo que correspondería si se dan todas las clases del calendario (el mes en
              curso se completa hasta ese total)
            </li>
          </ul>
          <p
            style={{
              color: 'var(--gris)',
            }}
          >
            El balance confirmado te dice cómo vas de verdad hoy; el previsto, cómo podría acabar el
            año si nada cambia (no se pueden prever altas, bajas ni talleres nuevos que aún no
            existen). El dinero de la caja en efectivo no se suma aparte: ya está dentro de los
            pagos y bonos.
          </p>
        </div>
      )}
    </div>
  );
}
