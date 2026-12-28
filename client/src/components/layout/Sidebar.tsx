import { NavLink, useLocation } from 'react-router-dom'
import {
  LayoutDashboard, CalendarDays, ListTodo, Repeat2, Wallet, Target,
  StickyNote, BarChart3, Settings, PanelLeftClose, PanelLeftOpen, X, Menu,
} from 'lucide-react'
import clsx from 'clsx'
import { useUiStore } from '../../store/useUiStore'

export const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/schedule', label: 'Schedule', icon: CalendarDays },
  { to: '/tasks', label: 'Tasks', icon: ListTodo },
  { to: '/routines', label: 'Routines', icon: Repeat2 },
  { to: '/finance', label: 'Finance', icon: Wallet },
  { to: '/goals', label: 'Goals', icon: Target },
  { to: '/notes', label: 'Notes', icon: StickyNote },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
]

const PREFETCH: Record<string, () => Promise<unknown>> = {
  '/dashboard': () => import('../../pages/dashboard/DashboardPage'),
  '/schedule': () => import('../../pages/schedule/SchedulePage'),
  '/tasks': () => import('../../pages/tasks/TasksPage'),
  '/routines': () => import('../../pages/routines/RoutinesPage'),
  '/finance': () => import('../../pages/finance/FinancePage'),
  '/goals': () => import('../../pages/goals/GoalsPage'),
  '/notes': () => import('../../pages/notes/NotesPage'),
  '/analytics': () => import('../../pages/analytics/AnalyticsPage'),
  '/settings': () => import('../../pages/settings/SettingsPage'),
}

const prefetched = new Set<string>()
function prefetchRoute(to: string) {
  if (prefetched.has(to)) return
  prefetched.add(to)
  void PREFETCH[to]?.().catch(() => prefetched.delete(to))
}

export function Sidebar() {
  const collapsed = useUiStore((s) => s.sidebarCollapsed)
  const toggleCollapsed = useUiStore((s) => s.toggleCollapsed)
  const mobileOpen = useUiStore((s) => s.mobileOpen)
  const setMobileOpen = useUiStore((s) => s.setMobileOpen)
  const location = useLocation()

  return (
    <>
      {mobileOpen && <div className="fixed inset-0 z-40 bg-[#06231A]/50 lg:hidden" onClick={() => setMobileOpen(false)} />}
      <aside className={clsx(
        'fixed inset-y-0 left-0 z-50 flex flex-col bg-[#064E3B] text-white transition-all duration-200',
        collapsed ? 'w-[76px]' : 'w-[200px]',
        mobileOpen ? 'translate-x-0 w-[220px]' : '-translate-x-full lg:translate-x-0',
      )}>
        <div className="flex h-[72px] items-center justify-between px-4">
          <NavLink to="/dashboard" onClick={() => setMobileOpen(false)} className="flex items-center gap-2.5 overflow-hidden">
            <img src="/assets/logo/lifeos-logo-white.svg" alt="LifeOS" className="h-8 w-auto shrink-0" />
            {collapsed && !mobileOpen && <span className="sr-only">LifeOS</span>}
          </NavLink>
          <button onClick={() => setMobileOpen(false)} className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 lg:hidden" aria-label="Close menu">
            <X size={18} />
          </button>
        </div>

        <nav className="scrollbar-thin flex-1 space-y-1 overflow-y-auto px-3 py-3">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
            const active = location.pathname === to || location.pathname.startsWith(`${to}/`)
            return (
              <NavLink
                key={to}
                to={to}
                title={collapsed && !mobileOpen ? label : undefined}
                onClick={() => setMobileOpen(false)}
                onMouseEnter={() => prefetchRoute(to)}
                onFocus={() => prefetchRoute(to)}
                className={clsx(
                  'flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all',
                  active ? 'bg-[#0D9568] text-white shadow-[0_4px_12px_rgba(0,0,0,0.12)]' : 'text-[#B9D9CA] hover:bg-white/10 hover:text-white',
                  collapsed && !mobileOpen && 'justify-center px-0',
                )}
              >
                <Icon size={17} strokeWidth={active ? 2.2 : 1.9} className="shrink-0" />
                {(!collapsed || mobileOpen) && <span className="truncate">{label}</span>}
              </NavLink>
            )
          })}
        </nav>

        {(!collapsed || mobileOpen) && (
          <div className="px-3 pb-3">
            <div className="relative overflow-hidden rounded-2xl bg-[#E1F3E9] p-3.5 text-[#064E3B]">
              <img src="/assets/dashboard/dashboard-plant.png" alt="" width={80} height={80} loading="lazy" decoding="async" className="pointer-events-none absolute -bottom-3 -right-2 h-20 w-20 object-contain opacity-90" />
              <p className="relative text-[13px] font-extrabold leading-tight tracking-tight">Dream Big</p>
              <p className="relative text-[13px] font-extrabold leading-tight tracking-tight">Achieve More</p>
              <p className="relative mt-1.5 text-[10px] font-medium text-[#0D9568]">Focus. Plan. Achieve.</p>
            </div>
          </div>
        )}

        <div className="border-t border-white/10 px-3 py-2.5">
          <button onClick={toggleCollapsed} className={clsx('hidden w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#B9D9CA] hover:bg-white/10 hover:text-white lg:flex', collapsed && 'justify-center px-0')}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
            {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            {!collapsed && <span>Collapse</span>}
          </button>
          <button onClick={() => setMobileOpen(true)} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#B9D9CA] hover:bg-white/10 lg:hidden">
            <Menu size={16} /> <span>Menu</span>
          </button>
        </div>
      </aside>
    </>
  )
}
