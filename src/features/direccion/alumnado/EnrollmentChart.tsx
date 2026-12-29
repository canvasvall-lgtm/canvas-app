export function EnrollmentChart({ data }) {
  const W = Math.max(400, data.length * 70);
  const H = 236;
  const padSide = 20;
  const lineTop = 26,
    lineH = 80;
  const zeroY = 172;
  const upMax = 42,
    downMax = 34;
  const maxActivos = Math.max(1, ...data.map((d) => d.activos));
  const refData = data.length > 1 ? data.slice(1) : data;
  const maxBar = Math.max(5, ...refData.map((d) => Math.max(d.nuevos, d.bajas)));
  const firstClipped = data.length > 1 && data[0].nuevos > maxBar;
  const stepX = (W - padSide * 2) / Math.max(1, data.length - 1);
  const barW = Math.min(26, stepX * 0.4);
  const points = data.map((d, i) => ({
    x: padSide + i * stepX,
    y: lineTop + lineH - (d.activos / maxActivos) * lineH,
    val: d.activos,
  }));
  const linePath = points
    .map((p, i) => (i === 0 ? 'M' : 'L') + p.x.toFixed(1) + ',' + p.y.toFixed(1))
    .join(' ');
  return (
    <div
      style={{
        overflowX: 'auto',
      }}
    >
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width={W}
        height={H}
        style={{
          display: 'block',
        }}
      >
        <line
          x1={padSide - 10}
          x2={W - padSide + 10}
          y1={zeroY}
          y2={zeroY}
          stroke="#C9D3E0"
          strokeWidth="1"
        />
        {data.map((d, i) => {
          const cx = padSide + i * stepX;
          const upH = d.nuevos > 0 ? Math.min(upMax, Math.max(3, (d.nuevos / maxBar) * upMax)) : 2;
          const downH =
            d.bajas > 0 ? Math.min(downMax, Math.max(4, (d.bajas / maxBar) * downMax)) : 0;
          return (
            <g key={'bar' + i}>
              <rect
                x={cx - barW / 2}
                y={zeroY - upH}
                width={barW}
                height={upH}
                fill="var(--mostaza)"
                rx="3"
              />
              {d.nuevos > 0 && (
                <text
                  x={cx}
                  y={zeroY - upH - 4}
                  fontSize="9"
                  textAnchor="middle"
                  fill="var(--mostaza)"
                  fontWeight="700"
                >
                  {d.nuevos}
                </text>
              )}
              {d.bajas > 0 && (
                <rect
                  x={cx - barW / 2}
                  y={zeroY}
                  width={barW}
                  height={downH}
                  fill="var(--rojo)"
                  rx="3"
                  opacity={d.future ? 0.45 : 1}
                />
              )}
              {d.bajas > 0 && (
                <text
                  x={cx}
                  y={zeroY + downH + 11}
                  fontSize="9"
                  textAnchor="middle"
                  fill="var(--rojo)"
                  fontWeight="700"
                >
                  −{d.bajas}
                </text>
              )}
              <text x={cx} y={H - 6} fontSize="10" textAnchor="middle" fill="var(--gris)">
                {d.label}
              </text>
            </g>
          );
        })}
        <path d={linePath} fill="none" stroke="var(--azul-oscuro)" strokeWidth="2.5" />
        {points.map((p, i) => (
          <g key={'pt' + i}>
            <circle cx={p.x} cy={p.y} r="4" fill="var(--azul-oscuro)" />
            <text
              x={p.x}
              y={p.y - 8}
              fontSize="10"
              fontWeight="700"
              textAnchor="middle"
              fill="var(--azul-oscuro)"
            >
              {p.val}
            </text>
          </g>
        ))}
      </svg>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '4px 14px',
          fontSize: 12,
          marginTop: 4,
        }}
      >
        <span>
          <span
            style={{
              display: 'inline-block',
              width: 16,
              height: 2,
              background: 'var(--azul-oscuro)',
              marginRight: 4,
              verticalAlign: 'middle',
            }}
          />
          Alumnos activos (evolución)
        </span>
        <span>
          <span
            style={{
              display: 'inline-block',
              width: 10,
              height: 10,
              background: 'var(--mostaza)',
              borderRadius: 2,
              marginRight: 4,
              verticalAlign: 'middle',
            }}
          />
          Altas nuevas ese mes (hacia arriba)
        </span>
        <span>
          <span
            style={{
              display: 'inline-block',
              width: 10,
              height: 10,
              background: 'var(--rojo)',
              borderRadius: 2,
              marginRight: 4,
              verticalAlign: 'middle',
            }}
          />
          Bajas ese mes (hacia abajo; más claro = programada)
        </span>
      </div>
      {firstClipped && (
        <div
          style={{
            fontSize: 11,
            color: 'var(--gris)',
            marginTop: 4,
          }}
        >
          La barra de {data[0].label} está recortada porque incluye las altas de inicio de curso,
          mucho mayores que las de un mes normal; su cifra real es la indicada encima de la barra.
        </div>
      )}
    </div>
  );
}
