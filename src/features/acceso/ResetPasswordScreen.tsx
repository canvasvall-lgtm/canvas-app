import { useState } from 'react';
import { sb } from '../../core/supabase';
import { Field } from '../../shared/Field';
import { Logo } from '../../shared/Logo';

export function ResetPasswordScreen() {
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setErr('');
    if (password.length < 6) {
      setErr('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (password !== password2) {
      setErr('Las dos contraseñas no coinciden.');
      return;
    }
    setLoading(true);
    const { error } = await sb.auth.updateUser({
      password,
    });
    setLoading(false);
    if (error) setErr(error.message);
    else setDone(true);
  }
  if (done) {
    return (
      <div
        className="container"
        style={{
          maxWidth: 480,
          paddingTop: 40,
        }}
      >
        <div
          style={{
            textAlign: 'center',
            marginBottom: 24,
          }}
        >
          <Logo size={56} />
        </div>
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
            ✅
          </div>
          <h2
            style={{
              color: 'var(--azul-oscuro)',
            }}
          >
            ¡Contraseña actualizada!
          </h2>
          <button
            className="btn-primary"
            style={{
              width: '100%',
              marginTop: 10,
            }}
            onClick={() => (window.location.href = window.location.origin)}
          >
            Ir a mi perfil
          </button>
        </div>
      </div>
    );
  }
  return (
    <div
      className="container"
      style={{
        maxWidth: 480,
        paddingTop: 40,
      }}
    >
      <div
        style={{
          textAlign: 'center',
          marginBottom: 24,
        }}
      >
        <Logo size={56} />
      </div>
      <div className="card">
        <h2
          style={{
            marginTop: 0,
            color: 'var(--azul-oscuro)',
          }}
        >
          Elige tu nueva contraseña
        </h2>
        <form onSubmit={submit}>
          <Field label="Nueva contraseña">
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          <Field label="Repite la contraseña">
            <input
              type="password"
              required
              value={password2}
              onChange={(e) => setPassword2(e.target.value)}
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
            {loading ? 'Guardando…' : 'Guardar contraseña'}
          </button>
        </form>
      </div>
    </div>
  );
}
