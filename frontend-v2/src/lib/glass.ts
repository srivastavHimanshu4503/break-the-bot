export const glass = {
  card: "bg-white/[0.04] backdrop-blur-[var(--glass-blur)] border border-theme/[0.18] rounded-2xl relative overflow-hidden shadow-[0_8px_32px_rgba(0,0,0,0.28)]",
  cardHover: "hover:bg-white/[0.06] hover:border-theme/[0.28] hover:shadow-[0_12px_40px_var(--theme-accent-color)] hover:shadow-theme/12 transition-all duration-300",
  nav: "bg-black/30 backdrop-blur-2xl border-b border-theme/[0.18] shadow-[0_4px_24px_var(--theme-accent-color)] shadow-theme/10",
  input: "bg-white/[0.05] border border-theme/[0.18] rounded-lg focus:border-theme/[0.6] focus:ring-1 focus:ring-theme/[0.3] transition-all text-white placeholder:text-white/30",
  badge: {
    live: "bg-green-500/20 text-green-400 border border-green-500/30 font-medium",
    locked: "bg-white/5 text-white/40 border border-white/10 font-medium",
    active: "bg-theme/[0.18] text-theme border border-theme/[0.35] font-medium",
    completed: "bg-theme/[0.12] text-theme border border-theme/[0.25] font-medium",
    draft: "bg-gray-500/20 text-gray-400 border border-gray-500/30 font-medium",
    upcoming: "bg-amber-500/20 text-amber-400 border border-amber-500/30 font-medium",
    admin: "bg-theme/[0.2] text-theme border border-theme/[0.35] font-medium",
    participant: "bg-theme/[0.12] text-theme border border-theme/[0.25] font-medium"
  }
};
