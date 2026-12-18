import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';
import { SidebarItem } from './SidebarItem';
import { PRIMARY_NAV_ITEMS } from '../../config/navigation';

function SidebarContent({
  activeSection,
  onSelectSection,
  onCloseMobile,
  openAnomalyCount,
  userProfile,
}) {
  const handleSelect = (id) => {
    onSelectSection(id);
    if (onCloseMobile) {
      onCloseMobile();
    }
  };

  const initials = (userProfile?.name || 'Elena Vance')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-text">
      {/* Brand header */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-sidebar-border px-5">
        <BrandLogo />
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-sidebar-muted transition-colors hover:bg-sidebar-hover hover:text-ivory lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Primary navigation */}
      <nav
        aria-label="Primary Navigation"
        className="flex-1 overflow-y-auto px-3 py-5"
      >
        <div className="space-y-1">
          {PRIMARY_NAV_ITEMS.map((item) => (
            <SidebarItem
              key={item.id}
              item={item}
              isActive={activeSection === item.id}
              onSelect={handleSelect}
              badgeCount={item.showAnomalyBadge ? openAnomalyCount : 0}
            />
          ))}
        </div>
      </nav>

      {/* Bottom user profile card matching screenshot */}
      <div className="shrink-0 border-t border-sidebar-border px-3 py-3.5">
        <button
          type="button"
          onClick={() => handleSelect('settings')}
          className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-sidebar-hover"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-accent text-xs font-semibold text-ivory">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-ivory">
              {userProfile?.name || 'Elena Vance'}
            </p>
            <p className="truncate text-[11px] text-sidebar-muted">
              {userProfile?.role || 'FinOps Lead'} · {userProfile?.org || 'Acme Cloud'}
            </p>
          </div>
        </button>
      </div>
    </div>
  );
}

export function Sidebar({
  activeSection,
  onSelectSection,
  mobileOpen,
  onCloseMobile,
  openAnomalyCount,
  userProfile,
}) {
  useEffect(() => {
    if (!mobileOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onCloseMobile();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-60 lg:flex-col lg:border-r lg:border-sidebar-border">
        <SidebarContent
          activeSection={activeSection}
          onSelectSection={onSelectSection}
          openAnomalyCount={openAnomalyCount}
          userProfile={userProfile}
        />
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation Drawer"
        >
          <div
            className="fixed inset-0 bg-charcoal-deep/50 backdrop-blur-[1px] transition-opacity"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 max-w-[82vw] flex-col border-r border-sidebar-border shadow-xl">
            <SidebarContent
              activeSection={activeSection}
              onSelectSection={onSelectSection}
              onCloseMobile={onCloseMobile}
              openAnomalyCount={openAnomalyCount}
              userProfile={userProfile}
            />
          </aside>
        </div>
      )}
    </>
  );
}
