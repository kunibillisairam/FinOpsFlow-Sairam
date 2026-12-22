import React, { useMemo, useState } from 'react';
import { CheckCircle2, Search } from 'lucide-react';
import { DAILY_COST_SERIES, formatCurrency } from '../data/finopsData';
import { KpiCard } from '../components/common/KpiCard';
import {
  ProviderBadge,
  SeverityBadge,
  StatusPill,
} from '../components/common/Badge';
import { MultiLineChart } from '../components/common/Charts';

export function AnomalyDetectionPage({
  anomalies,
  onUpdateAnomalyStatus,
  searchQuery,
}) {
  const [statusFilter, setStatusFilter] = useState('All');
  const [selectedId, setSelectedId] = useState(anomalies[0]?.id || 'anom-1');

  const filteredAnomalies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return anomalies.filter((a) => {
      if (statusFilter !== 'All' && a.status !== statusFilter) return false;
      if (!q) return true;
      return (
        a.resource.toLowerCase().includes(q) ||
        a.service.toLowerCase().includes(q) ||
        a.account.toLowerCase().includes(q) ||
        a.severity.toLowerCase().includes(q)
      );
    });
  }, [anomalies, statusFilter, searchQuery]);

  const selectedAnomaly =
    anomalies.find((a) => a.id === selectedId) ||
    filteredAnomalies[0] ||
    anomalies[0];

  const openCount = anomalies.filter((a) => a.status !== 'Resolved').length;
  const criticalCount = anomalies.filter(
    (a) => a.severity === 'Critical' && a.status !== 'Resolved'
  ).length;
  const totalExcess = anomalies
    .filter((a) => a.status !== 'Resolved')
    .reduce((acc, a) => acc + a.excessSpend, 0);
  const accountsAffected = new Set(
    anomalies.filter((a) => a.status !== 'Resolved').map((a) => a.account)
  ).size;

  const severityCounts = useMemo(() => {
    const levels = [
      { label: 'Critical', color: '#C94A4A' },
      { label: 'High', color: '#C79A3B' },
      { label: 'Medium', color: '#4F8278' },
      { label: 'Low', color: '#8A857B' },
    ];
    return levels.map((lvl) => ({
      ...lvl,
      count: anomalies.filter((a) => a.severity === lvl.label).length,
    }));
  }, [anomalies]);

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <section className="flex flex-col gap-3 rounded-xl border border-beige bg-ivory px-5 py-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold tracking-tight text-charcoal">
            Spend Anomaly Detection
          </h2>
          <p className="mt-0.5 text-xs text-warm-gray">
            Automated baseline drift monitoring, unexpected cost spikes, and root-cause attribution.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-[#E7BEB6] bg-[#FCECE9] px-3 py-1 text-xs font-semibold text-[#AE3E2A] sm:self-auto">
          <span className="h-2 w-2 rounded-full bg-[#C94A4A]" />
          {openCount} Active Anomalies
        </span>
      </section>

      {/* 4 KPI Cards */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Active Anomalies"
          value={String(openCount)}
          subtitle="Requiring FinOps triage"
        />
        <KpiCard
          label="Critical Severity"
          value={String(criticalCount)}
          subtitle="> 150% baseline variance"
        />
        <KpiCard
          label="Total Excess Spend"
          value={formatCurrency(totalExcess)}
          subtitle="Unplanned spend this window"
        />
        <KpiCard
          label="Accounts Affected"
          value={String(accountsAffected)}
          subtitle="Across AWS & Azure"
        />
      </section>

      {/* Middle Row: Baseline vs Actual + Severity Distribution */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-beige bg-ivory p-5 shadow-card lg:col-span-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-charcoal">
                Daily Spend vs Expected Baseline
              </h3>
              <p className="text-[11px] text-warm-gray">
                Spike detected on D5–D7 driven by GPU inference autoscaling
              </p>
            </div>
            <div className="flex items-center gap-3.5 text-[11px] font-medium text-warm-gray">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#B86A4B]" />
                Actual Spend
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#4F8278]" />
                Expected Baseline
              </span>
            </div>
          </div>

          <MultiLineChart
            data={DAILY_COST_SERIES}
            xKey="label"
            series={[
              {
                key: 'total',
                label: 'Actual Spend',
                color: '#B86A4B',
                strokeWidth: 2.3,
              },
              {
                key: 'baseline',
                label: 'Expected Baseline',
                color: '#4F8278',
                strokeWidth: 2,
                dashed: true,
              },
            ]}
            height={190}
          />
        </div>

        <div className="rounded-xl border border-beige bg-ivory p-5 shadow-card lg:col-span-4">
          <h3 className="text-sm font-bold text-charcoal">
            Severity Distribution
          </h3>
          <p className="mb-4 text-[11px] text-warm-gray">
            Breakdown across current detection window
          </p>

          <div className="space-y-3.5">
            {severityCounts.map((lvl) => {
              const pct = Math.round(
                (lvl.count / Math.max(anomalies.length, 1)) * 100
              );
              return (
                <div key={lvl.label}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium text-charcoal">{lvl.label}</span>
                    <span className="font-semibold text-charcoal tabular-nums">
                      {lvl.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-cream-subtle">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.max(pct, lvl.count > 0 ? 12 : 0)}%`,
                        backgroundColor: lvl.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bottom Row: Detected Anomalies Table + Root-Cause Attribution Panel */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-beige bg-ivory p-5 shadow-card lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-charcoal">
              Detected Anomalies
            </h3>
            <div className="inline-flex rounded-lg border border-beige bg-cream p-0.5">
              {['All', 'Open', 'Investigating', 'Resolved'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    statusFilter === st
                      ? 'bg-sidebar text-ivory'
                      : 'text-warm-gray hover:text-charcoal'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-xs">
              <thead>
                <tr className="border-b border-beige text-[10px] font-semibold uppercase tracking-wider text-warm-gray">
                  <th className="pb-2.5 pr-3">Resource</th>
                  <th className="pb-2.5 px-2">Provider</th>
                  <th className="pb-2.5 px-2">Severity</th>
                  <th className="pb-2.5 px-2 text-right">Excess</th>
                  <th className="pb-2.5 pl-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-beige/70">
                {filteredAnomalies.map((item) => {
                  const isSelected = selectedAnomaly?.id === item.id;
                  return (
                    <tr
                      key={item.id}
                      onClick={() => setSelectedId(item.id)}
                      className={`cursor-pointer transition-colors hover:bg-cream/75 ${
                        isSelected ? 'bg-teal-accent-soft/45' : ''
                      }`}
                    >
                      <td className="py-3 pr-3">
                        <div className="font-mono text-[11px] font-semibold text-charcoal">
                          {item.resource}
                        </div>
                        <div className="text-[10px] text-warm-gray">
                          {item.service} · {item.account}
                        </div>
                      </td>
                      <td className="px-2 py-3">
                        <ProviderBadge provider={item.provider} />
                      </td>
                      <td className="px-2 py-3">
                        <SeverityBadge severity={item.severity} />
                      </td>
                      <td className="px-2 py-3 text-right font-bold text-[#AE3E2A] tabular-nums">
                        +{formatCurrency(item.excessSpend)}
                      </td>
                      <td className="py-3 pl-2 text-right">
                        <StatusPill status={item.status} />
                      </td>
                    </tr>
                  );
                })}
                {filteredAnomalies.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-8 text-center text-xs text-warm-gray"
                    >
                      No anomalies match the current status filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Root-Cause Attribution */}
        {selectedAnomaly && (
          <div className="flex flex-col justify-between rounded-xl border border-beige bg-ivory p-5 shadow-card lg:col-span-5">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-teal-accent">
                    Root-Cause Attribution
                  </span>
                  <h3 className="mt-1 font-mono text-sm font-bold text-charcoal">
                    {selectedAnomaly.resource}
                  </h3>
                  <p className="text-[11px] text-warm-gray">
                    {selectedAnomaly.detectedAt} · {selectedAnomaly.region}
                  </p>
                </div>
                <SeverityBadge severity={selectedAnomaly.severity} />
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg border border-beige bg-cream/65 p-3">
                <div>
                  <div className="text-[10px] text-warm-gray">Expected</div>
                  <div className="text-xs font-bold text-charcoal tabular-nums">
                    {formatCurrency(selectedAnomaly.expectedCost)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-warm-gray">Actual</div>
                  <div className="text-xs font-bold text-charcoal tabular-nums">
                    {formatCurrency(selectedAnomaly.actualCost)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-warm-gray">Variance</div>
                  <div className="text-xs font-bold text-[#AE3E2A] tabular-nums">
                    +{formatCurrency(selectedAnomaly.excessSpend)}
                  </div>
                </div>
              </div>

              <div className="mt-4 space-y-3 text-xs">
                <div>
                  <div className="font-semibold text-charcoal">
                    Identified Driver
                  </div>
                  <p className="mt-1 leading-relaxed text-warm-gray">
                    {selectedAnomaly.rootCause}
                  </p>
                </div>
                <div>
                  <div className="font-semibold text-charcoal">
                    Recommended Action
                  </div>
                  <p className="mt-1 leading-relaxed text-warm-gray">
                    {selectedAnomaly.recommendation}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-beige pt-4">
              {selectedAnomaly.status !== 'Investigating' &&
                selectedAnomaly.status !== 'Resolved' && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateAnomalyStatus(selectedAnomaly.id, 'Investigating')
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-beige bg-cream px-3 py-1.5 text-xs font-semibold text-charcoal transition-colors hover:bg-cream-subtle"
                  >
                    <Search className="h-3.5 w-3.5" />
                    Mark Investigating
                  </button>
                )}

              {selectedAnomaly.status !== 'Resolved' ? (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateAnomalyStatus(selectedAnomaly.id, 'Resolved')
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-accent px-3 py-1.5 text-xs font-semibold text-ivory transition-colors hover:bg-teal-accent-hover"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Resolve Anomaly
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateAnomalyStatus(selectedAnomaly.id, 'Open')
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-beige bg-cream px-3 py-1.5 text-xs font-semibold text-charcoal transition-colors hover:bg-cream-subtle"
                >
                  Reopen Anomaly
                </button>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
