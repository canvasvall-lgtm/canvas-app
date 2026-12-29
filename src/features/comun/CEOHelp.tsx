import { HelpSection } from './HelpSection';

export function CEOHelp() {
  return (
    <div>
      <HelpSection title="⌂ Dashboard">
        <p>
          Tu resumen general: KPIs operativos (alumnado, ocupación, altas) y económicos (ingresos,
          gastos, balance real y previsto). El "balance previsto" incluye una estimación de los
          meses futuros según quién está activo hoy — no predice altas o bajas que aún no han
          pasado.
        </p>
        <p>
          El panel "Desde tu última visita" te resume qué ha cambiado desde la última vez que
          entraste. La caja de efectivo suma automáticamente lo que las profesoras reportan al pasar
          lista, y tú registras aquí tus retiradas.
        </p>
      </HelpSection>
      <HelpSection title="◈ Alumnado">
        <p>
          Clases: crea, edita o cancela clases. Cancelar una clase (cuando no sale por falta de
          alumnado) la quita del horario y del pago a profesoras, sin borrar su historial — reubica
          antes a quien tuviera esa clase.
        </p>
        <p>
          Esta semana: resumen de toda la semana con el detalle real de cada clase al pulsar — igual
          que ven las profesoras.
        </p>
        <p>
          Alumnos: edita cualquier perfil, gestiona sus clases asignadas, dale créditos de
          recuperación extra o resérvale una recuperación tú misma.
        </p>
      </HelpSection>
      <HelpSection title="€ Económico">
        <p>
          Pagos: valida justificantes, marca pagos manuales, y revisa los avisos de WhatsApp o
          efectivo pendientes de confirmar.
        </p>
        <p>
          Gastos: registra gastos reales, y define gastos recurrentes (alquiler, autónomos...) para
          que el dashboard pueda estimar meses futuros — con un botón para "confirmarlos" como gasto
          real de un mes concreto sin volver a escribirlos.
        </p>
        <p>
          Histórico: tu contabilidad de años anteriores, con avisos si algún concepto se dispara
          respecto a otros años.
        </p>
      </HelpSection>
      <HelpSection title="✎ Profesoras">
        <p>
          Pago real (según asistencia) y estimado (según calendario y alumnado inscrito hoy) de cada
          profesora. Aquí también programas las sustituciones.
        </p>
      </HelpSection>
      <HelpSection title="◆ Otros">
        <p>
          Talleres, Bonos (de alumnas y regalo — recuerda que los regalo son para talleres, no para
          clases semanales), Tienda de materiales, y Limpieza (calendario y código de llaves).
        </p>
      </HelpSection>
      <HelpSection title="🔔 La campanita">
        <p>
          Tu resumen de lo urgente: inscripciones sin completar, clases con poca ocupación, y todo
          lo pendiente de validar (justificantes, WhatsApp, efectivo).
        </p>
      </HelpSection>
    </div>
  );
}
