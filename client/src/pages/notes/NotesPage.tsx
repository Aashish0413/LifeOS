import { useEffect, useMemo, useState } from 'react'
import { Plus, Search, FolderPlus, Pin, Archive, Trash2, Save, Folder as FolderIcon, Tag } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { toast } from 'sonner'
import { PageHeader, Card, Button, Input, Modal, Field, EmptyState, LoadingState, ErrorState, Badge, ConfirmDialog } from '../../components/ui'
import { noteApi } from '../../services/endpoints'
import { errorMessage } from '../../services/api'
import type { Note, NoteFolder } from '../../types'

export function NotesPage() {
  const [folders, setFolders] = useState<NoteFolder[]>([])
  const [notes, setNotes] = useState<Note[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [activeFolder, setActiveFolder] = useState<string>('all')
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [folderModal, setFolderModal] = useState(false)
  const [folderName, setFolderName] = useState('')
  const [deleteNoteId, setDeleteNoteId] = useState<string | null>(null)
  const [deleteFolderId, setDeleteFolderId] = useState<string | null>(null)
  const [draftTitle, setDraftTitle] = useState('')
  const [draftContent, setDraftContent] = useState('')
  const [lastSaved, setLastSaved] = useState<string | null>(null)

  const load = async (keepSelection = true) => { setLoading(true); setErr(null); try { const [f,n] = await Promise.all([noteApi.folders(), noteApi.list({ search: query || undefined, folderId: activeFolder !== 'all' && activeFolder !== 'archived' ? activeFolder : undefined, archived: activeFolder === 'archived' ? 'true' : 'false' })]); setFolders(f); setNotes(n); if (!keepSelection || !selectedId || !n.some(x=>x.id===selectedId)) setSelectedId(n[0]?.id ?? null) } catch(e){ setErr(errorMessage(e)) } finally { setLoading(false) } }
  useEffect(()=>{ load(false) }, [activeFolder])
  useEffect(()=>{ const t=setTimeout(()=>load(),300); return ()=>clearTimeout(t) }, [query])

  const selected = useMemo(()=> notes.find((n)=>n.id===selectedId) ?? null, [notes, selectedId])
  useEffect(()=>{ setDraftTitle(selected?.title ?? ''); setDraftContent(stripHtml(selected?.content ?? '')); setLastSaved(selected ? format(parseISO(selected.updatedAt), 'p') : null) }, [selected?.id])

  const createNote = async () => { try { const n = await noteApi.create({ title:'Untitled Note', content:'', folderId: activeFolder !== 'all' && activeFolder !== 'archived' ? activeFolder : null }); toast.success('Note created'); await load(); setSelectedId(n.id) } catch(e){ toast.error(errorMessage(e)) } }
  const saveNote = async () => { if (!selected) return; setSaving(true); try { await noteApi.update(selected.id, { title: draftTitle || 'Untitled Note', content: `<p>${escapeHtml(draftContent).replace(/\n/g,'<br/>')}</p>` }); setLastSaved(format(new Date(),'p')); toast.success('Note saved'); await load() } catch(e){ toast.error(errorMessage(e)) } finally { setSaving(false) } }
  // autosave debounce
  useEffect(()=>{ if (!selected) return; const t=setTimeout(async ()=>{ if (draftTitle !== selected.title || draftContent !== stripHtml(selected.content)) { try { await noteApi.update(selected.id,{ title:draftTitle || 'Untitled Note', content:`<p>${escapeHtml(draftContent).replace(/\n/g,'<br/>')}</p>` }); setLastSaved(format(new Date(),'p')); setNotes((prev)=>prev.map((n)=>n.id===selected.id ? {...n, title:draftTitle||'Untitled Note', content:`<p>${escapeHtml(draftContent).replace(/\n/g,'<br/>')}</p>`, updatedAt:new Date().toISOString()} : n)) } catch {} } }, 1200); return ()=>clearTimeout(t) }, [draftTitle, draftContent, selected?.id])

  const removeNote = async () => { if (!deleteNoteId) return; try { await noteApi.remove(deleteNoteId); toast.success('Note deleted'); setDeleteNoteId(null); load(false) } catch(e){ toast.error(errorMessage(e)) } }
  const togglePin = async (n: Note) => { try { await noteApi.update(n.id, { isPinned: !n.isPinned }); load() } catch(e){ toast.error(errorMessage(e)) } }
  const toggleArchive = async (n: Note) => { try { await noteApi.update(n.id, { isArchived: !n.isArchived }); toast.success(n.isArchived ? 'Note restored' : 'Note archived'); load(false) } catch(e){ toast.error(errorMessage(e)) } }

  const createFolder = async () => { if (!folderName.trim()) return; try { await noteApi.createFolder({ name: folderName.trim() }); toast.success('Folder created'); setFolderName(''); setFolderModal(false); load() } catch(e){ toast.error(errorMessage(e)) } }
  const removeFolder = async () => { if (!deleteFolderId) return; try { await noteApi.deleteFolder(deleteFolderId); toast.success('Folder deleted'); setDeleteFolderId(null); if (activeFolder===deleteFolderId) setActiveFolder('all'); load(false) } catch(e){ toast.error(errorMessage(e)) } }

  const activeCount = (id: string) => id==='all' ? notes.length : notes.filter((n)=>n.folderId===id).length

  return (
    <div className="space-y-5">
      <PageHeader title="Notes" subtitle="Capture ideas, organize your thoughts." actions={<Button onClick={createNote}><Plus size={15}/> New Note</Button>} />

      <div className="grid gap-4 xl:grid-cols-12">
        <Card className="xl:col-span-3">
          <div className="mb-3 flex items-center justify-between"><h2 className="section-title">Folders</h2><button onClick={()=>setFolderModal(true)} className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--surface-subtle)]"><FolderPlus size={16}/></button></div>
          <div className="space-y-1">
            <FolderRow active={activeFolder==='all'} label="All Notes" count={notes.length} onClick={()=>setActiveFolder('all')} />
            {folders.map((f) => (
              <div key={f.id} className="group flex items-center">
                <button onClick={()=>setActiveFolder(f.id)} className={`flex flex-1 items-center justify-between rounded-lg px-3 py-2 text-left text-[13px] ${activeFolder===f.id ? 'bg-[#E1F3E9] font-semibold text-[#075B43]' : 'text-[var(--muted)] hover:bg-[var(--surface-subtle)]'}`}>
                  <span className="flex items-center gap-2"><FolderIcon size={14}/>{f.name}</span>
                  <span className="text-[10px]">{activeCount(f.id) || ''}</span>
                </button>
                <button onClick={()=>setDeleteFolderId(f.id)} className="hidden rounded p-1 text-[var(--muted)] hover:text-[#DC2626] group-hover:block"><Trash2 size={13}/></button>
              </div>
            ))}
            <FolderRow active={activeFolder==='archived'} label="Archived" onClick={()=>setActiveFolder('archived')} />
          </div>
        </Card>

        <Card className="xl:col-span-4" padded={false}>
          <div className="border-b border-[var(--border)] p-4">
            <div className="relative"><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" /><input value={query} onChange={(e)=>setQuery(e.target.value)} placeholder="Search notes..." className="input pl-9" /></div>
          </div>
          <div className="scrollbar-thin max-h-[640px] overflow-y-auto p-2">
            {loading && notes.length===0 ? <LoadingState label="Loading notes..." /> : err && notes.length===0 ? <ErrorState message={err} onRetry={()=>load(false)} /> : notes.length===0 ? <EmptyState image="/assets/notes/empty-notes.png" title="No notes found" description="Create a note to capture your ideas." action={<Button size="sm" onClick={createNote}><Plus size={14}/> New Note</Button>} /> :
              notes.map((n)=> (
                <button key={n.id} onClick={()=>setSelectedId(n.id)} className={`mb-1 w-full rounded-xl border p-3 text-left transition ${selectedId===n.id ? 'border-[#0D9568] bg-[#F0F8F3]' : 'border-transparent hover:bg-[var(--surface-subtle)]'}`}>
                  <div className="flex items-start justify-between gap-2"><p className="truncate text-[13px] font-semibold">{n.title || 'Untitled Note'}</p>{n.isPinned && <Pin size={12} className="shrink-0 text-[#D97706]" />}</div>
                  <p className="mt-1 line-clamp-2 text-[11px] text-[var(--muted)]">{stripHtml(n.content) || 'No content yet'}</p>
                  <div className="mt-2 flex items-center justify-between"><span className="text-[10px] text-[var(--muted)]">{format(parseISO(n.updatedAt),'MMM d, yyyy')}</span>{n.folder?.name && <Badge color="green">{n.folder.name}</Badge>}</div>
                </button>
              ))}
          </div>
        </Card>

        <Card className="xl:col-span-5">
          {selected ? (
            <div className="flex h-full flex-col">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[11px] text-[var(--muted)]"><Tag size={12}/>{selected.folder?.name || 'No folder'}{lastSaved && <span>· Saved {lastSaved}</span>}</div>
                <div className="flex items-center gap-1">
                  <button onClick={()=>togglePin(selected)} className={`rounded-lg p-2 hover:bg-[var(--surface-subtle)] ${selected.isPinned ? 'text-[#D97706]' : 'text-[var(--muted)]'}`} title="Pin"><Pin size={15}/></button>
                  <button onClick={()=>toggleArchive(selected)} className="rounded-lg p-2 text-[var(--muted)] hover:bg-[var(--surface-subtle)]" title="Archive"><Archive size={15}/></button>
                  <button onClick={()=>setDeleteNoteId(selected.id)} className="rounded-lg p-2 text-[var(--muted)] hover:bg-[#FEECEC] hover:text-[#DC2626]" title="Delete"><Trash2 size={15}/></button>
                  <Button size="sm" onClick={saveNote} loading={saving}><Save size={14}/> Save</Button>
                </div>
              </div>
              <input value={draftTitle} onChange={(e)=>setDraftTitle(e.target.value)} placeholder="Note title" className="mb-3 w-full border-0 border-b border-[var(--border)] bg-transparent px-0 py-2 text-xl font-bold outline-none focus:border-[#0D9568]" />
              <textarea value={draftContent} onChange={(e)=>setDraftContent(e.target.value)} placeholder="Start writing..." className="min-h-[420px] flex-1 resize-none bg-transparent text-[14px] leading-7 text-[var(--ink)] outline-none placeholder:text-[var(--muted)]" />
            </div>
          ) : (
            <EmptyState image="/assets/notes/notes-illustration.png" title="Select a note" description="Choose a note from the list or create a new one." action={<Button size="sm" onClick={createNote}><Plus size={14}/> New Note</Button>} />
          )}
        </Card>
      </div>

      <Modal open={folderModal} onClose={()=>setFolderModal(false)} title="Create Folder">
        <div className="space-y-4">
          <Field label="Folder name" required><Input value={folderName} onChange={(e)=>setFolderName(e.target.value)} placeholder="e.g. Learning" /></Field>
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={()=>setFolderModal(false)}>Cancel</Button><Button onClick={createFolder}>Create folder</Button></div>
        </div>
      </Modal>
      <ConfirmDialog open={!!deleteNoteId} onClose={()=>setDeleteNoteId(null)} onConfirm={removeNote} title="Delete note" message="This note will be permanently removed." />
      <ConfirmDialog open={!!deleteFolderId} onClose={()=>setDeleteFolderId(null)} onConfirm={removeFolder} title="Delete folder" message="Notes inside will remain, but the folder will be removed." />
    </div>
  )
}

function FolderRow({ active, label, count, onClick }: { active:boolean; label:string; count?:number; onClick:()=>void }) {
  return <button onClick={onClick} className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-[13px] ${active ? 'bg-[#E1F3E9] font-semibold text-[#075B43]' : 'text-[var(--muted)] hover:bg-[var(--surface-subtle)]'}`}><span className="flex items-center gap-2"><FolderIcon size={14}/>{label}</span>{count !== undefined && <span className="text-[10px]">{count}</span>}</button>
}
function stripHtml(html: string) { return html.replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim() }
function escapeHtml(s: string) { return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;') }
