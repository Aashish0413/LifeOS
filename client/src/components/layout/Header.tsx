import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, ChevronDown, LogOut, Search, Settings as SettingsIcon, User as UserIcon, CheckCheck, Menu, X, Loader2, Clock3, CornerDownLeft } from 'lucide-react'
import { toast } from 'sonner'
import clsx from 'clsx'
import { useAuthStore } from '../../store/useAuthStore'
import { useUiStore } from '../../store/useUiStore'
import { useDebounce } from '../../hooks/useDebounce'
import { notificationApi, searchApi } from '../../services/endpoints'
import { errorMessage } from '../../services/api'
import type { AppNotification, SearchResponse, SearchResult, SearchType } from '../../types'

const RECENT_KEY = 'lifeos_recent_searches'
const FILTERS: Array<{ value: SearchType | 'all'; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'task', label: 'Tasks' },
  { value: 'note', label: 'Notes' },
  { value: 'event', label: 'Events' },
  { value: 'goal', label: 'Goals' },
  { value: 'routine', label: 'Routines' },
]

const TYPE_LABELS: Record<SearchType, string> = {
  task: 'Task', note: 'Note', event: 'Event', goal: 'Goal',
  milestone: 'Milestone', routine: 'Routine', income: 'Income', expense: 'Expense',
  taskCategory: 'Category', noteFolder: 'Folder', account: 'Account',
}

function readRecent(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string').slice(0, 5) : []
  } catch {
    return []
  }
}

function saveRecent(q: string) {
  const next = [q, ...readRecent().filter((item) => item.toLowerCase() !== q.toLowerCase())].slice(0, 5)
  localStorage.setItem(RECENT_KEY, JSON.stringify(next))
}

function highlight(text: string, query: string): ReactNode {
  const idx = text.toLowerCase().indexOf(query.toLowerCase())
  if (idx < 0) return text
  return (
    <>
      {text.slice(0, idx)}
      <mark className="rounded bg-[var(--accent-soft)] px-0.5 font-semibold text-[var(--accent)]">{text.slice(idx, idx + query.length)}</mark>
      {text.slice(idx + query.length)}
    </>
  )
}

