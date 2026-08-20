import type { OrganId } from "./anatomy-data";

export type HeroOrganId = "brain" | "heart" | "lungs" | "liver" | "kidneys" | "intestine";

export type HeroOrganConfig = {
  id: HeroOrganId;
  exploreOrgan: OrganId;
  model: string;
  /** World-space placement inside the hero body volume. */
  position: [number, number, number];
  rotation: [number, number, number];
  scale: number;
  /** Pin anchor — may differ slightly from mesh centroid for legibility. */
  hotspot: [number, number, number];
  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
  emissive: string;
  baseColor: string;
  /** Distinct pulse profile per organ physiology. */
  pulse: "cardiac" | "respiratory" | "metabolic" | "neural" | "filtration" | "peristaltic";
  label: string;
  function: string;
  diagnostics: string;
  /** Percentage positions for the 2D fallback canvas (0–100). */
  fallbackPin: { x: number; y: number };
};

export const heroOrgans: HeroOrganConfig[] = [
  {
    id: "brain",
    exploreOrgan: "brain",
    model: "/models/brain.glb",
    position: [0, 3.05, 0.05],
    rotation: [0.08, 0.35, 0],
    scale: 0.34,
    hotspot: [0.05, 3.35, 0.55],
    cameraPosition: [0.4, 3.25, 2.4],
    cameraTarget: [0, 3.05, 0],
    emissive: "#c58696",
    baseColor: "#dcc4cb",
    pulse: "neural",
    label: "Brain",
    function: "Central command for cognition, motor control, and autonomic regulation.",
    diagnostics: "Neuroanatomy hotspots, lobe mapping, and vascular supply overlays.",
    fallbackPin: { x: 50, y: 11 },
  },
  {
    id: "heart",
    exploreOrgan: "heart",
    model: "/models/heart.glb",
    position: [0.08, 2.05, 0.22],
    rotation: [0.12, -0.25, 0.04],
    scale: 0.28,
    hotspot: [0.35, 2.05, 0.75],
    cameraPosition: [1.35, 2.15, 2.05],
    cameraTarget: [0.08, 2.05, 0.22],
    emissive: "#ee7c6a",
    baseColor: "#d4a09a",
    pulse: "cardiac",
    label: "Heart",
    function: "Rhythmic pump delivering oxygenated blood through the systemic and pulmonary circuits.",
    diagnostics: "Chamber focus, valvular landmarks, and hemodynamic animation cues.",
    fallbackPin: { x: 52, y: 34 },
  },
  {
    id: "lungs",
    exploreOrgan: "lungs",
    model: "/models/lungs.glb",
    position: [0, 2.15, 0.02],
    rotation: [0.04, 0, 0],
    scale: 0.32,
    hotspot: [-0.55, 2.35, 0.72],
    cameraPosition: [-1.55, 2.35, 2.15],
    cameraTarget: [0, 2.15, 0],
    emissive: "#dd8f8b",
    baseColor: "#c9b4b2",
    pulse: "respiratory",
    label: "Lungs",
    function: "Gas exchange across alveolar surfaces with cyclical expansion and recoil.",
    diagnostics: "Lobar segmentation, bronchial tree tracing, and ventilation patterns.",
    fallbackPin: { x: 48, y: 30 },
  },
  {
    id: "liver",
    exploreOrgan: "liver",
    model: "/models/liver.glb",
    position: [0.42, 1.45, 0.28],
    rotation: [0.1, -0.45, 0.02],
    scale: 0.26,
    hotspot: [0.72, 1.55, 0.78],
    cameraPosition: [1.65, 1.55, 1.95],
    cameraTarget: [0.42, 1.45, 0.28],
    emissive: "#d7963a",
    baseColor: "#b86858",
    pulse: "metabolic",
    label: "Liver",
    function: "Metabolic hub for detoxification, bile synthesis, and glycogen storage.",
    diagnostics: "Couinaud segment mapping, LFT audit (ALT/SGPT, AST/SGOT), and steatosis tinting.",
    fallbackPin: { x: 58, y: 44 },
  },
  {
    id: "kidneys",
    exploreOrgan: "kidneys",
    model: "/models/kidneys.glb",
    position: [0, 0.95, -0.18],
    rotation: [0.06, 0.15, 0],
    scale: 0.24,
    hotspot: [-0.62, 1.05, 0.35],
    cameraPosition: [-1.45, 1.05, 1.85],
    cameraTarget: [0, 0.95, -0.18],
    emissive: "#c96963",
    baseColor: "#b8908c",
    pulse: "filtration",
    label: "Kidneys",
    function: "Filtration, electrolyte balance, and fluid homeostasis via nephron networks.",
    diagnostics: "Cortico-medullary zones, ureter pathways, and renal function markers.",
    fallbackPin: { x: 46, y: 52 },
  },
  {
    id: "intestine",
    exploreOrgan: "intestine",
    model: "/models/intestine.glb",
    position: [0.05, 0.35, 0.32],
    rotation: [0.15, 0.2, 0.05],
    scale: 0.22,
    hotspot: [0.15, 0.15, 0.82],
    cameraPosition: [0.55, 0.55, 2.05],
    cameraTarget: [0.05, 0.35, 0.32],
    emissive: "#d78b77",
    baseColor: "#c4a094",
    pulse: "peristaltic",
    label: "Digestive Tract",
    function: "Nutrient absorption and motility across duodenum, jejunum, and colon segments.",
    diagnostics: "Segmental motility cues and mucosal layer educational overlays.",
    fallbackPin: { x: 50, y: 62 },
  },
];

export const heroOrganById = Object.fromEntries(heroOrgans.map((organ) => [organ.id, organ])) as Record<
  HeroOrganId,
  HeroOrganConfig
>;
