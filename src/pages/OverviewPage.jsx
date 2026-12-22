import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Download,
  TrendingDown,
  Coins,
  AlertTriangle,
  Check,
} from 'lucide-react';
import {
  CATEGORY_BREAKDOWN,
  DATE_RANGES,
  MONTHLY_SPEND_TREND,
  RECENT_COST_ACTIVITY,
  formatCurrency,
} from '../data/finopsData';
import { KpiCard } from '../components/common/KpiCard';
import { DeltaBadge, ProviderBadge } from '../components/common/Badge';
import {
  DonutChart,
  GroupedBarChart,
  MultiLineChart,
} from '../components/common/Charts';

export function OverviewPage({
  searchQuery,
  dateRange,
  anomalies,
  onSelectSection,
}) {
  const [cloudFilter, setCloudFilter] = useState('All');
  const [exported, setExported] = useState(false);

  const rangeObj =
    DATE_RANGES.find((r) => r.id === dateRange) || DATE_RANGES[0];
  const scale = rangeObj.multiplier;

  const awsTotal = Math.round(112480 * scale);
  const azureTotal = Math.round(72440 * scale);
  const totalSpend =
    cloudFilter === 'AWS'
      ? awsTotal
      : cloudFilter === 'Azure'
      ? azureTotal
      : awsTotal + azureTotal;

  const budgetTotal = Math.round(
    (cloudFilter === 'AWS' ? 118000 : cloudFilter === 'Azure' ? 77000 : 195000) *
      scale
  );
  const budgetPct = ((totalSpend / budgetTotal) * 100).toFixed(1);

  const visibleSeries = useMemo(() => {
    if (cloudFilter === 'AWS') {
      return [{ key: 'aws', label: 'AWS', color: '#4F8278', strokeWidth: 2.4 }];
    }
    if (cloudFilter === 'Azure') {
      return [
        { key: 'azure', label: 'Azure', color: '#C79A3B', strokeWidth: 2.4 },
      ];
    }
    return [
      { key: 'total', label: 'Total Spend', color: '#24231F', strokeWidth: 2.2 },
      { key: 'aws', label: 'AWS', color: '#4F8278', strokeWidth: 2 },
      {
        key: 'azure',
        label: 'Azure',
        color: '#C79A3B',
        strokeWidth: 2,
        dashed: true,
      },
    ];
  }, [cloudFilter]);

  const filteredActivity = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return RECENT_COST_ACTIVITY.filter((row) => {
      if (cloudFilter !== 'All' && row.provider !== cloudFilter) return false;
      if (!q) return true;
      return (
        row.service.toLowerCase().includes(q) ||
        row.account.toLowerCase().includes(q) ||
        row.category.toLowerCase().includes(q) ||
        row.provider.toLowerCase().includes(q)
      );
    });
  }, [cloudFilter, searchQuery]);

  const activeAnomalies = anomalies.filter((a) => a.status !== 'Resolved');

  const handleExportDigest = () => {
    const digest = {
      generatedAt: new Date().toISOString(),
      period: rangeObj.label,
      cloudScope: cloudFilter,
      totalSpend,
      awsSpend: awsTotal,
      azureSpend: azureTotal,
      activeAnomalies: activeAnomalies.length,
    };
    const blob = new Blob([JSON.stringify(digest, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `finopsflow-digest-${dateRange}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setExported(true);
    setTimeout(() => setExported(false), 2200);
  };

  return (
    <div className="space-y-4">
      {/* Posture Header Card */}
      <section className="flex flex-col gap-3 rounded-xl border border-beige bg-ivory px-5 py-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold tracking-tight text-charcoal">
            Multi-Cloud Financial Posture
          </h2>
          <p className="mt-0.5 text-xs text-warm-gray">
            Consolidated AWS &amp; Microsoft Azure spend for {rangeObj.label} across 14 active accounts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-lg border border-beige bg-cream p-0.5">
            {['All', 'AWS', 'Azure'].map((opt) => {
              const label = opt === 'All' ? 'All Clouds' : opt;
              const active = cloudFilter === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setCloudFilter(opt)}
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-sidebar text-ivory shadow-sm'
                      : 'text-warm-gray hover:text-charcoal'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleExportDigest}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-sidebar px-3.5 text-xs font-semibold text-ivory shadow-sm transition-colors hover:bg-charcoal-deep"
          >
            {exported ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#8FC4B9]" />
                <span>Exported</span>
              </>
            ) : (
              <>
                <Download className="h-3.5 w-3.5" />
                <span>Export Digest</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* 5 KPI Cards Row */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard
          label="Total Cloud Spend"
          value={formatCurrency(totalSpend)}
          subtitle={`Budget: ${formatCurrency(budgetTotal)} (${budgetPct}%)`}
        />
        <KpiCard
          label="AWS Spend"
          value={formatCurrency(awsTotal)}
          badge={<DeltaBadge value={0.8} />}
          subtitle={`${Math.round((awsTotal / (awsTotal + azureTotal)) * 100)}% of total spend`}
        />
        <KpiCard
          label="Azure Spend"
          value={formatCurrency(azureTotal)}
          badge={<DeltaBadge value={-11.2} />}
          subtitle={`${Math.round((azureTotal / (awsTotal + azureTotal)) * 100)}% of total spend`}
        />
        <KpiCard
          label="Cost / Premium User"
          value="$1.42"
          badge={<DeltaBadge value={-4.1} />}
          subtitle="130,225 premium users"
        />
        <KpiCard
          label="MoM Change"
          value="-4.2%"
          icon={TrendingDown}
          subtitle="-$8,110 saved MoM"
        />
      </section>

      {/* Middle Row: Monthly Trend + Service Category Breakdown */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-beige bg-ivory p-5 shadow-card lg:col-span-8">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-charcoal">
                Monthly Cloud Spending Trend
              </h3>
              <p className="text-[11px] text-warm-gray">
                6-month trajectory across AWS and Microsoft Azure (Jul – Dec)
              </p>
            </div>
            <div className="flex items-center gap-3.5 text-[11px] font-medium text-warm-gray">
              {visibleSeries.map((s) => (
                <span key={s.key} className="flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: s.color }}
                  />
                  {s.label}
                </span>
              ))}
            </div>
          </div>
          <MultiLineChart data={MONTHLY_SPEND_TREND} series={visibleSeries} height={210} />
        </div>

        <div className="rounded-xl border border-beige bg-ivory p-5 shadow-card lg:col-span-4">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-charcoal">
              Service Category Breakdown
            </h3>
            <p className="text-[11px] text-warm-gray">
              Share of effective cost by FOCUS category
            </p>
          </div>
          <DonutChart
            segments={CATEGORY_BREAKDOWN}
            centerValue="5"
            centerLabel="Categories"
          />
        </div>
      </section>

      {/* Third Row: AWS vs Azure Comparison + Unit Economics Preview & Top Anomalies */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-beige bg-ivory p-5 shadow-card lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-charcoal">
                AWS vs Azure Spending Comparison
              </h3>
              <p className="text-[11px] text-warm-gray">
                Monthly expenditure by provider (Jul – Dec 2026)
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-medium text-warm-gray">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#4F8278]" />
                AWS
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#C79A3B]" />
                Azure
              </span>
            </div>
          </div>
          <GroupedBarChart data={MONTHLY_SPEND_TREND} height={195} />
        </div>

        <div className="flex flex-col gap-4 lg:col-span-5">
          {/* Unit Economics Preview */}
          <div className="rounded-xl border border-beige bg-ivory p-4 shadow-card">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Coins className="h-4 w-4 text-teal-accent" />
                <h3 className="text-sm font-bold text-charcoal">
                  Unit Economics Preview
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onSelectSection('unit-economics')}
                className="rounded-md p-1 text-warm-gray transition-colors hover:bg-cream hover:text-charcoal"
                aria-label="Open Unit Economics"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2.5">
              <div className="rounded-lg border border-beige bg-cream/60 px-3 py-2">
                <div className="text-[10px] font-medium text-warm-gray">
                  Premium User
                </div>
                <div className="mt-0.5 text-base font-bold text-charcoal tabular-nums">
                  $1.42
                </div>
              </div>
              <div className="rounded-lg border border-beige bg-cream/60 px-3 py-2">
                <div className="text-[10px] font-medium text-warm-gray">
                  Free User
                </div>
                <div className="mt-0.5 text-base font-bold text-charcoal tabular-nums">
                  $0.19
                </div>
              </div>
              <div className="rounded-lg border border-beige bg-cream/60 px-3 py-2">
                <div className="text-[10px] font-medium text-warm-gray">
                  Cost / 1K Calls
                </div>
                <div className="mt-0.5 text-base font-bold text-charcoal tabular-nums">
                  $0.048
                </div>
              </div>
            </div>
          </div>

          {/* Top Spending Anomalies */}
          <div className="flex-1 rounded-xl border border-beige bg-ivory p-4 shadow-card">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-[#B44C38]" />
                <h3 className="text-sm font-bold text-charcoal">
                  Top Spending Anomalies
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onSelectSection('anomaly-detection')}
                className="rounded-full bg-[#FCECE9] px-2.5 py-0.5 text-[11px] font-semibold text-[#AE3E2A] transition-colors hover:bg-[#F9DDD7]"
              >
                {activeAnomalies.length} Active
              </button>
            </div>

            <div className="mt-3 space-y-2.5">
              {activeAnomalies.slice(0, 2).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectSection('anomaly-detection')}
                  className="flex w-full items-center justify-between rounded-lg border border-beige bg-cream/55 px-3 py-2 text-left transition-colors hover:border-beige-strong hover:bg-cream"
                >
                  <div className="min-w-0 pr-2">
                    <div className="truncate text-xs font-semibold text-charcoal">
                      {item.resource}
                    </div>
                    <div className="text-[11px] text-warm-gray">
                      {item.provider} · Expected {formatCurrency(item.expectedCost)} vs Actual{' '}
                      {formatCurrency(item.actualCost)}
                    </div>
                  </div>
                  <span className="shrink-0 text-xs font-bold text-[#AE3E2A] tabular-nums">
                    +{formatCurrency(item.excessSpend)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Row: Recent Cost Activity Table */}
      <section className="rounded-xl border border-beige bg-ivory p-5 shadow-card">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-charcoal">
              Recent Cost Activity
            </h3>
            <p className="text-[11px] text-warm-gray">
              Top billing line items across AWS &amp; Azure accounts
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectSection('cloud-cost-analysis')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-teal-accent transition-colors hover:text-teal-accent-hover"
          >
            <span>Full Cost Analysis</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead>
              <tr className="border-b border-beige text-[10px] font-semibold uppercase tracking-wider text-warm-gray">
                <th className="pb-2.5 pr-4">Service</th>
                <th className="pb-2.5 px-3">Provider</th>
                <th className="pb-2.5 px-3">Account</th>
                <th className="pb-2.5 px-3">Category</th>
                <th className="pb-2.5 px-3 text-right">Effective Cost</th>
                <th className="pb-2.5 pl-3 text-right">MoM Delta</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-beige/70">
              {filteredActivity.map((row) => (
                <tr
                  key={row.id}
                  className="transition-colors hover:bg-cream/60"
                >
                  <td className="py-3 pr-4 font-semibold text-charcoal">
                    {row.service}
                  </td>
                  <td className="px-3 py-3">
                    <ProviderBadge provider={row.provider} />
                  </td>
                  <td className="px-3 py-3 font-mono text-[11px] text-warm-gray">
                    {row.account}
                  </td>
                  <td className="px-3 py-3 text-charcoal">{row.category}</td>
                  <td className="px-3 py-3 text-right font-semibold text-charcoal tabular-nums">
                    {formatCurrency(row.effectiveCost * scale, 2)}
                  </td>
                  <td className="py-3 pl-3 text-right">
                    <DeltaBadge value={row.momDelta} />
                  </td>
                </tr>
              ))}
              {filteredActivity.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 text-center text-xs text-warm-gray"
                  >
                    No recent billing items match your active filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
