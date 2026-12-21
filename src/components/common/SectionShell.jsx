import React from 'react';
import { ArrowRight, Layers } from 'lucide-react';
import { Button } from './Button';

export function SectionShell({ section, searchQuery, onSelectSection }) {
  const Icon = section.icon;
  const isOverview = section.id === 'overview';

  return (
    <div className="space-y-6">
      {/* Section intro card */}
      <section className="rounded-xl border border-beige bg-ivory p-6 shadow-card sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-beige bg-cream text-teal-accent">
              <Icon className="h-5 w-5" strokeWidth={1.9} />
            </div>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-xl font-semibold tracking-tight text-charcoal">
                  {section.label}
                </h2>
                <span className="inline-flex items-center rounded-full border border-teal-accent/25 bg-teal-accent-soft px-2.5 py-0.5 text-[11px] font-medium text-teal-accent">
                  Layout Ready
                </span>
              </div>
              <p className="max-w-2xl text-sm leading-relaxed text-warm-gray">
                {section.description}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {!isOverview && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onSelectSection('overview')}
              >
                Back to Overview
              </Button>
            )}
            <Button
              variant="primary"
              size="sm"
              onClick={() =>
                onSelectSection(isOverview ? 'cloud-cost-analysis' : 'reports')
              }
            >
              <span>{isOverview ? 'Explore Cost Analysis' : 'Go to Reports'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {searchQuery.trim() && (
          <div className="mt-5 flex items-center justify-between rounded-lg border border-beige bg-cream px-4 py-2.5 text-xs text-warm-gray">
            <span>
              Active workspace search filter:{' '}
              <strong className="font-semibold text-charcoal">
                &ldquo;{searchQuery}&rdquo;
              </strong>
            </span>
            <span className="text-[11px] text-teal-accent">
              Ready for module filtering
            </span>
          </div>
        )}
      </section>

      {/* Structural workspace canvas placeholders (no charts or KPI cards yet) */}
      <section aria-label="Planned workspace modules">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-warm-gray">
            <Layers className="h-3.5 w-3.5 text-teal-accent" />
            <span>Section Workspace Canvas</span>
          </div>
          <span className="text-xs text-warm-gray">
            {section.plannedModules.length} reserved regions
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {section.plannedModules.map((moduleTitle, index) => (
            <div
              key={moduleTitle}
              className="flex min-h-[168px] flex-col justify-between rounded-xl border border-dashed border-beige-strong bg-ivory/80 p-5 transition-colors hover:border-teal-accent/50 hover:bg-ivory"
            >
              <div className="space-y-2">
                <span className="inline-block rounded-md bg-cream px-2 py-0.5 text-[11px] font-medium text-warm-gray">
                  Region 0{index + 1}
                </span>
                <h3 className="text-sm font-semibold text-charcoal">
                  {moduleTitle}
                </h3>
              </div>

              <p className="text-xs leading-relaxed text-warm-gray">
                Reserved layout slot for the {section.label} view. Visualizations
                and data controls will be added in upcoming tasks.
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
