import React from 'react';

export function KpiCard({
  label,
  value,
  subtitle,
  badge,
  icon: Icon,
  highlight = false,
}) {
  return (
    <div
      className={`flex flex-col justify-between rounded-xl border p-4 shadow-card transition-colors ${
        highlight
          ? 'border-teal-accent/35 bg-ivory'
          : 'border-beige bg-ivory hover:border-beige-strong'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium leading-snug text-warm-gray">
          {label}
        </span>
        {badge ? (
          badge
        ) : Icon ? (
          <Icon className="h-4 w-4 shrink-0 text-teal-accent" strokeWidth={1.9} />
        ) : null}
      </div>

      <div className="mt-3">
        <div className="text-2xl font-bold tracking-tight text-charcoal tabular-nums">
          {value}
        </div>
        {subtitle && (
          <p className="mt-1 text-[11px] font-medium text-warm-gray">
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}
