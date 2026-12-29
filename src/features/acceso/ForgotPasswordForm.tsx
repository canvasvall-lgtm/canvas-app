import { useState } from 'react';
import { sb } from '../../core/supabase';
import { Field } from '../../shared/Field';

export function ForgotPasswordForm({ onBack }) {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setErr('');
    setLoading(true);
    const { error } = await sb.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: window.location.origin,
    });
    setLoading(false);
    if (error) setErr(error.message);
    else setSent(true);
  }
  if (sent) {
    return (
      <div className="card">
        <h2
          style={{
            marginTop: 0,
            color: 'var(--azul-oscuro)',
          }}
        >
          Revisa tu email 📩
        </h2>
        <p
          style={{
            fontSize: 14,
            color: 'var(--gris)',
          }}
        >
          Si <b>{email}</b> tiene una cuenta con nosotros, te hemos mandado un enlace para elegir
          una contraseña nueva. Puede tardar unos minutos en llegar — revisa también la carpeta de
          spam.
        </p>
        <button
          className="btn-ghost"
          style={{
            width: '100%',
            marginTop: 10,
          }}
          onClick={onBack}
        >
          ← Volver al acceso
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
        Restablecer contraseña
      </h2>
      <p
        style={{
          fontSize: 14,
          color: 'var(--gris)',
        }}
      >
        Escribe el email con el que te inscribiste y te mandaremos un enlace para elegir una
        contraseña nueva.
      </p>
      <form onSubmit={submit}>
        <Field label="Email">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="tu@email.com"
          />
        </Field>
        {err && <div className="err">{err}</div>}
        <button
          className="btn-primary"
          style={{
            width: '100%',
            marginTop: 8,
          }}
          disabled={loading}
        >
          {loading ? 'Enviando…' : 'Enviar enlace'}
        </button>
      </form>
      <button
        className="btn-ghost"
        style={{
          width: '100%',
          marginTop: 10,
        }}
        onClick={onBack}
      >
        ← Volver al acceso
      </button>
    </div>
  );
}
