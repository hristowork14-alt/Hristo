"use client";

import { Environment, Lightformer, PerformanceMonitor, Sparkles } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Book3D } from "@/components/three/Book3D";
import { useCoverTextures } from "@/components/three/textures";

export interface ShelfBook {
  id: string;
  title: string;
  url: string | null;
  accent: string | null;
}

function Carousel({ books, index, onSelect, onOpen }: { books: ShelfBook[]; index: number; onSelect: (i: number) => void; onOpen: (i: number) => void }) {
  const n = books.length;
  const R = Math.max(3.4, n * 0.58);
  const step = (Math.PI * 2) / n;
  const ring = useRef<THREE.Group>(null);
  const items = useRef<(THREE.Group | null)[]>([]);
  const angle = useRef(0);
  const textures = useCoverTextures(books.map((b) => b.url));
  const { camera, size } = useThree();
  const [hovered, setHovered] = useState<number | null>(null);
  // Narrow canvases (phones): step the camera back so the neighbouring books and the
  // whole plinth stay in view.
  const back = Math.min(2.2, Math.max(1, 1.5 / (size.width / size.height)));

  useEffect(() => {
    camera.position.set(0, 0.75 * back, R - 0.6 + 6.2 * back);
    camera.lookAt(0, -0.05, R - 0.6);
  }, [camera, R, back]);

  useFrame((state, dt) => {
    // Shortest-path rotation toward the selected book.
    const target = -index * step;
    let diff = target - angle.current;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    angle.current += diff * Math.min(1, dt * 4.2);
    if (ring.current) ring.current.rotation.y = angle.current;
    items.current.forEach((g, i) => {
      if (!g) return;
      const front = i === index;
      // Turn each book back toward the viewer so neighbours show their covers, not their edges.
      const world = Math.atan2(Math.sin(i * step + angle.current), Math.cos(i * step + angle.current));
      g.rotation.y = -world * 0.62;
      const lift = front ? 0.18 + Math.sin(state.clock.elapsedTime * 1.4) * 0.04 : hovered === i ? 0.1 : 0;
      g.position.y = THREE.MathUtils.damp(g.position.y, lift, 6, dt);
      const s = front ? 0.72 : 0.6;
      g.scale.setScalar(THREE.MathUtils.damp(g.scale.x, s, 6, dt));
    });
  });

  return (
    <group position={[0, -0.15, 0]}>
      <group ref={ring}>
        {books.map((b, i) => {
          const a = i * step;
          return (
            <group key={b.id} position={[Math.sin(a) * R, 0, Math.cos(a) * R]} rotation={[0, a, 0]}>
              <group
                ref={(el) => void (items.current[i] = el)}
                scale={0.6}
                onClick={(e) => {
                  e.stopPropagation();
                  if (i === index) onOpen(i);
                  else onSelect(i);
                }}
                onPointerOver={(e) => {
                  e.stopPropagation();
                  setHovered(i);
                }}
                onPointerOut={() => setHovered(null)}
              >
                <Book3D cover={textures[i]} accent={b.accent ?? undefined} />
              </group>
            </group>
          );
        })}
      </group>
      {/* Plinth */}
      <mesh position={[0, -1.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[R + 1.6, 96]} />
        <meshStandardMaterial color="#0a1230" metalness={0.85} roughness={0.32} transparent opacity={0.85} />
      </mesh>
      <mesh position={[0, -1.0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[R + 0.9, R + 0.93, 160]} />
        <meshBasicMaterial color="#f3d98b" transparent opacity={0.85} />
      </mesh>
      <mesh position={[0, -1.0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[R - 0.9, R - 0.88, 160]} />
        <meshBasicMaterial color="#7aa2ff" transparent opacity={0.4} />
      </mesh>
    </group>
  );
}

export default function ShelfScene(props: { books: ShelfBook[]; index: number; onSelect: (i: number) => void; onOpen: (i: number) => void }) {
  const [dpr, setDpr] = useState(() => (window.innerWidth < 900 ? 1.25 : 1.5));
  const [visible, setVisible] = useState(true);
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    if (wrap.current) io.observe(wrap.current);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={wrap} className="absolute inset-0">
      <Canvas dpr={dpr} frameloop={visible ? "always" : "never"} camera={{ fov: 34, position: [0, 0.6, 9] }} gl={{ antialias: true, alpha: true }}>
        <PerformanceMonitor onDecline={() => setDpr(1)} />
        <ambientLight intensity={0.4} />
        <directionalLight position={[3, 6, 8]} intensity={2.3} color="#fff1d6" />
        <pointLight position={[-5, 1, 4]} intensity={26} color="#4f7cff" distance={16} />
        <pointLight position={[4, 2, 5]} intensity={20} color="#f3d98b" distance={14} />
        <Environment resolution={128} frames={1}>
          <Lightformer form="rect" intensity={2.4} position={[0, 4, 5]} scale={[10, 2, 1]} color="#fff1c7" />
          <Lightformer form="ring" intensity={2.5} position={[-6, 0, 3]} scale={3} color="#7aa2ff" />
        </Environment>
        <Carousel {...props} />
        <Sparkles count={50} scale={[14, 5, 10]} size={2.2} speed={0.3} color="#f3d98b" opacity={0.7} />
      </Canvas>
    </div>
  );
}
