"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { CameraControls, Html, useGLTF, type CameraControls as CameraControlsImpl } from "@react-three/drei";
import * as THREE from "three";
import { FIT_SIZE } from "../../lib/three/loaders";
import { heroOrgans, type HeroOrganConfig, type HeroOrganId } from "../../lib/landing-hero-organs";

type SceneProps = {
  selectedId: HeroOrganId | null;
  onSelect: (id: HeroOrganId) => void;
  lowDetail: boolean;
};

type OrganMeshProps = {
  config: HeroOrganConfig;
  lowDetail: boolean;
  highlighted: boolean;
};

function pulseIntensity(pulse: HeroOrganConfig["pulse"], time: number): number {
  switch (pulse) {
    case "cardiac":
      return 0.35 + Math.max(0, Math.sin(time * 6.5)) ** 8 * 1.4;
    case "respiratory":
      return 0.28 + (Math.sin(time * 1.6) * 0.5 + 0.5) * 0.85;
    case "metabolic":
      return 0.42 + Math.sin(time * 2.2) * 0.22 + Math.sin(time * 0.7) * 0.12;
    case "neural":
      return 0.3 + (Math.sin(time * 3.4) * 0.5 + 0.5) * 0.55;
    case "filtration":
      return 0.32 + Math.sin(time * 2.8) * 0.18;
    case "peristaltic":
      return 0.26 + (Math.sin(time * 4.2) * 0.5 + 0.5) * 0.65;
    default:
      return 0.4;
  }
}

function normalizeOrgan(scene: THREE.Object3D, targetScale: number) {
  const box = new THREE.Box3().setFromObject(scene);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const fit = FIT_SIZE / Math.max(size.x, size.y, size.z, 0.001);
  scene.scale.setScalar(fit * targetScale);
  scene.position.copy(center.multiplyScalar(-fit * targetScale));
}

function OrganMesh({ config, lowDetail, highlighted }: OrganMeshProps) {
  const gltf = useGLTF(config.model);
  const root = useMemo(() => {
    const clone = gltf.scene.clone(true);
    normalizeOrgan(clone, 1);
    clone.traverse((node) => {
      if (!(node instanceof THREE.Mesh) || !node.material) return;
      const materials = Array.isArray(node.material) ? node.material : [node.material];
      node.material = materials.map((material) => {
        if (!(material instanceof THREE.MeshStandardMaterial)) return material;
        const next = material.clone();
        next.color = new THREE.Color(config.baseColor);
        next.emissive = new THREE.Color(config.emissive);
        next.emissiveIntensity = 0.35;
        next.roughness = 0.62;
        next.metalness = 0.04;
        return next;
      });
    });
    return clone;
  }, [config.baseColor, config.emissive, gltf.scene]);

  const materialsRef = useRef<THREE.MeshStandardMaterial[]>([]);

  useEffect(() => {
    const collected: THREE.MeshStandardMaterial[] = [];
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      mats.forEach((material) => {
        if (material instanceof THREE.MeshStandardMaterial) collected.push(material);
      });
    });
    materialsRef.current = collected;
  }, [root]);

  useFrame(({ clock }) => {
    const intensity = pulseIntensity(config.pulse, clock.elapsedTime);
    const boost = highlighted ? 0.35 : 0;
    materialsRef.current.forEach((material) => {
      material.emissiveIntensity = intensity + boost;
    });
  });

  return (
    <group position={config.position} rotation={config.rotation}>
      <primitive object={root} />
      {!lowDetail && highlighted && (
        <pointLight color={config.emissive} intensity={0.55} distance={2.2} decay={2} position={[0, 0.1, 0.35]} />
      )}
    </group>
  );
}

function BodySilhouette() {
  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#e8ddd3",
        transparent: true,
        opacity: 0.28,
        roughness: 0.92,
        metalness: 0,
      }),
    [],
  );

  return (
    <group>
      <mesh position={[0, 3.05, 0]} material={material}>
        <sphereGeometry args={[0.36, lowSegments(24), lowSegments(24)]} />
      </mesh>
      <mesh position={[0, 1.95, 0]} material={material}>
        <capsuleGeometry args={[0.52, 1.35, 6, 12]} />
      </mesh>
      <mesh position={[0, 0.55, 0.05]} material={material}>
        <capsuleGeometry args={[0.44, 0.75, 6, 12]} />
      </mesh>
      <mesh position={[-0.22, -0.55, 0]} rotation={[0.08, 0, 0.06]} material={material}>
        <capsuleGeometry args={[0.13, 1.05, 4, 8]} />
      </mesh>
      <mesh position={[0.22, -0.55, 0]} rotation={[0.08, 0, -0.06]} material={material}>
        <capsuleGeometry args={[0.13, 1.05, 4, 8]} />
      </mesh>
    </group>
  );
}

