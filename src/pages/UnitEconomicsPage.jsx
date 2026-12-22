import React, { useMemo, useState } from 'react';
import {
  BUSINESS_UNITS,
  UNIT_ECONOMICS_TREND,
  formatCurrency,
} from '../data/finopsData';
import { KpiCard } from '../components/common/KpiCard';
import { DeltaBadge, StatusPill } from '../components/common/Badge';
import { MultiLineChart } from '../components/common/Charts';

export function UnitEconomicsPage({ searchQuery }) {
  const [metricMode, setMetricMode] = useState('user');

  const filteredUnits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return BUSINESS_UNITS;
    return BUSINESS_UNITS.filter(
      (bu) =>
        bu.name.toLowerCase().includes(q) ||
        bu.tier.toLowerCase().includes(q) ||
        bu.status.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const series =
    metricMode === 'user'
      ? [
          {
            key: 'costPerUser',
            label: 'Cost / User ($)',
            color: '#4F8278',
            strokeWidth: 2.4,
          },
        ]
      : [
          {
            key: 'costPer1kCalls',
            label: 'Cost / 1K Calls ($)',
            color: '#C79A3B',
            strokeWidth: 2.4,
          },
        ];

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <section className="flex flex-col gap-3 rounded-xl border border-beige bg-ivory px-5 py-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold tracking-tight text-charcoal">
            Infrastructure Cost per Business Unit &amp; User
          </h2>
          <p className="mt-0.5 text-xs text-warm-gray">
            Connecting cloud expenditure against SaaS billing, active users, and API throughput.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-beige bg-cream p-0.5">
            <button
              type="button"
              onClick={() => setMetricMode('user')}
              className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                metricMode === 'user'
                  ? 'bg-teal-accent text-ivory shadow-sm'
                  : 'text-warm-gray hover:text-charcoal'
              }`}
            >
              Per User
            </button>
            <button
              type="button"
              onClick={() => setMetricMode('api')}
              className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                metricMode === 'api'
                  ? 'bg-teal-accent text-ivory shadow-sm'
                  : 'text-warm-gray hover:text-charcoal'
              }`}
            >
              Per 1K Calls
            </button>
          </div>
        </div>
      </section>

      {/* 4 KPI Cards */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Cost per Active User"
          value="$1.42"
          badge={<DeltaBadge value={-4.1} />}
          subtitle="Target: < $1.50 / user"
        />
        <KpiCard
          label="Cost per 1K API Calls"
          value="$0.048"
          badge={<DeltaBadge value={-4.0} />}
          subtitle="Down from $0.059 in Jul"
        />
        <KpiCard
          label="Active Premium Users"
          value="130,225"
          badge={<DeltaBadge value={6.2} invertGood={false} />}
          subtitle="Across 412 enterprise tenants"
        />
        <KpiCard
          label="Tenant Infra Cost"
          value="$34,120"
          badge={<DeltaBadge value={-2.8} />}
          subtitle="Dedicated multi-tenant clusters"
        />
      </section>

      {/* Middle Row: Trend + Business Unit Profitability */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-beige bg-ivory p-5 shadow-card lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-charcoal">
                {metricMode === 'user'
                  ? 'Cost per User Trend (6 Months)'
                  : 'Cost per 1K API Calls Trend (6 Months)'}
              </h3>
              <p className="text-[11px] text-warm-gray">
                Sustained efficiency improvement from Jul to Dec 2026
              </p>
            </div>
          </div>
          <MultiLineChart
            data={UNIT_ECONOMICS_TREND}
            series={series}
            height={200}
            yFormatter={(v) =>
              metricMode === 'user' ? `$${v.toFixed(2)}` : `$${v.toFixed(3)}`
            }
          />
        </div>

        <div className="rounded-xl border border-beige bg-ivory p-5 shadow-card lg:col-span-5">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-charcoal">
              Business Unit Profitability
            </h3>
            <p className="text-[11px] text-warm-gray">
              Gross infra margin &amp; unit cost health by product line
            </p>
          </div>

          <div className="space-y-2.5">
            {filteredUnits.map((bu) => (
              <div
                key={bu.id}
                className="flex items-center justify-between rounded-lg border border-beige bg-cream/55 px-3.5 py-2.5"
              >
                <div className="min-w-0 pr-3">
                  <div className="truncate text-xs font-semibold text-charcoal">
                    {bu.name}
                  </div>
                  <div className="text-[11px] text-warm-gray">
                    Margin: <strong className="text-charcoal">{bu.marginPct}%</strong> ·{' '}
                    {formatCurrency(bu.costPerUnit, bu.costPerUnit < 0.1 ? 3 : 2)} /{' '}
                    {bu.unitLabel}
                  </div>
                </div>
                <StatusPill status={bu.status} />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom Table: Unit Cost Allocation Breakdown */}
      <section className="rounded-xl border border-beige bg-ivory p-5 shadow-card">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-charcoal">
              Unit Cost Allocation Breakdown
            </h3>
            <p className="text-[11px] text-warm-gray">
              Monthly infrastructure spend mapped to active SaaS usage metrics
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead>
              <tr className="border-b border-beige text-[10px] font-semibold uppercase tracking-wider text-warm-gray">
                <th className="pb-2.5 pr-4">Business Unit</th>
                <th className="pb-2.5 px-3">Tier</th>
                <th className="pb-2.5 px-3 text-right">Infra Spend</th>
                <th className="pb-2.5 px-3 text-right">Active Units</th>
                <th className="pb-2.5 px-3 text-right">Cost / Unit</th>
                <th className="pb-2.5 pl-3 text-right">MoM Trend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-beige/70">
              {filteredUnits.map((bu) => (
                <tr key={bu.id} className="transition-colors hover:bg-cream/60">
                  <td className="py-3 pr-4 font-semibold text-charcoal">
                    {bu.name}
                  </td>
                  <td className="px-3 py-3 text-warm-gray">{bu.tier}</td>
                  <td className="px-3 py-3 text-right font-semibold text-charcoal tabular-nums">
                    {formatCurrency(bu.infraSpend)}
                  </td>
                  <td className="px-3 py-3 text-right text-charcoal tabular-nums">
                    {bu.activeUnits.toLocaleString()} {bu.unitLabel}
                  </td>
                  <td className="px-3 py-3 text-right font-semibold text-charcoal tabular-nums">
                    {formatCurrency(bu.costPerUnit, bu.costPerUnit < 0.1 ? 3 : 2)}
                  </td>
                  <td className="py-3 pl-3 text-right">
                    <DeltaBadge value={bu.momDelta} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
