import React, { useMemo, useState } from 'react';
import {
  ALLOCATION_RULES,
  ALLOCATION_TEAMS,
  formatCurrency,
} from '../data/finopsData';
import { KpiCard } from '../components/common/KpiCard';
import { SankeyFlowChart, VerticalBarChart } from '../components/common/Charts';

export function CostAllocationPage({ searchQuery }) {
  const [rules, setRules] = useState(ALLOCATION_RULES);

  const toggleRule = (id) => {
    setRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r))
    );
  };

  const fallbackEnabled = rules.find((r) => r.id === 'rule-4')?.enabled;
  const allocatedSpend = fallbackEnabled ? 184920 : 176410;
  const unallocatedSpend = fallbackEnabled ? 0 : 8510;
  const activeRuleCount = 9 + rules.filter((r) => r.enabled).length;

  const filteredTeams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = fallbackEnabled
      ? ALLOCATION_TEAMS.map((t) =>
          t.team === 'Unallocated' ? { ...t, amount: 0, share: 0 } : t
        )
      : ALLOCATION_TEAMS;
    if (!q) return list;
    return list.filter((t) => t.team.toLowerCase().includes(q));
  }, [fallbackEnabled, searchQuery]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <section className="flex flex-col gap-2 rounded-xl border border-beige bg-ivory px-5 py-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold tracking-tight text-charcoal">
            Cost Allocation &amp; Tags
          </h2>
          <p className="mt-0.5 text-xs text-warm-gray">
            Showback, chargeback, and tag-compliance attribution across engineering teams and business units.
          </p>
        </div>
        <span className="self-start rounded-full border border-teal-accent/30 bg-teal-accent-soft px-3 py-1 text-xs font-semibold text-teal-accent sm:self-auto">
          {((allocatedSpend / 184920) * 100).toFixed(1)}% Tagged Coverage
        </span>
      </section>

      {/* 3 Big KPI Cards */}
      <section className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
        <KpiCard
          label="Allocated Cloud Spend"
          value={formatCurrency(allocatedSpend)}
          subtitle={`${((allocatedSpend / 184920) * 100).toFixed(1)}% attributed to owners`}
        />
        <KpiCard
          label="Unallocated Spend"
          value={formatCurrency(unallocatedSpend)}
          subtitle={
            unallocatedSpend === 0
              ? '100% allocated via fallback rule'
              : '4.6% missing costCenter tag'
          }
        />
        <KpiCard
          label="Active Allocation Rules"
          value={String(activeRuleCount)}
          subtitle="Tagging, K8s & shared split policies"
        />
      </section>

      {/* Sankey Flow Card */}
      <section className="rounded-xl border border-beige bg-ivory p-5 shadow-card">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-charcoal">
              Cloud Spend Flow Sankey
            </h3>
            <p className="text-[11px] text-warm-gray">
              Hover nodes to trace spend from Cloud Providers → FOCUS Categories → Business Units
            </p>
          </div>
          <div className="flex items-center gap-4 text-[10px] font-semibold uppercase tracking-wider text-warm-gray">
            <span>Providers</span>
            <span>→</span>
            <span>Categories</span>
            <span>→</span>
            <span>Teams</span>
          </div>
        </div>
        <SankeyFlowChart />
      </section>

      {/* Bottom Row: Team Bar Chart + Allocation Rules */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-beige bg-ivory p-5 shadow-card lg:col-span-6">
          <h3 className="text-sm font-bold text-charcoal">
            Cost Allocation by Team
          </h3>
          <p className="text-[11px] text-warm-gray">
            Monthly showback distribution across engineering cost centers
          </p>
          <VerticalBarChart
            items={filteredTeams}
            labelKey="team"
            valueKey="amount"
            height={165}
          />
        </div>

        <div className="rounded-xl border border-beige bg-ivory p-5 shadow-card lg:col-span-6">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-charcoal">
              Allocation Rules Preview
            </h3>
            <p className="text-[11px] text-warm-gray">
              Toggle rules to preview chargeback coverage changes
            </p>
          </div>

          <div className="space-y-2.5">
            {rules.map((rule) => (
              <div
                key={rule.id}
                className="flex items-center justify-between rounded-lg border border-beige bg-cream/60 px-3.5 py-2.5"
              >
                <div className="min-w-0 pr-3">
                  <div className="truncate text-xs font-semibold text-charcoal">
                    {rule.name}
                  </div>
                  <div className="text-[11px] text-warm-gray">
                    {rule.method} · Coverage: {rule.coverage}
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={rule.enabled}
                  onClick={() => toggleRule(rule.id)}
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                    rule.enabled ? 'bg-teal-accent' : 'bg-beige-strong'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-ivory shadow transition-transform ${
                      rule.enabled ? 'translate-x-4' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
