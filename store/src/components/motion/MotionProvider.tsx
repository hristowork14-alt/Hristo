"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

/**
 * full   — any capable device (desktop, laptop, modern phone or tablet): 3D scenes,
 *          interactive stars, pinned scroll stories. Touch screens get touch versions
 *          of the pointer effects (see `touch`).
 * lite   — low-power devices or no WebGL: fewer particles, CSS 3D fallbacks
 * static — prefers-reduced-motion (or the "Reduce motion" switch): no motion at all
 *
 * `touch` is true when the main input is a finger (no hover). `compact` is true on
 * narrow screens, where scenes use lighter settings.
 */
export type MotionTier = "full" | "lite" | "static";
type Pref = "auto" | "reduced";

interface Ctx {
  tier: MotionTier;
  ready: boolean;
  webgl: boolean;
  touch: boolean;
  compact: boolean;
  pref: Pref;
  setPref: (p: Pref) => void;
}

const MotionContext = createContext<Ctx>({ tier: "static", ready: false, webgl: false, touch: false, compact: false, pref: "auto", setPref: () => {} });
export const useMotion = () => useContext(MotionContext);

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

type Detected = { tier: MotionTier; webgl: boolean; touch: boolean; compact: boolean };

function detect(pref: Pref): Detected {
  const webgl = hasWebGL();
  const touch = !window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const compact = window.innerWidth < 900;
  const base = { webgl, touch, compact };
  const forced = new URLSearchParams(window.location.search).get("motion");
  if (forced === "full" || forced === "lite" || forced === "static") return { tier: forced, ...base };
  if (pref === "reduced" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return { tier: "static", ...base };
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  const lowPower = (nav.hardwareConcurrency ?? 8) < 4 || (nav.deviceMemory ?? 8) < 3 || Boolean(nav.connection?.saveData);
  if (lowPower || !webgl) return { tier: "lite", ...base };
  return { tier: "full", ...base };
}

const same = (a: Detected & { ready: boolean }, b: Detected) =>
  a.ready && a.tier === b.tier && a.webgl === b.webgl && a.touch === b.touch && a.compact === b.compact;

export function MotionProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<Detected & { ready: boolean }>({ tier: "static", webgl: false, touch: false, compact: false, ready: false });
  const [pref, setPrefState] = useState<Pref>("auto");

  useEffect(() => {
    const stored = (localStorage.getItem("motion-pref") as Pref | null) ?? "auto";
    // Device capabilities and the saved preference only exist in the browser, so the
    // tier is decided right after hydration (the boot script already set a provisional one).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPrefState(stored);
    const apply = () => {
      const d = detect(stored === "reduced" ? "reduced" : (localStorage.getItem("motion-pref") as Pref) ?? "auto");
      // Phones fire resize when the address bar hides; only re-render when something changed.
      setState((prev) => (same(prev, d) ? prev : { ...d, ready: true }));
      document.documentElement.dataset.motion = d.tier;
    };
    apply();
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    mq.addEventListener("change", apply);
    let t: ReturnType<typeof setTimeout>;
    const onResize = () => {
      clearTimeout(t);
      t = setTimeout(apply, 300);
    };
    window.addEventListener("resize", onResize);
    return () => {
      mq.removeEventListener("change", apply);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  const setPref = useCallback((p: Pref) => {
    localStorage.setItem("motion-pref", p);
    setPrefState(p);
    const d = detect(p);
    setState({ ...d, ready: true });
    document.documentElement.dataset.motion = d.tier;
  }, []);

  return <MotionContext.Provider value={{ ...state, pref, setPref }}>{children}</MotionContext.Provider>;
}
