"use client";

import { Environment, Float, Lightformer, PerformanceMonitor, Sparkles } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import * as THREE from "three";
import { Book3D } from "@/components/three/Book3D";
import { makeBrandCoverTexture, makePaperTexture, useCoverTextures } from "@/components/three/textures";

const smooth = (a: number, b: number, x: number) => {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function HeroRig({ progress, pointer, cover }: { progress: MutableRefObject<number>; pointer: MutableRefObject<{ x: number; y: number }>; cover: THREE.Texture | null }) {
  const group = useRef<THREE.Group>(null);
  const open = useRef(0);
  const { size } = useThreeSize();
  const narrow = size.width < 1100;
  // Tall screens (phones, portrait tablets): the closed book rests at the bottom edge,
  // then rises to the top half and opens while the second message slides in below.
  const portrait = size.width / size.height < 0.85;

  useFrame((state, dt) => {
    const p = progress.current;
    open.current = smooth(0.12, 0.72, p);
    const g = group.current;
    if (!g) return;
    const center = smooth(0.05, 0.6, p);
    const tx = portrait ? THREE.MathUtils.lerp(0.15, 0.5, center) : THREE.MathUtils.lerp(narrow ? 1.25 : 1.75, -0.95, center);
    const ty = portrait ? THREE.MathUtils.lerp(-3.3, 0.95, center) : THREE.MathUtils.lerp(-0.05, 0.05, center);
    const s = portrait ? THREE.MathUtils.lerp(0.5, 0.55, center) : THREE.MathUtils.lerp(narrow ? 0.85 : 1, 1.12, center);
    g.position.x = THREE.MathUtils.damp(g.position.x, tx, 5, dt);
    g.position.y = THREE.MathUtils.damp(g.position.y, ty + Math.sin(state.clock.elapsedTime * 0.8) * 0.04, 5, dt);
    g.scale.setScalar(THREE.MathUtils.damp(g.scale.x, s, 5, dt));
    const sway = portrait ? Math.sin(state.clock.elapsedTime * 0.5) * 0.08 : 0;
    const ry = THREE.MathUtils.lerp(-0.62, 0.32, center) + pointer.current.x * (portrait ? 0.3 : 0.14) + sway;
    const rx = THREE.MathUtils.lerp(0.16, -0.12, center) - pointer.current.y * 0.08;
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, ry, 4, dt);
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, rx, 4, dt);
    g.rotation.z = THREE.MathUtils.damp(g.rotation.z, THREE.MathUtils.lerp(0.06, 0, center), 4, dt);
    const camZ = portrait ? THREE.MathUtils.lerp(10.5, 10, center) : THREE.MathUtils.lerp(7.4, 6.4, center);
    state.camera.position.z = THREE.MathUtils.damp(state.camera.position.z, camZ, 4, dt);
  });

  return (
    <group ref={group}>
      <Book3D cover={cover} openRef={open} pages={6} />
    </group>
  );
}

// Small helper to read the canvas size inside the scene.
function useThreeSize() {
  const size = useThree((s) => s.size);
  return { size };
}

/** On tall screens, pull the decorative books and pages in so some stay in view. */
function useSqueeze() {
  const size = useThree((st) => st.size);
  return size.width / size.height < 0.85 ? 0.42 : 1;
}

type Floater = { pos: [number, number, number]; rot: [number, number, number]; scale: number };
const FLOATERS: Floater[] = [
  { pos: [-5.9, 2.7, -6.5], rot: [0.2, 0.7, -0.15], scale: 0.5 },
  { pos: [-5.6, -2.9, -5.8], rot: [-0.25, 0.4, 0.2], scale: 0.45 },
  { pos: [5.8, 2.7, -6.2], rot: [0.1, -0.6, 0.12], scale: 0.55 },
  { pos: [5.2, -2.8, -4.6], rot: [-0.15, -0.9, -0.1], scale: 0.45 },
  { pos: [-0.4, 3.9, -8.5], rot: [0.4, 0.2, 0.3], scale: 0.5 },
  { pos: [2.2, -3.9, -7.2], rot: [-0.3, -0.3, -0.25], scale: 0.48 },
];

