import * as React from 'react';
import { useEffect, useState } from 'react';
import { sb } from '../../core/supabase';
import { CM, CY, MN } from '../../domain/dates';

export function WithdrawFromAcademyView({ profile, group }) {
  const [requests, setRequests] = useState([]);
  const [msg, setMsg] = useState('');
  const [sending, setSending] = useState(false);
  function load() {
    sb.from('withdrawal_requests')
      .select('*')
      .eq('student_id', profile.id)
      .order('requested_at', {
        ascending: false,
      })
      .then(({ data }) => setRequests(data || []));
  }
  useEffect(load, []);
  const pending = requests.find((r) => r.status === 'pending');
  let effY = CY,
    effM = CM + 1;
  if (effM > 12) {
    effM = 1;
    effY++;
  }
  async function requestWithdrawal() {
    if (
      !window.confirm(
        `¿Seguro que quieres darte de baja de CANVAS? Será efectiva a partir de ${MN[effM]} de ${effY} — ${MN[CM]} se sigue cobrando igualmente.`,
      )
    )
      return;
    setSending(true);
    setMsg('');
    const { error } = await sb.from('withdrawal_requests').insert({
      student_id: profile.id,
      group_id: profile.group_id,
      teacher_name: group?.teacher || null,
      effective_year: effY,
      effective_month: effM,
    });
    setSending(false);
    if (error) setMsg('❌ ' + error.message);
    else {
      setMsg('✅ Baja solicitada. Le hemos avisado a dirección y a tu profesora.');
      load();
    }
  }
  return (
    <div
      className="card"
      style={{
        marginTop: 14,
        borderLeft: '4px solid var(--rojo)',
      }}
    >
      <h3
        style={{
          marginTop: 0,
        }}
      >
        Darme de baja de CANVAS
      </h3>
      {pending ? (
        <div
          style={{
            background: '#FCE7E7',
            borderRadius: 10,
            padding: 12,
            fontSize: 13,
          }}
        >
          Ya tienes una baja solicitada, efectiva a partir de{' '}
          <b>
            {MN[pending.effective_month]} de {pending.effective_year}
          </b>
          . {MN[CM]} se sigue cobrando con normalidad.
        </div>
      ) : (
        <React.Fragment>
          <p
            style={{
              fontSize: 13,
              color: 'var(--gris)',
            }}
          >
            La baja siempre es efectiva al mes siguiente — {MN[CM]} se cobrará igualmente. No se
            puede dar de baja el mes en curso.
          </p>
          <button className="btn-danger" disabled={sending} onClick={requestWithdrawal}>
            Solicitar baja (efectiva desde {MN[effM]})
          </button>
        </React.Fragment>
      )}
      {msg && (
        <p
          style={{
            fontSize: 13,
            marginTop: 8,
          }}
        >
          {msg}
        </p>
      )}
    </div>
  );
}
