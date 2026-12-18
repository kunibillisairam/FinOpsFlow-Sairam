import React from 'react';

export function SidebarItem({ item, isActive, onSelect, badgeCount = 0 }) {
  const Icon = item.icon;

  return (
    <button
      type="button"
      onClick={() => onSelect(item.id)}
      aria-current={isActive ? 'page' : undefined}
      className={`group relative flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13.5px] font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-accent ${
        isActive
          ? 'bg-teal-accent text-ivory shadow-sm'
          : 'text-sidebar-text/80 hover:bg-sidebar-hover hover:text-ivory'
      }`}
    >
      <Icon
        className={`h-[17px] w-[17px] shrink-0 transition-colors duration-150 ${
          isActive
            ? 'text-ivory'
            : 'text-sidebar-muted group-hover:text-ivory'
        }`}
        strokeWidth={isActive ? 2.1 : 1.8}
      />

      <span className="truncate">{item.label}</span>

      {badgeCount > 0 && (
        <span
          className={`ml-auto inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1.5 text-[10px] font-bold tabular-nums ${
            isActive
              ? 'bg-ivory text-teal-accent'
              : 'bg-[#C94A4A] text-ivory'
          }`}
        >
          {badgeCount}
        </span>
      )}
    </button>
  );
}
