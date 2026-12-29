import { useMemo } from 'react';

export function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from(
        {
          length: 36,
        },
        (_, i) => ({
          id: i,
          left: Math.random() * 100,
          delay: Math.random() * 1.2,
          dur: 2.2 + Math.random() * 1.8,
          emoji: ['🎉', '🎨', '🎈', '✨', '🖌️'][i % 5],
        }),
      ),
    [],
  );
  return (
    <div className="confetti">
      {pieces.map((p) => (
        <span
          key={p.id}
          style={{
            left: p.left + '%',
            animationDelay: p.delay + 's',
            animationDuration: p.dur + 's',
          }}
        >
          {p.emoji}
        </span>
      ))}
    </div>
  );
}
