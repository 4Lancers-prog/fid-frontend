import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

export function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  return (
    <div className="relative h-screen overflow-hidden bg-gradient-to-br from-brand-50 via-slate-50 to-sky-50">
      {/* Ambient colour mesh behind the frosted-glass UI. */}
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -left-20 -top-24 h-96 w-96 rounded-full bg-brand-300/40 blur-3xl" />
        <div className="absolute left-1/3 top-10 h-80 w-80 rounded-full bg-sky-300/30 blur-3xl" />
        <div className="absolute right-0 top-1/3 h-96 w-96 rounded-full bg-gold-200/40 blur-3xl" />
        <div className="absolute bottom-0 left-1/4 h-80 w-[36rem] rounded-full bg-brand-200/30 blur-3xl" />
      </div>
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      {/* Content is offset by the fixed sidebar's width on desktop. */}
      <div className="flex h-full min-w-0 flex-col lg:pl-72">
        <Topbar onMenu={() => setSidebarOpen(true)} />
        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
