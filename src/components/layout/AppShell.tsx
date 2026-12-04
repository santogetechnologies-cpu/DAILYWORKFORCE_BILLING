import React, { useState } from 'react';
import { Sidebar } from './Sidebar';
import { Header } from './Header';

interface AppShellProps {
  children: React.ReactNode;
  onOpenNewWorker?: () => void;
  onOpenNewAllotment?: () => void;
  onOpenNewAdvance?: () => void;
}

export const AppShell: React.FC<AppShellProps> = ({
  children,
  onOpenNewWorker,
  onOpenNewAllotment,
  onOpenNewAdvance,
}) => {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="min-h-screen bg-[var(--erp-bg-main)] text-[var(--erp-text-primary)] flex transition-colors duration-200">
      <Sidebar collapsed={collapsed} setCollapsed={setCollapsed} />
      <div
        className={`flex-1 flex flex-col transition-all duration-300 min-w-0 ${
          collapsed ? 'ml-20' : 'ml-64'
        }`}
      >
        <Header
          sidebarCollapsed={collapsed}
          onOpenNewWorker={onOpenNewWorker}
          onOpenNewAllotment={onOpenNewAllotment}
          onOpenNewAdvance={onOpenNewAdvance}
        />
        <main className="flex-1 mt-16 p-5 sm:p-7 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
