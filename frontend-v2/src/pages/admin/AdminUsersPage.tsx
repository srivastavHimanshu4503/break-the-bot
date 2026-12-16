import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, Copy, Eye, EyeOff, Search, UserPlus, X } from 'lucide-react';
import { glass } from '@/lib/glass';
import { fadeUp, staggerContainer } from '@/lib/animations';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type CreatedParticipant } from '@/lib/api';
import { useToast } from '@/components/toast-context';
import { useEscapeKey } from '@/hooks/useEscapeKey';
import { useFocusTrap } from '@/hooks/useFocusTrap';

function formatOtp(value: string) {
  return value.match(/.{1,4}/g)?.join(" ") ?? value;
}

export function AdminUsersPage() {
  const queryClient = useQueryClient();
  const usersQuery = useQuery({ queryKey: ['adminUsers'], queryFn: api.adminUsers });
  const [searchTerm, setSearchTerm] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [createdParticipant, setCreatedParticipant] = useState<CreatedParticipant | null>(null);
  const [visibleOtps, setVisibleOtps] = useState<Set<string>>(new Set());
  const [copiedUserIds, setCopiedUserIds] = useState<Set<string>>(new Set());
  const { showToast } = useToast();

  // Form state
  const [newUsername, setNewUsername] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');

  const createParticipant = useMutation({
    mutationFn: () => api.createParticipant(newUsername.trim(), (newDisplayName || newUsername).trim()),
    onSuccess: (result) => {
      setCreatedParticipant(result);
      void queryClient.invalidateQueries({ queryKey: ['adminUsers'] });
      setNewUsername('');
      setNewDisplayName('');
    },
  });

  const closeAddModal = () => {
    setIsAdding(false);
    setCreatedParticipant(null);
  };
  useEscapeKey(isAdding, closeAddModal);
  const dialogRef = useFocusTrap(isAdding);

  const handleAddUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUsername) return;
    createParticipant.mutate();
  };

  const filteredUsers = useMemo(() => {
    return (usersQuery.data ?? []).filter(u => 
      u.username.trim().toLowerCase().includes(searchTerm.toLowerCase()) || 
      u.display_name.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [usersQuery.data, searchTerm]);

  function setOtpVisible(userId: string, visible: boolean) {
    setVisibleOtps((previous) => {
      const next = new Set(previous);
      if (visible) {
        next.add(userId);
      } else {
        next.delete(userId);
      }
      return next;
    });
  }

  async function copyOtp(userId: string, otp: string) {
    if (!otp) return;
    try {
      await navigator.clipboard.writeText(otp);
      showToast("One-time password copied.");
    } catch {
      showToast("Failed to copy OTP.");
    }
    setCopiedUserIds((prev) => new Set(prev).add(userId));
    setTimeout(() => {
      setCopiedUserIds((prev) => {
        const next = new Set(prev);
        next.delete(userId);
        return next;
      });
    }, 1000);
  }

  return (
    <div className="space-y-12 relative">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-3xl font-bold text-white">Participants</h1>

        <div className="flex items-center gap-4">
          <div className="relative">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40"
              size={18}
            />
            <input
              type="text"
              placeholder="Search users..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={`pl-10 pr-4 py-2 ${glass.input} w-64`}
            />
          </div>
          <button
            onClick={() => {
              setCreatedParticipant(null);
              setIsAdding(true);
            }}
            className="flex items-center gap-2 px-4 py-2 bg-theme hover:bg-theme text-white rounded-lg transition-colors font-medium cursor-pointer"
          >
            <UserPlus size={18} />
            Add Participant
          </button>
        </div>
      </div>

      <div className={`${glass.card} overflow-hidden`}>
        <div className="grid grid-cols-12 gap-4 p-4 border-b border-white/10 bg-white/5 font-mono text-base font-semibold text-white/50 uppercase tracking-wider text-center items-center">
          <div className="col-span-2 flex justify-center items-center">
            Username
          </div>
          <div className="col-span-2 flex justify-center items-center">
            Display Name
          </div>
          <div className="col-span-4 flex justify-center items-center">
            One Time Password
          </div>
          <div className="col-span-2 flex justify-center items-center">
            Role
          </div>
          <div className="col-span-2 flex justify-center items-center">
            Status
          </div>
        </div>

        {usersQuery.isLoading ? (
          <div className="p-8 text-center text-white/40 font-mono animate-pulse text-base">
            LOADING_DATA...
          </div>
        ) : (
          <motion.div
            variants={staggerContainer}
            initial="hidden"
            animate="visible"
            className="divide-y divide-white/5"
          >
            {filteredUsers.map((user) => (
              <motion.div
                key={user.id}
                variants={fadeUp}
                className="grid grid-cols-12 gap-4 p-4 items-center text-center hover:bg-white/[0.03] transition-colors duration-150 group"
              >
                <div className="col-span-2 flex justify-center items-center font-medium text-white text-base truncate">
                  {user.username}
                </div>
                <div className="col-span-2 flex justify-center items-center text-white/70 text-base truncate">
                  {user.display_name}
                </div>
                <div className="col-span-4 relative flex items-center justify-center group">
                  {user.one_time_password ? (
                    <>
                      <span className="w-[20ch] text-center font-mono text-base">
                        {visibleOtps.has(user.id) ? (
                          <span className="font-semibold text-theme tracking-normal">
                            {formatOtp(user.one_time_password)}
                          </span>
                        ) : (
                          <span className="select-none text-white/70 tracking-normal">
                            {formatOtp(
                              "•".repeat(user.one_time_password.length),
                            )}
                          </span>
                        )}
                      </span>

                      <div className="absolute right-4 flex items-center gap-2">
                        <button
                          type="button"
                          aria-label={
                            visibleOtps.has(user.id)
                              ? "Hide one-time password"
                              : "Reveal one-time password"
                          }
                          className="rounded p-1 text-white/60 hover:bg-theme/10 hover:text-theme transition-all duration-150 cursor-pointer"
                          onPointerDown={(event) => {
                            if (
                              event.currentTarget.hasPointerCapture?.(
                                event.pointerId,
                              ) === false
                            ) {
                              event.currentTarget.setPointerCapture(
                                event.pointerId,
                              );
                            }
                            setOtpVisible(user.id, true);
                          }}
                          onPointerUp={(event) => {
                            if (
                              event.currentTarget.hasPointerCapture(
                                event.pointerId,
                              )
                            ) {
                              event.currentTarget.releasePointerCapture(
                                event.pointerId,
                              );
                            }
                            setOtpVisible(user.id, false);
                          }}
                          onPointerLeave={(event) => {
                            if (
                              event.currentTarget.hasPointerCapture(
                                event.pointerId,
                              )
                            ) {
                              event.currentTarget.releasePointerCapture(
                                event.pointerId,
                              );
                            }
                            setOtpVisible(user.id, false);
                          }}
                          onPointerCancel={(event) => {
                            if (
                              event.currentTarget.hasPointerCapture(
                                event.pointerId,
                              )
                            ) {
                              event.currentTarget.releasePointerCapture(
                                event.pointerId,
                              );
                            }
                            setOtpVisible(user.id, false);
                          }}
                        >
                          {visibleOtps.has(user.id) ? (
                            <EyeOff size={16} />
                          ) : (
                            <Eye size={16} />
                          )}
                        </button>

                        <button
                          type="button"
                          aria-label="Copy one-time password"
                          className="rounded p-1 text-white/60 hover:bg-emerald-500/10 hover:text-emerald-300 transition-all duration-150 cursor-pointer"
                          onClick={() =>
                            void copyOtp(user.id, user.one_time_password ?? "")
                          }
                        >
                          <AnimatePresence mode="wait" initial={false}>
                            {copiedUserIds.has(user.id) ? (
                              <motion.span
                                key="check"
                                initial={{ opacity: 0, scale: 0.8 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.8 }}
                                transition={{ duration: 0.15 }}
                                className="block text-emerald-400"
                              >
                                <Check size={16} />
                              </motion.span>
                            ) : (
                              <motion.span
                                key="copy"
                                initial={{ opacity: 0, scale: 0.8 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.8 }}
                                transition={{ duration: 0.15 }}
                                className="block"
                              >
                                <Copy size={16} />
                              </motion.span>
                            )}
                          </AnimatePresence>
                        </button>
                      </div>
                    </>
                  ) : (
                    // The backend deletes the one-time password at the participant's first
                    // sign-in, so a missing value means it has already been used.
                    <span className="text-white/40 font-mono text-sm" title="Cleared after the participant's first sign-in">
                      Used (signed in)
                    </span>
                  )}
                </div>
                <div className="col-span-2 flex justify-center items-center">
                  <span
                    className={`px-2.5 py-1 rounded text-xs uppercase tracking-wide inline-block font-semibold ${user.role === "admin" ? glass.badge.admin : glass.badge.participant}`}
                  >
                    {user.role}
                  </span>
                </div>
                <div className="col-span-2 flex justify-center items-center">
                  <span
                    className={`px-2.5 py-1 rounded text-xs uppercase tracking-wide inline-block font-semibold ${user.status === "active" ? glass.badge.live : glass.badge.locked}`}
                  >
                    {user.status}
                  </span>
                </div>
              </motion.div>
            ))}
          </motion.div>
        )}
      </div>

      {filteredUsers.length === 0 && (
        <div className="p-8 text-center text-white/40 font-mono">
          {" "}
          NO_RECORDS_FOUND{" "}
        </div>
      )}

      {/* Add User Modal */}
      <AnimatePresence mode="wait">
        {isAdding && (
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
              ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="user-dialog-title" className={`w-full max-w-md p-6 ${glass.card} bg-[#0d0d14]`}
            >
              <div className="flex items-center justify-between mb-6">
                <h2 id="user-dialog-title" className="text-xl font-bold text-white">
                  Add Participant
                </h2>
                <button aria-label="Close"
                  onClick={closeAddModal}
                  className="text-white/40 hover:text-white transition-colors"
                >
                  <X size={24} />
                </button>
              </div>

              <form onSubmit={handleAddUser} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-white/60 mb-2">
                    Username
                  </label>
                  <input
                    type="text"
                    required
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    className={`w-full px-4 py-2 ${glass.input}`}
                    placeholder="e.g. player5"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-white/60 mb-2">
                    Display Name
                  </label>
                  <input
                    type="text"
                    value={newDisplayName}
                    onChange={(e) => setNewDisplayName(e.target.value)}
                    className={`w-full px-4 py-2 ${glass.input}`}
                    placeholder="e.g. Neo"
                  />
                </div>
                <div>
                  <p className="text-xs text-white/40">
                    The backend will generate a one-time password after
                    creation.
                  </p>
                </div>

                {createdParticipant && (
                  <div className="p-4 rounded-lg bg-green-500/10 border border-green-500/20 text-green-200 text-sm font-mono">
                    Created {createdParticipant.user.username}. One Time
                    Password: {createdParticipant.one_time_password}
                  </div>
                )}

                {createParticipant.error && (
                  <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-300 text-sm">
                    {createParticipant.error instanceof Error
                      ? createParticipant.error.message
                      : "Could not create participant."}
                  </div>
                )}

                <div className="pt-4 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={closeAddModal}
                    className="px-4 py-2 text-white/60 hover:text-white transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={createParticipant.isPending}
                    className="px-6 py-2 bg-theme hover:bg-theme text-white rounded-lg font-medium transition-colors disabled:opacity-50"
                  >
                    {createParticipant.isPending
                      ? "Creating..."
                      : "Create User"}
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
