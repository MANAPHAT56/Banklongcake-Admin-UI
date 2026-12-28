import { useId, useLayoutEffect, useRef, useState } from 'react';

const HEIGHT = 200;
const PAD = { top: 12, right: 12, bottom: 28, left: 52 };

/** ขาดช่วงเมื่อไม่มีข้อมูล ไม่ลากเส้นข้ามเวลาที่ตู้ออฟไลน์ */
function toPaths(points, key, x, y, step) {
  const runs = [];
  let last = null;
  for (const point of points) {
    if (point[key] === null) { last = null; continue; }
    if (last === null || point.time - last > step * 1.5) runs.push([]);
    runs.at(-1).push([x(point.time), y(point[key])]);
    last = point.time;
  }
  return runs;
}

/**
 * กราฟเส้นตามเวลา series = [{ key, label, color }]
 * ตัวเลขทั้งหมดอยู่ในตารางท้ายหน้า screen reader จึงข้ามกราฟนี้
 */
export default function MetricChart({ title, points, series, domain, start, end, step, formatValue, formatTick, formatTime }) {
  const box = useRef(null);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState(null);
  const id = useId();

  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  const [min, max] = domain;
  const right = Math.max(width - PAD.right, PAD.left + 1);
  const bottom = HEIGHT - PAD.bottom;
  const x = (time) => PAD.left + ((time - start) / (end - start)) * (right - PAD.left);
  const y = (value) => bottom - ((Math.min(Math.max(value, min), max) - min) / (max - min)) * (bottom - PAD.top);

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((part) => min + part * (max - min));
  const tickCount = width < 480 ? 3 : 5;
  const xTicks = Array.from({ length: tickCount }, (_, i) => start + (i / (tickCount - 1)) * (end - start));
  const shown = points[active];

  const onPointerMove = (event) => {
    const position = event.clientX - box.current.getBoundingClientRect().left;
    let nearest = null;
    points.forEach((point, index) => {
      if (nearest === null || Math.abs(x(point.time) - position) < Math.abs(x(points[nearest].time) - position)) nearest = index;
    });
    setActive(nearest);
  };

  return (
    <figure aria-labelledby={`${id}-title`} className="ds-card p-4">
      <figcaption className="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 id={`${id}-title`} className="font-semibold">{title}</h2>
        <ul className="flex flex-wrap gap-x-4 text-sm text-fg-secondary">
          {series.map(({ key, label, color }) => (
            <li key={key} className="flex items-center gap-2">
              <span aria-hidden="true" className="h-0.5 w-4" style={{ background: color }} />{label}
            </li>
          ))}
        </ul>
      </figcaption>

      <div ref={box} aria-hidden="true" className="relative touch-pan-y" onPointerMove={onPointerMove} onPointerDown={onPointerMove} onPointerLeave={() => setActive(null)}>
        <svg width="100%" height={HEIGHT} className="block">
          {width > 0 && (
            <>
              {yTicks.map((value) => (
                <g key={value}>
                  <line x1={PAD.left} x2={right} y1={y(value)} y2={y(value)} stroke="var(--color-line)" />
                  <text x={PAD.left - 8} y={y(value) + 4} textAnchor="end" className="fill-fg-muted text-xs">{formatTick(value)}</text>
                </g>
              ))}
              {xTicks.map((time, index) => (
                <text
                  key={time}
                  x={x(time)}
                  y={HEIGHT - 6}
                  textAnchor={index === 0 ? 'start' : index === tickCount - 1 ? 'end' : 'middle'}
                  className="fill-fg-muted text-xs"
                >
                  {formatTime(time, 'tick')}
                </text>
              ))}
              {shown && <line x1={x(shown.time)} x2={x(shown.time)} y1={PAD.top} y2={bottom} stroke="var(--color-line-strong)" />}
              {series.map(({ key, color }) => toPaths(points, key, x, y, step).map((run) => (
                run.length === 1
                  ? <circle key={`${key}-${run[0][0]}`} cx={run[0][0]} cy={run[0][1]} r="4" fill={color} />
                  : <path key={`${key}-${run[0][0]}`} d={`M${run.map((pair) => pair.join(',')).join('L')}`} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
              )))}
              {shown && series.map(({ key, color }) => shown[key] !== null && (
                <circle key={key} cx={x(shown.time)} cy={y(shown[key])} r="5" fill={color} stroke="var(--color-surface)" strokeWidth="2" />
              ))}
            </>
          )}
        </svg>
        {shown && (
          <div
            className="pointer-events-none absolute top-0 z-10 rounded-md border border-line bg-surface-raised px-3 py-2 text-sm whitespace-nowrap shadow-md"
            style={x(shown.time) < width / 2 ? { left: x(shown.time) + 12 } : { right: width - x(shown.time) + 12 }}
          >
            <p className="text-fg-secondary">{formatTime(shown.time, 'full')}</p>
            {series.map(({ key, label, color }) => (
              <p key={key} className="flex items-center gap-2">
                <span className="h-0.5 w-3" style={{ background: color }} />
                <strong className="tabular-nums">{shown[key] === null ? 'ไม่มีข้อมูล' : formatValue(shown[key])}</strong>
                <span className="text-fg-secondary">{label}</span>
              </p>
            ))}
          </div>
        )}
      </div>
    </figure>
  );
}