function lowSegments(full: number) {
  return typeof window !== "undefined" && window.matchMedia("(max-width: 1024px)").matches
    ? Math.max(8, Math.floor(full * 0.55))
    : full;
}

function HeroPins({
  selectedId,
  onSelect,
}: {
  selectedId: HeroOrganId | null;
  onSelect: (id: HeroOrganId) => void;
}) {
  return (
    <>
      {heroOrgans.map((organ) => (
        <Html key={organ.id} position={organ.hotspot} center distanceFactor={9} zIndexRange={[12, 0]}>
          <button
            type="button"
            className={`hero-pin ${selectedId === organ.id ? "active" : ""}`}
            style={{ "--pin-accent": organ.emissive } as React.CSSProperties}
            aria-label={organ.label}
            aria-pressed={selectedId === organ.id}
            onClick={() => onSelect(organ.id)}
          >
            <span className="hero-pin-core" />
            <span className="hero-pin-ring" />
            <span className="hero-pin-label">{organ.label}</span>
          </button>
        </Html>
      ))}
    </>
  );
}

function CameraRig({ selectedId }: { selectedId: HeroOrganId | null }) {
  const controls = useThree((state) => state.controls) as CameraControlsImpl | null;
  const home = useRef({ pos: [0, 1.85, 5.6] as [number, number, number], target: [0, 1.55, 0] as [number, number, number] });

  useEffect(() => {
    if (!controls) return;
    if (!selectedId) {
      const [px, py, pz] = home.current.pos;
      const [tx, ty, tz] = home.current.target;
      void controls.setLookAt(px, py, pz, tx, ty, tz, true);
      return;
    }
    const organ = heroOrgans.find((entry) => entry.id === selectedId);
    if (!organ) return;
    const [px, py, pz] = organ.cameraPosition;
    const [tx, ty, tz] = organ.cameraTarget;
    void controls.setLookAt(px, py, pz, tx, ty, tz, true);
  }, [controls, selectedId]);

  return null;
}

function HeroSceneContent({ selectedId, onSelect, lowDetail }: SceneProps) {
  return (
    <>
      <color attach="background" args={["#f7f4ef"]} />
      <ambientLight intensity={0.45} />
      <hemisphereLight args={["#fff8ee", "#33252d", 0.65]} />
      <directionalLight position={[4.5, 6, 5.5]} intensity={2.8} color="#fff3e7" />
      <directionalLight position={[-4, 1.5, 4]} intensity={0.85} color="#e6ecff" />

      <BodySilhouette />

      {heroOrgans.map((organ) => (
        <OrganMesh
          key={organ.id}
          config={organ}
          lowDetail={lowDetail}
          highlighted={selectedId === organ.id}
        />
      ))}

      <HeroPins selectedId={selectedId} onSelect={onSelect} />
      <CameraRig selectedId={selectedId} />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]}>
        <circleGeometry args={[2.4, 48]} />
        <meshStandardMaterial color="#efe7dc" roughness={0.95} metalness={0} />
      </mesh>
    </>
  );
}

export function HeroScene3D(props: SceneProps) {
  return (
    <Canvas
      className="hero-canvas"
      dpr={[1, props.lowDetail ? 1.25 : 1.75]}
      camera={{ fov: 34, near: 0.1, far: 100, position: [0, 1.85, 5.6] }}
      gl={{ antialias: !props.lowDetail, alpha: true, powerPreference: "high-performance" }}
    >
      <CameraControls
        makeDefault
        minDistance={2.4}
        maxDistance={8.5}
        azimuthRotateSpeed={0.55}
        polarRotateSpeed={0.55}
        dollySpeed={0.65}
        smoothTime={0.35}
      />
      <HeroSceneContent {...props} />
    </Canvas>
  );
}

heroOrgans.forEach((organ) => {
  useGLTF.preload(organ.model);
});
