import { NavLink, Outlet } from 'react-router-dom'
import {
  Activity, CalendarDays, CheckSquare, CircleDollarSign, Goal,
  LayoutDashboard, NotebookPen, Settings, Sparkles, Repeat2
} from 'lucide-react'

const navigation = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
  { label: 'Schedule', to: '/schedule', icon: CalendarDays },
  { label: 'Tasks', to: '/tasks', icon: CheckSquare },
  { label: 'Routines', to: '/routines', icon: Repeat2 },
  { label: 'Finance', to: '/finance', icon: CircleDollarSign },
  { label: 'Goals', to: '/goals', icon: Goal },
  { label: 'Notes', to: '/notes', icon: NotebookPen },
  { label: 'Analytics', to: '/analytics', icon: Activity },
]

export function MainLayout() {
  return (
    <div className="min-h-screen bg-app md:flex">
      <aside className="sidebar">
        <div className="mb-10 flex items-center gap-3 px-3">
          <div className="grid size-10 place-items-center rounded-2xl bg-ink text-white"><Sparkles size={19} /></div>
          <div><p className="font-semibold tracking-tight">LifeOS</p><p className="text-xs text-muted">A calmer way to live</p></div>
        </div>
        <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">Workspace</p>
        <nav className="space-y-1">
          {navigation.map(({ label, to, icon: Icon }) => (
            <NavLink key={to} to={to} className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}>
              <Icon size={18} strokeWidth={1.8} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto pt-8">
          <NavLink to="/settings" className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}>
            <Settings size={18} strokeWidth={1.8} /><span>Settings</span>
          </NavLink>
          <div className="mt-6 rounded-2xl bg-soft p-4">
            <p className="text-sm font-medium">One step at a time.</p>
            <p className="mt-1 text-xs leading-5 text-muted">Make space for what matters today.</p>
          </div>
        </div>
      </aside>
      <main className="min-w-0 flex-1">
        <header className="topbar">
          <div><p className="text-sm text-muted">Your personal workspace</p></div>
          <div className="flex items-center gap-3"><span className="hidden text-sm text-muted sm:block">Good things take time</span><div className="avatar">A</div></div>
        </header>
        <div className="page-shell"><Outlet /></div>
      </main>
    </div>
  )
}
