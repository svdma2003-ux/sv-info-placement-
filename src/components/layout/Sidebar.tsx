import {
  BarChart3,
  BookOpen,
  Briefcase,
  Building2,
  CalendarClock,
  FileCheck2,
  GraduationCap,
  LayoutDashboard,
  PhoneCall,
  X,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import type { NavSection } from '../../types/crm';

interface NavItem {
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'students', label: 'Students', icon: GraduationCap },
  { id: 'courses', label: 'Courses', icon: BookOpen },
  { id: 'companies', label: 'Companies', icon: Building2 },
  { id: 'vacancies', label: 'Job Vacancies', icon: Briefcase },
  { id: 'resumes', label: 'Resume Sharing', icon: FileCheck2 },
  { id: 'interviews', label: 'Interviews', icon: CalendarClock },
  { id: 'followups', label: 'HR Follow-ups', icon: PhoneCall },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
];

interface SidebarProps {
  activeSection: NavSection;
  onSelect: (section: NavSection) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  counts: {
    students: number;
    activeCourses: number;
    openVacancies: number;
    pendingFollowUps: number;
  };
}

function SvLogoMark() {
  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="6" fill="#DC2626" />
      <path
        d="M8.5 11.5C8.5 9.843 9.843 8.5 11.5 8.5H15.5V11H11.5C11.224 11 11 11.224 11 11.5V13.2C11 13.476 11.224 13.7 11.5 13.7H13.5C15.157 13.7 16.5 15.043 16.5 16.7V20.5C16.5 22.157 15.157 23.5 13.5 23.5H8.5V21H13.5C13.776 21 14 20.776 14 20.5V16.7C14 16.424 13.776 16.2 13.5 16.2H11.5C9.843 16.2 8.5 14.857 8.5 13.2V11.5Z"
        fill="white"
      />
      <path
        d="M17.6 8.5H20.3L22.2 19.2L24.1 8.5H26.7L23.7 23.5H20.7L17.6 8.5Z"
        fill="white"
      />
    </svg>
  );
}

export function Sidebar({
  activeSection,
  onSelect,
  mobileOpen,
  onCloseMobile,
  counts,
}: SidebarProps) {
  const getCount = (id: NavSection): number | null => {
    switch (id) {
      case 'students':
        return counts.students;
      case 'courses':
        return counts.activeCourses;
      case 'vacancies':
        return counts.openVacancies;
      case 'followups':
        return counts.pendingFollowUps > 0 ? counts.pendingFollowUps : null;
      default:
        return null;
    }
  };

  const navContent = (
    <div className="flex h-full flex-col bg-[#0F1E3A] text-white">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
        <div className="flex items-center gap-3 min-w-0">
          <SvLogoMark />
          <div className="min-w-0">
            <div className="text-base font-bold tracking-tight leading-tight text-white whitespace-nowrap truncate">
              SV InfoTech
            </div>
            <div className="text-[11px] font-medium text-slate-300 leading-tight whitespace-nowrap truncate">
              Placement CRM
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-md p-1.5 text-slate-300 hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 crm-scroll" aria-label="Primary CRM Navigation">
        <ul className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            const count = getCount(item.id);
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    onSelect(item.id);
                    onCloseMobile();
                  }}
                  className={cn(
                    'flex w-full items-center justify-between gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap',
                    isActive
                      ? 'bg-[#DC2626] text-white'
                      : 'text-slate-200 hover:bg-[#1A3059] hover:text-white',
                  )}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {count !== null && (
                    <span
                      className={cn(
                        'text-xs font-mono tabular-nums shrink-0',
                        isActive ? 'text-white/90' : 'text-slate-400',
                      )}
                    >
                      {count}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-white/10 px-5 py-3.5 text-xs text-slate-300">
        <p className="font-medium text-white truncate">Placement Operations</p>
        <p className="mt-0.5 text-slate-400 truncate">SV InfoTech Training & Careers</p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64 no-print">
        {navContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#091326]/60 lg:hidden no-print"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      {/* Mobile Drawer */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-64 transform transition-transform duration-200 ease-out lg:hidden no-print',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        {navContent}
      </aside>
    </>
  );
}
