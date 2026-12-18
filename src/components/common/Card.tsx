import { ReactNode } from 'react';

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-white/60 bg-white/65 p-5 shadow-lg shadow-slate-900/5 ring-1 ring-black/5 backdrop-blur-xl ${className}`}>{children}</div>;
}
