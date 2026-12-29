import * as React from 'react';
import { useEffect, useState } from 'react';
import { sb } from '../../core/supabase';
import { DNF } from '../../domain/dates';
import { capOf, classColor, dayAttendees, effectiveRoster } from '../../domain/groups';
import { ManageStudentSessionsModal } from '../direccion/alumnado/ManageStudentSessionsModal';

export function TeacherGroupCard({
  group: g,
  date,
  substitutionNote,
  profiles,
  extraEnrollments,
  familyMembers,
  groups,
  onTakeAttendance,
  showDay,
  onEdit,
  isInactive,
  onToggleActive,
}: any) {
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState([]);
  const [managingStudent, setManagingStudent] = useState(null);
  const [newNote, setNewNote] = useState('');
  const [sending, setSending] = useState(false);
  const [dayBookings, setDayBookings] = useState([]);
  const [dayCancellations, setDayCancellations] = useState([]);
  const [dayFamCancellations, setDayFamCancellations] = useState([]);
  const [punctualCancel, setPunctualCancel] = useState(null);
  useEffect(() => {
    if (!date) return;
    sb.from('session_bookings')
      .select('*')
      .eq('group_id', g.id)
      .eq('session_date', date)
      .is('cancelled_at', null)
      .then(({ data }) => setDayBookings(data || []));
    sb.from('session_cancellations')
      .select('*')
      .eq('group_id', g.id)
      .eq('session_date', date)
      .then(({ data }) => setDayCancellations(data || []));
    sb.from('family_session_cancellations')
      .select('*')
      .eq('group_id', g.id)
      .eq('session_date', date)
      .then(({ data }) => setDayFamCancellations(data || []));
    sb.from('cancelled_sessions')
      .select('*')
      .eq('group_id', g.id)
      .eq('session_date', date)
      .maybeSingle()
      .then(({ data }) => setPunctualCancel(data || null));
  }, [date]);
  const attendees = date
    ? dayAttendees(g, date, {
        profiles,
        extraEnrollments,
        familyMembers,
        allBookings: dayBookings,
        allCancellations: dayCancellations,
        allFamilyCancellations: dayFamCancellations,
      })
    : effectiveRoster(g, profiles, extraEnrollments, familyMembers).map((name) => ({
        name,
        type: 'fija',
      }));
  const roster = attendees.map((a) => a.name);
  function loadNotes() {
    sb.from('class_notes')
      .select('*')
      .eq('group_id', g.id)
      .order('created_at', {
        ascending: false,
      })
      .then(({ data }) => setNotes(data || []));
  }
  useEffect(() => {
    if (open) loadNotes();
  }, [open]);
  async function sendNote() {
    if (!newNote.trim() || sending) return;
    setSending(true);
    const { error } = await sb.from('class_notes').insert({
      group_id: g.id,
      teacher_name: g.teacher,
      message: newNote.trim(),
    });
    setSending(false);
    if (error) {
      alert('No se ha podido enviar el aviso: ' + error.message);
      return;
    }
    setNewNote('');
    loadNotes();
  }
  const typeColors = {
    flexible: {
      bg: '#E4F7EC',
      fg: 'var(--verde)',
    },
    bono: {
      bg: '#FFF3D6',
      fg: '#6a4b00',
    },
    recuperación: {
      bg: '#E8F0FA',
      fg: 'var(--azul-oscuro)',
    },
  };
  return (
    <React.Fragment>
      <div
        className="card"
        style={{
          marginBottom: 10,
          borderLeft: `4px solid ${isInactive ? '#ccc' : classColor(g.name)}`,
          opacity: isInactive ? 0.6 : 1,
        }}
      >
        {isInactive && (
          <div
            style={{
              fontSize: 12,
              fontWeight: 700,
              color: 'var(--gris)',
              marginBottom: 6,
            }}
          >
            🚫 CANCELADA — no aparece en horarios ni en el pago a profesoras
          </div>
        )}
        {punctualCancel && (
          <div
            style={{
              background: '#F3F3F3',
              border: '1px dashed #ccc',
              borderRadius: 8,
              padding: '4px 8px',
              fontSize: 12,
              color: 'var(--gris)',
              marginBottom: 8,
              fontWeight: 700,
            }}
          >
            🚫 Esta clase está cancelada solo hoy
            {punctualCancel.reason && ` (${punctualCancel.reason})`}
          </div>
        )}
        {substitutionNote && (
          <div
            style={{
              background: '#FFF3D6',
              border: '1px solid var(--mostaza)',
              borderRadius: 8,
              padding: '4px 8px',
              fontSize: 12,
              color: '#6a4b00',
              marginBottom: 8,
              fontWeight: 700,
            }}
          >
            🔄 {substitutionNote}
          </div>
        )}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 6,
          }}
        >
          <div>
            {showDay && <b>{DNF[g.day - 1]} </b>}
            <b>{g.name}</b> · {g.time_start}-{g.time_end} · {roster.length}/{capOf(g)} alumnos
            {date && ' (hoy)'}
          </div>
          <div
            className="row"
            style={{
              gap: 6,
            }}
          >
            <button className="btn-ghost" onClick={() => setOpen((o) => !o)}>
              {open ? 'Cerrar' : 'Ver alumnos y avisos'}
            </button>
            {onTakeAttendance && !punctualCancel && (
              <button className="btn-secondary" onClick={onTakeAttendance}>
                Pasar lista
              </button>
            )}
            {onEdit && (
              <button className="btn-ghost" onClick={onEdit}>
                Editar
              </button>
            )}
            {onToggleActive && (
              <button
                className="btn-ghost"
                style={{
                  color: isInactive ? 'var(--verde)' : 'var(--rojo)',
                }}
                onClick={onToggleActive}
              >
                {isInactive ? 'Reactivar' : 'Cancelar clase'}
              </button>
            )}
          </div>
        </div>
        {open && (
          <div
            style={{
              marginTop: 12,
              borderTop: '1px solid #EEF2F8',
              paddingTop: 10,
            }}
          >
            <div
              style={{
                fontWeight: 700,
                fontSize: 13,
                marginBottom: 6,
              }}
            >
              {date ? 'Quién viene hoy de verdad' : 'Alumnos inscritos (fijos)'}
            </div>
            {roster.length === 0 && (
              <div
                style={{
                  fontSize: 13,
                  color: 'var(--gris)',
                }}
              >
                Todavía no hay alumnos en esta clase.
              </div>
            )}
            {attendees.map((a, i) => {
              const tc = typeColors[a.type];
              const p = profiles.find((pp) => pp.display_name === a.name);
              let phone = p?.guardian_phone || null,
                via = null;
              if (!phone) {
                const fm = familyMembers.find((f) => f.display_name === a.name);
                if (fm) {
                  const parent = profiles.find((pp) => pp.id === fm.parent_id);
                  if (parent) {
                    phone = parent.guardian_phone || null;
                    via = parent.display_name;
                  }
                }
              }
              return (
                <div
                  key={i}
                  style={{
                    fontSize: 13,
                    padding: '3px 0',
                  }}
                >
                  {a.name}{' '}
                  {a.type !== 'fija' && (
                    <span
                      className="badge"
                      style={{
                        background: tc.bg,
                        color: tc.fg,
                        fontSize: 10,
                        marginLeft: 4,
                      }}
                    >
                      {a.type}
                    </span>
                  )}
                  {phone && (
                    <span style={{ color: 'var(--gris)', marginLeft: 6 }}>
                      📞 {phone}
                      {via && ` (vía ${via})`}
                    </span>
                  )}
                  {p && (
                    <button
                      className="btn-ghost"
                      style={{ padding: '2px 8px', fontSize: 10, marginLeft: 8 }}
                      onClick={() => setManagingStudent(p)}
                    >
                      🔁 Gestionar
                    </button>
                  )}
                </div>
              );
            })}
            <div
              style={{
                fontWeight: 700,
                fontSize: 13,
                marginTop: 14,
                marginBottom: 6,
              }}
            >
              Avisos a la clase
            </div>
            <div
              className="row"
              style={{
                gap: 8,
              }}
            >
              <input
                style={{
                  flex: 1,
                }}
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder="Ej: traed bloc de dibujo el lunes"
              />
              <button className="btn-primary" disabled={sending} onClick={sendNote}>
                Enviar
              </button>
            </div>
            {notes.map((n) => (
              <div
                key={n.id}
                style={{
                  fontSize: 13,
                  marginTop: 8,
                  background: 'var(--fondo)',
                  borderRadius: 8,
                  padding: 8,
                }}
              >
                {n.message}
                <div
                  style={{
                    fontSize: 11,
                    color: 'var(--gris)',
                    marginTop: 2,
                  }}
                >
                  {new Date(n.created_at).toLocaleString('es-ES')}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      {managingStudent && (
        <ManageStudentSessionsModal
          student={managingStudent}
          groups={groups}
          onClose={() => setManagingStudent(null)}
        />
      )}
    </React.Fragment>
  );
}
