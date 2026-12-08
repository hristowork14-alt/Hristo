"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  CalendarX,
  Coins,
  Download,
  FileText,
  GraduationCap,
  HelpCircle,
  Infinity as InfinityIcon,
  Library,
  Lock,
  Plus,
  RotateCcw,
  Smartphone,
  Sparkles,
  Tag,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { useId, useState } from "react";
import { useMotion } from "@/components/motion/MotionProvider";
import type { FaqIcon } from "@/config/faq";
import { cn } from "@/lib/utils";

const ICONS: Record<FaqIcon, LucideIcon> = {
  file: FileText,
  sparkles: Sparkles,
  book: BookOpen,
  phone: Smartphone,
  education: GraduationCap,
  download: Download,
  user: UserRound,
  coins: Coins,
  lock: Lock,
  tag: Tag,
  refund: RotateCcw,
  infinity: InfinityIcon,
  cancel: CalendarX,
  library: Library,
};

export function Accordion({ items, className }: { items: { q: string; a: string; icon?: FaqIcon }[]; className?: string }) {
  const [open, setOpen] = useState<number | null>(0);
  const { tier } = useMotion();
  const base = useId();
  const duration = tier === "static" ? 0 : 0.25;
  return (
    <div className={cn("divide-y divide-line overflow-hidden rounded-3xl border border-line bg-surface", className)}>
      {items.map((item, i) => {
        const isOpen = open === i;
        const Icon = item.icon ? ICONS[item.icon] : HelpCircle;
        return (
          <div key={item.q} className={cn("transition-colors duration-300", isOpen && "bg-gold/[0.04]")}>
            <h3>
              <button
                type="button"
                id={`${base}-b-${i}`}
                aria-expanded={isOpen}
                aria-controls={`${base}-p-${i}`}
                onClick={() => setOpen(isOpen ? null : i)}
                className="group flex w-full items-center gap-4 px-5 py-5 text-left md:px-7"
              >
                <span
                  className={cn(
                    "grid h-10 w-10 shrink-0 place-items-center rounded-full border text-gold transition-colors duration-300",
                    isOpen ? "border-gold/60 bg-gold/10" : "border-gold/25 group-hover:border-gold/50",
                  )}
                >
                  <Icon className="h-[18px] w-[18px]" strokeWidth={1.6} aria-hidden />
                </span>
                <span className="flex-1 text-base font-bold tracking-tight text-ink transition-colors group-hover:text-gold md:text-lg">{item.q}</span>
                <Plus
                  className={cn("h-5 w-5 shrink-0 text-gold transition-transform duration-[250ms] ease-[cubic-bezier(0.22,1,0.36,1)]", isOpen && "rotate-[135deg]")}
                  aria-hidden
                />
              </button>
            </h3>
            <AnimatePresence initial={false}>
              {isOpen ? (
                <motion.div
                  id={`${base}-p-${i}`}
                  role="region"
                  aria-labelledby={`${base}-b-${i}`}
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  <p className="pb-6 pl-[4.75rem] pr-6 leading-relaxed text-muted md:pl-[5.25rem] md:pr-10">{item.a}</p>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
