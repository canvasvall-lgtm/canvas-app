import * as React from 'react';
import { useEffect, useState } from 'react';
import { sb } from '../../core/supabase';
import { computeBirthdayTotal, tierPriceFor } from '../../domain/birthdays';
import { ACADEMY_WHATSAPP } from '../../domain/settings';
import { Field } from '../../shared/Field';

export function BirthdayWorkshopPublicView({ onBack }) {
  const [types, setTypes] = useState(null);
  const [typeId, setTypeId] = useState('');
  const [numChildren, setNumChildren] = useState<any>(8);
  const [numAdolescents, setNumAdolescents] = useState<any>(0);
  const [childrenAge, setChildrenAge] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [showInfo, setShowInfo] = useState(false);
  const [step, setStep] = useState('form');
  useEffect(() => {
    sb.from('birthday_workshop_types')
      .select('*')
      .eq('active', true)
      .order('sort_order')
      .then(({ data }) => {
        setTypes(data || []);
        if (data && data.length > 0) setTypeId(String(data[0].id));
      });
  }, []);
  const selectedType = (types || []).find((t) => String(t.id) === String(typeId));
  const perChild = selectedType ? tierPriceFor(selectedType, numChildren) : null;
  const total = selectedType ? computeBirthdayTotal(selectedType, numChildren, numAdolescents) : 0;
  const outOfRange = selectedType && perChild == null;
  const canContinue = selectedType && !outOfRange && contactName.trim() && contactPhone.trim();
  function reservar() {
    const texto = encodeURIComponent(
      `¡Hola! Quiero reservar un taller de cumpleaños en CANVAS.\n` +
        `Contacto: ${contactName || '—'} · ${contactPhone || '—'}\n` +
        `Tipo de taller: ${selectedType?.name || '—'}\n` +
        `Número de niños: ${numChildren}${numAdolescents > 0 ? ` (de ellos, ${numAdolescents} adolescentes)` : ''}\n` +
        `Edad de los niños: ${childrenAge || '—'}\n` +
        `Fecha deseada: ${eventDate || '—'}\n` +
        `Precio estimado: ${total}€`,
    );
    window.open(`https://wa.me/${ACADEMY_WHATSAPP}?text=${texto}`, '_blank');
  }
  if (step === 'price') {
    return (
      <div className="card">
        <h2
          style={{
            marginTop: 0,
            color: 'var(--azul-oscuro)',
          }}
        >
          🎂 Tu presupuesto
        </h2>
        <div
          style={{
            background: 'var(--fondo)',
            borderRadius: 10,
            padding: 14,
            marginBottom: 10,
            fontSize: 13,
          }}
        >
          <div>
            <b>{selectedType?.name}</b>{' '}
            {selectedType?.duration_hours && `(${selectedType.duration_hours}h)`}
          </div>
          <div>
            {numChildren} niños{numAdolescents > 0 ? ` (${numAdolescents} adolescentes)` : ''}{' '}
            {childrenAge && `· ${childrenAge}`}
          </div>
          {eventDate && <div>Fecha deseada: {eventDate}</div>}
          <div>
            {contactName} · {contactPhone}
          </div>
        </div>
        <div
          style={{
            background: 'var(--fondo)',
            borderRadius: 10,
            padding: 14,
            textAlign: 'center',
          }}
        >
          <div
            style={{
              fontSize: 13,
              color: 'var(--gris)',
            }}
          >
            Precio estimado ({perChild}€/niño{numAdolescents > 0 ? ` + suplemento adolescente` : ''}
            )
          </div>
          <div
            style={{
              fontSize: 32,
              fontWeight: 800,
              color: 'var(--azul-oscuro)',
            }}
          >
            {total}€
          </div>
          <div
            style={{
              fontSize: 11,
              color: 'var(--gris)',
            }}
          >
            Incluye material y merienda. Se confirma con una señal del 50%.
          </div>
        </div>
        <button
          className="btn-primary"
          style={{
            width: '100%',
            marginTop: 14,
          }}
          onClick={reservar}
        >
          📱 Reservar por WhatsApp
        </button>
        <button
          className="btn-ghost"
          style={{
            width: '100%',
            marginTop: 10,
          }}
          onClick={() => setStep('form')}
        >
          ← Editar los datos
        </button>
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
        🎂 Celebra tu cumpleaños con nosotros
      </h2>
      <p
        style={{
          fontSize: 14,
          color: 'var(--gris)',
        }}
      >
        ¡Descubre el arte de celebrar! Ofrecemos una experiencia creativa e inolvidable para los
        cumpleaños de tus hijos, en un espacio acogedor y privado — cada niño se lleva su propia
        obra de arte a casa.
      </p>
      {types === null && <div className="loader" />}
      {types && types.length === 0 && (
        <div className="empty">
          Todavía no hay tipos de taller publicados — escríbenos por WhatsApp y te informamos.
        </div>
      )}
      {types && types.length > 0 && (
        <React.Fragment>
          <Field label="Tipo de taller">
            <select value={typeId} onChange={(e) => setTypeId(e.target.value)}>
              {types.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                  {t.duration_hours ? ` (${t.duration_hours}h)` : ''}
                </option>
              ))}
            </select>
          </Field>
          {selectedType?.description && (
            <p
              style={{
                fontSize: 13,
                color: 'var(--gris)',
                marginTop: -8,
              }}
            >
              {selectedType.description}
            </p>
          )}
          <Field label="Número de niños (mínimo 5, máximo 12)">
            <input
              type="number"
              min={selectedType?.min_children || 5}
              max={selectedType?.max_children || 12}
              value={numChildren}
              onChange={(e) => setNumChildren(e.target.value)}
            />
          </Field>
          <Field label="De ellos, ¿cuántos son adolescentes? (menú adolescente, opcional)">
            <input
              type="number"
              min={0}
              value={numAdolescents}
              onChange={(e) => setNumAdolescents(e.target.value)}
            />
          </Field>
          <Field label="Edad de los niños">
            <input
              value={childrenAge}
              onChange={(e) => setChildrenAge(e.target.value)}
              placeholder="Ej: 6-8 años"
            />
          </Field>
          <Field label="Fecha deseada (aproximada)">
            <input type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} />
          </Field>
          <Field label="Tu nombre">
            <input value={contactName} onChange={(e) => setContactName(e.target.value)} />
          </Field>
          <Field label="Tu teléfono">
            <input value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} />
          </Field>
          {outOfRange && (
            <div
              style={{
                background: '#FCE7E7',
                border: '2px solid var(--rojo)',
                borderRadius: 10,
                padding: 12,
                marginTop: 10,
                fontSize: 13,
                color: 'var(--rojo)',
              }}
            >
              Este taller no está disponible para {numChildren} niños con el grupo que has indicado
              — escríbenos por WhatsApp y te decimos alternativas.
            </div>
          )}
          <button
            className="btn-primary"
            style={{
              width: '100%',
              marginTop: 12,
            }}
            disabled={!canContinue}
            onClick={() => setStep('price')}
          >
            Ver presupuesto →
          </button>
          {!canContinue && !outOfRange && (
            <p
              style={{
                fontSize: 11,
                color: 'var(--gris)',
                marginTop: 6,
              }}
            >
              Rellena tu nombre y teléfono para ver el presupuesto.
            </p>
          )}
        </React.Fragment>
      )}
      <button
        className="btn-ghost"
        style={{
          width: '100%',
          marginTop: 10,
        }}
        onClick={() => setShowInfo((s) => !s)}
      >
        {showInfo ? 'Ocultar' : 'Ver'} cómo funciona y condiciones
      </button>
      {showInfo && (
        <div
          style={{
            fontSize: 13,
            marginTop: 10,
            lineHeight: 1.6,
            color: '#333',
          }}
        >
          <p>
            <b>Así será tu cumpleaños:</b> empezamos con una pequeña presentación y bienvenida, y
            ¡manos a la obra! Después de la actividad, disfrutamos de una merienda con la
            tradicional canción de "Cumpleaños feliz". Cada niño se lleva su creación a casa al
            final del día.
          </p>
          <p>
            <b>Edades:</b> talleres pensados para niños de 4 a 6 años, adaptando cada actividad al
            nivel de motricidad. Para menores de 6 años es obligatorio que al menos un adulto (por
            cada grupo de hasta 6 niños) esté presente durante el taller, además de la profesora.
          </p>
          <p>
            <b>Sala para los padres:</b> también ofrecemos alquilar una sala privada para que los
            padres puedan merendar y disfrutar de un espacio cómodo mientras los niños participan.
          </p>
          <p>
            <b>Menú:</b> los precios incluyen menú infantil (a elegir salado, mixto o dulce) con
            Petit Suisse y refresco, además de patatas, palomitas y agua durante todo el taller.
            Puedes traer tu propia tarta o encargárnosla.
          </p>
          <p>
            <b>Reserva y señal:</b> para confirmar la reserva solicitamos un adelanto del 50% del
            importe total. El resto se abona el mismo día del evento, antes de empezar.
          </p>
          <p>
            <b>Cancelaciones:</b> con más de 7 días de antelación podemos cambiar la fecha sin
            problema (según disponibilidad). Con menos de 7 días, la reserva no es reembolsable,
            pero si nos avisas con tiempo intentamos encontrar una solución.
          </p>
        </div>
      )}
      <button
        className="btn-ghost"
        style={{
          width: '100%',
          marginTop: 10,
        }}
        onClick={onBack}
      >
        ← Volver
      </button>
    </div>
  );
}
