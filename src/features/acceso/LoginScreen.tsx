import { useEffect, useState } from 'react';
import { sb } from '../../core/supabase';
import { Logo } from '../../shared/Logo';
import { ConditionsAndPricingView } from '../comun/ConditionsAndPricingView';
import { BirthdayWorkshopPublicView } from '../publico/BirthdayWorkshopPublicView';
import { GiftPurchaseView } from '../publico/GiftPurchaseView';
import { PublicScheduleView } from '../publico/PublicScheduleView';
import { PublicWorkshopsView } from '../publico/PublicWorkshopsView';
import { ForgotPasswordForm } from './ForgotPasswordForm';
import { HomeMenu } from './HomeMenu';
import { LoginForm } from './LoginForm';
import { RegisterForm } from './RegisterForm';

export function LoginScreen() {
  const [mode, setMode] = useState('home');
  const [publicGroups, setPublicGroups] = useState([]);
  useEffect(() => {
    sb.from('groups')
      .select('*')
      .then(({ data }) => setPublicGroups(data || []));
  }, []);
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
      {mode === 'home' && (
        <HomeMenu
          onRegalo={() => setMode('regalo')}
          onLogin={() => setMode('login')}
          onRegister={() => setMode('register')}
          onTalleres={() => setMode('talleres')}
          onHorario={() => setMode('horario')}
          onCondiciones={() => setMode('condiciones')}
          onCumpleanos={() => setMode('cumpleanos')}
        />
      )}
      {mode === 'login' && (
        <LoginForm onForgot={() => setMode('forgot')} onBack={() => setMode('home')} />
      )}
      {mode === 'register' && <RegisterForm onBack={() => setMode('home')} />}
      {mode === 'talleres' && <PublicWorkshopsView onBack={() => setMode('home')} />}
      {mode === 'regalo' && <GiftPurchaseView onBack={() => setMode('home')} />}
      {mode === 'cumpleanos' && <BirthdayWorkshopPublicView onBack={() => setMode('home')} />}
      {mode === 'horario' && (
        <PublicScheduleView onBack={() => setMode('home')} onRegister={() => setMode('register')} />
      )}
      {mode === 'forgot' && <ForgotPasswordForm onBack={() => setMode('login')} />}
      {mode === 'condiciones' && (
        <div>
          <ConditionsAndPricingView groups={publicGroups} />
          <button
            className="btn-ghost"
            style={{ width: '100%', marginTop: 14 }}
            onClick={() => setMode('home')}
          >
            ← Volver
          </button>
        </div>
      )}
    </div>
  );
}
