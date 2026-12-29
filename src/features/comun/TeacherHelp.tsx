import { HelpSection } from './HelpSection';

export function TeacherHelp() {
  return (
    <div>
      <HelpSection title="📅 Mis clases por día / 🗂️ Todas mis clases">
        <p>
          "Mis clases por día" te muestra un día concreto (puedes moverte con las flechas o elegir
          fecha). Al abrir "Ver alumnos y avisos" en una clase, ves exactamente quién viene ese día
          en concreto — incluye a quien haya reservado con su bono o suscripción flexible, a quien
          venga de recuperación, y ya no cuenta a quien haya cancelado justo ese día.
        </p>
        <p>
          "Todas mis clases" es la vista general de tu horario semanal fijo, sin entrar en el
          detalle de un día concreto.
        </p>
      </HelpSection>
      <HelpSection title="✅ Pasar lista">
        <p>
          Para cada alumno marca: ✓ asistió, ↩ recuperable (le das el hueco como si hubiera
          cancelado ella, para casos puntuales), ✗ no asistió.
        </p>
        <p>
          💶 Me ha pagado en efectivo hoy: si alguien te paga en mano ese día, marca este botón. Se
          lo notifica automáticamente a dirección para que lo valide, y queda registrado en la caja
          de efectivo de la academia — no hace falta que se lo digas aparte.
        </p>
      </HelpSection>
      <HelpSection title="🔄 Sustituciones">
        <p>
          Si vas a sustituir a otra profesora un día concreto, dirección lo programa desde su panel.
          Ese día, la clase te aparecerá a ti (con un aviso de "Hoy sustituyes a..."), y el pago de
          esa sesión se te atribuye a ti, no a la profesora habitual.
        </p>
      </HelpSection>
      <HelpSection title="⏱️ Mis horas">
        <p>
          Aquí ves cuánto vas a cobrar. La mayoría de clases se calculan por horas dadas (según has
          pasado lista); algunas clases concretas (como Aerografía) se pagan por reparto de ingresos
          — un % de lo que paguen los alumnos de esa clase, no por hora. Si es tu caso, lo verás
          desglosado aparte, claramente explicado.
        </p>
        <p>
          El detalle día a día te muestra exactamente qué sesiones cuentan y cuánto suma cada una.
        </p>
      </HelpSection>
      <HelpSection title="🧹 Limpieza">
        <p>
          Aquí ves cuándo toca la próxima limpieza general. Si detectas que alguna zona necesita más
          atención (ventanas, suelos, baños...), avísalo aquí — dirección se lo comunica a la
          persona de la limpieza. El código del cajetín de llaves tiene su propio apartado, aquí al
          lado.
        </p>
      </HelpSection>
      <HelpSection title="🔔 La campanita">
        <p>
          Te avisa si algún alumno nuevo se ha apuntado a tus clases, si alguna se te ha quedado con
          pocos alumnos, o si se te ha completado un grupo.
        </p>
      </HelpSection>
    </div>
  );
}
