import React, { useState } from 'react';
import NexusModal from '../nexus-ui/NexusModal';
import { useProjectStore } from '../../store/projectStore';
import { Ticket, TicketPriority, TicketStatus } from '../../store/types';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import NotesView from '../project/NotesView';
import { Pencil, Ticket as TicketIcon, Clock, Folder, ArrowUpRight, FileText, ImagePlus, X, Eye, Flag } from 'lucide-react';

const PRIORITIES: TicketPriority[] = ['blocker', 'critical', 'high', 'medium', 'low'];
const STATUSES: TicketStatus[] = ['todo', 'in_progress', 'done', 'blocked'];

const priorityColors: Record<TicketPriority, string> = {
  blocker: 'bg-nexus-red/20 text-nexus-red border-nexus-red/30',
  critical: 'bg-nexus-orange/20 text-nexus-orange border-nexus-orange/30',
  high: 'bg-nexus-yellow/20 text-nexus-yellow border-nexus-yellow/30',
  medium: 'bg-nexus-blue/20 text-nexus-blue border-nexus-blue/30',
  low: 'bg-surface-card text-txt-muted border-brd-subtle',
};

interface Props {
  open: boolean;
  onClose: () => void;
  projectId: string;
  defaultMemberId?: string;
  defaultGroupId?: string;
  editTicket?: Ticket;
}

