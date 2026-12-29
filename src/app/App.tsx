import { useEffect, useState } from 'react';
import { loadFeeAdjustments } from '../core/data/fee-adjustments';
import { sb } from '../core/supabase';
import { FEE_ADJ_LISTENERS } from '../domain/fees';
import { applyStoredSettings } from '../domain/settings';
import { LoginScreen } from '../features/acceso/LoginScreen';
import { ResetPasswordScreen } from '../features/acceso/ResetPasswordScreen';
import { StudentApp } from '../features/alumno/StudentApp';
import { CEOApp } from '../features/direccion/CEOApp';
import { TeacherApp } from '../features/profesora/TeacherApp';
import { GiftVoucherPublicPage } from '../features/publico/GiftVoucherPublicPage';
import { LoadingScreen } from '../shared/LoadingScreen';

export function App() {
  const bonoCode = new URLSearchParams(window.location.search).get('bono');
  if (bonoCode) return <GiftVoucherPublicPage code={bonoCode} />;
  return <AppInner />;
}

export function AppInner() {
  const [session, setSession] = useState(undefined);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [recovering, setRecovering] = useState(false);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [, setFeeAdjTick] = useState(0);
  useEffect(() => {
    FEE_ADJ_LISTENERS.add(setFeeAdjTick);
    return () => {
      FEE_ADJ_LISTENERS.delete(setFeeAdjTick);
    };
  }, []);
  useEffect(() => {
    if (profile && profile.id) loadFeeAdjustments();
  }, [profile && profile.id]);
  useEffect(() => {
    let done = false;
    function finish() {
      if (!done) {
        done = true;
        setSettingsLoaded(true);
      }
    }
    try {
      (sb.from('app_settings').select('*') as any)
        .then(({ data, error }) => {
          try {
            if (!error && data) applyStoredSettings(data);
          } catch (e) {}
          finish();
        })
        .catch(() => finish());
    } catch (e) {
      finish();
    }
    // Red de seguridad: si por lo que sea la consulta no responde, la app arranca igualmente a los 4 segundos
    setTimeout(finish, 4000);
  }, []);
  useEffect(() => {
    sb.auth.getSession().then(({ data }) => setSession(data.session || null));
    const { data: sub } = sb.auth.onAuthStateChange((evt, sess) => {
      if (evt === 'PASSWORD_RECOVERY') setRecovering(true);
      setSession((prev) => {
        if (prev && sess && evt === 'TOKEN_REFRESHED' && prev.user?.id === sess.user?.id)
          return prev;
        return sess;
      });
    });
    return () => sub.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (session === undefined) return;
    if (!session) {
      setProfile(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    sb.from('profiles')
      .select('*')
      .eq('id', session.user.id)
      .single()
      .then(({ data, error }) => {
        setProfile(
          error
            ? null
            : {
                ...data,
                email: session.user.email,
              },
        );
        setLoading(false);
      });
  }, [session]);
  const logout = () => sb.auth.signOut();
  if (recovering) return <ResetPasswordScreen />;
  if (!settingsLoaded || session === undefined || loading) return <LoadingScreen />;
  if (!session || !profile) return <LoginScreen />;
  if (profile.role === 'ceo') return <CEOApp profile={profile} onLogout={logout} />;
  if (profile.role === 'teacher') return <TeacherApp profile={profile} onLogout={logout} />;
  return <StudentApp profile={profile} onLogout={logout} />;
}
