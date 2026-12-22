import React, { useMemo, useState } from 'react';
import { Download, FilePlus2, Check } from 'lucide-react';
import { DATE_RANGES, INITIAL_REPORTS } from '../data/finopsData';
import { KpiCard } from '../components/common/KpiCard';
import { StatusPill } from '../components/common/Badge';

export function ReportsPage({ dateRange, searchQuery }) {
  const [reports, setReports] = useState(INITIAL_REPORTS);
  const [reportType, setReportType] = useState('Executive Monthly Review');
  const [reportFormat, setReportFormat] = useState('PDF / CSV');
  const [downloadedId, setDownloadedId] = useState(null);

  const activeRange =
    DATE_RANGES.find((r) => r.id === dateRange) || DATE_RANGES[0];

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return reports;
    return reports.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.type.toLowerCase().includes(q) ||
        r.format.toLowerCase().includes(q)
    );
  }, [reports, searchQuery]);

  const handleGenerate = () => {
    const newReport = {
      id: `rep-${Date.now()}`,
      name: `${reportType} (${activeRange.label.split(',')[0]})`,
      period: activeRange.label,
      type: reportType,
      format: reportFormat,
      status: 'Ready',
      createdAt: 'Just now',
      totalSpend: '$184,920',
    };
    setReports((prev) => [newReport, ...prev]);
  };

  const handleDownload = (rep) => {
    const content = [
      `FinOpsFlow Report: ${rep.name}`,
      `Period: ${rep.period}`,
      `Type: ${rep.type}`,
      `Total Cloud Spend: ${rep.totalSpend}`,
      `AWS / Azure Split: 61% / 39%`,
      `Unit Efficiency: $1.42 / premium user`,
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${rep.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    setDownloadedId(rep.id);
    setTimeout(() => setDownloadedId(null), 1800);
  };

  return (
    <div className="space-y-4">
      {/* Report Generator Header */}
      <section className="rounded-xl border border-beige bg-ivory p-5 shadow-card">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="text-base font-bold tracking-tight text-charcoal">
              Financial Reports
            </h2>
            <p className="mt-0.5 text-xs text-warm-gray">
              Generate executive close packs, unit economics briefings, and FOCUS audit exports.
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-2.5">
            <label className="block">
              <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-warm-gray">
                Report Template
              </span>
              <select
                value={reportType}
                onChange={(e) => setReportType(e.target.value)}
                className="h-9 rounded-lg border border-beige bg-cream px-3 text-xs font-medium text-charcoal focus:border-teal-accent focus:bg-ivory focus:outline-none"
              >
                <option>Executive Monthly Review</option>
                <option>Unit Economics Margin Pack</option>
                <option>FOCUS 1.0 Audit Export</option>
                <option>Anomaly Variance Digest</option>
              </select>
            </label>

            <label className="block">
              <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-warm-gray">
                Format
              </span>
              <select
                value={reportFormat}
                onChange={(e) => setReportFormat(e.target.value)}
                className="h-9 rounded-lg border border-beige bg-cream px-3 text-xs font-medium text-charcoal focus:border-teal-accent focus:bg-ivory focus:outline-none"
              >
                <option>PDF / CSV</option>
                <option>CSV</option>
                <option>JSON</option>
                <option>Markdown</option>
              </select>
            </label>

            <button
              type="button"
              onClick={handleGenerate}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal-accent px-4 text-xs font-semibold text-ivory shadow-sm transition-colors hover:bg-teal-accent-hover"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              <span>Generate Report</span>
            </button>
          </div>
        </div>
      </section>

      {/* 3 Summary Cards */}
      <section className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
        <KpiCard
          label="Total Reported Spend"
          value="$184,920"
          subtitle={`Window: ${activeRange.label}`}
        />
        <KpiCard
          label="Multi-Cloud Ratio"
          value="61% / 39%"
          subtitle="AWS ($112.5k) vs Azure ($72.4k)"
        />
        <KpiCard
          label="Unit Efficiency"
          value="$1.42 / user"
          subtitle="-4.1% improvement MoM"
        />
      </section>

      {/* Generated Reports Archive Table */}
      <section className="rounded-xl border border-beige bg-ivory p-5 shadow-card">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-charcoal">
              Generated Reports Archive
            </h3>
            <p className="text-[11px] text-warm-gray">
              Downloadable historical financial reviews and compliance exports
            </p>
          </div>
          <span className="text-xs text-warm-gray">
            {filteredReports.length} reports
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead>
              <tr className="border-b border-beige text-[10px] font-semibold uppercase tracking-wider text-warm-gray">
                <th className="pb-2.5 pr-4">Report Name</th>
                <th className="pb-2.5 px-3">Period</th>
                <th className="pb-2.5 px-3">Format</th>
                <th className="pb-2.5 px-3">Status</th>
                <th className="pb-2.5 pl-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-beige/70">
              {filteredReports.map((rep) => (
                <tr key={rep.id} className="transition-colors hover:bg-cream/60">
                  <td className="py-3 pr-4">
                    <div className="font-semibold text-charcoal">{rep.name}</div>
                    <div className="text-[10px] text-warm-gray">
                      {rep.type} · Created {rep.createdAt}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-warm-gray">{rep.period}</td>
                  <td className="px-3 py-3 font-mono text-[11px] text-charcoal">
                    {rep.format}
                  </td>
                  <td className="px-3 py-3">
                    <StatusPill status={rep.status} />
                  </td>
                  <td className="py-3 pl-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleDownload(rep)}
                      className="inline-flex items-center gap-1 rounded-lg border border-beige bg-cream px-2.5 py-1 text-[11px] font-semibold text-charcoal transition-colors hover:border-teal-accent hover:text-teal-accent"
                    >
                      {downloadedId === rep.id ? (
                        <>
                          <Check className="h-3 w-3 text-teal-accent" />
                          <span>Downloaded</span>
                        </>
                      ) : (
                        <>
                          <Download className="h-3 w-3" />
                          <span>Download</span>
                        </>
                      )}
                    </button>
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
