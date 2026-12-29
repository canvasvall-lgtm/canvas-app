import { useEffect, useState } from 'react';
import { sbDeleteChecked } from '../../../core/data/queries';
import { sb } from '../../../core/supabase';
import { CM, CY, DNF } from '../../../domain/dates';
import { FLEX_MONTHLY_SESSIONS } from '../../../domain/fees';
import { capOf, classColor } from '../../../domain/groups';
import { StudentContactRow } from './StudentContactRow';
import { StudentEditModal } from './StudentEditModal';

export function StudentsDirectoryView({
  groups,
  profiles,
  extraEnrollments,
  familyMembers,
  reload,
}) {
  const [editing, setEditing] = useState(null);
  const [dayFilter, setDayFilter] = useState(null); // null = todos los días
  const [searchQuery, setSearchQuery] = useState('');
  const searching = searchQuery.trim().length > 0;
  function matchesSearch(name) {
    return !searching || (name || '').toLowerCase().includes(searchQuery.trim().toLowerCase());
  }
  const sortedGroups = [...groups].sort(
    (a, b) => a.day - b.day || a.time_start.localeCompare(b.time_start),
  );
  const flexStudents = profiles.filter(
    (p) => p.role === 'student' && !p.group_id && p.enrollment_mode === 'flex',
  );
  const [flexBookingsAll, setFlexBookingsAll] = useState([]);
  useEffect(() => {
    sb.from('session_bookings')
      .select('*')
      .eq('booking_type', 'flex')
      .is('cancelled_at', null)
      .then(({ data }) => setFlexBookingsAll(data || []));
  }, []);
  function flexUsedFor(studentId) {
    return flexBookingsAll.filter((b) => {
      if (b.student_id !== studentId) return false;
      const d = new Date(b.session_date + 'T00:00:00');
      return d.getFullYear() === CY && d.getMonth() + 1 === CM;
    }).length;
  }
  async function removeFamilyMember(familyMemberId, name) {
    if (
      !window.confirm(
        `¿Seguro que quieres quitar a ${name} de esta clase? Se borrará esta inscripción como familiar.`,
      )
    )
      return;
    const { error } = await sbDeleteChecked(
      sb.from('family_members').delete().eq('id', familyMemberId),
    );
    if (error) {
      alert('No se ha podido quitar: ' + error.message);
      return;
    }
    reload();
  }
  function studentsOf(g) {
    const direct = profiles.filter((p) => p.role === 'student' && p.group_id === g.id);
    const directIds = new Set(direct.map((p) => p.id));
    const seenExtra = new Set();
    const viaExtra = (extraEnrollments || [])
      .filter((e) => e.group_id === g.id)
      .map((e) => profiles.find((p) => p.id === e.student_id))
      .filter(Boolean)
      .filter((p) => !directIds.has(p.id))
      .filter((p) => (seenExtra.has(p.id) ? false : (seenExtra.add(p.id), true)));
    const accountStudents = [...direct, ...viaExtra];
    const accountNames = new Set(accountStudents.map((p) => p.display_name));
    const legacyNames = (g.students || []).filter((n) => !accountNames.has(n));
    const viaFamily = (familyMembers || [])
      .filter((f) => f.group_id === g.id)
      .map((f) => {
        const parent = profiles.find((p) => p.id === f.parent_id);
        return {
          name: f.display_name,
          familyMemberId: f.id,
          p: parent
            ? {
                ...parent,
                birthdate: f.birthdate,
                _isFamily: true,
              }
            : null,
        };
      });
    return [
      ...accountStudents.map((p) => ({
        name: p.display_name,
        p,
      })),
      ...viaFamily,
      ...legacyNames.map((n) => ({
        name: n,
        p: null,
      })),
    ];
  }
  return (
    <div>
      <input
        type="text"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        placeholder="🔎 Buscar alumno por nombre…"
        style={{
          width: '100%',
          padding: '10px 12px',
          borderRadius: 10,
          border: '1px solid #D5DEE8',
          fontSize: 14,
          marginBottom: 10,
          boxSizing: 'border-box',
        }}
      />
      {!searching && (
        <div className="subnav">
          <div
            className={'subnav-item' + (dayFilter === null ? ' active' : '')}
            onClick={() => setDayFilter(null)}
          >
            Todos
          </div>
          {DNF.map((dn, i) => (
            <div
              key={i}
              className={'subnav-item' + (dayFilter === i + 1 ? ' active' : '')}
              onClick={() => setDayFilter(i + 1)}
            >
              {dn}
            </div>
          ))}
        </div>
      )}
      {(searching
        ? flexStudents.some((p) => matchesSearch(p.display_name))
        : dayFilter === null && flexStudents.length > 0) && (
        <div
          className="card"
          style={{
            marginBottom: 12,
            borderLeft: '4px solid var(--verde)',
          }}
        >
          <div
            style={{
              fontWeight: 800,
              color: 'var(--azul-oscuro)',
              marginBottom: 4,
            }}
          >
            🔄 Suscripción flexible ({flexStudents.length})
          </div>
          {flexStudents
            .filter((p) => matchesSearch(p.display_name))
            .map((p) => (
              <StudentContactRow
                key={p.id}
                name={p.display_name}
                p={p}
                onEdit={setEditing}
                extra={`${flexUsedFor(p.id)}/${FLEX_MONTHLY_SESSIONS} clases este mes`}
              />
            ))}
        </div>
      )}
      {sortedGroups
        .filter((g) => searching || dayFilter === null || g.day === dayFilter)
        .map((g) => {
          const students = studentsOf(g).filter((s) => matchesSearch(s.name));
          if (students.length === 0) return null;
          return (
            <div
              key={g.id}
              className="card"
              style={{
                marginBottom: 12,
                borderLeft: `4px solid ${classColor(g.name)}`,
              }}
            >
              <div
                style={{
                  fontWeight: 800,
                  color: 'var(--azul-oscuro)',
                  marginBottom: 4,
                }}
              >
                {DNF[g.day - 1]} {g.time_start}-{g.time_end} · {g.name} · {g.teacher} (
                {students.length}/{capOf(g)})
              </div>
              {students.map(({ name, p, familyMemberId }) => (
                <StudentContactRow
                  key={familyMemberId || name}
                  name={name}
                  p={p}
                  group={g}
                  onEdit={setEditing}
                  onRemoveFamily={
                    familyMemberId ? () => removeFamilyMember(familyMemberId, name) : null
                  }
                />
              ))}
            </div>
          );
        })}
      {sortedGroups
        .filter((g) => searching || dayFilter === null || g.day === dayFilter)
        .every((g) => studentsOf(g).filter((s) => matchesSearch(s.name)).length === 0) &&
        (searching
          ? !flexStudents.some((p) => matchesSearch(p.display_name))
          : dayFilter !== null || flexStudents.length === 0) && (
          <div className="empty">Todavía no hay alumnos inscritos en ninguna clase.</div>
        )}
      {editing && (
        <StudentEditModal
          p={editing}
          allGroups={groups}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            reload();
          }}
        />
      )}
    </div>
  );
}
