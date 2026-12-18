import React, { useState } from 'react';
import { AppShell } from './components/layout/AppShell';
import { INITIAL_ANOMALIES } from './data/finopsData';
import { OverviewPage } from './pages/OverviewPage';
import { CloudCostAnalysisPage } from './pages/CloudCostAnalysisPage';
import { UnitEconomicsPage } from './pages/UnitEconomicsPage';
import { FocusExplorerPage } from './pages/FocusExplorerPage';
import { AnomalyDetectionPage } from './pages/AnomalyDetectionPage';
import { CostAllocationPage } from './pages/CostAllocationPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

export function App() {
  const [activeSection, setActiveSection] = useState('overview');
  const [dateRange, setDateRange] = useState('30d');
  const [anomalies, setAnomalies] = useState(INITIAL_ANOMALIES);
  const [userProfile, setUserProfile] = useState({
    name: 'Elena Vance',
    role: 'FinOps Lead',
    org: 'Acme Cloud',
    email: 'elena.vance@acmecloud.io',
  });

  const handleUpdateAnomalyStatus = (id, status) => {
    setAnomalies((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status } : item))
    );
  };

  return (
    <AppShell
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      dateRange={dateRange}
      onDateRangeChange={setDateRange}
      anomalies={anomalies}
      userProfile={userProfile}
    >
      {({ searchQuery }) => {
        switch (activeSection) {
          case 'overview':
            return (
              <OverviewPage
                searchQuery={searchQuery}
                dateRange={dateRange}
                anomalies={anomalies}
                onSelectSection={setActiveSection}
              />
            );
          case 'cloud-cost-analysis':
            return (
              <CloudCostAnalysisPage
                searchQuery={searchQuery}
                dateRange={dateRange}
                onDateRangeChange={setDateRange}
              />
            );
          case 'unit-economics':
            return <UnitEconomicsPage searchQuery={searchQuery} />;
          case 'focus-explorer':
            return <FocusExplorerPage searchQuery={searchQuery} />;
          case 'anomaly-detection':
            return (
              <AnomalyDetectionPage
                anomalies={anomalies}
                onUpdateAnomalyStatus={handleUpdateAnomalyStatus}
                searchQuery={searchQuery}
              />
            );
          case 'cost-allocation':
            return <CostAllocationPage searchQuery={searchQuery} />;
          case 'reports':
            return (
              <ReportsPage
                dateRange={dateRange}
                searchQuery={searchQuery}
              />
            );
          case 'settings':
            return (
              <SettingsPage
                userProfile={userProfile}
                onUpdateUserProfile={setUserProfile}
              />
            );
          default:
            return (
              <OverviewPage
                searchQuery={searchQuery}
                dateRange={dateRange}
                anomalies={anomalies}
                onSelectSection={setActiveSection}
              />
            );
        }
      }}
    </AppShell>
  );
}

export default App;
