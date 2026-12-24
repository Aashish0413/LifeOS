import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, ChevronDown, LogOut, Search, Settings as SettingsIcon, User as UserIcon, CheckCheck, Menu, X } from 'lucide-react'
import { toast } from 'sonner'
import clsx from 'clsx'
import { useAuthStore } from '../../store/useAuthStore'
import { useUiStore } from '../../store/useUiStore'
import { useDebounce } from '../../hooks/useDebounce'
import { notificationApi, taskApi, scheduleApi, noteApi, goalApi } from '../../services/endpoints'
import { errorMessage } from '../../services/api'
import type { AppNotification } from '../../types'

interface SearchResult { id: string; title: string; type: string; to: string }

export function Header() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const setMobileOpen = useUiStore((s) => s.setMobileOpen)
  const [query, setQuery] = useState('')
  const debounced = useDebounce(query, 250)
  const [results, setResults] = useState<SearchResult[]>([])
  const [searchOpen, setSearchOpen] = useState(false)
  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const [unread, setUnread] = useState(0)
  const [notifOpen, setNotifOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const searchRef = useRef<HTMLDivElement>(null)
  const notifRef = useRef<HTMLDivElement>(null)
  const profileRef = useRef<HTMLDivElement>(null)

  const fullName = user?.profile?.fullName ?? user?.email?.split('@')[0] ?? 'User'
  const initials = fullName.split(/\s+/).slice(0, 2).map((x) => x[0]?.toUpperCase()).join('')

  const loadNotifications = () => {
    notificationApi.list().then((r) => { setNotifications(r.items); setUnread(r.unreadCount) }).catch(() => {})
  }
  useEffect(() => { loadNotifications() }, [])

  useEffect(() => {
    if (debounced.trim().length < 2) { setResults([]); return }
    const q = debounced.trim()
    Promise.allSettled([
      taskApi.list({ search: q }),
      scheduleApi.listEvents({ search: q }),
      noteApi.list({ search: q }),
      goalApi.list({ search: q }),
    ]).then(([tasks, events, notes, goals]) => {
      const out: SearchResult[] = []
      if (tasks.status === 'fulfilled') tasks.value.slice(0, 4).forEach((t) => out.push({ id: t.id, title: t.title, type: 'Task', to: '/tasks' }))
      if (events.status === 'fulfilled') events.value.slice(0, 4).forEach((e) => out.push({ id: e.id, title: e.title, type: 'Event', to: '/schedule' }))
      if (notes.status === 'fulfilled') notes.value.slice(0, 4).forEach((n) => out.push({ id: n.id, title: n.title, type: 'Note', to: '/notes' }))
      if (goals.status === 'fulfilled') goals.value.slice(0, 4).forEach((g) => out.push({ id: g.id, title: g.title, type: 'Goal', to: '/goals' }))
      setResults(out)
      setSearchOpen(true)
    })
  }, [debounced])

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setSearchOpen(false)
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false)
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const markAllRead = async () => {
    try { await notificationApi.markAllRead(); loadNotifications(); toast.success('All notifications marked as read') }
    catch (e) { toast.error(errorMessage(e)) }
  }

  const handleLogout = async () => {
    await logout()
    toast.success('Logged out successfully')
    navigate('/login')
  }

  return (
    <header className="sticky top-0 z-30 flex h-[68px] items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)]/95 px-4 backdrop-blur sm:px-6">
      <div className="flex items-center gap-3">
        <button onClick={() => setMobileOpen(true)} className="rounded-xl p-2 text-[var(--muted)] hover:bg-[var(--surface-subtle)] lg:hidden" aria-label="Open menu">
          <Menu size={20} />
        </button>
        <div ref={searchRef} className="relative w-[190px] sm:w-[280px] md:w-[340px]">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
          <input
            value={query}
            onChange={(e) => { setQuery(e.target.value); setSearchOpen(true) }}
            onFocus={() => setSearchOpen(true)}
            placeholder="Search anything..."
            className="input h-9 pl-9 pr-8 text-xs"
          />
          {query && <button onClick={() => { setQuery(''); setResults([]) }} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--muted)]"><X size={13} /></button>}
          {searchOpen && query.trim().length >= 2 && (
            <div className="absolute left-0 top-[42px] z-50 w-full overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] py-1 shadow-xl">
              <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">Search results</p>
              {results.length === 0 ? <p className="px-3 py-3 text-xs text-[var(--muted)]">No matches found</p> : results.map((r) => (
                <button key={`${r.type}-${r.id}`} onClick={() => { navigate(r.to); setSearchOpen(false); setQuery('') }}
                  className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-[var(--surface-subtle)]">
                  <span className="truncate font-medium">{r.title}</span>
                  <span className="badge badge-green shrink-0">{r.type}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <div ref={notifRef} className="relative">
          <button onClick={() => setNotifOpen((v) => !v)} className="relative grid h-9 w-9 place-items-center rounded-xl text-[var(--muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)]" aria-label="Notifications">
            <Bell size={18} />
            {unread > 0 && <span className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-[#EF4444] px-1 text-[9px] font-bold text-white">{unread > 9 ? '9+' : unread}</span>}
          </button>
          {notifOpen && (
            <div className="absolute right-0 top-[44px] z-50 w-[320px] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xl">
              <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
                <span className="text-sm font-bold">Notifications</span>
                {unread > 0 && <button onClick={markAllRead} className="flex items-center gap-1 text-[11px] font-semibold text-[#0D9568]"><CheckCheck size={13} /> Mark all read</button>}
              </div>
              <div className="scrollbar-thin max-h-[340px] overflow-y-auto">
                {notifications.length === 0 ? <p className="px-4 py-8 text-center text-xs text-[var(--muted)]">You're all caught up.</p> : notifications.map((n) => (
                  <button key={n.id} onClick={async () => { if (!n.isRead) { try { await notificationApi.markRead(n.id); loadNotifications() } catch {} } if (n.link) navigate(n.link); setNotifOpen(false) }}
                    className={clsx('flex w-full gap-3 border-b border-[var(--border)] px-4 py-3 text-left last:border-0 hover:bg-[var(--surface-subtle)]', !n.isRead && 'bg-[#F0F8F3]')}>
                    <span className={clsx('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.isRead ? 'bg-transparent' : 'bg-[#0D9568]')} />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold">{n.title}</p>
                      <p className="mt-0.5 text-[11px] text-[var(--muted)]">{n.message}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div ref={profileRef} className="relative">
          <button onClick={() => setProfileOpen((v) => !v)} className="flex items-center gap-2.5 rounded-xl p-1 pr-2 hover:bg-[var(--surface-subtle)]">
            <div className="grid h-9 w-9 place-items-center overflow-hidden rounded-full bg-[#E1F3E9] text-xs font-bold text-[#075B43]">
              {user?.profile?.avatarUrl ? <img src={user.profile.avatarUrl} alt="" className="h-full w-full object-cover" /> : initials || 'U'}
            </div>
            <div className="hidden text-left sm:block">
              <p className="max-w-[120px] truncate text-xs font-semibold leading-tight">{fullName}</p>
              <p className="text-[10px] text-[var(--muted)]">Personal workspace</p>
            </div>
            <ChevronDown size={14} className="text-[var(--muted)]" />
          </button>
          {profileOpen && (
            <div className="absolute right-0 top-[46px] z-50 w-52 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] py-1.5 shadow-xl">
              <button onClick={() => { navigate('/settings'); setProfileOpen(false) }} className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium hover:bg-[var(--surface-subtle)]"><UserIcon size={15} /> Profile</button>
              <button onClick={() => { navigate('/settings'); setProfileOpen(false) }} className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium hover:bg-[var(--surface-subtle)]"><SettingsIcon size={15} /> Settings</button>
              <div className="my-1 border-t border-[var(--border)]" />
              <button onClick={handleLogout} className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-[#DC2626] hover:bg-[#FEECEC]"><LogOut size={15} /> Log out</button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
