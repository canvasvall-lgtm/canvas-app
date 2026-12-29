import { HelpSection } from './HelpSection';

export function StudentHelp() {
  return (
    <div>
      <HelpSection title="🎨 Mi clase">
        <p>
          Aquí ves tu clase principal (día, hora y profesora) y cualquier clase extra que tengas. Si
          tu clase tiene pocos alumnos, verás un aviso — no significa que se cancele seguro, pero
          conviene saberlo.
        </p>
        <p>
          <b>Cambiar de modalidad:</b> puedes pasar de clase fija a suscripción flexible (o al
          revés) desde el botón de arriba. Si el curso ya ha empezado, el cambio se aplica el mes
          siguiente (el mes en curso ya está comprometido); si aún no ha empezado, puedes elegir
          aplicarlo ya.
        </p>
        <p>
          <b>Mi familia:</b> si vienes con tu hijo/a u otra persona sin su propio email, puedes
          darle de alta aquí — pagáis juntos, con el descuento por varias clases ya aplicado.
        </p>
        <p>
          <b>Quitar una clase:</b> tienes un botón "Quitar" junto a cada clase. Si tienes más de una
          y quitas la principal, la otra pasa a ser tu clase principal automáticamente.
        </p>
      </HelpSection>
      <HelpSection title="💳 Pagos">
        <p>
          Aquí ves cuánto te toca pagar cada mes y puedes subir el justificante de la transferencia.
          Si tienes matrícula pendiente, el importe ya la incluye.
        </p>
        <p>
          <b>Planes:</b> mensual (pagas cada mes), trimestral y curso completo tienen descuento.
          Puedes cambiar de plan aquí mismo.
        </p>
        <p>
          <b>Si no consigues subir la foto</b> (pasa a veces en algunos móviles): usa el botón
          "Enviarlo por WhatsApp" — se abre el chat con tu profesora ya escrito, adjunta la foto y
          listo.
        </p>
        <p>
          <b>Estados de tu pago:</b> Pendiente (nada hecho todavía) · Justificante subido (esperando
          que lo validen) · Avisado por WhatsApp (igual, esperando validación) · Validado (ya está,
          todo en orden).
        </p>
      </HelpSection>
      <HelpSection title="🔁 Recuperaciones">
        <p>
          Si vas a faltar a tu clase, cancélala con al menos 5 horas de antelación desde aquí — te
          da un crédito de recuperación que puedes usar durante los 30 días siguientes a la falta.
        </p>
        <p>
          <b>Usar el crédito:</b> en el calendario de abajo, elige cualquier otra clase con hueco
          libre esa semana y resérvala como recuperación.
        </p>
        <p>
          <b>Suscripción flexible o bono:</b> en vez de una clase fija cada semana, reservas cada
          vez la que te venga bien. Arriba ves cuántas sesiones te quedan. "Mis próximas reservas"
          te muestra lo que ya tienes apuntado, con botón para cancelar si cambia algo.
        </p>
      </HelpSection>
      <HelpSection title="📣 Avisos">
        <p>
          Aquí ves los mensajes que tu profesora deja para toda la clase (por ejemplo, qué material
          traer). La campanita 🔔 de arriba te avisa cuando hay uno nuevo.
        </p>
      </HelpSection>
      <HelpSection title="👤 Mis datos">
        <p>
          Revisa que tu teléfono esté bien puesto — lo necesitamos para poder localizarte si hace
          falta. También puedes indicar aquí si prefieres pagar por transferencia o en efectivo.
        </p>
      </HelpSection>
      <HelpSection title="🛍️ Tienda">
        <p>
          Aquí ves qué materiales necesitas para tu clase concreta, y si algunos los vende la propia
          academia, puedes pedirlos directamente.
        </p>
      </HelpSection>
      <HelpSection title="🔔 La campanita">
        <p>
          Te avisa de lo importante: pagos pendientes, mensajes nuevos, si tu clase tiene pocos
          alumnos, o si hay un festivo próximo sin clase. Tócala para ver el detalle.
        </p>
      </HelpSection>
    </div>
  );
}
