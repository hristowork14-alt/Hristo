"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import { makePaperTexture } from "@/components/three/textures";

export interface Book3DProps {
  cover: THREE.Texture | null;
  accent?: string;
  width?: number;
  height?: number;
  depth?: number;
  /** 0 = closed, 1 = open. Read every frame, so it can be driven by scroll without re-rendering. */
  openRef?: MutableRefObject<number>;
  pages?: number;
}

const COVER_T = 0.05;

/** A procedurally modelled hardcover book with an opening front cover and fanning pages. */
export function Book3D({ cover, accent = "#c99a3c", width = 2, height = 3, depth = 0.42, openRef, pages = 0 }: Book3DProps) {
  const pivot = useRef<THREE.Group>(null);
  const pageRefs = useRef<(THREE.Group | null)[]>([]);
  const current = useRef(0);

  const mats = useMemo(() => {
    const leather = new THREE.MeshStandardMaterial({ color: "#0b1330", roughness: 0.55, metalness: 0.25 });
    const goldEdge = new THREE.MeshStandardMaterial({ color: new THREE.Color(accent).lerp(new THREE.Color("#e2c375"), 0.6), roughness: 0.25, metalness: 0.9 });
    const pagesMat = new THREE.MeshStandardMaterial({ color: "#efe6d0", roughness: 0.9 });
    const inside = new THREE.MeshStandardMaterial({ color: "#f3ead6", roughness: 0.85 });
    const front = new THREE.MeshPhysicalMaterial({ map: cover, color: cover ? "#ffffff" : "#132045", roughness: 0.38, metalness: 0.15, clearcoat: 0.6, clearcoatRoughness: 0.25 });
    return { leather, goldEdge, pagesMat, inside, front };
  }, [cover, accent]);

  const paper = useMemo(() => (pages > 0 ? Array.from({ length: pages }, (_, i) => makePaperTexture(i + 3)) : []), [pages]);

  const w = width;
  const h = height;
  const d = depth;

  useFrame((_, dt) => {
    const target = openRef ? openRef.current : 0;
    current.current = THREE.MathUtils.damp(current.current, target, 6, dt);
    const o = current.current;
    if (pivot.current) pivot.current.rotation.y = -o * 2.55;
    pageRefs.current.forEach((g, i) => {
      if (!g) return;
      const start = 0.18 + i * 0.1;
      const local = THREE.MathUtils.clamp((o - start) / (1 - start), 0, 1);
      const eased = local * local * (3 - 2 * local);
      const finalAngle = 2.45 - (i / Math.max(1, pages)) * 1.9;
      g.rotation.y = -eased * finalAngle;
    });
  });

  return (
    <group>
      {/* Back cover */}
      <mesh position={[0, 0, -d / 2 + COVER_T / 2]} material={mats.leather} castShadow>
        <boxGeometry args={[w, h, COVER_T]} />
      </mesh>
      {/* Page block */}
      <mesh position={[0.015, 0, 0]} material={mats.pagesMat}>
        <boxGeometry args={[w - 0.08, h - 0.1, d - COVER_T * 2]} />
      </mesh>
      {/* Spine */}
      <mesh position={[-w / 2, 0, 0]} material={mats.goldEdge}>
        <boxGeometry args={[COVER_T * 1.2, h, d]} />
      </mesh>
      {/* Fanning pages */}
      {paper.map((tex, i) => (
        <group key={i} ref={(el) => void (pageRefs.current[i] = el)} position={[-w / 2 + 0.03, 0, d / 2 - COVER_T - 0.004 - i * 0.002]}>
          <mesh position={[(w - 0.1) / 2, 0, 0]}>
            <planeGeometry args={[w - 0.1, h - 0.12]} />
            <meshStandardMaterial map={tex} side={THREE.DoubleSide} roughness={0.9} />
          </mesh>
        </group>
      ))}
      {/* Front cover on a hinge at the spine */}
      <group ref={pivot} position={[-w / 2, 0, d / 2 - COVER_T / 2]}>
        <mesh position={[w / 2, 0, 0]} material={[mats.goldEdge, mats.goldEdge, mats.goldEdge, mats.goldEdge, mats.front, mats.inside]} castShadow>
          <boxGeometry args={[w, h, COVER_T]} />
        </mesh>
      </group>
    </group>
  );
}
