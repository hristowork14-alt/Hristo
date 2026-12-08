"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

/**
 * full   — desktop with a capable GPU: 3D scenes, particles, custom cursor, smooth scroll
 * lite   — phones, tablets, low-power devices: fewer particles, CSS 3D fallbacks, no custom cursor
 * static — prefers-reduced-motion (or the "Reduce motion" switch): no motion at all
 */
export type MotionTier = "full" | "lite" | "static";
type Pref = "auto" | "reduced";

interface Ctx {
  tier: MotionTier;
  ready: boolean;
  webgl: boolean;
  pref: Pref;
  setPref: (p: Pref) => void;
}

const MotionContext = createContext<Ctx>({ tier: "static", ready: false, webgl: false, pref: "auto", setPref: () => {} });
export const useMotion = () => useContext(MotionContext);

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

function detect(pref: Pref): { tier: MotionTier; webgl: boolean } {
  const webgl = hasWebGL();
  const forced = new URLSearchParams(window.location.search).get("motion");
  if (forced === "full" || forced === "lite" || forced === "static") return { tier: forced, webgl };
  if (pref === "reduced" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return { tier: "static", webgl };
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const small = window.innerWidth < 900;
  const lowPower = (nav.hardwareConcurrency ?? 8) < 4 || (nav.deviceMemory ?? 8) < 4 || Boolean(nav.connection?.saveData);
  if (coarse || small || lowPower || !webgl) return { tier: "lite", webgl };
  return { tier: "full", webgl };
}

export function MotionProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<{ tier: MotionTier; webgl: boolean; ready: boolean }>({ tier: "static", webgl: false, ready: false });
  const [pref, setPrefState] = useState<Pref>("auto");

  useEffect(() => {
    const stored = (localStorage.getItem("motion-pref") as Pref | null) ?? "auto";
    // Device capabilities and the saved preference only exist in the browser, so the
    // tier is decided right after hydration (the boot script already set a provisional one).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPrefState(stored);
    const apply = () => {
      const d = detect(stored === "reduced" ? "reduced" : (localStorage.getItem("motion-pref") as Pref) ?? "auto");
      setState({ ...d, ready: true });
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
