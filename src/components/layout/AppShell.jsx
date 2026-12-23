import React, { useState, useMemo } from 'react';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { ALL_NAV_ITEMS } from '../../config/navigation';

export function AppShell({
  activeSection,
  onSelectSection,
  dateRange,
  onDateRangeChange,
  anomalies,
  userProfile,
  children,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const currentNav = useMemo(
    () =>
      ALL_NAV_ITEMS.find((item) => item.id === activeSection) ||
      ALL_NAV_ITEMS[0],
    [activeSection]
  );

  const openAnomalyCount = useMemo(
    () => anomalies.filter((a) => a.status !== 'Resolved').length,
    [anomalies]
  );

  return (
    <div className="min-h-screen bg-cream text-charcoal">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={onSelectSection}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        openAnomalyCount={openAnomalyCount}
        userProfile={userProfile}
      />

      {/* Main layout column offset by fixed desktop sidebar width */}
      <div className="flex min-h-screen flex-col lg:pl-60">
        <Topbar
          currentNav={currentNav}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          dateRange={dateRange}
          onDateRangeChange={onDateRangeChange}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onSelectSection={onSelectSection}
          anomalies={anomalies}
          userProfile={userProfile}
        />

        <main className="flex-1">
          <div className="mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6 lg:px-7">
            {typeof children === 'function'
              ? children({ currentNav, searchQuery, setSearchQuery })
              : children}
          </div>
        </main>
      </div>
    </div>
  );
}
