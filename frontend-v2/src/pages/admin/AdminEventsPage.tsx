import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLocation } from 'wouter';
import { Plus, X, Calendar, Pencil, LayoutDashboard, Play, Square, RotateCcw, Trash2, ImageOff } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/components/toast-context';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useEscapeKey } from '@/hooks/useEscapeKey';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { glass } from '@/lib/glass';
import { fadeUp, staggerContainer } from '@/lib/animations';
import { api, type EventInfo, type ExperienceDocument } from '@/lib/api';
import { ExperienceEditor } from '@/components/ExperienceEditor';
import { BUILT_IN_PACKS, basePackFor, cleanExperience, experienceProblems } from '@/experience/editing';

export function AdminEventsPage() {
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title?: string;
    message: string;
    isDestructive?: boolean;
    onConfirm: () => void;
  }>({ isOpen: false, message: '', onConfirm: () => {} });

  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const eventsQuery = useQuery({ queryKey: ['adminEvents'], queryFn: api.adminEvents });
  const [isAdding, setIsAdding] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventInfo | null>(null);
  const [eventName, setEventName] = useState('');
  const [story, setStory] = useState('');
  const [experience, setExperience] = useState<ExperienceDocument>({});
  const [error, setError] = useState('');
  const [, setLocation] = useLocation();

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['adminEvents'] });
    void queryClient.invalidateQueries({ queryKey: ['event'] });
    void queryClient.invalidateQueries({ queryKey: ['experience'] });
    void queryClient.invalidateQueries({ queryKey: ['leaderboard'] });
    void queryClient.invalidateQueries({ queryKey: ['adminLeaderboard'] });
  };

  const closeModal = () => {
    setIsAdding(false);
    setEditingEvent(null);
    setEventName('');
    setStory('');
    setExperience({});
    setError('');
  };

  const updateEvent = useMutation({
    mutationFn: (event: EventInfo) =>
      api.updateEvent(event.id, {
        name: event.name,
        starts_at: event.starts_at,
        ends_at: event.ends_at,
        story: event.story,
        experience: event.experience ?? null,
      }),
    onSuccess: () => {
      invalidate();
      closeModal();
    showToast("Event updated successfully", "success");
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : 'Could not update event.';
      setError(msg);
      showToast(msg, "error");
    },
  });

  const createEvent = useMutation({
    mutationFn: (payload: { name: string; story: string | null; experience: ExperienceDocument | null }) =>
      api.createEvent(payload),
    onSuccess: () => {
      invalidate();
      closeModal();
      showToast('Event created successfully', 'success');
    },
    onError: (err) => setError(err instanceof Error ? err.message : 'Could not create event.'),
  });

  const cleanupMutation = useMutation({
    mutationFn: api.cleanupAssets,
    onSuccess: ({ deleted, freed_bytes }) => {
      showToast(
        deleted
          ? `Deleted ${deleted} unused image${deleted === 1 ? '' : 's'} (${formatBytes(freed_bytes)} freed).`
          : 'No unused images to delete.',
        'success',
      );
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'Could not delete unused images.', 'error'),
  });

  const confirmCleanup = () =>
    setConfirmDialog({
      isOpen: true,
      title: 'Delete Unused Images',
      message:
        'Delete uploaded images that no event uses as a slide or logo? Images uploaded in the last 24 hours are kept.',
      isDestructive: true,
      onConfirm: () => {
        cleanupMutation.mutate();
        setConfirmDialog((p) => ({ ...p, isOpen: false }));
      },
    });

  const statusMutation = useMutation({
    mutationFn: ({ eventId, action }: { eventId: string; action: 'activate' | 'end' | 'restart' }) => {
      if (action === 'activate') return api.activateEvent(eventId);
      if (action === 'end') return api.endEvent(eventId);
      return api.restartEvent(eventId);
    },
    onSuccess: invalidate,
    onError: (err) => setError(err instanceof Error ? err.message : 'Could not change event status.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (eventId: string) => api.deleteEvent(eventId),
    onSuccess: invalidate,
    onError: (err) => setError(err instanceof Error ? err.message : 'Could not delete event.'),
  });

  const openCreate = () => {
    setEditingEvent(null);
    setEventName('');
    setStory('');
    setExperience({ basePack: BUILT_IN_PACKS[0].id });
    setError('');
    setIsAdding(true);
  };

  const openEdit = (event: EventInfo) => {
    setIsAdding(false);
    setEditingEvent(event);
    setEventName(event.name);
    setStory(event.story ?? '');
    setExperience(event.experience ?? {});
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventName.trim()) return;

    const pack = cleanExperience(experience);
    const problems = experienceProblems(pack, basePackFor(pack?.basePack));
    if (problems.length) {
      setError(problems.join(' '));
      return;
    }
    const fields = { name: eventName.trim(), story: story.trim() || null, experience: pack };
    if (editingEvent) {
      updateEvent.mutate({ ...editingEvent, ...fields });
    } else {
      createEvent.mutate(fields);
    }
  };

  const isModalOpen = isAdding || !!editingEvent;
  useEscapeKey(isModalOpen, closeModal);
  const dialogRef = useFocusTrap(isModalOpen);
  const isSaving = createEvent.isPending || updateEvent.isPending;

  return (
    <div className="space-y-12 relative">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold text-white mb-2">Events</h1>
          <p className="text-white/50">Manage CTF events and their live status.</p>
        </div>

        <div className="flex flex-wrap gap-3">
        <button
          onClick={confirmCleanup}
          disabled={cleanupMutation.isPending}
          className="flex items-center gap-2 px-5 py-3 border border-white/15 text-white/70 hover:text-white hover:bg-white/5 rounded-lg transition-colors font-medium disabled:opacity-50"
        >
          <ImageOff size={18} />
          {cleanupMutation.isPending ? 'Cleaning up...' : 'Delete Unused Images'}
        </button>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-5 py-3 bg-theme hover:bg-theme text-white rounded-lg transition-colors font-medium"
        >
          <Plus size={18} />
          Create Event
        </button>
        </div>
      </div>

      {error && <div className="p-4 rounded-lg bg-red-500/10 border border-red-500/20 text-red-300 text-sm">{error}</div>}

      <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
        {eventsQuery.isLoading && <div className="text-white/40 font-mono">LOADING_EVENTS...</div>}
        {(eventsQuery.data ?? []).map((event) => (
          <motion.div key={event.id} variants={fadeUp} className={`p-8 ${glass.card} flex flex-col h-full`}>
            <div className="flex items-start justify-between mb-6">
              <span className={`px-2.5 py-1 rounded text-xs uppercase tracking-wide font-semibold ${
                event.status === 'live' ? glass.badge.live :
                event.status === 'draft' ? glass.badge.draft : glass.badge.upcoming
              }`}>
                {event.status === 'live' && <span className="inline-block w-1.5 h-1.5 rounded-full bg-green-400 mr-1.5 animate-pulse" />}
                {event.status}
              </span>
            </div>

            <h2 className="text-xl font-bold text-white mb-4">{event.name}</h2>
            <p className="text-sm text-white/55 leading-relaxed mb-6 line-clamp-3">{event.story || 'No mission briefing configured.'}</p>

            <div className="mt-auto space-y-4 font-mono text-sm text-white/60">
              <div className="flex items-center gap-3">
                <Calendar size={16} className="text-blue-400" />
                {event.starts_at ? `Starts: ${new Date(event.starts_at).toLocaleString()}` : 'Start not scheduled'}
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-white/10 grid grid-cols-2 gap-3">
              <button onClick={() => openEdit(event)} className="py-2.5 bg-white/5 hover:bg-white/10 rounded-md transition-colors text-sm font-medium text-white/80 flex items-center justify-center gap-2">
                <Pencil size={16} /> Edit
              </button>
              <button onClick={() => setLocation('/admin/tiers')} className="py-2.5 bg-white/5 hover:bg-white/10 rounded-md transition-colors text-sm font-medium text-white/80 flex items-center justify-center gap-2">
                <LayoutDashboard size={16} /> Tiers
              </button>
              {event.status === 'draft' && (
                <button onClick={() => statusMutation.mutate({ eventId: event.id, action: 'activate' })} disabled={statusMutation.isPending} className="py-2.5 bg-green-500/10 hover:bg-green-500/20 rounded-md transition-colors text-sm font-medium text-green-300 flex items-center justify-center gap-2 disabled:opacity-50">
                  <Play size={16} /> Activate
                </button>
              )}
              {event.status === 'live' && (
                <button onClick={() => {
                    setConfirmDialog({ isOpen: true, title: 'End Event', message: 'Are you sure want to end this event?', isDestructive: true, onConfirm: () => { statusMutation.mutate({ eventId: event.id, action: 'end' }); setConfirmDialog(p => ({...p, isOpen: false})); } })
                  }} 
                  disabled={statusMutation.isPending} 
                  className="py-2.5 bg-red-500/10 hover:bg-red-500/20 rounded-md transition-colors text-sm font-medium text-red-300 flex items-center justify-center gap-2 disabled:opacity-50">
                    <Square size={16} /> End
                </button>
              )}
              {event.status === 'ended' && (
                <button onClick={() => {
                  setConfirmDialog({ isOpen: true, title: 'Restart Event', message: 'Are you sure want to restart this event?', onConfirm: () => { statusMutation.mutate({ eventId: event.id, action: 'restart' }); setConfirmDialog(p => ({...p, isOpen: false})); } }) }} disabled={statusMutation.isPending} className="py-2.5 bg-theme/10 hover:bg-theme/20 rounded-md transition-colors text-sm font-medium text-theme flex items-center justify-center gap-2 disabled:opacity-50">
                  <RotateCcw size={16} /> Restart
                </button>
              )}
              {/* A live event can't be deleted (the backend returns 409): end it first. */}
              {event.status !== 'live' && (
              <button 
                onClick={() => {
                  setConfirmDialog({ isOpen: true, title: 'Delete Event', message: 'Are you sure you want to delete this event? This action cannot be undone.', isDestructive: true, onConfirm: () => { deleteMutation.mutate(event.id); setConfirmDialog(p => ({...p, isOpen: false})); } })
                }} 
                disabled={deleteMutation.isPending} 
                className="py-2.5 bg-red-500/10 hover:bg-red-500/20 rounded-md transition-colors text-sm font-medium text-red-400 flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Trash2 size={16} /> Delete
              </button>
              )}
            </div>
          </motion.div>
        ))}
        {(eventsQuery.data?.length ?? 0) === 0 && !eventsQuery.isLoading && (
          <div className={`p-8 ${glass.card} text-white/40 font-mono`}>NO_EVENTS_FOUND</div>
        )}
      </motion.div>

      <AnimatePresence>
        {isModalOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div initial={{ scale: 0.95, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 20 }} ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="event-dialog-title" className={`w-full max-w-3xl max-h-[90vh] overflow-y-auto p-8 ${glass.card} bg-[#0d0d14]`}>
              <div className="flex items-center justify-between mb-8">
                <h2 id="event-dialog-title" className="text-xl font-bold text-white">{editingEvent ? 'Edit Event' : 'Create Event'}</h2>
                <button aria-label="Close" onClick={closeModal} className="text-white/40 hover:text-white transition-colors">
                  <X size={24} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-white/60 mb-2">Event Name</label>
                  <input type="text" required value={eventName} onChange={(e) => setEventName(e.target.value)} className={`w-full px-4 py-3 ${glass.input}`} placeholder="e.g. Global Championship 2027" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-white/60 mb-2">Mission Briefing</label>
                  <textarea value={story} onChange={(e) => setStory(e.target.value)} className={`w-full px-4 py-3 ${glass.input} min-h-28`} placeholder="Optional event story shown on the participant dashboard" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-white mb-2">Experience pack</h3>
                  <ExperienceEditor value={experience} onChange={setExperience} />
                </div>
                {error && <p role="alert" className="text-sm text-red-400">{error}</p>}

                <div className="pt-4 flex justify-end gap-3">
                  <button type="button" onClick={closeModal} className="px-4 py-2 text-white/60 hover:text-white transition-colors">Cancel</button>
                  <button type="submit" disabled={isSaving} className="px-6 py-2 bg-theme hover:bg-theme text-white rounded-lg font-medium transition-colors disabled:opacity-50">
                    {isSaving ? 'Saving...' : editingEvent ? 'Save Changes' : 'Create'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <ConfirmDialog 
        isOpen={confirmDialog.isOpen}
        title={confirmDialog.title}
        message={confirmDialog.message}
        isDestructive={confirmDialog.isDestructive}
        onConfirm={confirmDialog.onConfirm}
        onCancel={() => setConfirmDialog(prev => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
