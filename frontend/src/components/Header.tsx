import Image from "next/image";
import { CalendarDays } from "lucide-react";

export default function Header() {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-white/10 bg-slate-950/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full items-center justify-between px-6 sm:px-8 lg:px-10">
        {/* Left: company logo */}
        <div className="flex items-center">
          <Image
            src={"/images/InMobi_Glance_Color.png"}
            alt="InMobi | Glance"
            height={28}
            className="h-7 w-auto object-contain drop-shadow-[0_0_10px_rgba(0,0,0,0.35)]"
            priority
          />
        </div>

        {/* Right: event name */}
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-full border border-sky-400/30 bg-sky-400/10">
            <CalendarDays className="h-4 w-4 text-sky-400" />
          </span>
          <div className="leading-tight">
            <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
              Event
            </p>
            <p className="text-sm font-semibold text-white">
              Encore Lucknow 2026
            </p>
          </div>
        </div>
      </div>
    </header>
  );
}