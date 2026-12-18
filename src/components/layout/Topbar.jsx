import React, { useState, useRef, useEffect } from 'react';
import {
  Menu,
  Search,
  Bell,
  Calendar,
  ChevronDown,
  X,
  Settings,
  AlertTriangle,
} from 'lucide-react';
import { DATE_RANGES } from '../../data/finopsData';

export function Topbar({
  currentNav,
  searchQuery,
  onSearchChange,
  dateRange,
  onDateRangeChange,
  onOpenMobileMenu,
  onSelectSection,
  anomalies = [],
  userProfile,
}) {
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [dateMenuOpen, setDateMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const notifRef = useRef(null);
  const profileRef = useRef(null);
  const dateRef = useRef(null);
  const mobileSearchInputRef = useRef(null);

  useEffect(() => {
    if (mobileSearchOpen && mobileSearchInputRef.current) {
      mobileSearchInputRef.current.focus();
    }
  }, [mobileSearchOpen]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setNotificationsOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setProfileOpen(false);
      }
      if (dateRef.current && !dateRef.current.contains(event.target)) {
        setDateMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const breadcrumbs = currentNav?.breadcrumb || ['FinOpsFlow', 'Overview'];
  const activeDateObj =
    DATE_RANGES.find((d) => d.id === dateRange) || DATE_RANGES[0];

  const openAnomalies = anomalies.filter((a) => a.status !== 'Resolved');

  const fullName = userProfile?.name || 'Elena Vance';
  const nameParts = fullName.split(' ');
  const shortName =
    nameParts.length > 1
      ? `${nameParts[0]} ${nameParts[1][0]}.`
      : nameParts[0];
  const initials = nameParts
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="sticky top-0 z-20 border-b border-beige bg-ivory/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-7">
        {/* Left: Mobile drawer trigger + Breadcrumb & Page title */}
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-beige bg-cream text-charcoal transition-colors hover:bg-cream-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-accent lg:hidden"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="min-w-0">
            <nav
              aria-label="Breadcrumb"
              className="hidden items-center gap-1.5 text-[11px] text-warm-gray sm:flex"
            >
              {breadcrumbs.map((crumb, index) => {
                const isLast = index === breadcrumbs.length - 1;
                const isRoot = index === 0;

                return (
                  <React.Fragment key={`${crumb}-${index}`}>
                    {index > 0 && <span className="text-warm-gray/60">/</span>}
                    {isRoot ? (
                      <button
                        type="button"
                        onClick={() => onSelectSection('overview')}
                        className="truncate font-medium transition-colors hover:text-charcoal"
                      >
                        {crumb}
                      </button>
                    ) : (
                      <span
                        className={`truncate ${
                          isLast
                            ? 'font-medium text-charcoal'
                            : 'text-warm-gray'
                        }`}
                      >
                        {crumb}
                      </span>
                    )}
                  </React.Fragment>
                );
              })}
            </nav>

            <h1 className="truncate text-base font-bold tracking-tight text-charcoal sm:text-[18px]">
              {currentNav?.pageTitle || currentNav?.label || 'Executive Overview'}
            </h1>
          </div>
        </div>

        {/* Right: Search + Date Selector + Notifications + User Profile */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Search Input */}
          <div className="relative hidden md:block md:w-52 lg:w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-warm-gray"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={
                currentNav?.searchPlaceholder || 'Search services, accounts...'
              }
              aria-label="Search workspace"
              className="h-8 w-full rounded-lg border border-beige bg-cream pl-8 pr-7 text-xs text-charcoal placeholder:text-warm-gray/80 transition-colors focus:border-teal-accent focus:bg-ivory focus:outline-none focus:ring-2 focus:ring-teal-accent/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-warm-gray hover:text-charcoal"
                aria-label="Clear search"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          {/* Date Range Picker Pill */}
          <div className="relative hidden sm:block" ref={dateRef}>
            <button
              type="button"
              onClick={() => {
                setDateMenuOpen((prev) => !prev);
                setNotificationsOpen(false);
                setProfileOpen(false);
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-beige bg-cream px-2.5 text-xs font-medium text-charcoal transition-colors hover:border-beige-strong hover:bg-cream-subtle"
            >
              <Calendar className="h-3.5 w-3.5 text-warm-gray" />
              <span>{activeDateObj.label}</span>
              <ChevronDown className="h-3 w-3 text-warm-gray" />
            </button>

            {dateMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-56 rounded-xl border border-beige bg-ivory p-1.5 shadow-card">
                {DATE_RANGES.map((range) => (
                  <button
                    key={range.id}
                    type="button"
                    onClick={() => {
                      onDateRangeChange(range.id);
                      setDateMenuOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors ${
                      dateRange === range.id
                        ? 'bg-teal-accent-soft text-teal-accent'
                        : 'text-charcoal hover:bg-cream'
                    }`}
                  >
                    <span>{range.label}</span>
                    <span className="text-[10px] text-warm-gray">
                      {range.days}d
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Compact search trigger for small screens */}
          <button
            type="button"
            onClick={() => setMobileSearchOpen((prev) => !prev)}
            aria-expanded={mobileSearchOpen}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-beige bg-cream text-warm-gray transition-colors hover:bg-cream-subtle hover:text-charcoal md:hidden"
            aria-label="Toggle search"
          >
            {mobileSearchOpen ? (
              <X className="h-4 w-4" />
            ) : (
              <Search className="h-4 w-4" />
            )}
          </button>

          {/* Notifications */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => {
                setNotificationsOpen((prev) => !prev);
                setProfileOpen(false);
                setDateMenuOpen(false);
              }}
              aria-expanded={notificationsOpen}
              aria-label="Notifications"
              className="relative inline-flex h-8 w-8 items-center justify-center rounded-lg border border-beige bg-cream text-charcoal transition-colors hover:bg-cream-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-accent"
            >
              <Bell className="h-4 w-4" />
              {openAnomalies.length > 0 && (
                <span
                  className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#C94A4A] ring-2 ring-cream"
                  aria-hidden="true"
                />
              )}
            </button>

            {notificationsOpen && (
              <div className="absolute right-0 mt-2 w-80 rounded-xl border border-beige bg-ivory p-3.5 shadow-card">
                <div className="flex items-center justify-between border-b border-beige pb-2">
                  <span className="text-xs font-semibold text-charcoal">
                    Spend Anomaly Alerts
                  </span>
                  <span className="rounded-full bg-[#FCECE9] px-2 py-0.5 text-[10px] font-semibold text-[#AE3E2A]">
                    {openAnomalies.length} Active
                  </span>
                </div>
                <div className="mt-2 space-y-2">
                  {openAnomalies.slice(0, 3).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectSection('anomaly-detection');
                        setNotificationsOpen(false);
                      }}
                      className="flex w-full items-start gap-2.5 rounded-lg p-2 text-left transition-colors hover:bg-cream"
                    >
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B44C38]" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-charcoal">
                          {item.resource}
                        </p>
                        <p className="text-[11px] text-warm-gray">
                          {item.provider} · +${item.excessSpend.toLocaleString()} excess
                        </p>
                      </div>
                    </button>
                  ))}
                  {openAnomalies.length === 0 && (
                    <p className="py-2 text-xs text-warm-gray">
                      All detected spend anomalies have been resolved.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* User Profile Pill */}
          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => {
                setProfileOpen((prev) => !prev);
                setNotificationsOpen(false);
                setDateMenuOpen(false);
              }}
              aria-expanded={profileOpen}
              className="flex h-8 items-center gap-2 rounded-full border border-beige bg-cream pl-1 pr-2.5 transition-colors hover:border-beige-strong hover:bg-cream-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-accent"
            >
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-accent text-[10px] font-bold text-ivory">
                {initials}
              </div>
              <span className="hidden text-xs font-semibold text-charcoal sm:inline">
                {shortName}
              </span>
            </button>

            {profileOpen && (
              <div className="absolute right-0 mt-2 w-56 rounded-xl border border-beige bg-ivory p-1.5 shadow-card">
                <div className="border-b border-beige px-3 py-2">
                  <p className="text-xs font-semibold text-charcoal">
                    {fullName}
                  </p>
                  <p className="text-[11px] text-warm-gray">
                    {userProfile?.email || 'elena.vance@acmecloud.io'}
                  </p>
                </div>
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectSection('settings');
                      setProfileOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-charcoal transition-colors hover:bg-cream"
                  >
                    <Settings className="h-3.5 w-3.5 text-warm-gray" />
                    Workspace Settings
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Expandable mobile search bar */}
      {mobileSearchOpen && (
        <div className="border-t border-beige bg-ivory px-4 py-2.5 md:hidden">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-warm-gray"
              aria-hidden="true"
            />
            <input
              ref={mobileSearchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search accounts, services, tags..."
              aria-label="Search workspace"
              className="h-9 w-full rounded-lg border border-beige bg-cream pl-9 pr-8 text-sm text-charcoal placeholder:text-warm-gray/80 focus:border-teal-accent focus:bg-ivory focus:outline-none focus:ring-2 focus:ring-teal-accent/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-warm-gray hover:text-charcoal"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
