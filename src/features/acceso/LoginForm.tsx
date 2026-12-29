import { useState } from 'react';
import { sb } from '../../core/supabase';
import { Field } from '../../shared/Field';

export function LoginForm({ onForgot, onBack }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setErr('');
    setLoading(true);
    const { error } = await sb.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setLoading(false);
    if (error)
      setErr(
        error.message === 'Invalid login credentials'
          ? 'Email o contraseña incorrectos.'
          : error.message,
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
        ¡Bienvenida de nuevo! 🎨
      </h2>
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
        <Field label="Contraseña">
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        {err && <div className="err">{err}</div>}
        <button
          className="btn-dark"
          style={{
            width: '100%',
            marginTop: 8,
          }}
          disabled={loading}
        >
          {loading ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
      <div
        style={{
          textAlign: 'center',
          marginTop: 10,
        }}
      >
        <a
          href="#"
          onClick={(e) => {
            e.preventDefault();
            onForgot();
          }}
          style={{
            fontSize: 13,
          }}
        >
          ¿Olvidaste tu contraseña?
        </a>
      </div>
      <button
        className="btn-ghost"
        style={{
          width: '100%',
          marginTop: 18,
        }}
        onClick={onBack}
      >
        ← Volver
      </button>
    </div>
  );
}
