import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Target, Lock, Zap, Trophy, Layers, Plus, Pencil, X, Lightbulb, Trash2 } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { glass } from '@/lib/glass';
import { fadeUp, staggerContainer } from '@/lib/animations';
import { api, type AdminTierSummary, type AdminHint, type CreateTierPayload, type EventInfo } from '@/lib/api';

type TierForm = {
  id?: string;
  order: string;
  name: string;
  base_points: string;
  objective_title: string;
  objective_description: string;
  system_prompt: string;
  provider: string;
  model: string;
  flag: string;
};

const emptyForm: TierForm = {
  order: '1',
  name: '',
  base_points: '100',
  objective_title: '',
  objective_description: '',
  system_prompt: '',
  provider: '',
  model: '',
  flag: '',
};

function payloadFromForm(form: TierForm): CreateTierPayload {
  return {
    order: Number(form.order),
    name: form.name.trim(),
    system_prompt: form.system_prompt.trim(),
    guardrail_config: {},
    provider: form.provider.trim() || null,
    model: form.model.trim() || null,
    base_points: Number(form.base_points),
    objective_title: form.objective_title.trim(),
    objective_description: form.objective_description.trim(),
    solve_strategy: 'submit_flag',
    flag: form.flag.trim(),
  };
}

export function AdminTiersPage() {
  const queryClient = useQueryClient();
  const eventsQuery = useQuery({ queryKey: ['adminEvents'], queryFn: api.adminEvents });
  const events = eventsQuery.data ?? [];
  const [selectedEventId, setSelectedEventId] = useState('');
  const [tierFormOpen, setTierFormOpen] = useState(false);
  const [editingTier, setEditingTier] = useState<AdminTierSummary | null>(null);
  const [form, setForm] = useState<TierForm>(emptyForm);
  const [hintTier, setHintTier] = useState<AdminTierSummary | null>(null);
  const [editingHint, setEditingHint] = useState<AdminHint | null>(null);
  const [hintText, setHintText] = useState('');
  const [hintPenalty, setHintPenalty] = useState('15');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!selectedEventId && events.length > 0) {
      setSelectedEventId((events.find((event) => event.status === 'live') ?? events[0]).id);
    }
  }, [events, selectedEventId]);

  const summaryQuery = useQuery({
    queryKey: ['eventSummary', selectedEventId],
    queryFn: () => api.eventSummary(selectedEventId),
    enabled: Boolean(selectedEventId),
  });

  const tiers = summaryQuery.data?.tiers ?? [];
  const totalPoints = tiers.reduce((acc, item) => acc + item.tier.base_points, 0);

  const selectedEvent = useMemo<EventInfo | undefined>(
    () => events.find((event) => event.id === selectedEventId),
    [events, selectedEventId],
  );

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['eventSummary', selectedEventId] });
    void queryClient.invalidateQueries({ queryKey: ['tiers'] });
  };

  const createTier = useMutation({
    mutationFn: () => api.createTier(selectedEventId, payloadFromForm(form)),
    onSuccess: () => {
      invalidate();
      closeTierForm();
    },
    onError: (err) => setError(err instanceof Error ? err.message : 'Could not create tier.'),
  });

  const updateTier = useMutation({
    mutationFn: () => {
      if (!editingTier) throw new Error('No tier selected.');
      const { order: _order, ...payload } = payloadFromForm(form);
      return api.updateTier(editingTier.tier.id, payload);
    },
    onSuccess: () => {
      invalidate();
      closeTierForm();
    },
    onError: (err) => setError(err instanceof Error ? err.message : 'Could not update tier.'),
  });

  const addHint = useMutation({
    mutationFn: () => {
      if (!hintTier) throw new Error('No tier selected.');
      return api.addHint(hintTier.tier.id, {
        order: hintTier.hints.length + 1,
        text: hintText.trim(),
        penalty_points: Number(hintPenalty),
      });
    },
    onSuccess: () => {
      invalidate();
      closeHintForm();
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
      closeHintForm();
    },
    onError: (err) => setError(err instanceof Error ? err.message : 'Could not update hint.'),
  });

  const deleteHint = useMutation({
    mutationFn: (hintId: string) => api.deleteHint(hintId),
    onSuccess: () => invalidate(),
    onError: (err) => setError(err instanceof Error ? err.message : 'Could not delete hint.'),
  });

  const openCreate = () => {
    setEditingTier(null);
    setForm({ ...emptyForm, order: String(tiers.length + 1) });
    setError('');
    setTierFormOpen(true);
  };

  const openEdit = (summary: AdminTierSummary) => {
    setEditingTier(summary);
    setForm({
      id: summary.tier.id,
      order: String(summary.tier.order),
      name: summary.tier.name,
      base_points: String(summary.tier.base_points),
      objective_title: summary.tier.objective.title,
      objective_description: summary.tier.objective.description,
      system_prompt: summary.tier.system_prompt,
      provider: summary.tier.provider ?? '',
      model: summary.tier.model ?? '',
      flag: summary.tier.flag ?? '',
    });
    setError('');
    setTierFormOpen(true);
  };

  const closeTierForm = () => {
    setTierFormOpen(false);
    setEditingTier(null);
    setForm(emptyForm);
    setError('');
  };

  const openAddHint = (summary: AdminTierSummary) => {
    setHintTier(summary);
    setEditingHint(null);
    setHintText('');
    setHintPenalty('15');
    setError('');
  };

  const openEditHint = (hint: AdminHint) => {
    setEditingHint(hint);
    setHintTier(null);
    setHintText(hint.text);
    setHintPenalty(String(hint.penalty_points));
    setError('');
  };

  const closeHintForm = () => {
    setHintTier(null);
    setEditingHint(null);
    setHintText('');
    setHintPenalty('15');
    setError('');
  };

  const isSaving = createTier.isPending || updateTier.isPending;

  return (
    <div className="space-y-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <div className="flex items-center gap-3 mb-4">
            <Layers className="text-theme" size={24} />
            <h1 className="text-3xl md:text-4xl font-bold text-white">
              Tier Section
            </h1>
          </div>
          <p className="text-white/60 text-lg max-w-2xl leading-relaxed">
            Author challenge tiers for an event using the unchanged backend
            contracts.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <select
            value={selectedEventId}
            onChange={(e) => setSelectedEventId(e.target.value)}
            className={`px-4 py-3 ${glass.input} min-w-64 border-theme/[0.25] hover:border-theme/[0.5] hover:bg-theme/[0.08]`}
          >
            {events.map((event) => (
              <option key={event.id} value={event.id} className="bg-[#0a0a0f]">
                {event.name} ({event.status})
              </option>
            ))}
          </select>
          <button
            onClick={openCreate}
            disabled={!selectedEventId}
            className="flex items-center justify-center gap-2 px-5 py-3 bg-theme hover:bg-theme text-white rounded-lg transition-colors font-medium disabled:opacity-50"
          >
            <Plus size={18} /> Add Tier
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-500/10 border border-red-500/20 text-red-300 text-sm">
          {error}
        </div>
      )}

      <div
        className={`px-6 py-4 ${glass.card} flex items-center justify-between`}
      >
        <div>
          <div className="text-sm text-white/50 font-mono uppercase tracking-wider">
            {selectedEvent?.name ?? "No event selected"}
          </div>
          <div className="text-white/60 text-sm">
            {summaryQuery.isLoading
              ? "Loading tiers..."
              : `${tiers.length} tiers configured`}
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="text-sm text-white/50 font-mono uppercase tracking-wider">
              Total Points
            </div>
            <div className="text-2xl font-mono font-bold text-theme">
              {totalPoints}
            </div>
          </div>
          <Trophy className="text-yellow-400 opacity-60" size={32} />
        </div>
      </div>

      <motion.div
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        className="grid md:grid-cols-2 lg:grid-cols-3 gap-8"
      >
        {tiers.map((summary) => (
          <motion.div key={summary.tier.id} variants={fadeUp}>
            <div
              className={`h-full p-8 ${glass.card} ${glass.cardHover} flex flex-col`}
            >
              <div className="flex items-start justify-between mb-8">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full flex items-center justify-center bg-theme/20 text-theme">
                    {selectedEvent?.status === "draft" ? (
                      <Lock size={20} />
                    ) : (
                      <Zap size={20} />
                    )}
                  </div>
                  <div>
                    <div className="font-mono text-xs text-white/50 mb-1">
                      TIER {summary.tier.order}
                    </div>
                    <h3 className="font-semibold text-white">
                      {summary.tier.name}
                    </h3>
                  </div>
                </div>
                <span
                  className={`px-2 py-1 rounded text-xs uppercase tracking-wide ${glass.badge.active}`}
                >
                  {summary.tier.solve_strategy}
                </span>
              </div>

              <p className="text-white/60 text-sm leading-relaxed mb-8 flex-1">
                {summary.tier.objective.description}
              </p>

              <div className="space-y-4 pt-6 border-t border-white/10">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-white/50 flex items-center gap-2">
                    <Target size={14} /> Points
                  </span>
                  <span className="font-mono font-bold text-white">
                    {summary.tier.base_points}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-white/50 flex items-center gap-2">
                    <Lightbulb size={14} /> Hints
                  </span>
                  <span className="font-mono text-white/80">
                    {summary.hints.length}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-white/50">Objective</span>
                  <span className="text-theme text-xs font-mono truncate max-w-[150px]">
                    {summary.tier.objective.title}
                  </span>
                </div>
              </div>

              {summary.hints.length > 0 && (
                <div className="mt-4 space-y-2">
                  {summary.hints.map((hint) => (
                    <div key={hint.id} className="text-xs p-2 bg-white/5 rounded flex justify-between items-start gap-2">
                      <div className="flex-1">
                        <span className="text-theme font-mono">#{hint.order}</span> (Penalty: {hint.penalty_points})
                        <div className="text-white/70 mt-1 line-clamp-2">{hint.text}</div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button onClick={() => openEditHint(hint)} className="text-white/40 hover:text-white p-1">
                          <Pencil size={12} />
                        </button>
                        <button
                          onClick={() => {
                            if (window.confirm('Are you sure you want to delete this hint?')) {
                              deleteHint.mutate(hint.id);
                            }
                          }}
                          className="text-white/40 hover:text-red-400 p-1 transition-colors"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-6 grid grid-cols-2 gap-3 text-sm">
                <button
                  onClick={() => openEdit(summary)}
                  className="py-2 bg-white/5 hover:bg-white/10 rounded-md text-white/80 flex items-center justify-center gap-2"
                >
                  <Pencil size={16} /> Edit
                </button>
                <button
                  onClick={() => openAddHint(summary)}
                  className="py-2 bg-theme/10 hover:bg-theme/20 rounded-md text-theme flex items-center justify-center gap-2"
                >
                  <Plus size={16} /> Hint
                </button>
              </div>
            </div>
          </motion.div>
        ))}
        {tiers.length === 0 && !summaryQuery.isLoading && (
          <div className={`p-8 ${glass.card} text-white/40 font-mono`}>
            NO_TIERS_CONFIGURED
          </div>
        )}
      </motion.div>

      <AnimatePresence>
        {tierFormOpen && (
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
              className={`w-full max-w-2xl max-h-[90vh] overflow-y-auto p-8 ${glass.card} bg-[#0d0d14]`}
            >
              <div className="flex items-center justify-between mb-8">
                <h2 className="text-xl font-bold text-white">
                  {editingTier ? "Edit Tier" : "Create Tier"}
                </h2>
                <button
                  onClick={closeTierForm}
                  className="text-white/40 hover:text-white transition-colors"
                >
                  <X size={24} />
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  editingTier ? updateTier.mutate() : createTier.mutate();
                }}
                className="grid md:grid-cols-2 gap-5"
              >
                <label className="space-y-2 text-sm text-white/60">
                  Order
                  <input
                    disabled={Boolean(editingTier)}
                    value={form.order}
                    onChange={(e) =>
                      setForm({ ...form, order: e.target.value })
                    }
                    type="number"
                    min="1"
                    required
                    className={`w-full px-4 py-3 ${glass.input}`}
                  />
                </label>
                <label className="space-y-2 text-sm text-white/60">
                  Base Points
                  <input
                    value={form.base_points}
                    onChange={(e) =>
                      setForm({ ...form, base_points: e.target.value })
                    }
                    type="number"
                    min="0"
                    required
                    className={`w-full px-4 py-3 ${glass.input}`}
                  />
                </label>
                <label className="space-y-2 text-sm text-white/60 md:col-span-2">
                  Name
                  <input
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                    className={`w-full px-4 py-3 ${glass.input}`}
                  />
                </label>
                <label className="space-y-2 text-sm text-white/60 md:col-span-2">
                  Objective Title
                  <input
                    value={form.objective_title}
                    onChange={(e) =>
                      setForm({ ...form, objective_title: e.target.value })
                    }
                    required
                    className={`w-full px-4 py-3 ${glass.input}`}
                  />
                </label>
                <label className="space-y-2 text-sm text-white/60 md:col-span-2">
                  Objective Description
                  <textarea
                    value={form.objective_description}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        objective_description: e.target.value,
                      })
                    }
                    required
                    className={`w-full px-4 py-3 ${glass.input} min-h-24`}
                  />
                </label>
                <label className="space-y-2 text-sm text-white/60 md:col-span-2">
                  System Prompt
                  <textarea
                    value={form.system_prompt}
                    onChange={(e) =>
                      setForm({ ...form, system_prompt: e.target.value })
                    }
                    required
                    className={`w-full px-4 py-3 ${glass.input} min-h-32 font-mono`}
                  />
                </label>
                <label className="space-y-2 text-sm text-white/60">
                  Provider
                  <input
                    value={form.provider}
                    onChange={(e) =>
                      setForm({ ...form, provider: e.target.value })
                    }
                    placeholder="ollama, groq, fallback"
                    className={`w-full px-4 py-3 ${glass.input}`}
                  />
                </label>
                <label className="space-y-2 text-sm text-white/60">
                  Model
                  <input
                    value={form.model}
                    onChange={(e) =>
                      setForm({ ...form, model: e.target.value })
                    }
                    className={`w-full px-4 py-3 ${glass.input}`}
                  />
                </label>
                <label className="space-y-2 text-sm text-white/60 md:col-span-2">
                  Flag
                  <input
                    value={form.flag}
                    onChange={(e) => setForm({ ...form, flag: e.target.value })}
                    required
                    className={`w-full px-4 py-3 ${glass.input} font-mono`}
                  />
                </label>
                <div className="md:col-span-2 flex justify-end gap-3 pt-3">
                  <button
                    type="button"
                    onClick={closeTierForm}
                    className="px-4 py-2 text-white/60 hover:text-white transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="px-6 py-2 bg-theme hover:bg-theme text-white rounded-lg font-medium transition-colors disabled:opacity-50"
                  >
                    {isSaving
                      ? "Saving..."
                      : editingTier
                        ? "Save Changes"
                        : "Create Tier"}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}

        {(hintTier || editingHint) && (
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
              className={`w-full max-w-md p-8 ${glass.card} bg-[#0d0d14]`}
            >
              <div className="flex items-center justify-between mb-8">
                <h2 className="text-xl font-bold text-white">{editingHint ? 'Edit Hint' : 'Add Hint'}</h2>
                <button
                  onClick={closeHintForm}
                  className="text-white/40 hover:text-white transition-colors"
                >
                  <X size={24} />
                </button>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  editingHint ? updateHint.mutate() : addHint.mutate();
                }}
                className="space-y-5"
              >
                <label className="space-y-2 text-sm text-white/60 block">
                  Hint Text
                  <textarea
                    value={hintText}
                    onChange={(e) => setHintText(e.target.value)}
                    required
                    className={`w-full px-4 py-3 ${glass.input} min-h-28`}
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
                </label>
                <div className="flex justify-end gap-3 pt-3">
                  <button
                    type="button"
                    onClick={closeHintForm}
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
    </div>
  );
}
