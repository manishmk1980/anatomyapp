"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { ArrowRight, X } from "lucide-react";
import { heroOrganById, type HeroOrganConfig, type HeroOrganId } from "../../lib/landing-hero-organs";
import { HeroFallback2D } from "./HeroFallback2D";

const HeroScene3D = dynamic(
  () => import("./HeroScene3D").then((mod) => mod.HeroScene3D),
  {
    ssr: false,
    loading: () => <div className="hero-viewport-loading" role="status">Preparing 3D anatomy…</div>,
  },
);

type Props = {
  locale: string;
  onExploreOrgan: (organId: string) => void;
};

function detectRenderMode(): "3d-full" | "3d-lite" | "2d" {
  if (typeof window === "undefined") return "3d-lite";
  const lowWidth = window.matchMedia("(max-width: 780px)").matches;
  const lowCores = (navigator.hardwareConcurrency ?? 8) < 6;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const webgl = (() => {
    try {
      const canvas = document.createElement("canvas");
      return Boolean(canvas.getContext("webgl") || canvas.getContext("webgl2"));
    } catch {
      return false;
    }
  })();

  if (!webgl || (lowWidth && lowCores)) return "2d";
  if (lowWidth || reducedMotion) return "3d-lite";
  return "3d-full";
}

export function HeroViewer({ locale, onExploreOrgan }: Props) {
  const [renderMode, setRenderMode] = useState<"3d-full" | "3d-lite" | "2d" | null>(null);
  const [selectedId, setSelectedId] = useState<HeroOrganId | null>(null);

  useEffect(() => {
    setRenderMode(detectRenderMode());
  }, []);

  const selected = selectedId ? heroOrganById[selectedId] : null;

  const handleSelect = useCallback((id: HeroOrganId) => {
    setSelectedId((current) => (current === id ? null : id));
  }, []);

  const handleExplore = useCallback(
    (organ: HeroOrganConfig) => {
      onExploreOrgan(organ.exploreOrgan);
    },
    [onExploreOrgan],
  );

  const lowDetail = renderMode === "3d-lite";

  const viewport = useMemo(() => {
    if (renderMode === null) {
      return <div className="hero-viewport-loading" role="status">Preparing 3D anatomy…</div>;
    }
    if (renderMode === "2d") {
      return (
        <HeroFallback2D
          selectedId={selectedId}
          onSelect={handleSelect}
          onExplore={handleExplore}
        />
      );
    }
    return (
      <HeroScene3D
        selectedId={selectedId}
        onSelect={handleSelect}
        lowDetail={lowDetail}
      />
    );
  }, [handleExplore, handleSelect, lowDetail, renderMode, selectedId]);

  return (
    <div className="hero-viewport" data-render-mode={renderMode ?? "pending"}>
      <div className="hero-viewport-stage">{viewport}</div>

      {selected && renderMode !== "2d" && (
        <article className="hero-preview-card" aria-live="polite">
          <button
            type="button"
            className="hero-preview-close"
            aria-label="Close organ preview"
            onClick={() => setSelectedId(null)}
          >
            <X size={16} />
          </button>
          <header>
            <span className="hero-preview-kicker">Physiology</span>
            <h3>{selected.label}</h3>
          </header>
          <p>{selected.function}</p>
          <p className="hero-preview-diagnostics">
            <strong>Diagnostic suite</strong>
            {selected.diagnostics}
          </p>
          <div className="hero-preview-actions">
            <button type="button" className="hero-preview-primary" onClick={() => handleExplore(selected)}>
              Open in 3D Explorer <ArrowRight size={15} />
            </button>
            <a className="hero-preview-link" href={`/${locale}/explore?organ=${selected.exploreOrgan}`}>
              Direct link
            </a>
          </div>
        </article>
      )}

      {renderMode === "2d" && (
        <p className="hero-viewport-note">
          Optimized 2D overview for this device. Full WebGL explorer available on desktop.
        </p>
      )}
    </div>
  );
}
