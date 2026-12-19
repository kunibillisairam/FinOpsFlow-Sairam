import React from 'react';

export function ProviderBadge({ provider }) {
  const isAws = provider === 'AWS';
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-tight ${
        isAws
          ? 'border-[#C4DCD6] bg-[#E8F2F0] text-[#35635B]'
          : 'border-[#E6D3AE] bg-[#F8EFE0] text-[#9A6E1C]'
      }`}
    >
      {provider}
    </span>
  );
}

export function DeltaBadge({ value, suffix = '%', invertGood = true }) {
  const isNegative = value < 0;
  const isGood = invertGood ? isNegative : !isNegative;
  const sign = value > 0 ? '+' : '';
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
        isGood
          ? 'bg-[#E6F1EE] text-[#386B61]'
          : 'bg-[#F9EAE6] text-[#B44C38]'
      }`}
    >
      {sign}
      {value.toFixed(1)}
      {suffix}
    </span>
  );
}

export function SeverityBadge({ severity }) {
  const styles = {
    Critical: 'border-[#E7BEB6] bg-[#FCECE9] text-[#AE3E2A]',
    High: 'border-[#E9D1AF] bg-[#FAF0E1] text-[#9A6117]',
    Medium: 'border-[#DDE4DC] bg-[#EFF4EE] text-[#4C6B53]',
    Low: 'border-beige bg-cream text-warm-gray',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
        styles[severity] || styles.Low
      }`}
    >
      {severity}
    </span>
  );
}

export function StatusPill({ status }) {
  const styles = {
    Healthy: 'bg-[#E6F1EE] text-[#386B61]',
    Ready: 'bg-[#E6F1EE] text-[#386B61]',
    Resolved: 'bg-[#E6F1EE] text-[#386B61]',
    Connected: 'bg-[#E6F1EE] text-[#386B61]',
    Watch: 'bg-[#FAF0E1] text-[#9A6117]',
    Investigating: 'bg-[#FAF0E1] text-[#9A6117]',
    Open: 'bg-[#FCECE9] text-[#AE3E2A]',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
        styles[status] || 'bg-cream text-warm-gray'
      }`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {status}
    </span>
  );
}
