"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Cookie } from "lucide-react";
import { useSyncExternalStore } from "react";
import { TLink } from "@/components/motion/PageTurn";

const KEY = "cookie-notice";
const listeners = new Set<() => void>();
function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => void listeners.delete(cb);
}
function notSeen() {
  try {
    return localStorage.getItem(KEY) !== "1";
  } catch {
    return false;
  }
}

/** Minimal notice: the site only uses essential cookies, so no consent choices are needed. */
export function CookieNotice() {
  const show = useSyncExternalStore(subscribe, notSeen, () => false);
  const close = () => {
    try {
      localStorage.setItem(KEY, "1");
    } catch {}
    listeners.forEach((l) => l());
  };
  return (
    <AnimatePresence>
      {show ? (
        <motion.aside
          role="region"
          aria-label="Cookie notice"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: 0.8 }}
          className="glass-strong fixed bottom-4 left-4 right-4 z-[110] max-w-md rounded-2xl p-5 shadow-2xl sm:right-auto"
        >
          <div className="flex gap-3">
            <Cookie className="mt-0.5 h-5 w-5 shrink-0 text-gold" aria-hidden />
            <div>
              <p className="text-sm leading-relaxed text-ink">
                We only use essential cookies — to keep you signed in and remember your cart, theme and currency. No advertising or
                tracking cookies, and our analytics are cookie-free.
              </p>
              <div className="mt-4 flex items-center gap-3">
                <button type="button" onClick={close} className="btn btn-gold !px-5 !py-2 text-xs">
                  Got it
                </button>
                <TLink href="/legal/cookies" className="text-xs font-semibold text-muted underline underline-offset-4 hover:text-ink">
                  Cookie policy
                </TLink>
              </div>
            </div>
          </div>
        </motion.aside>
      ) : null}
    </AnimatePresence>
  );
}
