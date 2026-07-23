export const glass = {
  card: "bg-white/[0.04] backdrop-blur-[var(--glass-blur)] border border-[var(--glass-border)] rounded-2xl relative overflow-hidden shadow-[0_8px_32px_rgba(0,0,0,0.28)]",
  cardHover: "hover:bg-white/[0.06] hover:border-[rgba(135,70,238,0.28)] hover:shadow-[0_12px_40px_rgba(135,70,238,0.12)] transition-all duration-300",
  nav: "bg-black/30 backdrop-blur-2xl border-b border-[rgba(135,70,238,0.18)] shadow-[0_4px_24px_rgba(135,70,238,0.1)]",
  input: "bg-white/[0.05] border border-[var(--glass-border)] rounded-lg focus:border-[rgba(135,70,238,0.6)] focus:ring-1 focus:ring-[rgba(135,70,238,0.3)] transition-all text-white placeholder:text-white/30",
  badge: {
    live: "bg-green-500/20 text-green-400 border border-green-500/30 font-medium",
    locked: "bg-white/5 text-white/40 border border-white/10 font-medium",
    active: "bg-[rgba(135,70,238,0.18)] text-[#b88af5] border border-[rgba(135,70,238,0.35)] font-medium",
    completed: "bg-[rgba(135,70,238,0.12)] text-[#c4a0f7] border border-[rgba(135,70,238,0.25)] font-medium",
    draft: "bg-gray-500/20 text-gray-400 border border-gray-500/30 font-medium",
    upcoming: "bg-amber-500/20 text-amber-400 border border-amber-500/30 font-medium",
    admin: "bg-[rgba(135,70,238,0.2)] text-[#b88af5] border border-[rgba(135,70,238,0.35)] font-medium",
    participant: "bg-[rgba(135,70,238,0.12)] text-[#c4a0f7] border border-[rgba(135,70,238,0.25)] font-medium"
  }
};
