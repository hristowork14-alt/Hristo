"use client";

import { Float, PerformanceMonitor, Sparkles } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Book3D } from "@/components/three/Book3D";
import { useCoverTextures } from "@/components/three/textures";

/** A slow orbit of every cover in the library — books floating in space. */
function Orbit({ covers }: { covers: { url: string | null; accent: string | null }[] }) {
  const textures = useCoverTextures(covers.map((c) => c.url));
  const group = useRef<THREE.Group>(null);
  const books = useRef<(THREE.Group | null)[]>([]);
  const pointer = useRef({ x: 0, y: 0 });
  const slots = useMemo(() => {
    const count = Math.max(10, covers.length * 2);
    return Array.from({ length: count }, (_, i) => {
      const a = (i / count) * Math.PI * 2;
      const r = 3.4 + (i % 3) * 0.55;
      // A small, fixed turn per book so the covers don't look like a flat wall.
      const yaw = ((i * 7) % 5 - 2) * 0.16;
      return { a, r, yaw, y: Math.sin(a * 2) * 0.6 + ((i % 4) - 1.5) * 0.25, tex: i % Math.max(1, covers.length) };
    });
  }, [covers.length]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  useFrame((_, dt) => {
    if (!group.current) return;
    group.current.rotation.y += dt * 0.09;
    group.current.rotation.x = THREE.MathUtils.damp(group.current.rotation.x, 0.32 + pointer.current.y * 0.12, 3, dt);
    group.current.rotation.z = THREE.MathUtils.damp(group.current.rotation.z, -0.12 + pointer.current.x * 0.1, 3, dt);
    // Keep every cover turned towards the viewer as the ring spins, so no plain backs show.
    const spin = group.current.rotation.y;
    books.current.forEach((b, i) => {
      if (b) b.rotation.y = -spin + slots[i].yaw;
    });
  });

  return (
    <group ref={group}>
      {slots.map((s, i) => (
        <Float key={i} speed={1 + (i % 5) * 0.2} rotationIntensity={0.5} floatIntensity={0.8}>
          <group
            ref={(el) => void (books.current[i] = el)}
            position={[Math.cos(s.a) * s.r, s.y, Math.sin(s.a) * s.r]}
            rotation={[0, s.yaw, 0.08]}
            scale={0.38}
          >
            <Book3D cover={textures[s.tex] ?? null} accent={covers[s.tex]?.accent ?? undefined} />
          </group>
        </Float>
      ))}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[3.9, 0.006, 8, 200]} />
        <meshBasicMaterial color="#f3d98b" transparent opacity={0.6} />
      </mesh>
    </group>
  );
}

export default function LibraryScene({ covers }: { covers: { url: string | null; accent: string | null }[] }) {
  const [dpr, setDpr] = useState(1.5);
  const [visible, setVisible] = useState(true);
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    if (wrap.current) io.observe(wrap.current);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={wrap} className="absolute inset-0" aria-hidden="true">
      <Canvas dpr={dpr} frameloop={visible ? "always" : "never"} camera={{ fov: 38, position: [0, 1.3, 11] }} gl={{ antialias: true, alpha: true }}>
        <PerformanceMonitor onDecline={() => setDpr(1)} />
        <ambientLight intensity={0.55} />
        <directionalLight position={[3, 6, 8]} intensity={2.2} color="#fff1d6" />
        <pointLight position={[0, 0, 0]} intensity={30} color="#f3d98b" distance={8} />
        <pointLight position={[-6, 2, 4]} intensity={22} color="#4f7cff" distance={16} />
        <Orbit covers={covers} />
        <Sparkles count={60} scale={[10, 5, 10]} size={2.4} speed={0.3} color="#f3d98b" opacity={0.8} />
      </Canvas>
    </div>
  );
}
