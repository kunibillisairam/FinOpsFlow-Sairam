import React, { useState } from 'react';

function formatCompact(val) {
  if (val >= 1000) {
    return `$${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}k`;
  }
  return `$${val}`;
}

export function MultiLineChart({
  data,
  xKey = 'month',
  series,
  height = 200,
  yFormatter = formatCompact,
}) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const width = 560;
  const pad = { top: 14, right: 16, bottom: 26, left: 46 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const allValues = data.flatMap((d) => series.map((s) => d[s.key] ?? 0));
  const rawMax = Math.max(...allValues, 1);
  const rawMin = Math.min(...allValues, 0);
  const minVal = rawMin > 0 ? Math.max(0, rawMin * 0.65) : 0;
  const maxVal = rawMax * 1.12;
  const range = Math.max(maxVal - minVal, 1);

  const getX = (i) =>
    pad.left + (data.length <= 1 ? plotW / 2 : (i / (data.length - 1)) * plotW);
  const getY = (v) => pad.top + plotH - ((v - minVal) / range) * plotH;

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => minVal + t * range);

  return (
    <div className="relative w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full overflow-visible"
        role="img"
        aria-label="Trend line chart"
      >
        {ticks.map((tick, idx) => {
          const y = getY(tick);
          return (
            <g key={idx}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                stroke="#EAE4D7"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              <text
                x={pad.left - 8}
                y={y + 3}
                textAnchor="end"
                className="fill-[#77746B] text-[10px]"
              >
                {yFormatter(tick)}
              </text>
            </g>
          );
        })}

        {data.map((d, i) => (
          <text
            key={d[xKey]}
            x={getX(i)}
            y={height - 6}
            textAnchor="middle"
            className="fill-[#77746B] text-[10px]"
          >
            {d[xKey]}
          </text>
        ))}

        {hoverIdx !== null && (
          <line
            x1={getX(hoverIdx)}
            x2={getX(hoverIdx)}
            y1={pad.top}
            y2={pad.top + plotH}
            stroke="#D6CEBE"
            strokeWidth="1"
          />
        )}

        {series.map((s) => {
          const points = data.map((d, i) => `${getX(i)},${getY(d[s.key] ?? 0)}`);
          return (
            <g key={s.key}>
              <polyline
                fill="none"
                stroke={s.color}
                strokeWidth={s.strokeWidth || 2}
                strokeDasharray={s.dashed ? '4 4' : undefined}
                strokeLinecap="round"
                strokeLinejoin="round"
                points={points.join(' ')}
              />
              {data.map((d, i) => (
                <circle
                  key={i}
                  cx={getX(i)}
                  cy={getY(d[s.key] ?? 0)}
                  r={hoverIdx === i ? 4.5 : 3}
                  fill="#FFFDF8"
                  stroke={s.color}
                  strokeWidth="2"
                />
              ))}
            </g>
          );
        })}

        {/* Invisible hover columns */}
        {data.map((d, i) => {
          const colW = plotW / Math.max(data.length - 1, 1);
          return (
            <rect
              key={i}
              x={getX(i) - colW / 2}
              y={pad.top}
              width={colW}
              height={plotH}
              fill="transparent"
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
            />
          );
        })}
      </svg>

      {hoverIdx !== null && data[hoverIdx] && (
        <div
          className="pointer-events-none absolute top-2 z-10 rounded-lg border border-beige bg-charcoal px-2.5 py-2 text-[11px] text-ivory shadow-md"
          style={{
            left: `${Math.min(Math.max((hoverIdx / Math.max(data.length - 1, 1)) * 80, 8), 68)}%`,
          }}
        >
          <div className="mb-1 font-semibold text-cream">
            {data[hoverIdx][xKey]}
          </div>
          {series.map((s) => (
            <div key={s.key} className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-1.5 text-sidebar-text/80">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: s.color }}
                />
                {s.label}
              </span>
              <span className="font-semibold tabular-nums">
                {yFormatter(data[hoverIdx][s.key] ?? 0)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AreaTrendChart({
  data,
  xKey = 'label',
  valueKey = 'total',
  color = '#4F8278',
  height = 180,
}) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const width = 560;
  const pad = { top: 14, right: 14, bottom: 26, left: 46 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const vals = data.map((d) => d[valueKey] ?? 0);
  const maxVal = Math.max(...vals, 1) * 1.15;
  const minVal = 0;

  const getX = (i) =>
    pad.left + (data.length <= 1 ? plotW / 2 : (i / (data.length - 1)) * plotW);
  const getY = (v) => pad.top + plotH - ((v - minVal) / (maxVal - minVal)) * plotH;

  const linePts = data.map((d, i) => `${getX(i)},${getY(d[valueKey] ?? 0)}`);
  const areaPts = [
    `${getX(0)},${pad.top + plotH}`,
    ...linePts,
    `${getX(data.length - 1)},${pad.top + plotH}`,
  ].join(' ');

  const ticks = [0, 0.5, 1].map((t) => minVal + t * (maxVal - minVal));

  return (
    <div className="relative w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full overflow-visible"
        role="img"
        aria-label="Area cost trend chart"
      >
        <defs>
          <linearGradient id="finopsAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.24" />
            <stop offset="100%" stopColor={color} stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {ticks.map((tick, idx) => {
          const y = getY(tick);
          return (
            <g key={idx}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                stroke="#EAE4D7"
                strokeDasharray="3 3"
              />
              <text
                x={pad.left - 8}
                y={y + 3}
                textAnchor="end"
                className="fill-[#77746B] text-[10px]"
              >
                {formatCompact(Math.round(tick))}
              </text>
            </g>
          );
        })}

        <polygon points={areaPts} fill="url(#finopsAreaGrad)" />
        <polyline
          fill="none"
          stroke={color}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={linePts.join(' ')}
        />

        {data.map((d, i) => (
          <g key={d[xKey]}>
            <text
              x={getX(i)}
              y={height - 6}
              textAnchor="middle"
              className="fill-[#77746B] text-[10px]"
            >
              {d[xKey]}
            </text>
            <circle
              cx={getX(i)}
              cy={getY(d[valueKey] ?? 0)}
              r={hoverIdx === i ? 4.5 : 2.5}
              fill="#FFFDF8"
              stroke={color}
              strokeWidth="2"
            />
            <rect
              x={getX(i) - plotW / Math.max(data.length, 1) / 2}
              y={pad.top}
              width={plotW / Math.max(data.length, 1)}
              height={plotH}
              fill="transparent"
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
            />
          </g>
        ))}
      </svg>

      {hoverIdx !== null && data[hoverIdx] && (
        <div
          className="pointer-events-none absolute top-2 z-10 rounded-lg border border-beige bg-charcoal px-2.5 py-1.5 text-[11px] text-ivory shadow-md"
          style={{
            left: `${Math.min(Math.max((hoverIdx / Math.max(data.length - 1, 1)) * 80, 6), 72)}%`,
          }}
        >
          <span className="font-semibold">{data[hoverIdx][xKey]}: </span>
          <span className="tabular-nums">
            ${Number(data[hoverIdx][valueKey]).toLocaleString()}
          </span>
        </div>
      )}
    </div>
  );
}

export function DonutChart({ segments, centerValue, centerLabel = 'Categories' }) {
  const [hovered, setHovered] = useState(null);
  const size = 152;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 54;
  const strokeWidth = 18;
  const circumference = 2 * Math.PI * radius;

  let cumulative = 0;

  return (
    <div className="flex flex-col items-center">
      <div className="relative flex items-center justify-center">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          {segments.map((seg, idx) => {
            const pct = seg.share / 100;
            const dashArray = `${pct * circumference} ${circumference}`;
            const dashOffset = -cumulative * circumference;
            cumulative += pct;
            const isActive = hovered === idx;

            return (
              <circle
                key={seg.name}
                cx={cx}
                cy={cy}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={isActive ? strokeWidth + 3 : strokeWidth}
                strokeDasharray={dashArray}
                strokeDashoffset={dashOffset}
                transform={`rotate(-90 ${cx} ${cy})`}
                className="cursor-pointer transition-all duration-150"
                onMouseEnter={() => setHovered(idx)}
                onMouseLeave={() => setHovered(null)}
              />
            );
          })}
        </svg>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-lg font-bold text-charcoal tabular-nums">
            {hovered !== null ? `${segments[hovered].share}%` : centerValue}
          </span>
          <span className="max-w-[76px] truncate text-[10px] font-medium text-warm-gray">
            {hovered !== null ? segments[hovered].name : centerLabel}
          </span>
        </div>
      </div>

      <div className="mt-4 grid w-full grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
        {segments.map((seg, idx) => (
          <div
            key={seg.name}
            onMouseEnter={() => setHovered(idx)}
            onMouseLeave={() => setHovered(null)}
            className={`flex cursor-pointer items-center justify-between rounded px-1 py-0.5 transition-colors ${
              hovered === idx ? 'bg-cream' : ''
            }`}
          >
            <span className="flex min-w-0 items-center gap-1.5 text-charcoal">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: seg.color }}
              />
              <span className="truncate text-[11px]">{seg.name}</span>
            </span>
            <span className="ml-1 font-semibold text-charcoal tabular-nums text-[11px]">
              {seg.share}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function GroupedBarChart({ data, height = 190 }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const width = 460;
  const pad = { top: 14, right: 12, bottom: 26, left: 46 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxVal = Math.max(...data.flatMap((d) => [d.aws, d.azure]), 1) * 1.15;
  const groupW = plotW / data.length;
  const barW = Math.min(16, groupW * 0.28);

  const ticks = [0, 0.33, 0.66, 1].map((t) => t * maxVal);

  return (
    <div className="relative w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full overflow-visible"
        role="img"
        aria-label="AWS vs Azure grouped bar chart"
      >
        {ticks.map((tick, idx) => {
          const y = pad.top + plotH - (tick / maxVal) * plotH;
          return (
            <g key={idx}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                stroke="#EAE4D7"
                strokeDasharray="3 3"
              />
              <text
                x={pad.left - 8}
                y={y + 3}
                textAnchor="end"
                className="fill-[#77746B] text-[10px]"
              >
                {formatCompact(Math.round(tick))}
              </text>
            </g>
          );
        })}

        {data.map((d, i) => {
          const centerX = pad.left + groupW * i + groupW / 2;
          const awsH = (d.aws / maxVal) * plotH;
          const azH = (d.azure / maxVal) * plotH;

          return (
            <g
              key={d.month}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
              className="cursor-pointer"
            >
              <rect
                x={centerX - barW - 2}
                y={pad.top + plotH - awsH}
                width={barW}
                height={awsH}
                rx="3"
                fill="#4F8278"
                opacity={hoverIdx === null || hoverIdx === i ? 1 : 0.65}
              />
              <rect
                x={centerX + 2}
                y={pad.top + plotH - azH}
                width={barW}
                height={azH}
                rx="3"
                fill="#C79A3B"
                opacity={hoverIdx === null || hoverIdx === i ? 1 : 0.65}
              />
              <text
                x={centerX}
                y={height - 6}
                textAnchor="middle"
                className="fill-[#77746B] text-[10px]"
              >
                {d.month}
              </text>
            </g>
          );
        })}
      </svg>

      {hoverIdx !== null && data[hoverIdx] && (
        <div
          className="pointer-events-none absolute top-1 z-10 rounded-lg border border-beige bg-charcoal px-2.5 py-1.5 text-[11px] text-ivory shadow-md"
          style={{
            left: `${Math.min(Math.max((hoverIdx / Math.max(data.length - 1, 1)) * 75, 5), 68)}%`,
          }}
        >
          <div className="font-semibold text-cream">{data[hoverIdx].month} 2026</div>
          <div className="flex items-center gap-3">
            <span className="text-[#8FC4B9]">AWS: {formatCompact(data[hoverIdx].aws)}</span>
            <span className="text-[#E6BF6A]">Azure: {formatCompact(data[hoverIdx].azure)}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function VerticalBarChart({ items, labelKey = 'name', valueKey = 'amount', height = 160 }) {
  const [hovered, setHovered] = useState(null);
  const maxVal = Math.max(...items.map((i) => i[valueKey]), 1);

  return (
    <div className="flex h-full flex-col justify-end pt-4">
      <div
        className="flex items-end justify-between gap-3"
        style={{ height: `${height}px` }}
      >
        {items.map((item, idx) => {
          const pct = Math.max(10, Math.round((item[valueKey] / maxVal) * 100));
          const isHover = hovered === idx;
          return (
            <div
              key={item[labelKey]}
              onMouseEnter={() => setHovered(idx)}
              onMouseLeave={() => setHovered(null)}
              className="flex flex-1 cursor-pointer flex-col items-center gap-1.5"
            >
              <span className="text-[10px] font-semibold text-charcoal tabular-nums">
                {formatCompact(item[valueKey])}
              </span>
              <div className="flex h-[112px] w-full items-end justify-center">
                <div
                  className="w-full max-w-[38px] rounded-t-md transition-all duration-150"
                  style={{
                    height: `${pct}%`,
                    backgroundColor: item.color || '#4F8278',
                    opacity: hovered === null || isHover ? 1 : 0.7,
                  }}
                />
              </div>
              <span className="w-full truncate text-center text-[10px] font-medium text-warm-gray">
                {item[labelKey].split(' ')[0]}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function SankeyFlowChart() {
  const [activeNode, setActiveNode] = useState(null);

  const providers = [
    { id: 'aws', label: 'AWS', value: '$112.5k', y: 20, h: 95, color: '#4F8278' },
    { id: 'azure', label: 'Azure', value: '$72.4k', y: 128, h: 66, color: '#C79A3B' },
  ];

  const categories = [
    { id: 'compute', label: 'Compute', value: '$81.4k', y: 12, h: 62, color: '#4F8278' },
    { id: 'db', label: 'Databases', value: '$40.7k', y: 84, h: 40, color: '#5E8070' },
    { id: 'storage', label: 'Storage', value: '$29.6k', y: 134, h: 32, color: '#6E8F85' },
    { id: 'netai', label: 'Net & AI', value: '$33.3k', y: 174, h: 30, color: '#C79A3B' },
  ];

  const units = [
    { id: 'core', label: 'Core Platform', value: '$61.4k', y: 12, h: 52, color: '#35635B' },
    { id: 'ent', label: 'Ent. Analytics', value: '$46.8k', y: 74, h: 42, color: '#4F8278' },
    { id: 'saas', label: 'FinOps SaaS', value: '$37.0k', y: 126, h: 34, color: '#6E8F85' },
    { id: 'ai', label: 'AI & Unalloc.', value: '$39.7k', y: 170, h: 34, color: '#B86A4B' },
  ];

  const links = [
    ['aws', 'compute', 20, 48, 12, 42, '#4F8278'],
    ['aws', 'db', 68, 22, 84, 22, '#4F8278'],
    ['aws', 'storage', 90, 14, 134, 16, '#4F8278'],
    ['aws', 'netai', 104, 11, 174, 14, '#4F8278'],
    ['azure', 'compute', 128, 18, 54, 20, '#C79A3B'],
    ['azure', 'db', 146, 18, 106, 18, '#C79A3B'],
    ['azure', 'storage', 164, 15, 150, 16, '#C79A3B'],
    ['azure', 'netai', 179, 15, 188, 16, '#C79A3B'],
    ['compute', 'core', 12, 30, 12, 30, '#4F8278'],
    ['compute', 'saas', 42, 18, 126, 20, '#5E8070'],
    ['compute', 'ai', 60, 14, 170, 14, '#B86A4B'],
    ['db', 'core', 84, 22, 42, 22, '#5E8070'],
    ['db', 'ent', 106, 18, 74, 20, '#5E8070'],
    ['storage', 'ent', 134, 20, 94, 22, '#6E8F85'],
    ['storage', 'saas', 154, 12, 146, 14, '#6E8F85'],
    ['netai', 'ai', 174, 30, 184, 20, '#C79A3B'],
  ];

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox="0 0 640 218" className="h-auto min-w-[540px] w-full">
        {links.map(([from, to, y1, h1, y2, h2, col], idx) => {
          const isLeft = ['aws', 'azure'].includes(from);
          const xStart = isLeft ? 106 : 375;
          const xEnd = isLeft ? 255 : 525;
          const midX = (xStart + xEnd) / 2;
          const isLit = !activeNode || activeNode === from || activeNode === to;
          const d = `M ${xStart} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${xEnd} ${y2} L ${xEnd} ${y2 + h2} C ${midX} ${y2 + h2}, ${midX} ${y1 + h1}, ${xStart} ${y1 + h1} Z`;

          return (
            <path
              key={idx}
              d={d}
              fill={col}
              opacity={isLit ? 0.24 : 0.06}
              className="transition-opacity duration-150"
            />
          );
        })}

        {[...providers.map((n) => ({ ...n, x: 10, w: 96 })),
          ...categories.map((n) => ({ ...n, x: 255, w: 120 })),
          ...units.map((n) => ({ ...n, x: 525, w: 105 }))].map((node) => (
          <g
            key={node.id}
            onMouseEnter={() => setActiveNode(node.id)}
            onMouseLeave={() => setActiveNode(null)}
            className="cursor-pointer"
          >
            <rect
              x={node.x}
              y={node.y}
              width={node.w}
              height={node.h}
              rx="6"
              fill={node.color}
              opacity={activeNode && activeNode !== node.id ? 0.65 : 1}
            />
            <text
              x={node.x + 8}
              y={node.y + Math.min(18, node.h / 2)}
              className="fill-[#FFFDF8] text-[10px] font-semibold"
            >
              {node.label}
            </text>
            {node.h >= 30 && (
              <text
                x={node.x + 8}
                y={node.y + Math.min(31, node.h / 2 + 12)}
                className="fill-[#F7F4EC]/90 text-[9px] tabular-nums"
              >
                {node.value}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}
