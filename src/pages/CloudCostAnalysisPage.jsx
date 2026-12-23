import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import {
  CATEGORY_BREAKDOWN,
  CLOUD_RESOURCES,
  DAILY_COST_SERIES,
  DATE_RANGES,
  MONTHLY_SPEND_TREND,
  WEEKLY_COST_SERIES,
  formatCurrency,
} from '../data/finopsData';
import { ProviderBadge } from '../components/common/Badge';
import { AreaTrendChart, VerticalBarChart } from '../components/common/Charts';

export function CloudCostAnalysisPage({
  searchQuery,
  dateRange,
  onDateRangeChange,
}) {
  const [granularity, setGranularity] = useState('Daily');
  const [providerFilter, setProviderFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [accountFilter, setAccountFilter] = useState('All');
  const [sortField, setSortField] = useState('effectiveCost');
  const [sortDir, setSortDir] = useState('desc');

  const accounts = useMemo(
    () => Array.from(new Set(CLOUD_RESOURCES.map((r) => r.account))).sort(),
    []
  );

  const categories = useMemo(
    () => Array.from(new Set(CLOUD_RESOURCES.map((r) => r.category))),
    []
  );

  const rangeObj =
    DATE_RANGES.find((r) => r.id === dateRange) || DATE_RANGES[0];

  const filteredResources = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return CLOUD_RESOURCES.filter((r) => {
      if (providerFilter !== 'All' && r.provider !== providerFilter) return false;
      if (categoryFilter !== 'All' && r.category !== categoryFilter) return false;
      if (accountFilter !== 'All' && r.account !== accountFilter) return false;
      if (!q) return true;
      return (
        r.resourceId.toLowerCase().includes(q) ||
        r.service.toLowerCase().includes(q) ||
        r.account.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
      );
    }).sort((a, b) => {
      const valA = a[sortField];
      const valB = b[sortField];
      if (typeof valA === 'number' && typeof valB === 'number') {
        return sortDir === 'asc' ? valA - valB : valB - valA;
      }
      return sortDir === 'asc'
        ? String(valA).localeCompare(String(valB))
        : String(valB).localeCompare(String(valA));
    });
  }, [
    providerFilter,
    categoryFilter,
    accountFilter,
    searchQuery,
    sortField,
    sortDir,
  ]);

  const filteredTotal = useMemo(
    () =>
      Math.round(
        filteredResources.reduce((acc, r) => acc + r.effectiveCost, 0) *
          rangeObj.multiplier
      ),
    [filteredResources, rangeObj.multiplier]
  );

  const awsSum = useMemo(
    () =>
      Math.round(
        filteredResources
          .filter((r) => r.provider === 'AWS')
          .reduce((acc, r) => acc + r.effectiveCost, 0) * rangeObj.multiplier
      ),
    [filteredResources, rangeObj.multiplier]
  );

  const azureSum = useMemo(
    () =>
      Math.round(
        filteredResources
          .filter((r) => r.provider === 'Azure')
          .reduce((acc, r) => acc + r.effectiveCost, 0) * rangeObj.multiplier
      ),
    [filteredResources, rangeObj.multiplier]
  );

  const totalForSplit = Math.max(awsSum + azureSum, 1);
  const awsPct = ((awsSum / totalForSplit) * 100).toFixed(1);
  const azurePct = ((azureSum / totalForSplit) * 100).toFixed(1);

  const trendSeries = useMemo(() => {
    const base =
      granularity === 'Daily'
        ? DAILY_COST_SERIES
        : granularity === 'Weekly'
        ? WEEKLY_COST_SERIES
        : MONTHLY_SPEND_TREND.map((m) => ({ ...m, label: m.month }));

    const ratio = filteredTotal / 184920;
    return base.map((pt) => {
      const raw =
        providerFilter === 'AWS'
          ? pt.aws
          : providerFilter === 'Azure'
          ? pt.azure
          : pt.total;
      return {
        label: pt.label,
        total: Math.round(raw * Math.max(ratio, 0.15)),
      };
    });
  }, [granularity, providerFilter, filteredTotal]);

  const dailyAverage = Math.round(filteredTotal / Math.max(rangeObj.days, 1));
  const peakDay = Math.max(...trendSeries.map((t) => t.total), 0);

  const categorySpendData = useMemo(() => {
    const colors = {
      Compute: '#4F8278',
      Databases: '#5E8070',
      Storage: '#6E8F85',
      Network: '#C79A3B',
      'AI / ML': '#B86A4B',
    };
    return CATEGORY_BREAKDOWN.map((cat) => {
      const cleanName = cat.name === 'AI / ML & Other' ? 'AI / ML' : cat.name;
      const sum = filteredResources
        .filter((r) => r.category === cleanName)
        .reduce((acc, r) => acc + r.effectiveCost, 0);
      return {
        name: cleanName,
        amount: Math.round(sum * rangeObj.multiplier),
        color: colors[cleanName] || '#4F8278',
      };
    });
  }, [filteredResources, rangeObj.multiplier]);

  const handleSort = (field) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'effectiveCost' ? 'desc' : 'asc');
    }
  };

  const SortIndicator = ({ field }) => {
    if (sortField !== field) return null;
    return sortDir === 'asc' ? (
      <ArrowUp className="inline h-3 w-3 ml-1" />
    ) : (
      <ArrowDown className="inline h-3 w-3 ml-1" />
    );
  };

  return (
    <div className="space-y-4">
      {/* Granular Filter Header */}
      <section className="rounded-xl border border-beige bg-ivory p-5 shadow-card">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold tracking-tight text-charcoal">
              Granular Cost Breakdown
            </h2>
            <p className="mt-0.5 text-xs text-warm-gray">
              Filter multi-cloud expenditure by provider, service category, account, and granularity.
            </p>
          </div>

          <div className="inline-flex self-start rounded-lg border border-beige bg-cream p-0.5">
            {['Daily', 'Weekly', 'Monthly'].map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGranularity(g)}
                className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                  granularity === g
                    ? 'bg-teal-accent text-ivory shadow-sm'
                    : 'text-warm-gray hover:text-charcoal'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-warm-gray">
              Cloud Provider
            </span>
            <select
              value={providerFilter}
              onChange={(e) => setProviderFilter(e.target.value)}
              className="h-9 w-full rounded-lg border border-beige bg-cream px-3 text-xs font-medium text-charcoal focus:border-teal-accent focus:bg-ivory focus:outline-none"
            >
              <option value="All">All Providers (AWS + Azure)</option>
              <option value="AWS">Amazon Web Services (AWS)</option>
              <option value="Azure">Microsoft Azure</option>
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-warm-gray">
              Service Category
            </span>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-9 w-full rounded-lg border border-beige bg-cream px-3 text-xs font-medium text-charcoal focus:border-teal-accent focus:bg-ivory focus:outline-none"
            >
              <option value="All">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-warm-gray">
              Account
            </span>
            <select
              value={accountFilter}
              onChange={(e) => setAccountFilter(e.target.value)}
              className="h-9 w-full rounded-lg border border-beige bg-cream px-3 text-xs font-medium text-charcoal focus:border-teal-accent focus:bg-ivory focus:outline-none"
            >
              <option value="All">All {accounts.length} Accounts</option>
              {accounts.map((acc) => (
                <option key={acc} value={acc}>
                  {acc}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-warm-gray">
              Date Range
            </span>
            <select
              value={dateRange}
              onChange={(e) => onDateRangeChange(e.target.value)}
              className="h-9 w-full rounded-lg border border-beige bg-cream px-3 text-xs font-medium text-charcoal focus:border-teal-accent focus:bg-ivory focus:outline-none"
            >
              {DATE_RANGES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {/* Filtered Spend Summary + Cost Trend Area Chart */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="flex flex-col justify-between rounded-xl border border-beige bg-ivory p-5 shadow-card lg:col-span-4">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-warm-gray">
              Filtered Total Spend
            </span>
            <div className="mt-2 text-3xl font-bold tracking-tight text-charcoal tabular-nums">
              {formatCurrency(filteredTotal)}
            </div>
            <p className="mt-1 text-xs font-medium text-[#386B61]">
              -4.2% vs previous window
            </p>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-beige pt-4">
            <div>
              <div className="text-[11px] text-warm-gray">Daily Average</div>
              <div className="mt-0.5 text-sm font-bold text-charcoal tabular-nums">
                {formatCurrency(dailyAverage)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-warm-gray">Peak {granularity === 'Daily' ? 'Day' : 'Period'}</div>
              <div className="mt-0.5 text-sm font-bold text-charcoal tabular-nums">
                {formatCurrency(peakDay)}
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-beige bg-ivory p-5 shadow-card lg:col-span-8">
          <div className="mb-2 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-charcoal">
                Cost Trend ({granularity})
              </h3>
              <p className="text-[11px] text-warm-gray">
                Effective cost across selected filters
              </p>
            </div>
          </div>
          <AreaTrendChart data={trendSeries} height={180} />
        </div>
      </section>

      {/* Cloud Provider Split + Service Category Spending */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-beige bg-ivory p-5 shadow-card lg:col-span-6">
          <h3 className="text-sm font-bold text-charcoal">
            Cloud Provider Split
          </h3>
          <p className="mb-5 text-[11px] text-warm-gray">
            Distribution between AWS and Microsoft Azure for current selection
          </p>

          <div className="space-y-5">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium text-charcoal">
                  Amazon Web Services (AWS)
                </span>
                <span className="font-bold text-charcoal tabular-nums">
                  {formatCurrency(awsSum)} ({awsPct}%)
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-cream-subtle">
                <div
                  className="h-full rounded-full bg-teal-accent transition-all duration-300"
                  style={{ width: `${awsPct}%` }}
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium text-charcoal">
                  Microsoft Azure
                </span>
                <span className="font-bold text-charcoal tabular-nums">
                  {formatCurrency(azureSum)} ({azurePct}%)
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-cream-subtle">
                <div
                  className="h-full rounded-full bg-[#C79A3B] transition-all duration-300"
                  style={{ width: `${azurePct}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-beige bg-ivory p-5 shadow-card lg:col-span-6">
          <h3 className="text-sm font-bold text-charcoal">
            Service Category Spending
          </h3>
          <VerticalBarChart items={categorySpendData} height={155} />
        </div>
      </section>

      {/* Account-Wise & Resource-Wise Cost Table */}
      <section className="rounded-xl border border-beige bg-ivory p-5 shadow-card">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-charcoal">
              Account-Wise &amp; Resource-Wise Cost Table
            </h3>
            <p className="text-[11px] text-warm-gray">
              Click column headers to sort ascending or descending
            </p>
          </div>
          <span className="rounded-full border border-beige bg-cream px-2.5 py-0.5 text-[11px] font-medium text-warm-gray">
            Showing {filteredResources.length} resources
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead>
              <tr className="border-b border-beige text-[10px] font-semibold uppercase tracking-wider text-warm-gray">
                {[
                  ['resourceId', 'Resource ID'],
                  ['service', 'Service'],
                  ['provider', 'Provider'],
                  ['account', 'Account'],
                  ['category', 'Category'],
                  ['effectiveCost', 'Effective Cost'],
                ].map(([key, label]) => (
                  <th
                    key={key}
                    className={`pb-2.5 ${key === 'effectiveCost' ? 'text-right' : 'pr-3'}`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSort(key)}
                      className="inline-flex items-center uppercase hover:text-charcoal"
                    >
                      {label}
                      <SortIndicator field={key} />
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-beige/70">
              {filteredResources.map((row) => (
                <tr
                  key={row.resourceId}
                  className="transition-colors hover:bg-cream/60"
                >
                  <td className="py-3 pr-3 font-mono text-[11px] font-medium text-charcoal">
                    {row.resourceId}
                  </td>
                  <td className="py-3 pr-3 font-semibold text-charcoal">
                    {row.service}
                  </td>
                  <td className="py-3 pr-3">
                    <ProviderBadge provider={row.provider} />
                  </td>
                  <td className="py-3 pr-3 font-mono text-[11px] text-warm-gray">
                    {row.account}
                  </td>
                  <td className="py-3 pr-3 text-charcoal">{row.category}</td>
                  <td className="py-3 text-right font-semibold text-charcoal tabular-nums">
                    {formatCurrency(row.effectiveCost * rangeObj.multiplier, 2)}
                  </td>
                </tr>
              ))}
              {filteredResources.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 text-center text-xs text-warm-gray"
                  >
                    No cloud resources match your selected filters.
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
