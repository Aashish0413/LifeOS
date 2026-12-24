import { Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { Header } from './Header'
import { useUiStore } from '../../store/useUiStore'
import clsx from 'clsx'

export function MainLayout() {
  const collapsed = useUiStore((s) => s.sidebarCollapsed)
  return (
    <div className="min-h-screen bg-[var(--app-bg)]">
      <Sidebar />
      <div className={clsx('flex min-h-screen flex-col transition-all duration-200', collapsed ? 'lg:pl-[76px]' : 'lg:pl-[200px]')}>
        <Header />
        <main className="mx-auto w-full max-w-[1520px] flex-1 px-4 py-6 sm:px-6 lg:px-7">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