const CreateTicketModal: React.FC<Props> = ({ open, onClose, projectId, defaultMemberId, defaultGroupId, editTicket }) => {
  const { projects, addTicket, updateTicket, deleteTicket, addMember } = useProjectStore();
  const project = projects.find(p => p.id === projectId);

  const isEdit = !!editTicket;

  const getNextCode = (memberId: string) => {
    if (!project) return 'X-01';
    const member = project.members.find(m => m.id === memberId);
    if (!member) return 'X-01';
    const prefix = member.name[0].toUpperCase();
    const memberTickets = project.tickets.filter(t => t.code.startsWith(prefix + '-'));
    const maxNum = memberTickets.reduce((max, t) => {
      const num = parseInt(t.code.split('-')[1]);
      return isNaN(num) ? max : Math.max(max, num);
    }, 0);
    return `${prefix}-${String(maxNum + 1).padStart(2, '0')}`;
  };

  const [code, setCode] = useState(editTicket?.code || (defaultMemberId ? getNextCode(defaultMemberId) : ''));
  const [name, setName] = useState(editTicket?.name || '');
  const [description, setDescription] = useState(editTicket?.description || '');
  const [selectedMember, setMemberId] = useState(editTicket?.memberId || defaultMemberId || project?.members[0]?.id || '');
  const [groupId, setGroupId] = useState(editTicket?.groupId || defaultGroupId || '');
  const [priority, setPriority] = useState<TicketPriority>(editTicket?.priority || 'medium');
  const [status, setStatus] = useState<TicketStatus>(editTicket?.status || 'todo');
  const [estimatedHours, setEstimatedHours] = useState(editTicket?.estimatedHours?.toString() || '');
  const [folderPath, setFolderPath] = useState(editTicket?.folderPath || '');
  const [depInput, setDepInput] = useState('');
  const [dependencies, setDependencies] = useState<string[]>(editTicket?.dependencies || []);
  const [flagInput, setFlagInput] = useState('');
  const [flags, setFlags] = useState<string[]>(editTicket?.flags || []);
  const [notes, setNotes] = useState(editTicket?.notes || '');
  const [editNotes, setEditNotes] = useState(!editTicket?.notes);
  const [images, setImages] = useState<string[]>(editTicket?.images || []);
  const [uploading, setUploading] = useState(false);

  const handleImageUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(files)) {
        const ext = file.name.split('.').pop() || 'png';
        const path = `${projectId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error } = await supabase.storage.from('ticket-images').upload(path, file, { upsert: false });
        if (error) { toast.error(`Upload failed: ${error.message}`); continue; }
        const { data } = supabase.storage.from('ticket-images').getPublicUrl(path);
        uploaded.push(data.publicUrl);
      }
      if (uploaded.length) setImages(prev => [...prev, ...uploaded]);
    } finally {
      setUploading(false);
    }
  };

  if (!project) return null;

  const localNames = new Set(project.members.map(m => m.name.toLowerCase()));
  const otherDevs = Array.from(new Map(
    projects.filter(p => p.id !== projectId).flatMap(p => p.members)
      .filter(m => m.name.toLowerCase() !== 'unassigned' && !localNames.has(m.name.toLowerCase()))
      .map(m => [m.name.toLowerCase(), m] as const)
  ).values());

  const handleSubmit = async () => {
    if (!name.trim() || !code.trim()) return;
    let memberId = selectedMember;
    if (memberId.startsWith('ext:')) {
      const src = otherDevs.find(m => m.id === memberId.slice(4));
      if (!src) return;
      const newId = await addMember(projectId, { name: src.name, role: src.role, color: src.color, avatarEmoji: src.avatarEmoji, responsibilities: src.responsibilities });
      if (!newId) { toast.error('Could not add member'); return; }
      memberId = newId;
      toast.success(`${src.name} added to the team`);
    }
    const now = new Date().toISOString();

    if (isEdit && editTicket) {
      updateTicket(projectId, editTicket.id, {
        code, name, description, memberId, groupId: groupId || undefined, priority, status,
        estimatedHours: estimatedHours ? Number(estimatedHours) : undefined,
        folderPath: folderPath || undefined,
        dependencies: dependencies.length > 0 ? dependencies : undefined,
        flags,
        notes: notes || undefined,
        images,
        completedAt: status === 'done' ? now : undefined,
      });
      toast.success('Ticket updated');
    } else {
      const ticket = {
        code, name, description, memberId, projectId,
        groupId: groupId || undefined, priority, status,
        estimatedHours: estimatedHours ? Number(estimatedHours) : undefined,
        folderPath: folderPath || undefined,
        dependencies: dependencies.length > 0 ? dependencies : undefined,
        flags,
        notes: notes || undefined,
        images,
      };
      addTicket(projectId, ticket);
      toast.success('Ticket created');
    }
    onClose();
  };

  const handleDelete = () => {
    if (editTicket && confirm('Delete this ticket?')) {
      deleteTicket(projectId, editTicket.id);
      toast.success('Ticket deleted');
      onClose();
    }
  };

  return (
    <NexusModal open={open} onClose={onClose} title={isEdit ? `Edit Ticket — ${editTicket?.code}` : 'Create Ticket'} wide>
      <div className="space-y-4 max-h-[60vh] overflow-y-auto scrollbar-thin pr-1">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-txt-secondary mb-1">Ticket Code *</label>
            <input value={code} onChange={e => setCode(e.target.value)}
              className="w-full px-3 py-2 bg-surface-card border border-brd-subtle rounded-md text-sm font-code text-txt-primary outline-none focus:border-primary placeholder:text-txt-muted" />
          </div>
          <div>
            <label className="block text-xs text-txt-secondary mb-1">Assigned Member *</label>
            <select value={selectedMember} onChange={e => { setMemberId(e.target.value); if (!isEdit && !e.target.value.startsWith('ext:')) setCode(getNextCode(e.target.value)); }}
              className="w-full px-3 py-2 bg-surface-card border border-brd-subtle rounded-md text-sm text-txt-primary outline-none focus:border-primary">
              <optgroup label="Project team">
                {project.members.map(m => <option key={m.id} value={m.id}>{m.name} ({m.role})</option>)}
              </optgroup>
              {otherDevs.length > 0 && (
                <optgroup label="Add from other projects">
                  {otherDevs.map(m => <option key={m.id} value={`ext:${m.id}`}>{m.name} ({m.role})</option>)}
                </optgroup>
              )}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs text-txt-secondary mb-1">Ticket Name *</label>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Short title"
            className="w-full px-3 py-2 bg-surface-card border border-brd-subtle rounded-md text-sm text-txt-primary outline-none focus:border-primary placeholder:text-txt-muted" />
        </div>

        <div>
          <label className="block text-xs text-txt-secondary mb-1">Description</label>
          <textarea value={description} onChange={e => setDescription(e.target.value)} rows={Math.max(4, Math.min(12, description.split('\n').length + 1))} placeholder="Detailed description..."
            className="w-full px-3 py-2 bg-surface-card border border-brd-subtle rounded-md text-sm text-txt-primary outline-none focus:border-primary placeholder:text-txt-muted resize-y min-h-[100px] max-h-[300px] font-mono leading-relaxed" />
        </div>

        <div>
          <label className="block text-xs text-txt-secondary mb-1">Group</label>
          <select value={groupId} onChange={e => setGroupId(e.target.value)}
            className="w-full px-3 py-2 bg-surface-card border border-brd-subtle rounded-md text-sm text-txt-primary outline-none focus:border-primary">
            <option value="">Ungrouped</option>
            {project.groups.map(g => <option key={g.id} value={g.id}>{g.label}</option>)}
          </select>
        </div>

        <div>
          <label className="block text-xs text-txt-secondary mb-1">Priority</label>
          <div className="flex gap-1">
            {PRIORITIES.map(p => (
              <button key={p} onClick={() => setPriority(p)}
                className={`px-3 py-1.5 rounded-md text-[10px] font-mono uppercase border transition-all ${
                  priority === p ? priorityColors[p] + ' ring-1' : 'bg-surface-card text-txt-muted border-brd-subtle hover:border-brd-medium'
                }`}>{p}</button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs text-txt-secondary mb-1">Status</label>
          <div className="flex gap-1">
            {STATUSES.map(s => (
              <button key={s} onClick={() => setStatus(s)}
                className={`px-3 py-1.5 rounded-md text-[10px] font-mono uppercase border transition-all ${
                  status === s ? 'bg-primary/20 text-primary border-primary/30 ring-1 ring-primary/30' : 'bg-surface-card text-txt-muted border-brd-subtle hover:border-brd-medium'
                }`}>{s.replace('_', ' ')}</button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="flex items-center gap-1 text-xs text-txt-secondary mb-1"><Clock size={11} /> Est. Hours</label>
            <input type="number" min="0" value={estimatedHours} onChange={e => setEstimatedHours(e.target.value)}
              className="w-full px-3 py-2 bg-surface-card border border-brd-subtle rounded-md text-sm text-txt-primary outline-none focus:border-primary" />
          </div>
        </div>

        <div>
          <label className="flex items-center gap-1 text-xs text-txt-secondary mb-1"><Folder size={11} /> Folder Path</label>
          <input value={folderPath} onChange={e => setFolderPath(e.target.value)} placeholder="e.g. auth/, domain/"
            className="w-full px-3 py-2 bg-surface-card border border-brd-subtle rounded-md text-sm text-txt-primary outline-none focus:border-primary placeholder:text-txt-muted" />
        </div>

        <div>
          <label className="flex items-center gap-1 text-xs text-txt-secondary mb-1"><ArrowUpRight size={11} /> Dependencies</label>
          <div className="flex gap-2">
            <input value={depInput} onChange={e => setDepInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (depInput.trim()) { setDependencies([...dependencies, depInput.trim()]); setDepInput(''); } } }}
              placeholder="Ticket code, press Enter" className="flex-1 px-3 py-2 bg-surface-card border border-brd-subtle rounded-md text-sm font-code text-txt-primary outline-none focus:border-primary placeholder:text-txt-muted" />
          </div>
          <div className="flex flex-wrap gap-1 mt-1">
            {dependencies.map(d => (
              <span key={d} className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface-secondary text-xs font-code text-txt-secondary border border-brd-subtle">
                {d} <button onClick={() => setDependencies(dependencies.filter(x => x !== d))} className="text-txt-muted hover:text-nexus-red">×</button>
              </span>
            ))}
          </div>
        </div>

        <div>
          <label className="flex items-center gap-1 text-xs text-txt-secondary mb-1"><Flag size={11} /> Flags</label>
          <div className="flex gap-2">
            <input value={flagInput} onChange={e => setFlagInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); const v = flagInput.trim(); if (v && !flags.some(f => f.toLowerCase() === v.toLowerCase())) setFlags([...flags, v]); setFlagInput(''); } }}
              placeholder="e.g. Backend, press Enter" className="flex-1 px-3 py-2 bg-surface-card border border-brd-subtle rounded-md text-sm text-txt-primary outline-none focus:border-primary placeholder:text-txt-muted" />
          </div>
          <div className="flex flex-wrap gap-1 mt-1.5">
            {['Backend', 'Mobile', 'Frontend'].map(f => {
              const active = flags.some(x => x.toLowerCase() === f.toLowerCase());
              return (
                <button key={f} type="button"
                  onClick={() => setFlags(active ? flags.filter(x => x.toLowerCase() !== f.toLowerCase()) : [...flags, f])}
                  className={`px-2 py-0.5 rounded border text-[10px] font-mono uppercase tracking-wider transition-all ${
                    active ? 'border-primary/40 bg-primary/15 text-primary' : 'bg-surface-card text-txt-muted border-brd-subtle hover:border-brd-medium'
                  }`}>{f}</button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-1 mt-1">
            {flags.map(f => (
              <span key={f} className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface-secondary text-xs text-txt-secondary border border-brd-subtle">
                {f} <button type="button" onClick={() => setFlags(flags.filter(x => x !== f))} className="text-txt-muted hover:text-nexus-red">×</button>
              </span>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="flex items-center gap-1 text-xs text-txt-secondary"><FileText size={11} /> Notes</label>
            {notes.trim() && (
              <button type="button" onClick={() => setEditNotes(v => !v)} className="flex items-center gap-1 text-[11px] px-2 py-0.5 rounded border border-brd-subtle text-txt-secondary hover:text-txt-primary hover:border-brd-medium">
                {editNotes ? <><Eye size={11} /> Preview</> : <><Pencil size={11} /> Edit</>}
              </button>
            )}
          </div>
          {!editNotes && notes.trim() ? (
            <div className="max-h-[420px] overflow-y-auto pr-1"><NotesView notes={notes} onChange={setNotes} /></div>
          ) : (
          <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={Math.max(4, Math.min(12, (notes || '').split('\n').length + 1))} placeholder="Private notes..."
            className="w-full px-3 py-2 bg-surface-card border border-brd-subtle rounded-md text-sm text-txt-primary outline-none focus:border-primary placeholder:text-txt-muted resize-y min-h-[100px] max-h-[300px] font-mono leading-relaxed" />
          )}
        </div>

        <div>
          <label className="flex items-center gap-1 text-xs text-txt-secondary mb-1"><ImagePlus size={11} /> Images</label>
          <div className="flex flex-wrap gap-2">
            {images.map((url, i) => (
              <div key={i} className="relative group/img">
                <img src={url} alt={`attachment-${i}`} className="w-20 h-20 object-cover rounded-md border border-brd-subtle" />
                <button
                  type="button"
                  onClick={() => setImages(images.filter((_, idx) => idx !== i))}
                  className="absolute -top-1 -right-1 bg-nexus-red text-primary-foreground rounded-full w-5 h-5 flex items-center justify-center opacity-0 group-hover/img:opacity-100 transition-opacity"
                >
                  <X size={12} />
                </button>
              </div>
            ))}
            <label className="w-20 h-20 flex flex-col items-center justify-center border border-dashed border-brd-medium rounded-md cursor-pointer hover:border-primary text-txt-muted hover:text-primary transition-colors">
              {uploading ? (
                <span className="text-[10px]">Uploading...</span>
              ) : (
                <>
                  <ImagePlus size={18} />
                  <span className="text-[10px] mt-1">Add</span>
                </>
              )}
              <input type="file" accept="image/*" multiple className="hidden"
                onChange={e => { handleImageUpload(e.target.files); e.target.value = ''; }} />
            </label>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between mt-6 pt-4 border-t border-brd-subtle">
        <div>
          {isEdit && (
            <button onClick={handleDelete} className="px-4 py-2 text-xs text-nexus-red hover:bg-nexus-red/10 rounded-md transition-colors">
              Delete Ticket
            </button>
          )}
        </div>
        <div className="flex gap-2">
          <button onClick={onClose} className="px-4 py-2 text-xs text-txt-secondary hover:text-txt-primary">Cancel</button>
          <button onClick={handleSubmit} disabled={!name.trim() || !code.trim()}
            className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-xs font-semibold disabled:opacity-50">
            {isEdit ? 'Update Ticket' : 'Create Ticket'}
          </button>
        </div>
      </div>

      {isEdit && editTicket && (
        <div className="mt-3 text-[10px] text-txt-muted">
          Created: {new Date(editTicket.createdAt).toLocaleString()} · Updated: {new Date(editTicket.updatedAt).toLocaleString()}
        </div>
      )}
    </NexusModal>
  );
};

export default CreateTicketModal;