export function Header() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const setMobileOpen = useUiStore((s) => s.setMobileOpen)
  const [query, setQuery] = useState('')
  const debounced = useDebounce(query, 220)
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState<SearchType | 'all'>('all')
  const [data, setData] = useState<SearchResponse>({ items: [], counts: {}, total: 0 })
  const [loading, setLoading] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [recent, setRecent] = useState<string[]>(readRecent)
  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const [unread, setUnread] = useState(0)
  const [notifOpen, setNotifOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const searchRef = useRef<HTMLDivElement>(null)
  const notifRef = useRef<HTMLDivElement>(null)
  const profileRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const requestSeq = useRef(0)

  const fullName = user?.profile?.fullName ?? user?.email?.split('@')[0] ?? 'User'
  const initials = fullName.split(/\s+/).slice(0, 2).map((x) => x[0]?.toUpperCase()).join('')
  const trimmed = debounced.trim()

  const loadNotifications = useCallback(() => {
    notificationApi.list().then((r) => { setNotifications(r.items); setUnread(r.unreadCount) }).catch(() => {})
  }, [])
  useEffect(() => { loadNotifications() }, [loadNotifications])

  useEffect(() => {
    if (trimmed.length < 2) {
      setData({ items: [], counts: {}, total: 0 })
      setLoading(false)
      return
    }
    const controller = new AbortController()
    const seq = ++requestSeq.current
    setLoading(true)
    searchApi.global(trimmed, {
      types: filter === 'all' ? undefined : [filter],
      signal: controller.signal,
    }).then((res) => {
      if (seq !== requestSeq.current) return
      setData(res)
      setActiveIndex(-1)
    }).catch((err) => {
      if (controller.signal.aborted || seq !== requestSeq.current) return
      setData({ items: [], counts: {}, total: 0 })
      toast.error(errorMessage(err))
    }).finally(() => {
      if (seq === requestSeq.current) setLoading(false)
    })
    return () => controller.abort()
  }, [trimmed, filter])

  const visibleItems = useMemo(() => {
    const ordered = [...data.items].sort((a, b) => b.score - a.score)
    return filter === 'all' ? ordered : ordered.filter((item) => item.type === filter)
  }, [data.items, filter])

  const groups = useMemo(() => {
    const map = new Map<SearchType, SearchResult[]>()
    for (const item of visibleItems) {
      const list = map.get(item.type) ?? []
      list.push(item)
      map.set(item.type, list)
    }
    return Array.from(map.entries())
  }, [visibleItems])

  const selectResult = (item: SearchResult) => {
    saveRecent(query.trim())
    setRecent(readRecent())
    setOpen(false)
    setQuery('')
    setActiveIndex(-1)
    navigate(item.url, { state: { focusId: item.id } })
  }

  const selectRecent = (q: string) => {
    setQuery(q)
    setFilter('all')
    setOpen(true)
    inputRef.current?.focus()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setOpen(false)
      inputRef.current?.blur()
      return
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!visibleItems.length) return
      e.preventDefault()
      setActiveIndex((prev) => {
        const delta = e.key === 'ArrowDown' ? 1 : -1
        return (prev + delta + visibleItems.length) % visibleItems.length
      })
      setOpen(true)
      return
    }
    if (e.key === 'Enter') {
      if (activeIndex >= 0 && visibleItems[activeIndex]) {
        e.preventDefault()
        selectResult(visibleItems[activeIndex])
      } else if (query.trim().length >= 2) {
        saveRecent(query.trim())
        setRecent(readRecent())
      }
    }
  }

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setOpen(false)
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
    navigate('/login', { replace: true })
  }

  const counts = data.counts as Partial<Record<SearchType | 'all', number>>
  const showPanel = open && (query.trim().length >= 2 || recent.length > 0)
  let flatIndex = -1

  return (
    <header className="sticky top-0 z-30 flex h-[68px] items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)]/95 px-4 backdrop-blur sm:px-6">
      <div className="flex items-center gap-3">
        <button onClick={() => setMobileOpen(true)} className="rounded-xl p-2 text-[var(--muted)] hover:bg-[var(--surface-subtle)] lg:hidden" aria-label="Open menu">
          <Menu size={20} />
        </button>
        <div ref={searchRef} className="relative w-[190px] sm:w-[300px] md:w-[380px]">
          {loading ? <Loader2 size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 animate-spin text-[var(--muted)]" />
            : <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />}
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => { setQuery(e.target.value); setOpen(true); setActiveIndex(-1) }}
            onFocus={() => setOpen(true)}
            onKeyDown={onKeyDown}
            placeholder="Search tasks, notes, events…"
            aria-label="Global search"
            aria-expanded={showPanel}
            className="input h-9 pl-9 pr-8 text-[13px]"
          />
          {query && <button onClick={() => { setQuery(''); setActiveIndex(-1); inputRef.current?.focus() }} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--muted)]" aria-label="Clear search"><X size={14} /></button>}
          {showPanel && (
            <div className="absolute left-0 top-[42px] z-50 w-full min-w-[280px] overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-xl">
              {query.trim().length < 2 ? (
                <div className="py-1.5">
                  <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">Recent searches</p>
                  {recent.map((q) => (
                    <button key={q} onClick={() => selectRecent(q)} className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-[13px] hover:bg-[var(--surface-subtle)]">
                      <Clock3 size={14} className="text-[var(--muted)]" /><span className="truncate">{q}</span>
                    </button>
                  ))}
                  <p className="border-t border-[var(--border)] px-3 py-2 text-[11px] text-[var(--muted)]">Type at least 2 characters to search everything</p>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-1 overflow-x-auto border-b border-[var(--border)] px-2 py-2">
                    {FILTERS.map((f) => {
                      const count = f.value === 'all' ? data.total : counts[f.value] ?? 0
                      return (
                        <button key={f.value} onClick={() => setFilter(f.value)}
                          className={clsx('shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-medium transition', filter === f.value ? 'bg-[var(--accent)] text-white' : 'text-[var(--muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)]')}>
                          {f.label}{count > 0 && <span className="ml-1 opacity-70">{count}</span>}
                        </button>
                      )
                    })}
                  </div>
                  <div className="scrollbar-thin max-h-[400px] overflow-y-auto py-1">
                    {loading && visibleItems.length === 0 ? (
                      <p className="px-3 py-6 text-center text-[12px] text-[var(--muted)]">Searching…</p>
                    ) : visibleItems.length === 0 ? (
                      <p className="px-3 py-6 text-center text-[12px] text-[var(--muted)]">No matches for “{query.trim()}”</p>
                    ) : groups.map(([type, items]) => (
                      <div key={type}>
                        <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">{TYPE_LABELS[type]}</p>
                        {items.map((item) => {
                          flatIndex++
                          const index = flatIndex
                          return (
                            <button key={`${item.type}-${item.id}`} onMouseEnter={() => setActiveIndex(index)} onClick={() => selectResult(item)}
                              className={clsx('flex w-full items-start justify-between gap-2 px-3 py-2 text-left transition', activeIndex === index ? 'bg-[var(--surface-subtle)]' : 'hover:bg-[var(--surface-subtle)]')}>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-[13px] font-medium text-[var(--ink)]">{highlight(item.title, query.trim())}</p>
                                {item.description && <p className="mt-0.5 truncate text-[11px] text-[var(--muted)]">{highlight(item.description, query.trim())}</p>}
                                {item.meta && <p className="mt-0.5 truncate text-[10px] text-[var(--muted)]">{item.meta}</p>}
                              </div>
                              {activeIndex === index ? <CornerDownLeft size={13} className="mt-1 shrink-0 text-[var(--muted)]" /> : <span className="badge badge-green shrink-0">{TYPE_LABELS[item.type]}</span>}
                            </button>
                          )
                        })}
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center justify-between border-t border-[var(--border)] px-3 py-1.5 text-[10px] text-[var(--muted)]">
                    <span>↑↓ to navigate · ↵ to open</span>
                    <span>{data.total} match{data.total === 1 ? '' : 'es'}</span>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <div ref={notifRef} className="relative">
          <button onClick={() => setNotifOpen((v) => !v)} className="relative grid h-9 w-9 place-items-center rounded-xl text-[var(--muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)]" aria-label="Notifications">
            <Bell size={18} />
            {unread > 0 && <span className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-[#EF4444] px-1 text-[10px] font-semibold text-white">{unread > 9 ? '9+' : unread}</span>}
          </button>
          {notifOpen && (
            <div className="absolute right-0 top-[44px] z-50 w-[320px] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xl">
              <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
                <span className="text-[15px] font-semibold">Notifications</span>
                {unread > 0 && <button onClick={markAllRead} className="flex items-center gap-1 text-[11px] font-medium text-[var(--accent)]"><CheckCheck size={13} /> Mark all read</button>}
              </div>
              <div className="scrollbar-thin max-h-[340px] overflow-y-auto">
                {notifications.length === 0 ? <p className="px-4 py-8 text-center text-[12px] text-[var(--muted)]">You're all caught up.</p> : notifications.map((n) => (
                  <button key={n.id} onClick={async () => { if (!n.isRead) { try { await notificationApi.markRead(n.id); loadNotifications() } catch {} } if (n.link) navigate(n.link); setNotifOpen(false) }}
                    className={clsx('flex w-full gap-3 border-b border-[var(--border)] px-4 py-3 text-left last:border-0 hover:bg-[var(--surface-subtle)]', !n.isRead && 'bg-[var(--accent-soft)]')}>
                    <span className={clsx('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.isRead ? 'bg-transparent' : 'bg-[var(--accent)]')} />
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold">{n.title}</p>
                      <p className="mt-0.5 text-[12px] text-[var(--muted)]">{n.message}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div ref={profileRef} className="relative">
          <button onClick={() => setProfileOpen((v) => !v)} className="flex items-center gap-2.5 rounded-xl p-1 pr-2 hover:bg-[var(--surface-subtle)]">
            <div className="grid h-9 w-9 place-items-center overflow-hidden rounded-full bg-[var(--accent-soft)] text-[12px] font-semibold text-[var(--accent)]">
              {user?.profile?.avatarUrl ? <img src={user.profile.avatarUrl} alt="" className="h-full w-full object-cover" loading="lazy" decoding="async" /> : initials || 'U'}
            </div>
            <div className="hidden text-left sm:block">
              <p className="max-w-[120px] truncate text-[13px] font-semibold leading-tight">{fullName}</p>
              <p className="text-[11px] text-[var(--muted)]">Personal workspace</p>
            </div>
            <ChevronDown size={14} className="text-[var(--muted)]" />
          </button>
          {profileOpen && (
            <div className="absolute right-0 top-[46px] z-50 w-52 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] py-1.5 shadow-xl">
              <button onClick={() => { navigate('/settings'); setProfileOpen(false) }} className="flex w-full items-center gap-2.5 px-3.5 py-2 text-[13px] font-medium hover:bg-[var(--surface-subtle)]"><UserIcon size={15} /> Profile</button>
              <button onClick={() => { navigate('/settings'); setProfileOpen(false) }} className="flex w-full items-center gap-2.5 px-3.5 py-2 text-[13px] font-medium hover:bg-[var(--surface-subtle)]"><SettingsIcon size={15} /> Settings</button>
              <div className="my-1 border-t border-[var(--border)]" />
              <button onClick={handleLogout} className="flex w-full items-center gap-2.5 px-3.5 py-2 text-[13px] font-medium text-[#DC2626] hover:bg-[#FEECEC]"><LogOut size={15} /> Log out</button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
