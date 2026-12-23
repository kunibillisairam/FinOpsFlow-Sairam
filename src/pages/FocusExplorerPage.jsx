import React, { useMemo, useState } from 'react';
import { Download, Search, X, Check } from 'lucide-react';
import { CLOUD_RESOURCES, formatCurrency } from '../data/finopsData';
import { KpiCard } from '../components/common/KpiCard';
import { ProviderBadge } from '../components/common/Badge';

export function FocusExplorerPage({ searchQuery }) {
  const [localQuery, setLocalQuery] = useState('');
  const [providerFilter, setProviderFilter] = useState('All');
  const [columnGroup, setColumnGroup] = useState('Billing');
  const [selectedRow, setSelectedRow] = useState(null);
  const [exported, setExported] = useState(false);

  const combinedQuery = (localQuery || searchQuery).trim().toLowerCase();

  const records = useMemo(() => {
    return CLOUD_RESOURCES.filter((r) => {
      if (providerFilter !== 'All' && r.provider !== providerFilter) return false;
      if (!combinedQuery) return true;
      return (
        r.resourceId.toLowerCase().includes(combinedQuery) ||
        r.service.toLowerCase().includes(combinedQuery) ||
        r.account.toLowerCase().includes(combinedQuery) ||
        r.region.toLowerCase().includes(combinedQuery) ||
        r.team.toLowerCase().includes(combinedQuery)
      );
    });
  }, [providerFilter, combinedQuery]);

  const totalEffective = useMemo(
    () => records.reduce((acc, r) => acc + r.effectiveCost, 0),
    [records]
  );

  const handleExportCsv = () => {
    const header = [
      'ProviderName',
      'SubAccountName',
      'ServiceName',
      'ServiceCategory',
      'ResourceId',
      'Region',
      'ChargeCategory',
      'BilledCost',
      'EffectiveCost',
    ].join(',');
    const rows = records.map((r) =>
      [
        r.provider,
        r.account,
        r.service,
        r.category,
        r.resourceId,
        r.region,
        r.chargeCategory,
        r.billedCost.toFixed(2),
        r.effectiveCost.toFixed(2),
      ].join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'focus-v1-billing-ledger.csv';
    a.click();
    URL.revokeObjectURL(url);
    setExported(true);
    setTimeout(() => setExported(false), 2000);
  };

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <section className="flex flex-col gap-3 rounded-xl border border-beige bg-ivory px-5 py-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold tracking-tight text-charcoal">
            FOCUS 1.0 Billing Ledger
          </h2>
          <p className="mt-0.5 text-xs text-warm-gray">
            FinOps Open Cost &amp; Usage Specification normalized records across AWS CUR and Azure Exports.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex h-8 items-center gap-1.5 self-start rounded-lg bg-teal-accent px-3.5 text-xs font-semibold text-ivory shadow-sm transition-colors hover:bg-teal-accent-hover sm:self-auto"
        >
          {exported ? (
            <>
              <Check className="h-3.5 w-3.5" />
              <span>Exported CSV</span>
            </>
          ) : (
            <>
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </>
          )}
        </button>
      </section>

      {/* 4 Summary Metrics */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="FOCUS Schema Status"
          value="v1.0 Compliant"
          subtitle="100% column normalization"
        />
        <KpiCard
          label="Normalized Line Items"
          value="1,482,510"
          subtitle={`${records.length} top resource aggregates`}
        />
        <KpiCard
          label="Total Effective Cost"
          value={formatCurrency(totalEffective, 2)}
          subtitle="Amortized net of discounts"
        />
        <KpiCard
          label="Active Cloud Providers"
          value="AWS, Azure"
          subtitle="14 linked billing accounts"
        />
      </section>

      {/* Toolbar & FOCUS Table */}
      <section className="rounded-xl border border-beige bg-ivory p-5 shadow-card">
        <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-warm-gray" />
              <input
                type="search"
                value={localQuery}
                onChange={(e) => setLocalQuery(e.target.value)}
                placeholder="Filter ResourceId, ServiceName..."
                className="h-8 w-full rounded-lg border border-beige bg-cream pl-8 pr-3 text-xs text-charcoal placeholder:text-warm-gray focus:border-teal-accent focus:bg-ivory focus:outline-none"
              />
            </div>

            <div className="inline-flex rounded-lg border border-beige bg-cream p-0.5">
              {['All', 'AWS', 'Azure'].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setProviderFilter(p)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                    providerFilter === p
                      ? 'bg-sidebar text-ivory'
                      : 'text-warm-gray hover:text-charcoal'
                  }`}
                >
                  {p === 'All' ? 'All Providers' : p}
                </button>
              ))}
            </div>
          </div>

          <div className="inline-flex self-start rounded-lg border border-beige bg-cream p-0.5">
            {['Billing', 'Pricing', 'Tags'].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setColumnGroup(tab)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                  columnGroup === tab
                    ? 'bg-teal-accent text-ivory'
                    : 'text-warm-gray hover:text-charcoal'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead>
              <tr className="border-b border-beige text-[10px] font-semibold uppercase tracking-wider text-warm-gray">
                <th className="pb-2.5 pr-3">ProviderName</th>
                <th className="pb-2.5 px-3">ServiceName</th>
                <th className="pb-2.5 px-3">ResourceId</th>
                <th className="pb-2.5 px-3">SubAccountName</th>
                {columnGroup === 'Billing' && (
                  <>
                    <th className="pb-2.5 px-3">Region</th>
                    <th className="pb-2.5 pl-3 text-right">EffectiveCost</th>
                  </>
                )}
                {columnGroup === 'Pricing' && (
                  <>
                    <th className="pb-2.5 px-3 text-right">BilledCost</th>
                    <th className="pb-2.5 pl-3 text-right">EffectiveCost</th>
                  </>
                )}
                {columnGroup === 'Tags' && (
                  <>
                    <th className="pb-2.5 px-3">Team</th>
                    <th className="pb-2.5 pl-3">Tags</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-beige/70">
              {records.map((row) => (
                <tr
                  key={row.resourceId}
                  onClick={() => setSelectedRow(row)}
                  className={`cursor-pointer transition-colors hover:bg-cream/80 ${
                    selectedRow?.resourceId === row.resourceId
                      ? 'bg-teal-accent-soft/50'
                      : ''
                  }`}
                >
                  <td className="py-3 pr-3">
                    <ProviderBadge provider={row.provider} />
                  </td>
                  <td className="px-3 py-3 font-semibold text-charcoal">
                    {row.service}
                  </td>
                  <td className="px-3 py-3 font-mono text-[11px] text-charcoal">
                    {row.resourceId}
                  </td>
                  <td className="px-3 py-3 font-mono text-[11px] text-warm-gray">
                    {row.account}
                  </td>
                  {columnGroup === 'Billing' && (
                    <>
                      <td className="px-3 py-3 font-mono text-[11px] text-warm-gray">
                        {row.region}
                      </td>
                      <td className="py-3 pl-3 text-right font-semibold text-charcoal tabular-nums">
                        {formatCurrency(row.effectiveCost, 2)}
                      </td>
                    </>
                  )}
                  {columnGroup === 'Pricing' && (
                    <>
                      <td className="px-3 py-3 text-right text-warm-gray tabular-nums">
                        {formatCurrency(row.billedCost, 2)}
                      </td>
                      <td className="py-3 pl-3 text-right font-semibold text-charcoal tabular-nums">
                        {formatCurrency(row.effectiveCost, 2)}
                      </td>
                    </>
                  )}
                  {columnGroup === 'Tags' && (
                    <>
                      <td className="px-3 py-3 font-medium text-charcoal">
                        {row.team}
                      </td>
                      <td className="py-3 pl-3 font-mono text-[11px] text-warm-gray">
                        {Object.entries(row.tags)
                          .map(([k, v]) => `${k}=${v}`)
                          .join(', ')}
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Line-Item Inspection Modal / Drawer */}
      {selectedRow && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-charcoal-deep/35 backdrop-blur-[1px]"
          onClick={() => setSelectedRow(null)}
        >
          <div
            className="h-full w-full max-w-md overflow-y-auto border-l border-beige bg-ivory p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-beige pb-4">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-teal-accent">
                  FOCUS 1.0 Line-Item Inspection
                </span>
                <h3 className="mt-1 font-mono text-sm font-bold text-charcoal">
                  {selectedRow.resourceId}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRow(null)}
                className="rounded-lg p-1.5 text-warm-gray hover:bg-cream hover:text-charcoal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              {[
                ['ProviderName', selectedRow.provider],
                ['ServiceName', selectedRow.service],
                ['ServiceCategory', selectedRow.category],
                ['SubAccountName', selectedRow.account],
                ['RegionId', selectedRow.region],
                ['ChargeCategory', selectedRow.chargeCategory],
                ['BilledCost', formatCurrency(selectedRow.billedCost, 2)],
                ['EffectiveCost', formatCurrency(selectedRow.effectiveCost, 2)],
                ['ChargePeriodStart', '2026-11-13T00:00:00Z'],
                ['ChargePeriodEnd', '2026-12-12T23:59:59Z'],
              ].map(([k, v]) => (
                <div
                  key={k}
                  className="flex items-center justify-between border-b border-beige/60 pb-2"
                >
                  <span className="font-mono text-[11px] text-warm-gray">
                    {k}
                  </span>
                  <span className="font-semibold text-charcoal">{v}</span>
                </div>
              ))}
            </div>

            <div className="mt-5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-warm-gray">
                Resource Tags JSON
              </span>
              <pre className="mt-2 overflow-x-auto rounded-lg border border-beige bg-cream p-3 font-mono text-[11px] text-charcoal">
                {JSON.stringify(selectedRow.tags, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
