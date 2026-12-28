import { Menu } from 'lucide-react';
import type { ReactNode } from 'react';

interface TopHeaderProps {
  title: string;
  subtitle: string;
  onOpenMenu: () => void;
  primaryAction?: ReactNode;
}

export function TopHeader({ title, subtitle, onOpenMenu, primaryAction }: TopHeaderProps) {
  return (
    <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6 lg:px-8 no-print">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMenu}
          className="rounded-md border border-slate-200 p-2 text-[#0F1E3A] hover:bg-slate-50 lg:hidden shrink-0"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-bold text-[#0F1E3A] leading-tight truncate">
            {title}
          </h1>
          <p className="hidden sm:block text-xs text-slate-500 mt-0.5 truncate">{subtitle}</p>
        </div>
      </div>

      {primaryAction && <div className="flex items-center gap-2 shrink-0">{primaryAction}</div>}
    </header>
  );
}