function FloatingBooks({ covers, progress }: { covers: { url: string | null; accent: string | null }[]; progress: MutableRefObject<number> }) {
  const textures = useCoverTextures(covers.map((c) => c.url));
  const group = useRef<THREE.Group>(null);
  const k = useSqueeze();
  useFrame((_, dt) => {
    if (!group.current) return;
    const p = progress.current;
    group.current.position.y = THREE.MathUtils.damp(group.current.position.y, p * 2.2, 4, dt);
    group.current.rotation.y = THREE.MathUtils.damp(group.current.rotation.y, p * 0.35, 4, dt);
  });
  return (
    <group ref={group}>
      {FLOATERS.map((f, i) => {
        const c = covers[i % Math.max(1, covers.length)];
        return (
          <Float key={i} speed={1 + (i % 3) * 0.3} rotationIntensity={0.6} floatIntensity={1.2}>
            <group position={[f.pos[0] * k, f.pos[1], f.pos[2]]} rotation={f.rot} scale={f.scale}>
              <Book3D cover={textures[i % Math.max(1, covers.length)] ?? null} accent={c?.accent ?? undefined} />
            </group>
          </Float>
        );
      })}
    </group>
  );
}

// Deterministic "random" layout for the loose pages (same on every visit).
function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = seeded(20261208);
const PAGE_LAYOUT = Array.from({ length: 9 }, () => ({
  pos: [(rnd() - 0.5) * 12, (rnd() - 0.5) * 7, -3.5 - rnd() * 5] as [number, number, number],
  rot: [rnd() * Math.PI, rnd() * Math.PI, rnd() * Math.PI] as [number, number, number],
}));

function FloatingPages() {
  const k = useSqueeze();
  const tex = useMemo(() => [makePaperTexture(11), makePaperTexture(17)], []);
  const pages = useMemo(() => PAGE_LAYOUT.map((p, i) => ({ ...p, t: tex[i % 2] })), [tex]);
  return (
    <>
      {pages.map((p, i) => (
        <Float key={i} speed={0.8 + (i % 4) * 0.25} rotationIntensity={1.6} floatIntensity={1.6}>
          <mesh position={[p.pos[0] * k, p.pos[1], p.pos[2]]} rotation={p.rot}>
            <planeGeometry args={[0.55, 0.8]} />
            <meshStandardMaterial map={p.t} side={THREE.DoubleSide} transparent opacity={0.75} roughness={0.9} />
          </mesh>
        </Float>
      ))}
    </>
  );
}

export default function HeroScene({ progress, covers }: { progress: MutableRefObject<number>; covers: { url: string | null; accent: string | null }[] }) {
  // Small screens already have dense pixels; a lower ratio keeps phones at 60fps.
  const [dpr, setDpr] = useState(() => (window.innerWidth < 900 ? 1.25 : 1.6));
  const [brandCover, setBrandCover] = useState<THREE.Texture | null>(null);
  const [visible, setVisible] = useState(true);
  const wrap = useRef<HTMLDivElement>(null);
  const pointer = useRef({ x: 0, y: 0 });

  useEffect(() => {
    let tex: THREE.Texture | null = null;
    document.fonts.ready.then(() => {
      tex = makeBrandCoverTexture();
      setBrandCover(tex);
    });
    const onMove = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    // Touch: dragging a finger turns the book a little.
    const onTouch = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t) return;
      pointer.current.x = (t.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (t.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("touchmove", onTouch, { passive: true });
    window.addEventListener("touchstart", onTouch, { passive: true });
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    if (wrap.current) io.observe(wrap.current);
    return () => {
      tex?.dispose();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("touchmove", onTouch);
      window.removeEventListener("touchstart", onTouch);
      io.disconnect();
    };
  }, []);

  return (
    <div ref={wrap} className="hero-canvas absolute inset-0" aria-hidden="true">
      <Canvas
        dpr={dpr}
        frameloop={visible ? "always" : "never"}
        camera={{ position: [0, 0.1, 7.4], fov: 32 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      >
        <PerformanceMonitor onDecline={() => setDpr(1)} />
        <ambientLight intensity={0.35} />
        <directionalLight position={[4, 5, 6]} intensity={2.4} color="#fff1d6" />
        <pointLight position={[-4, -1, 3]} intensity={30} color="#4f7cff" distance={14} />
        <pointLight position={[3, 2, 2.5]} intensity={22} color="#f3d98b" distance={10} />
        <Environment resolution={128} frames={1}>
          <Lightformer form="rect" intensity={2.5} position={[0, 3, 4]} scale={[8, 2, 1]} color="#fff1c7" />
          <Lightformer form="ring" intensity={3} position={[-5, 0, 2]} scale={3} color="#7aa2ff" />
          <Lightformer form="rect" intensity={1.6} position={[5, -2, -3]} scale={[4, 4, 1]} color="#e2c375" />
        </Environment>
        <HeroRig progress={progress} pointer={pointer} cover={brandCover} />
        <FloatingBooks covers={covers} progress={progress} />
        <FloatingPages />
        <Sparkles count={80} scale={[13, 7, 6]} size={2.8} speed={0.35} color="#f3d98b" opacity={0.85} />
      </Canvas>
    </div>
  );
}
