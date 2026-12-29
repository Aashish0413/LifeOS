import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { User, Palette, Bell, Shield, Database, Info, Camera, LogOut, Download, Upload, Trash2 } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { toast } from 'sonner'
import { PageHeader, Card, Button, Field, Input, Textarea, Switch, Select, LoadingState, ErrorState, ConfirmDialog } from '../../components/ui'
import { useAuthStore } from '../../store/useAuthStore'
import { useUiStore } from '../../store/useUiStore'
import { settingsApi, authApi, userApi } from '../../services/endpoints'
import { downloadFile, errorMessage } from '../../services/api'
import type { UserProfile, UserSetting } from '../../types'

type Tab = 'profile' | 'appearance' | 'notifications' | 'privacy' | 'data' | 'about'
const tabs: Array<{id:Tab; label:string; icon: typeof User}> = [
  {id:'profile',label:'Profile',icon:User},
  {id:'appearance',label:'Appearance',icon:Palette},
  {id:'notifications',label:'Notifications',icon:Bell},
  {id:'privacy',label:'Privacy & Security',icon:Shield},
  {id:'data',label:'Data & Backup',icon:Database},
  {id:'about',label:'About',icon:Info},
]

export function SettingsPage() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const refreshUser = useAuthStore((s) => s.refreshUser)
  const [tab, setTab] = useState<Tab>('profile')
  const [setting, setSetting] = useState<UserSetting | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [sessions, setSessions] = useState<Array<{id:string; userAgent:string|null; ipAddress:string|null; createdAt:string; expiresAt:string}>>([])
  const [confirmLogoutAll, setConfirmLogoutAll] = useState(false)

  const load = async () => { setLoading(true); setErr(null); try { const res = await settingsApi.get(); setSetting(res.setting); setProfile(res.profile); setSessions(await settingsApi.sessions().catch(()=>[])) } catch(e){ setErr(errorMessage(e)) } finally { setLoading(false) } }
  useEffect(()=>{ load() }, [])

  const saveSettings = async (patch: Record<string, unknown>, ok='Settings saved') => { setSaving(true); try { const res = await settingsApi.update(patch); setSetting(res.setting); setProfile(res.profile); useUiStore.getState().setAppearance({ theme: res.setting.theme, accentColor: res.setting.accentColor, fontPreference: res.setting.fontPreference, sidebarCollapsed: res.setting.sidebarCollapsed }); await refreshUser(); toast.success(ok) } catch(e){ toast.error(errorMessage(e)) } finally { setSaving(false) } }

  const onProfileSave = async (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = new FormData(e.currentTarget); await saveSettings({ fullName:String(f.get('fullName')||''), phone:String(f.get('phone')||''), location:String(f.get('location')||''), bio:String(f.get('bio')||'') }, 'Profile updated') }

  const onAvatar = async (file?: File) => { if (!file) return; try { await userApi.uploadAvatar(file); toast.success('Avatar updated'); await load(); await refreshUser() } catch(e){ toast.error(errorMessage(e)) } }

  const onPassword = async (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = new FormData(e.currentTarget); const next = String(f.get('newPassword')||''); const confirm = String(f.get('confirmPassword')||''); if (next !== confirm) { toast.error('Passwords do not match'); return } try { await authApi.changePassword(String(f.get('currentPassword')||''), next, confirm); toast.success('Password changed. Please sign in again.'); await logout(); navigate('/login', { replace: true }) } catch(err){ toast.error(errorMessage(err)) } }

  const exportData = async (type: 'all'|'tasks'|'notes'|'finance'|'goals'|'events'|'routines', fmt: 'xlsx'|'json') => { try { await downloadFile(`/settings/export?type=${type}&format=${fmt}`, `lifeos-${type}.${fmt}`); toast.success('Export downloaded') } catch(e){ toast.error(errorMessage(e)) } }

  const restore = async (file?: File) => { if (!file) return; try { const text = await file.text(); const parsed = JSON.parse(text); await settingsApi.restore(parsed); toast.success('Backup restored') } catch(e){ toast.error(errorMessage(e)) } }

  const handleLogout = async () => { await logout(); toast.success('Logged out successfully'); navigate('/login', { replace: true }) }

  const logoutAll = async () => { try { await settingsApi.logoutAll(); toast.success('All sessions logged out'); setConfirmLogoutAll(false); await logout(); navigate('/login', { replace: true }) } catch(e){ toast.error(errorMessage(e)) } }

  if (loading && !setting) return <LoadingState label="Loading settings..." />
  if (err && !setting) return <ErrorState message={err} onRetry={load} />

  return (
    <div className="space-y-5">
      <PageHeader title="Settings" subtitle="Manage your profile, preferences, and account." />

      <div className="grid gap-4 xl:grid-cols-12">
        <Card className="xl:col-span-3 p-3">
          <div className="mb-4 flex items-center gap-3 rounded-xl bg-[var(--surface-subtle)] p-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-[#E1F3E9] text-sm font-bold text-[#075B43]">{profile?.avatarUrl ? <img src={profile.avatarUrl} alt="" width={80} height={80} loading="lazy" decoding="async" className="h-full w-full object-cover" /> : (profile?.fullName || user?.profile?.fullName || 'U').slice(0,1).toUpperCase()}</span>
            <div className="min-w-0"><p className="truncate text-sm font-bold">{profile?.fullName || user?.profile?.fullName}</p><p className="truncate text-[11px] text-[var(--muted)]">{user?.email}</p></div>
          </div>
          <nav className="space-y-1">
            {tabs.map((t) => { const Icon=t.icon; const active=tab===t.id; return <button key={t.id} onClick={()=>setTab(t.id)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium ${active ? 'bg-[#E1F3E9] text-[#075B43]' : 'text-[var(--muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)]'}`}><Icon size={16}/>{t.label}</button> })}
          </nav>
          <button onClick={handleLogout} className="mt-4 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium text-[#DC2626] hover:bg-[#FEECEC]"><LogOut size={16}/> Log out</button>
        </Card>

        <div className="xl:col-span-9 space-y-4">
          {tab === 'profile' && (
            <Card>
              <h2 className="section-title">Profile Information</h2>
              <p className="section-subtitle mb-5">Update your personal details.</p>
              <div className="mb-5 flex items-center gap-4">
                <span className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-full bg-[#E1F3E9] text-2xl font-bold text-[#075B43]">{profile?.avatarUrl ? <img src={profile.avatarUrl} alt="" width={80} height={80} loading="lazy" decoding="async" className="h-full w-full object-cover" /> : (profile?.fullName || 'U').slice(0,1).toUpperCase()}</span>
                <div>
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-xs font-semibold hover:bg-[var(--surface-subtle)]"><Camera size={14}/> Change photo<input type="file" accept="image/*" className="hidden" onChange={(e)=>onAvatar(e.target.files?.[0])} /></label>
                  <p className="mt-1 text-[11px] text-[var(--muted)]">PNG/JPG, max 5MB.</p>
                </div>
              </div>
              <form onSubmit={onProfileSave} className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <Field label="Full name"><Input name="fullName" defaultValue={profile?.fullName ?? ''} /></Field>
                  <Field label="Email" hint="Email cannot be changed here."><Input value={user?.email ?? ''} disabled /></Field>
                  <Field label="Phone"><Input name="phone" defaultValue={profile?.phone ?? ''} /></Field>
                  <Field label="Location"><Input name="location" defaultValue={profile?.location ?? ''} /></Field>
                </div>
                <Field label="Bio"><Textarea name="bio" defaultValue={profile?.bio ?? ''} /></Field>
                <div className="flex justify-end"><Button type="submit" loading={saving}>Save changes</Button></div>
              </form>
            </Card>
          )}

          {tab === 'appearance' && setting && (
            <Card>
              <h2 className="section-title">Appearance</h2>
              <p className="section-subtitle mb-5">Customize how LifeOS looks.</p>
              <div className="space-y-5">
                <Field label="Theme"><Select value={setting.theme} onChange={(e)=>saveSettings({theme:e.target.value})}><option value="LIGHT">Light</option><option value="DARK">Dark</option><option value="SYSTEM">System</option></Select></Field>
                <Field label="Accent color"><div className="flex items-center gap-3"><input type="color" value={setting.accentColor} onChange={(e)=>saveSettings({accentColor:e.target.value})} className="h-10 w-16 rounded-lg border border-[var(--border)] bg-white p-1" /><Input value={setting.accentColor} onChange={(e)=>setSetting({...setting, accentColor:e.target.value})} onBlur={()=>saveSettings({accentColor:setting.accentColor})} /></div></Field>
                <Field label="Font preference"><Select value={setting.fontPreference} onChange={(e)=>saveSettings({fontPreference:e.target.value})}><option value="Inter">Inter</option></Select></Field>
                <div className="flex items-center justify-between rounded-xl border border-[var(--border)] p-4"><div><p className="text-sm font-semibold">Collapsed sidebar</p><p className="text-xs text-[var(--muted)]">Keep the sidebar compact by default.</p></div><Switch checked={setting.sidebarCollapsed} onChange={(v)=>saveSettings({sidebarCollapsed:v})} /></div>
              </div>
            </Card>
          )}

          {tab === 'notifications' && setting && (
            <Card>
              <h2 className="section-title">Notifications</h2>
              <p className="section-subtitle mb-5">Choose what LifeOS reminds you about.</p>
              <div className="space-y-3">
                {[
                  ['taskReminders','Task reminders','Get notified about upcoming and overdue tasks'],
                  ['eventReminders','Event reminders','Reminders before scheduled events'],
                  ['routineReminders','Routine reminders','Daily nudges for your routines'],
                  ['goalReminders','Goal reminders','Progress reminders for active goals'],
                  ['dailySummary','Daily summary','A daily overview of your day'],
                  ['weeklySummary','Weekly summary','A weekly productivity recap'],
                ].map(([key,label,desc]) => (
                  <div key={key} className="flex items-center justify-between rounded-xl border border-[var(--border)] p-4">
                    <div><p className="text-sm font-semibold">{label}</p><p className="text-xs text-[var(--muted)]">{desc}</p></div>
                    <Switch checked={(setting as any)[key]} onChange={(v: boolean)=>saveSettings({[key]:v})} />
                  </div>
                ))}
              </div>
            </Card>
          )}

          {tab === 'privacy' && (
            <div className="space-y-4">
              <Card>
                <h2 className="section-title">Change Password</h2>
                <p className="section-subtitle mb-5">Use a strong password you don’t reuse elsewhere.</p>
                <form onSubmit={onPassword} className="max-w-md space-y-4">
                  <Field label="Current password" required><Input name="currentPassword" type="password" required /></Field>
                  <Field label="New password" required><Input name="newPassword" type="password" minLength={8} required /></Field>
                  <Field label="Confirm new password" required><Input name="confirmPassword" type="password" minLength={8} required /></Field>
                  <Button type="submit">Update password</Button>
                </form>
              </Card>
              <Card>
                <div className="flex items-start justify-between gap-4">
                  <div><h2 className="section-title">Active Sessions</h2><p className="section-subtitle">Devices currently signed in to your account.</p></div>
                  <Button variant="danger" size="sm" onClick={()=>setConfirmLogoutAll(true)}><LogOut size={14}/> Log out all</Button>
                </div>
                <div className="mt-4 space-y-2">
                  {sessions.length === 0 ? <p className="text-sm text-[var(--muted)]">No active sessions found.</p> : sessions.map((s) => (
                    <div key={s.id} className="flex items-center justify-between rounded-xl border border-[var(--border)] p-3">
                      <div><p className="text-sm font-medium">{s.userAgent?.slice(0,70) || 'Unknown device'}</p><p className="text-[11px] text-[var(--muted)]">{s.ipAddress || 'Unknown IP'} · Signed in {format(parseISO(s.createdAt), 'MMM d, yyyy p')}</p></div>
                      <span className="text-[11px] text-[var(--muted)]">Expires {format(parseISO(s.expiresAt), 'MMM d')}</span>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          )}

          {tab === 'data' && (
            <div className="space-y-4">
              <Card>
                <h2 className="section-title">Export Data</h2>
                <p className="section-subtitle mb-4">Download a backup of your LifeOS data.</p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {(['all','tasks','finance','goals','notes','routines'] as const).map((t) => (
                    <div key={t} className="rounded-xl border border-[var(--border)] p-4">
                      <p className="text-sm font-semibold capitalize">{t}</p>
                      <div className="mt-3 flex gap-2">
                        <Button size="sm" variant="secondary" onClick={()=>exportData(t,'xlsx')}><Download size={13}/> XLSX</Button>
                        <Button size="sm" variant="ghost" onClick={()=>exportData(t,'json')}>JSON</Button>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
              <Card>
                <h2 className="section-title">Restore Backup</h2>
                <p className="section-subtitle mb-4">Import a previously exported JSON backup.</p>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border)] bg-white px-4 py-2.5 text-sm font-semibold hover:bg-[var(--surface-subtle)]"><Upload size={15}/> Choose JSON backup<input type="file" accept="application/json,.json" className="hidden" onChange={(e)=>restore(e.target.files?.[0])} /></label>
                <p className="mt-3 flex items-start gap-2 text-[11px] text-[#B45309]"><Trash2 size={13} className="mt-0.5 shrink-0"/>Restoring merges/imports data from the backup file. Review the file before importing.</p>
              </Card>
            </div>
          )}

          {tab === 'about' && (
            <Card>
              <h2 className="section-title">About LifeOS</h2>
              <p className="section-subtitle mb-5">Your personal life operating system.</p>
              <div className="space-y-3 text-sm">
                <Row label="App" value="LifeOS" />
                <Row label="Version" value="1.0.0" />
                <Row label="Purpose" value="Personal management for schedule, tasks, routines, goals, notes, and finance." />
                <Row label="Support" value="Use your local project README and issue tracker for support." />
              </div>
              <div className="mt-6 rounded-xl bg-[#F0F8F3] p-4 text-xs text-[#075B43]">LifeOS is a personal-use system. Finance data is kept separate from the dashboard and available only in the Finance module.</div>
            </Card>
          )}
        </div>
      </div>

      <ConfirmDialog open={confirmLogoutAll} onClose={()=>setConfirmLogoutAll(false)} onConfirm={logoutAll} title="Log out all sessions" message="This will sign you out on all devices, including this one." />
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return <div className="flex gap-4 border-b border-[var(--border)] py-2 last:border-0"><span className="w-28 shrink-0 text-[var(--muted)]">{label}</span><span className="font-medium">{value}</span></div>
}
