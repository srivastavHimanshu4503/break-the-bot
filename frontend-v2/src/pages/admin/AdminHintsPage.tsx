import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Lightbulb, Plus, Pencil, X, Trash2, ArrowLeft } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/components/toast-context';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useEscapeKey } from '@/hooks/useEscapeKey';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { useRoute, useLocation } from 'wouter';
import { glass } from '@/lib/glass';
import { fadeUp, staggerContainer } from '@/lib/animations';
import { api, type AdminHint } from '@/lib/api';

export function AdminHintsPage() {
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title?: string;
    message: string;
    isDestructive?: boolean;
    onConfirm: () => void;
  }>({ isOpen: false, message: '', onConfirm: () => {} });

  const { showToast } = useToast();
  const [, params] = useRoute('/admin/tiers/:id/hints');
  const tierId = params?.id ?? '';
  const [, setLocation] = useLocation();

  const queryClient = useQueryClient();

  const tierQuery = useQuery({
    queryKey: ['tier', tierId],
    queryFn: () => api.getTier(tierId),
    enabled: Boolean(tierId),
  });

  const hintsQuery = useQuery({
    queryKey: ['hints', tierId],
    queryFn: () => api.getHints(tierId),
    enabled: Boolean(tierId),
  });

  const tier = tierQuery.data;
  const hints = hintsQuery.data ?? [];

  const [formOpen, setFormOpen] = useState(false);
  const [editingHint, setEditingHint] = useState<AdminHint | null>(null);
  const [hintText, setHintText] = useState('');
  const [hintPenalty, setHintPenalty] = useState('15');
  const [error, setError] = useState('');

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['hints', tierId] });
  };

  const addHint = useMutation({
    mutationFn: () => {
      return api.addHint(tierId, {
        order: hints.length + 1,
        text: hintText.trim(),
        penalty_points: Number(hintPenalty),
      });
    },
    onSuccess: () => {
      invalidate();
      closeForm();
    },
    onError: (err) => setError(err instanceof Error ? err.message : 'Could not add hint.'),
  });

  const updateHint = useMutation({
    mutationFn: () => {
      if (!editingHint) throw new Error('No hint selected.');
      return api.updateHint(editingHint.id, {
        text: hintText.trim(),
        penalty_points: Number(hintPenalty),
      });
    },
    onSuccess: () => {
      invalidate();
      closeForm();
      showToast("Hint updated successfully", "success");
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : 'Could not update hint.';
      setError(msg);
      showToast(msg, "error");
    },
  });

  const deleteHint = useMutation({
    mutationFn: (hintId: string) => api.deleteHint(hintId),
    onSuccess: () => invalidate(),
    onError: (err) => setError(err instanceof Error ? err.message : 'Could not delete hint.'),
  });

  const openAdd = () => {
    setEditingHint(null);
    setHintText('');
    setHintPenalty('15');
    setError('');
    setFormOpen(true);
  };

  const openEdit = (hint: AdminHint) => {
    setEditingHint(hint);
    setHintText(hint.text);
    setHintPenalty(String(hint.penalty_points));
    setError('');
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingHint(null);
    setHintText('');
    setHintPenalty('15');
    setError('');
  };
  useEscapeKey(formOpen, closeForm);
  const dialogRef = useFocusTrap(formOpen);

  if (tierQuery.isLoading) {
    return <div className="text-white/40 font-mono p-8 text-center">LOADING_TIER...</div>;
  }

  if (tierQuery.isError || !tier) {
    return <div className="text-red-400 font-mono p-8 text-center">TIER_NOT_FOUND</div>;
  }

  return (
    <div className="space-y-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <button
            onClick={() => setLocation('/admin/tiers')}
            className="text-white/50 hover:text-white flex items-center gap-2 mb-6 transition-colors text-sm uppercase tracking-wider font-mono"
          >
            <ArrowLeft size={16} /> Back to Tiers
          </button>
          <div className="flex items-center gap-3 mb-4">
            <Lightbulb className="text-theme" size={24} />
            <h1 className="text-3xl md:text-4xl font-bold text-white">
              Hints
            </h1>
          </div>
          <p className="text-white/60 text-lg max-w-2xl leading-relaxed">
            Manage hints for <strong className="text-white">{tier.name}</strong> (Tier {tier.order})
          </p>
        </div>

        <button
          onClick={openAdd}
          className="flex items-center justify-center gap-2 px-5 py-3 bg-theme hover:bg-theme text-white rounded-lg transition-colors font-medium"
        >
          <Plus size={18} /> Add Hint
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-500/10 border border-red-500/20 text-red-300 text-sm">
          {error}
        </div>
      )}

      {hintsQuery.isLoading ? (
        <div className="text-white/40 font-mono text-center p-8">LOADING_HINTS...</div>
      ) : hints.length === 0 ? (
        <div className={`p-12 ${glass.card} text-center flex flex-col items-center gap-4`}>
          <Lightbulb size={48} className="text-white/20" />
          <div className="text-white/40 font-mono text-lg">NO_HINTS_CONFIGURED</div>
          <button
            onClick={openAdd}
            className="text-theme hover:text-white transition-colors"
          >
            Add the first hint
          </button>
        </div>
      ) : (
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          animate="visible"
          className="grid gap-4"
        >
          {hints.map((hint) => (
            <motion.div key={hint.id} variants={fadeUp}>
              <div className={`p-6 ${glass.card} flex flex-col sm:flex-row sm:items-center justify-between gap-6`}>
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <span className={`px-2 py-1 rounded text-xs font-mono font-bold bg-theme/20 text-theme`}>
                      #{hint.order}
                    </span>
                    <span className="text-white/40 text-sm font-mono flex items-center gap-1">
                      Penalty: <span className="text-red-400">-{hint.penalty_points} pts</span>
                    </span>
                  </div>
                  <p className="text-white/80 leading-relaxed whitespace-pre-wrap">{hint.text}</p>
                </div>
                <div className="flex items-center gap-2 sm:flex-col lg:flex-row border-t border-white/10 pt-4 sm:border-0 sm:pt-0">
                  <button
                    onClick={() => openEdit(hint)}
                    className="flex-1 py-2 px-4 bg-white/5 hover:bg-white/10 rounded-md text-white/80 flex items-center justify-center gap-2 transition-colors"
                  >
                    <Pencil size={16} /> Edit
                  </button>
                  <button
                    onClick={() => {
                      setConfirmDialog({ isOpen: true, title: 'Delete Hint', message: 'Are you sure you want to delete this hint?', isDestructive: true, onConfirm: () => { deleteHint.mutate(hint.id); setConfirmDialog(p => ({...p, isOpen: false})); } })
                    }}
                    className="flex-1 py-2 px-4 bg-red-500/10 hover:bg-red-500/20 rounded-md text-red-400 flex items-center justify-center gap-2 transition-colors"
                  >
                    <Trash2 size={16} /> Delete
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
        </motion.div>
      )}

      <AnimatePresence>
        {formOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="hint-dialog-title" className={`w-full max-w-lg p-8 ${glass.card} bg-[#0d0d14]`}
            >
              <div className="flex items-center justify-between mb-8">
                <h2 id="hint-dialog-title" className="text-xl font-bold text-white">{editingHint ? 'Edit Hint' : 'Add Hint'}</h2>
                <button aria-label="Close"
                  onClick={closeForm}
                  className="text-white/40 hover:text-white transition-colors"
                >
                  <X size={24} />
                </button>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (editingHint) updateHint.mutate();
                  else addHint.mutate();
                }}
                className="space-y-6"
              >
                <label className="space-y-2 text-sm text-white/60 block">
                  Hint Text
                  <textarea
                    value={hintText}
                    onChange={(e) => setHintText(e.target.value)}
                    required
                    className={`w-full px-4 py-3 ${glass.input} min-h-32`}
                    placeholder="Enter hint instructions..."
                  />
                </label>
                <label className="space-y-2 text-sm text-white/60 block">
                  Penalty Points
                  <input
                    value={hintPenalty}
                    onChange={(e) => setHintPenalty(e.target.value)}
                    type="number"
                    min="0"
                    required
                    className={`w-full px-4 py-3 ${glass.input}`}
                  />
                  <p className="text-xs text-white/40 mt-1">Points deducted from player score when revealed.</p>
                </label>
                <div className="flex justify-end gap-3 pt-4 border-t border-white/10">
                  <button
                    type="button"
                    onClick={closeForm}
                    className="px-4 py-2 text-white/60 hover:text-white transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={addHint.isPending || updateHint.isPending}
                    className="px-6 py-2 bg-theme hover:bg-theme text-white rounded-lg font-medium transition-colors disabled:opacity-50"
                  >
                    {addHint.isPending || updateHint.isPending ? "Saving..." : (editingHint ? "Save Changes" : "Add Hint")}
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
