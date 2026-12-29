import * as React from 'react';
import { Confetti } from './Confetti';

export function BirthdayBanner({ name }) {
  const first = (name || '').split(' ')[0];
  return (
    <React.Fragment>
      <Confetti />
      <div className="birthday-banner">
        <div
          style={{
            fontSize: 38,
          }}
        >
          🎂🎉
        </div>
        <div
          style={{
            fontSize: 20,
            fontWeight: 800,
          }}
        >
          ¡Feliz cumpleaños, {first}!
        </div>
        <div
          style={{
            opacity: 0.95,
            marginTop: 4,
          }}
        >
          Todo el equipo de CANVAS te desea un día lleno de color. ¡Que lo celebres a lo grande! 🎨
        </div>
      </div>
    </React.Fragment>
  );
}
