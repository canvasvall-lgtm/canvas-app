import { useEffect, useState } from 'react';
import { sb } from '../../core/supabase';
import { todayISO } from '../../domain/dates';

export function ArtChallengeView() {
  const [month, setMonth] = useState(null);
  const [facts, setFacts] = useState([]);
  useEffect(() => {
    sb.from('art_challenge_months')
      .select('*')
      .eq('active', true)
      .order('id', {
        ascending: false,
      })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => setMonth(data));
  }, []);
  useEffect(() => {
    if (!month) return;
    sb.from('art_challenge_facts')
      .select('*')
      .eq('month_id', month.id)
      .lte('publish_date', todayISO)
      .order('publish_date')
      .then(({ data }) => setFacts(data || []));
  }, [month]);
  if (month === null) return <div className="loader" />;
  if (!month)
    return (
      <div className="empty">Todavía no hay ningún reto artístico publicado — ¡vuelve pronto!</div>
    );
  return (
    <div>
      <div
        className="card"
        style={{
          marginBottom: 14,
          borderLeft: '4px solid var(--mostaza)',
        }}
      >
        <h2
          style={{
            marginTop: 0,
            color: 'var(--azul-oscuro)',
          }}
        >
          🎨 El Reto Artístico
        </h2>
        <div
          style={{
            fontSize: 20,
            fontWeight: 800,
            color: 'var(--mostaza)',
          }}
        >
          {month.artist_name}
        </div>
        {month.intro_text && (
          <p
            style={{
              fontSize: 14,
              color: '#333',
            }}
          >
            {month.intro_text}
          </p>
        )}
      </div>
      {facts.length === 0 && (
        <div className="empty">
          Todavía no se ha publicado ninguna curiosidad este mes — ¡vuelve pronto!
        </div>
      )}
      {facts.map((f) => (
        <div
          key={f.id}
          className="card"
          style={{
            marginBottom: 10,
          }}
        >
          <div
            style={{
              fontSize: 12,
              color: 'var(--gris)',
              fontWeight: 700,
              marginBottom: 6,
            }}
          >
            {f.publish_date}
          </div>
          {f.image_path && (
            <img
              src={f.image_path}
              alt=""
              style={{
                width: '100%',
                maxHeight: 260,
                objectFit: 'cover',
                borderRadius: 8,
                marginBottom: 8,
              }}
            />
          )}
          <div
            style={{
              fontSize: 14,
            }}
          >
            {f.text}
          </div>
        </div>
      ))}
    </div>
  );
}
