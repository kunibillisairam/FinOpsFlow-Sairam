import React from 'react';

export function BrandLogo({ compact = false }) {
  return (
    <div className="flex items-center gap-3 select-none">
      <div
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-teal-accent/40 bg-teal-accent/15 text-teal-accent shadow-sm"
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 7h12" />
          <path d="M4 12h16" />
          <path d="M4 17h9" />
          <circle cx="18.5" cy="7" r="1.5" fill="currentColor" stroke="none" />
          <circle cx="16.5" cy="17" r="1.5" fill="currentColor" stroke="none" />
        </svg>
      </div>

      {!compact && (
        <div className="flex flex-col leading-tight">
          <span className="text-[15px] font-semibold tracking-tight text-ivory">
            FinOpsFlow
          </span>
          <span className="text-[11px] font-medium tracking-wide text-sidebar-muted">
            Cost Intelligence
          </span>
        </div>
      )}
    </div>
  );
}
