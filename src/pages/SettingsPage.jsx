import React, { useState } from 'react';
import { Check, RefreshCw } from 'lucide-react';
import { StatusPill } from '../components/common/Badge';

export function SettingsPage({ userProfile, onUpdateUserProfile }) {
  const [form, setForm] = useState({
    name: userProfile?.name || 'Elena Vance',
    role: userProfile?.role || 'FinOps Lead',
    org: userProfile?.org || 'Acme Cloud',
    email: userProfile?.email || 'elena.vance@acmecloud.io',
    currency: 'USD ($)',
    dateWindow: 'Last 30 Days',
    defaultCloud: 'All Providers (AWS + Azure)',
    fiscalStart: '1st of Month',
  });

  const [notifications, setNotifications] = useState({
    anomalyAlerts: true,
    weeklyDigest: true,
    unallocatedWarn: true,
    budgetCap: false,
  });

  const [saved, setSaved] = useState(false);
  const [syncing, setSyncing] = useState(null);

  const handleSave = (e) => {
    e.preventDefault();
    onUpdateUserProfile({
      name: form.name,
      role: form.role,
      org: form.org,
      email: form.email,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2200);
  };

  const triggerSync = (provider) => {
    setSyncing(provider);
    setTimeout(() => setSyncing(null), 1200);
  };

  return (
    <form onSubmit={handleSave} className="space-y-4">
      {/* Header Banner */}
      <section className="flex flex-col gap-3 rounded-xl border border-beige bg-ivory px-5 py-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold tracking-tight text-charcoal">
            Workspace &amp; Billing Preferences
          </h2>
          <p className="mt-0.5 text-xs text-warm-gray">
            Configure your FinOpsFlow profile, reporting defaults, and cloud ingestion connectors.
          </p>
        </div>

        <button
          type="submit"
          className="inline-flex h-9 items-center gap-1.5 self-start rounded-lg bg-teal-accent px-4 text-xs font-semibold text-ivory shadow-sm transition-colors hover:bg-teal-accent-hover sm:self-auto"
        >
          {saved ? (
            <>
              <Check className="h-3.5 w-3.5" />
              <span>Preferences Saved</span>
            </>
          ) : (
            <span>Save Preferences</span>
          )}
        </button>
      </section>

      {/* Profile Settings */}
      <section className="rounded-xl border border-beige bg-ivory p-5 shadow-card">
        <h3 className="text-sm font-bold text-charcoal">Profile Settings</h3>
        <p className="mb-4 text-[11px] text-warm-gray">
          Operator identity displayed in workspace headers and exported reports
        </p>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold text-warm-gray">
              Full Name
            </span>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="h-9 w-full rounded-lg border border-beige bg-cream px-3 text-xs font-medium text-charcoal focus:border-teal-accent focus:bg-ivory focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold text-warm-gray">
              Role Title
            </span>
            <input
              type="text"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              className="h-9 w-full rounded-lg border border-beige bg-cream px-3 text-xs font-medium text-charcoal focus:border-teal-accent focus:bg-ivory focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold text-warm-gray">
              Organization
            </span>
            <input
              type="text"
              value={form.org}
              onChange={(e) => setForm({ ...form, org: e.target.value })}
              className="h-9 w-full rounded-lg border border-beige bg-cream px-3 text-xs font-medium text-charcoal focus:border-teal-accent focus:bg-ivory focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold text-warm-gray">
              Email Address
            </span>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="h-9 w-full rounded-lg border border-beige bg-cream px-3 text-xs font-medium text-charcoal focus:border-teal-accent focus:bg-ivory focus:outline-none"
            />
          </label>
        </div>
      </section>

      {/* Dashboard & Billing Defaults */}
      <section className="rounded-xl border border-beige bg-ivory p-5 shadow-card">
        <h3 className="text-sm font-bold text-charcoal">
          Dashboard &amp; Billing Defaults
        </h3>
        <p className="mb-4 text-[11px] text-warm-gray">
          Default currency formatting, time horizon, and cost basis
        </p>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold text-warm-gray">
              Reporting Currency
            </span>
            <select
              value={form.currency}
              onChange={(e) => setForm({ ...form, currency: e.target.value })}
              className="h-9 w-full rounded-lg border border-beige bg-cream px-3 text-xs font-medium text-charcoal focus:border-teal-accent focus:bg-ivory focus:outline-none"
            >
              <option>USD ($)</option>
              <option>EUR (€)</option>
              <option>GBP (£)</option>
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold text-warm-gray">
              Default Date Window
            </span>
            <select
              value={form.dateWindow}
              onChange={(e) => setForm({ ...form, dateWindow: e.target.value })}
              className="h-9 w-full rounded-lg border border-beige bg-cream px-3 text-xs font-medium text-charcoal focus:border-teal-accent focus:bg-ivory focus:outline-none"
            >
              <option>Last 30 Days</option>
              <option>Last 14 Days</option>
              <option>Quarter to Date</option>
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold text-warm-gray">
              Default Cloud Scope
            </span>
            <select
              value={form.defaultCloud}
              onChange={(e) =>
                setForm({ ...form, defaultCloud: e.target.value })
              }
              className="h-9 w-full rounded-lg border border-beige bg-cream px-3 text-xs font-medium text-charcoal focus:border-teal-accent focus:bg-ivory focus:outline-none"
            >
              <option>All Providers (AWS + Azure)</option>
              <option>AWS Only</option>
              <option>Azure Only</option>
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold text-warm-gray">
              Fiscal Month Start
            </span>
            <select
              value={form.fiscalStart}
              onChange={(e) => setForm({ ...form, fiscalStart: e.target.value })}
              className="h-9 w-full rounded-lg border border-beige bg-cream px-3 text-xs font-medium text-charcoal focus:border-teal-accent focus:bg-ivory focus:outline-none"
            >
              <option>1st of Month</option>
              <option>15th of Month</option>
            </select>
          </label>
        </div>
      </section>

      {/* Notification Settings + Cloud Connections */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-beige bg-ivory p-5 shadow-card lg:col-span-6">
          <h3 className="text-sm font-bold text-charcoal">
            Notification Settings
          </h3>
          <p className="mb-4 text-[11px] text-warm-gray">
            Alert routing and governance threshold notifications
          </p>

          <div className="space-y-3">
            {[
              [
                'anomalyAlerts',
                'Real-time Spend Anomaly Alerts',
                'Notify when daily spend drifts >15% above baseline',
              ],
              [
                'weeklyDigest',
                'Weekly Executive Cost Digest',
                'Automated Monday morning summary to leadership',
              ],
              [
                'unallocatedWarn',
                'Unallocated Spend Threshold Warning',
                'Trigger warning when untagged spend exceeds 5%',
              ],
              [
                'budgetCap',
                'Monthly Budget Cap Threshold',
                'Alert at 90% and 100% of allocated cloud budget',
              ],
            ].map(([key, title, desc]) => (
              <div
                key={key}
                className="flex items-center justify-between rounded-lg border border-beige bg-cream/55 px-3.5 py-2.5"
              >
                <div className="pr-3">
                  <div className="text-xs font-semibold text-charcoal">
                    {title}
                  </div>
                  <div className="text-[11px] text-warm-gray">{desc}</div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={notifications[key]}
                  onClick={() =>
                    setNotifications((prev) => ({
                      ...prev,
                      [key]: !prev[key],
                    }))
                  }
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                    notifications[key] ? 'bg-teal-accent' : 'bg-beige-strong'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-ivory shadow transition-transform ${
                      notifications[key] ? 'translate-x-4' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-beige bg-ivory p-5 shadow-card lg:col-span-6">
          <h3 className="text-sm font-bold text-charcoal">
            Cloud Provider Connections
          </h3>
          <p className="mb-4 text-[11px] text-warm-gray">
            FOCUS 1.0 ingestion pipelines from linked billing exports
          </p>

          <div className="space-y-3">
            {[
              {
                id: 'aws',
                title: 'AWS Cost & Usage Report (CUR 2.0)',
                detail: '9 linked accounts · S3 bucket: finops-cur-prod-us-east-1',
                synced: '12 mins ago',
              },
              {
                id: 'azure',
                title: 'Microsoft Azure Cost Management Export',
                detail: '5 subscriptions · Storage: azfinopsexportsprod',
                synced: '18 mins ago',
              },
            ].map((conn) => (
              <div
                key={conn.id}
                className="rounded-lg border border-beige bg-cream/55 p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-charcoal">
                      {conn.title}
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] text-warm-gray">
                      {conn.detail}
                    </div>
                  </div>
                  <StatusPill status="Connected" />
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-beige/70 pt-2.5 text-[11px]">
                  <span className="text-warm-gray">
                    Last synced: {syncing === conn.id ? 'Syncing...' : conn.synced}
                  </span>
                  <button
                    type="button"
                    onClick={() => triggerSync(conn.id)}
                    className="inline-flex items-center gap-1 font-semibold text-teal-accent hover:text-teal-accent-hover"
                  >
                    <RefreshCw
                      className={`h-3 w-3 ${syncing === conn.id ? 'animate-spin' : ''}`}
                    />
                    <span>Sync Now</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </form>
  );
}
