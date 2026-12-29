import * as React from 'react';
import { useEffect, useState } from 'react';
import { sendWelcomeEmail } from '../../core/services/email';
import { sb } from '../../core/supabase';
import { CONDITIONS_TEXT } from '../../domain/conditions';
import { SCHOOL_MONTHS } from '../../domain/course';
import { CM, CY, DNF, MN, ageFromBirthdate, isAugustNow, todayISO } from '../../domain/dates';
import {
  FLEX_MONTHLY_FEE,
  FLEX_MONTHLY_SESSIONS,
  computePlanTotal,
  monthsForPlan,
} from '../../domain/fees';
import { ageWarningForGroup, capOf } from '../../domain/groups';
import { COURSE_START, COURSE_START_YEAR, STANDARD_ENROLLMENT_FEE } from '../../domain/settings';
import { DateInputES } from '../../shared/DateInputES';
import { Field } from '../../shared/Field';
import { WeeklyTimetable } from '../comun/WeeklyTimetable';

export function RegisterForm({ onBack }) {
  const [groups, setGroups] = useState(null);
  const [loadErr, setLoadErr] = useState('');
  const [step, setStep] = useState('account');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  const [uid, setUid] = useState(null);
  const [firstMonthOverride, setFirstMonthOverride] = useState(null);
  const [emailDebug, setEmailDebug] = useState(null);
  const [f, setF] = useState({
    display_name: '',
    email: '',
    password: '',
    password2: '',
    group_id: '',
    birthdate: '',
    guardian_name: '',
    guardian_phone: '',
    guardian_email: '',
    payment_type: 'monthly',
    preferred_payment_method: 'transferencia',
    how_found_us: '',
    privacy_consent: false,
    enrollment_mode: 'fixed',
    conditions_accepted: false,
    conditions_signature: '',
  });
  useEffect(() => {
    sb.from('groups')
      .select('*')
      .order('day')
      .then(({ data, error }) => {
        if (error) setLoadErr(error.message);
        setGroups(data || []);
      });
  }, []);
  function upd(k, v) {
    setF((prev) => ({
      ...prev,
      [k]: v,
    }));
  }
  const age = f.birthdate ? ageFromBirthdate(f.birthdate) : null;
  const dueY = todayISO < COURSE_START ? COURSE_START_YEAR : CY;
  const dueM = todayISO < COURSE_START ? parseInt(COURSE_START.slice(5, 7)) : CM;
  const isMinor = age === null || age < 18;
  const isFlexSel = f.enrollment_mode === 'flex';
  async function submitAccount(e) {
    e.preventDefault();
    setErr('');
    if (f.password.length < 6) {
      setErr('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (f.password !== f.password2) {
      setErr('Las dos contraseñas no coinciden.');
      return;
    }
    if (!f.display_name.trim() || f.display_name.trim().split(/\s+/).length < 2) {
      setErr('Indica el nombre completo, con al menos un apellido.');
      return;
    }
    if (!f.birthdate) {
      setErr('Indica la fecha de nacimiento.');
      return;
    }
    setLoading(true);
    const { data: signUpData, error: signUpErr } = await sb.auth.signUp({
      email: f.email.trim(),
      password: f.password,
    });
    if (signUpErr) {
      setLoading(false);
      setErr(
        signUpErr.message.includes('already registered')
          ? 'Ese email ya está registrado. Prueba a iniciar sesión.'
          : signUpErr.message,
      );
      return;
    }
    const newUid = signUpData.user?.id;
    if (!newUid) {
      setLoading(false);
      setErr('No se pudo crear la cuenta. Inténtalo de nuevo en unos segundos.');
      return;
    }
    const { error: profileErr } = await sb.from('profiles').insert({
      id: newUid,
      role: 'student',
      display_name: f.display_name,
      birthdate: f.birthdate,
      email: f.email.trim(),
      student_status: 'nuevo',
      enrollment_month: MN[CM] + ' ' + CY,
      privacy_consent: false,
      conditions_accepted: false,
    });
    setLoading(false);
    if (profileErr) {
      setErr(
        'Tu cuenta se creó pero hubo un problema guardando tus datos: ' +
          profileErr.message +
          '. Escríbenos y lo arreglamos.',
      );
      return;
    }
    const emailResult = await sendWelcomeEmail(f.email.trim(), f.display_name);
    setEmailDebug(emailResult);
    setUid(newUid);
    setStep('details');
  }
  async function submitDetails(e) {
    e.preventDefault();
    setErr('');
    if (!f.privacy_consent) {
      setErr('Tienes que aceptar las condiciones de privacidad para continuar.');
      return;
    }
    if (!f.conditions_accepted || !f.conditions_signature.trim()) {
      setErr('Tienes que leer y firmar las condiciones de la academia para continuar.');
      return;
    }
    if (isMinor && !f.guardian_name.trim()) {
      setErr('Indica el nombre del adulto responsable.');
      return;
    }
    if (!f.guardian_phone.trim()) {
      setErr('Indica un teléfono de contacto.');
      return;
    }
    const isFlex = f.enrollment_mode === 'flex';
    let group = null;
    if (!isFlex) {
      if (!f.group_id) {
        setErr('Elige una clase.');
        return;
      }
      group = groups.find((g) => String(g.id) === String(f.group_id));
      if (group && group.current_count >= capOf(group)) {
        setErr('Vaya, esa clase se acaba de completar. Elige otra, por favor.');
        return;
      }
    }
    setLoading(true);
    const fee = isFlex ? FLEX_MONTHLY_FEE : group.fee;
    const enrollmentFee = isAugustNow ? 0 : STANDARD_ENROLLMENT_FEE;
    let startY = dueY,
      startM = dueM;
    if (!isFlex) {
      if (!firstMonthOverride) {
        setLoading(false);
        setErr('Elige tu primer mes de pago antes de continuar.');
        return;
      }
      startY = firstMonthOverride.year;
      startM = firstMonthOverride.month;
    }
    const { error: profileErr } = await sb
      .from('profiles')
      .update({
        group_id: isFlex ? null : group.id,
        fee,
        payment_type: f.payment_type,
        enrollment_mode: f.enrollment_mode,
        guardian_name: isMinor ? f.guardian_name : null,
        guardian_phone: f.guardian_phone,
        guardian_email: f.guardian_email,
        preferred_payment_method: f.preferred_payment_method,
        how_found_us: f.how_found_us || null,
        enrollment_fee: enrollmentFee,
        enrollment_fee_paid: false,
        enrollment_start_year: startY,
        enrollment_start_month: startM,
        privacy_consent: true,
        privacy_consent_at: new Date().toISOString(),
        conditions_accepted: true,
        conditions_signature: f.conditions_signature.trim(),
        conditions_accepted_at: new Date().toISOString(),
      })
      .eq('id', uid);
    setLoading(false);
    if (profileErr) {
      setErr(
        'Hubo un problema guardando tu clase: ' +
          profileErr.message +
          '. Escríbenos y lo arreglamos.',
      );
      return;
    }
    setStep('done');
  }
  if (groups === null)
    return (
      <div className="card">
        <div className="loader" />
      </div>
    );
  if (loadErr)
    return (
      <div className="card">
        <div className="err">No se pudo cargar el horario de clases: {loadErr}</div>
        <button
          className="btn-ghost"
          style={{
            marginTop: 10,
          }}
          onClick={onBack}
        >
          ← Volver
        </button>
      </div>
    );
  if (groups.length === 0)
    return (
      <div className="card">
        <div className="empty">
          Todavía no hay clases publicadas. Escríbenos y te inscribimos a mano mientras tanto.
        </div>
        <button
          className="btn-ghost"
          style={{
            marginTop: 10,
          }}
          onClick={onBack}
        >
          ← Volver
        </button>
      </div>
    );
  if (step === 'done') {
    return (
      <div
        className="card"
        style={{
          textAlign: 'center',
        }}
      >
        <div
          style={{
            fontSize: 40,
          }}
        >
          🎉
        </div>
        <h2
          style={{
            color: 'var(--azul-oscuro)',
          }}
        >
          ¡Ya formas parte de CANVAS!
        </h2>
        <p
          style={{
            color: 'var(--gris)',
          }}
        >
          Ya puedes entrar con tu email y la contraseña que has elegido.
        </p>
        {emailDebug && (
          <p
            style={{
              fontSize: 11,
              color: emailDebug.ok ? 'var(--verde)' : 'var(--rojo)',
              background: 'var(--fondo)',
              padding: 8,
              borderRadius: 8,
            }}
          >
            {emailDebug.ok
              ? '✅ Email de bienvenida enviado correctamente.'
              : `⚠️ Email no enviado: ${emailDebug.reason}`}
          </p>
        )}
        <button
          className="btn-primary"
          style={{
            width: '100%',
            marginTop: 10,
          }}
          onClick={() => window.location.reload()}
        >
          Ir a mi perfil
        </button>
      </div>
    );
  }
  if (step === 'account') {
    return (
      <div className="card">
        {isAugustNow ? (
          <div
            style={{
              background: 'var(--mostaza)',
              color: '#fff',
              borderRadius: 12,
              padding: '10px 14px',
              marginBottom: 14,
              fontWeight: 700,
              textAlign: 'center',
            }}
          >
            🎨 ¿Te inscribes en agosto? ¡Te regalamos la matrícula!
          </div>
        ) : (
          <div
            style={{
              background: 'var(--fondo)',
              border: '2px solid var(--azul-claro)',
              borderRadius: 12,
              padding: '10px 14px',
              marginBottom: 14,
              fontSize: 13,
              textAlign: 'center',
            }}
          >
            ℹ️ La matrícula de inscripción son <b>{STANDARD_ENROLLMENT_FEE}€</b> — se paga junto con
            tu primera cuota.
          </div>
        )}
        <h2
          style={{
            marginTop: 0,
            color: 'var(--azul-oscuro)',
          }}
        >
          Paso 1 · Crea tu cuenta
        </h2>
        <form onSubmit={submitAccount}>
          <Field label="Nombre completo del alumno/a">
            <input
              required
              value={f.display_name}
              onChange={(e) => upd('display_name', e.target.value)}
            />
          </Field>
          <Field label="Email (será tu usuario de acceso)">
            <input
              type="email"
              required
              value={f.email}
              onChange={(e) => upd('email', e.target.value)}
            />
          </Field>
          <div className="row">
            <div className="col">
              <Field label="Elige una contraseña">
                <input
                  type="password"
                  required
                  minLength={6}
                  value={f.password}
                  onChange={(e) => upd('password', e.target.value)}
                />
              </Field>
            </div>
            <div className="col">
              <Field label="Repite la contraseña">
                <input
                  type="password"
                  required
                  value={f.password2}
                  onChange={(e) => upd('password2', e.target.value)}
                />
              </Field>
            </div>
          </div>
          <Field label="Fecha de nacimiento">
            <DateInputES value={f.birthdate} onChange={(v) => upd('birthdate', v)} />
          </Field>
          <div
            style={{
              background: 'var(--fondo)',
              borderRadius: 8,
              padding: 10,
              fontSize: 12,
              color: 'var(--gris)',
              marginTop: -6,
              marginBottom: 12,
            }}
          >
            ℹ️ Si estás inscribiendo a tu hijo/a: el <b>nombre</b> y la <b>fecha de nacimiento</b>{' '}
            de arriba son los de tu hijo/a, no los tuyos. El email y la contraseña sí pueden ser los
            tuyos (tú gestionas la cuenta) — luego te pediremos tu contacto como adulto responsable.
          </div>
          {err && <div className="err">{err}</div>}
          <button
            className="btn-primary"
            style={{
              width: '100%',
            }}
            disabled={loading}
          >
            {loading ? 'Creando cuenta…' : 'Siguiente →'}
          </button>
        </form>
        <div
          style={{
            textAlign: 'center',
            marginTop: 14,
            fontSize: 14,
          }}
        >
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              onBack();
            }}
          >
            ← Volver al acceso
          </a>
        </div>
      </div>
    );
  }
  return (
    <div className="card">
      <h2
        style={{
          marginTop: 0,
          color: 'var(--azul-oscuro)',
        }}
      >
        Paso 2 · Tu clase y tus datos
      </h2>
      <p
        style={{
          fontSize: 13,
          color: 'var(--gris)',
          marginTop: -8,
        }}
      >
        ¡Cuenta creada, {f.display_name.split(' ')[0]}! Ahora elige tu clase.
      </p>
      <form onSubmit={submitDetails}>
        <Field label="¿Cómo quieres inscribirte?">
          <div
            className="row"
            style={{
              gap: 10,
            }}
          >
            <div
              onClick={() => upd('enrollment_mode', 'fixed')}
              style={{
                flex: 1,
                cursor: 'pointer',
                padding: 12,
                borderRadius: 10,
                border: `2px solid ${f.enrollment_mode === 'fixed' ? 'var(--mostaza)' : '#D8E3F5'}`,
                background: f.enrollment_mode === 'fixed' ? '#FFF3D6' : '#fff',
              }}
            >
              <div
                style={{
                  fontWeight: 700,
                }}
              >
                📅 Grupo fijo
              </div>
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--gris)',
                }}
              >
                Mismo día y hora cada semana
              </div>
            </div>
            <div
              onClick={() => upd('enrollment_mode', 'flex')}
              style={{
                flex: 1,
                cursor: 'pointer',
                padding: 12,
                borderRadius: 10,
                border: `2px solid ${f.enrollment_mode === 'flex' ? 'var(--mostaza)' : '#D8E3F5'}`,
                background: f.enrollment_mode === 'flex' ? '#FFF3D6' : '#fff',
              }}
            >
              <div
                style={{
                  fontWeight: 700,
                }}
              >
                🔄 Suscripción flexible
              </div>
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--gris)',
                }}
              >
                {FLEX_MONTHLY_SESSIONS} clases/mes, tú eliges cada semana — {FLEX_MONTHLY_FEE}€/mes
              </div>
            </div>
          </div>
        </Field>
        {f.enrollment_mode === 'flex' ? (
          <div
            style={{
              background: 'var(--fondo)',
              border: '2px solid var(--verde)',
              borderRadius: 10,
              padding: 14,
              marginBottom: 12,
              fontSize: 13,
            }}
          >
            <div
              style={{
                fontWeight: 800,
                color: 'var(--verde)',
                marginBottom: 6,
              }}
            >
              🔄 ¿Cómo funciona la suscripción flexible?
            </div>
            <div
              style={{
                marginBottom: 8,
              }}
            >
              No te apuntas a una clase fija — pagas {FLEX_MONTHLY_FEE}€ al mes e incluye{' '}
              {FLEX_MONTHLY_SESSIONS} clases, para venir el día y la hora que mejor te venga cada
              semana.
            </div>
            <div
              style={{
                fontWeight: 700,
                marginBottom: 4,
              }}
            >
              Cada semana, tienes que:
            </div>
            <ol
              style={{
                margin: '0 0 8px 18px',
                padding: 0,
              }}
            >
              <li>Entrar en tu perfil → pestaña "Recuperaciones"</li>
              <li>Elegir en el calendario la clase y el hueco que te venga bien esa semana</li>
              <li>Reservar — hasta 3 horas antes de que empiece esa clase</li>
            </ol>
            <div>
              Si un mes no gastas tus {FLEX_MONTHLY_SESSIONS} clases, no se acumulan al mes
              siguiente. Puedes combinar disciplinas: no tienes por qué reservar siempre la misma.
            </div>
          </div>
        ) : (
          <Field label="Elige tu clase (toca sobre el horario)">
            <WeeklyTimetable
              groups={groups}
              profiles={[]}
              onSelect={(g) => {
                upd('group_id', g.id);
                setFirstMonthOverride(null);
              }}
              selectedId={f.group_id}
            />
            {!f.group_id && (
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--gris)',
                  marginTop: 6,
                }}
              >
                Toca una clase del horario de arriba para seleccionarla.
              </div>
            )}
            {f.group_id &&
              (() => {
                const g = groups.find((gg) => String(gg.id) === String(f.group_id));
                if (!g) return null;
                const warn = ageWarningForGroup(f.birthdate, g);
                return (
                  <React.Fragment>
                    <div className="ok" style={{ marginTop: 6 }}>
                      Has elegido: {g.name} · {DNF[g.day - 1]} {g.time_start}-{g.time_end} ·{' '}
                      {g.teacher}
                      {g.start_date > COURSE_START ? ` — empieza el ${g.start_date}` : ''}
                    </div>
                    {warn && (
                      <div
                        style={{
                          marginTop: 6,
                          background: '#FCE7E7',
                          border: '2px solid var(--rojo)',
                          borderRadius: 8,
                          padding: 10,
                          fontSize: 13,
                          color: 'var(--rojo)',
                        }}
                      >
                        {warn}
                      </div>
                    )}
                  </React.Fragment>
                );
              })()}
          </Field>
        )}
        {!isFlexSel &&
          f.group_id &&
          (() => {
            const g = groups.find((gg) => String(gg.id) === String(f.group_id));
            if (!g) return null;
            const gY = parseInt(g.start_date.slice(0, 4)),
              gM = parseInt(g.start_date.slice(5, 7));
            const options = SCHOOL_MONTHS.filter(
              (m) => m.year > gY || (m.year === gY && m.month >= gM),
            );
            const chosen = firstMonthOverride;
            return (
              <Field label="Tu primer mes de pago (obligatorio)">
                <select
                  value={chosen ? `${chosen.year}-${chosen.month}` : ''}
                  onChange={(e) => {
                    if (!e.target.value) {
                      setFirstMonthOverride(null);
                      return;
                    }
                    const [y, m] = e.target.value.split('-').map(Number);
                    setFirstMonthOverride({
                      year: y,
                      month: m,
                    });
                  }}
                >
                  <option value="">— Elige un mes —</option>
                  {options.map((m) => (
                    <option key={`${m.year}-${m.month}`} value={`${m.year}-${m.month}`}>
                      {MN[m.month]} {m.year}
                    </option>
                  ))}
                </select>
                {g.start_date > COURSE_START && (
                  <div
                    style={{
                      fontSize: 12,
                      color: 'var(--gris)',
                      marginTop: 4,
                    }}
                  >
                    Esta clase empieza el {g.start_date}, así que tu primer pago no puede ser antes
                    de {MN[gM]}.
                  </div>
                )}
              </Field>
            );
          })()}
        {isMinor ? (
          <React.Fragment>
            <Field label="Nombre del adulto responsable">
              <input
                required
                value={f.guardian_name}
                onChange={(e) => upd('guardian_name', e.target.value)}
              />
            </Field>
            <div className="row">
              <div className="col">
                <Field label="Teléfono de contacto del adulto">
                  <input
                    required
                    value={f.guardian_phone}
                    onChange={(e) => upd('guardian_phone', e.target.value)}
                  />
                </Field>
              </div>
              <div className="col">
                <Field label="Email de contacto (opcional)">
                  <input
                    type="email"
                    value={f.guardian_email}
                    onChange={(e) => upd('guardian_email', e.target.value)}
                  />
                </Field>
              </div>
            </div>
          </React.Fragment>
        ) : (
          <div className="row">
            <div className="col">
              <Field label="Tu teléfono de contacto">
                <input
                  required
                  value={f.guardian_phone}
                  onChange={(e) => upd('guardian_phone', e.target.value)}
                />
              </Field>
            </div>
            <div className="col">
              <Field label="Email de contacto (opcional)">
                <input
                  type="email"
                  value={f.guardian_email}
                  onChange={(e) => upd('guardian_email', e.target.value)}
                />
              </Field>
            </div>
          </div>
        )}
        <Field label="Forma de pago">
          <select
            value={f.preferred_payment_method}
            onChange={(e) => upd('preferred_payment_method', e.target.value)}
          >
            <option value="transferencia">Transferencia</option>
            <option value="efectivo">Efectivo</option>
          </select>
        </Field>
        <Field label="¿Cómo nos has conocido? (opcional)">
          <select value={f.how_found_us} onChange={(e) => upd('how_found_us', e.target.value)}>
            <option value="">Prefiero no decirlo</option>
            <option value="instagram">Instagram</option>
            <option value="facebook">Facebook</option>
            <option value="google">Buscando en Google</option>
            <option value="recomendacion">Recomendación de alguien</option>
            <option value="calle">Pasando por la calle / cartel</option>
            <option value="otro">Otro</option>
          </select>
        </Field>
        <Field label="¿Cómo prefieres pagar la cuota?">
          <select value={f.payment_type} onChange={(e) => upd('payment_type', e.target.value)}>
            <option value="monthly">Mensual</option>
            <option value="quarterly">Trimestral (5% de descuento)</option>
            <option value="annual">Curso completo (7% de descuento)</option>
          </select>
          {f.group_id &&
            f.payment_type !== 'monthly' &&
            (() => {
              const g = groups.find((gg) => String(gg.id) === String(f.group_id));
              return (
                g && (
                  <div
                    className="ok"
                    style={{
                      marginTop: 6,
                    }}
                  >
                    Total con descuento: {computePlanTotal(g.fee, f.payment_type, dueY, dueM)}€ (
                    {monthsForPlan(f.payment_type, dueY, dueM).length} meses)
                  </div>
                )
              );
            })()}
        </Field>
        <div
          style={{
            background: 'var(--fondo)',
            border: '2px solid #D8E3F5',
            borderRadius: 10,
            padding: 14,
            marginBottom: 12,
          }}
        >
          <div
            style={{
              fontWeight: 800,
              color: 'var(--azul-oscuro)',
              marginBottom: 8,
            }}
          >
            Condiciones de la academia
          </div>
          <div
            style={{
              maxHeight: 180,
              overflowY: 'auto',
              fontSize: 13,
              paddingRight: 6,
            }}
          >
            {CONDITIONS_TEXT.map(([title, body], i) => (
              <div
                key={i}
                style={{
                  marginBottom: 8,
                }}
              >
                <b>{title}.</b> {body}
              </div>
            ))}
          </div>
          <label
            style={{
              display: 'flex',
              gap: 8,
              alignItems: 'flex-start',
              marginTop: 10,
            }}
          >
            <input
              type="checkbox"
              style={{
                width: 'auto',
                marginTop: 3,
              }}
              checked={f.conditions_accepted}
              onChange={(e) => upd('conditions_accepted', e.target.checked)}
            />
            <span
              style={{
                fontSize: 13,
              }}
            >
              He leído y acepto las condiciones de la academia.
            </span>
          </label>
          <Field
            label={
              isMinor
                ? 'Firma (nombre y apellidos del adulto responsable)'
                : 'Firma (nombre y apellidos del alumno/a)'
            }
          >
            <input
              value={f.conditions_signature}
              onChange={(e) => upd('conditions_signature', e.target.value)}
              placeholder="Escribe tu nombre completo como firma"
            />
          </Field>
        </div>
        <div
          style={{
            background: 'var(--fondo)',
            borderRadius: 10,
            padding: 12,
            fontSize: 13,
            marginBottom: 12,
          }}
        >
          <label
            style={{
              display: 'flex',
              gap: 8,
              alignItems: 'flex-start',
            }}
          >
            <input
              type="checkbox"
              style={{
                width: 'auto',
                marginTop: 3,
              }}
              checked={f.privacy_consent}
              onChange={(e) => upd('privacy_consent', e.target.checked)}
            />
            <span>
              {isMinor ? (
                <React.Fragment>
                  He leído y acepto que los datos del menor (nombre completo y fecha de nacimiento)
                  y del adulto responsable (nombre y contacto) se recogen con mi consentimiento y se
                  usan exclusivamente para la gestión académica de CANVAS: organización de clases,
                  control de asistencia, comunicación con la familia y facturación. La fecha de
                  nacimiento se usa también para felicitar al alumno en su cumpleaños dentro de la
                  app. No se cederán a terceros. Puedo solicitar la modificación o eliminación de
                  estos datos escribiendo a <b>canvas.vall@gmail.com</b>.
                </React.Fragment>
              ) : (
                <React.Fragment>
                  He leído y acepto que mis datos (nombre completo, fecha de nacimiento y contacto)
                  se recogen con mi consentimiento y se usan exclusivamente para la gestión
                  académica de CANVAS: organización de clases, control de asistencia y facturación.
                  La fecha de nacimiento se usa también para felicitarme en mi cumpleaños dentro de
                  la app. No se cederán a terceros. Puedo solicitar la modificación o eliminación de
                  estos datos escribiendo a <b>canvas.vall@gmail.com</b>.
                </React.Fragment>
              )}
            </span>
          </label>
        </div>
        {err && <div className="err">{err}</div>}
        <button
          className="btn-primary"
          style={{
            width: '100%',
          }}
          disabled={loading}
        >
          {loading ? 'Guardando…' : 'Inscribirme'}
        </button>
      </form>
    </div>
  );
}
