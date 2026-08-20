"use client";

import { useCallback, useState } from "react";
import { heroOrgans, type HeroOrganConfig, type HeroOrganId } from "../../lib/landing-hero-organs";

type Props = {
  selectedId: HeroOrganId | null;
  onSelect: (id: HeroOrganId) => void;
  onExplore: (organ: HeroOrganConfig) => void;
};

export function HeroFallback2D({ selectedId, onSelect, onExplore }: Props) {
  const [hovered, setHovered] = useState<HeroOrganId | null>(null);
  const active = selectedId ? heroOrganByIdSafe(selectedId) : hovered ? heroOrganByIdSafe(hovered) : null;

  const handleKey = useCallback(
    (event: React.KeyboardEvent, id: HeroOrganId) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        onSelect(id);
      }
    },
    [onSelect],
  );

  return (
    <div className="hero-fallback" aria-label="Interactive anatomical overview">
      <div className="hero-fallback-canvas">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/anatomy/heart/location.webp"
          alt=""
          className="hero-fallback-body"
          width={640}
          height={820}
          loading="eager"
          decoding="async"
        />
        <div className="hero-fallback-glow" aria-hidden />
        {heroOrgans.map((organ) => (
          <button
            key={organ.id}
            type="button"
            className={`hero-fallback-pin ${selectedId === organ.id ? "active" : ""}`}
            style={
              {
                "--pin-x": `${organ.fallbackPin.x}%`,
                "--pin-y": `${organ.fallbackPin.y}%`,
                "--pin-accent": organ.emissive,
              } as React.CSSProperties
            }
            aria-label={`${organ.label} — ${organ.function}`}
            aria-pressed={selectedId === organ.id}
            onClick={() => onSelect(organ.id)}
            onMouseEnter={() => setHovered(organ.id)}
            onMouseLeave={() => setHovered(null)}
            onKeyDown={(event) => handleKey(event, organ.id)}
          >
            <span className="hero-fallback-pin-core" />
            <span className="hero-fallback-pin-ring" />
          </button>
        ))}
      </div>

      {active && (
        <article className="hero-preview-card hero-preview-card--fallback">
          <header>
            <span className="hero-preview-kicker">Physiology</span>
            <h3>{active.label}</h3>
          </header>
          <p>{active.function}</p>
          <p className="hero-preview-diagnostics">
            <strong>Diagnostic suite</strong>
            {active.diagnostics}
          </p>
          <div className="hero-preview-actions">
            <button type="button" className="hero-preview-primary" onClick={() => onExplore(active)}>
              Open in 3D Explorer
            </button>
          </div>
        </article>
      )}
    </div>
  );
}

function heroOrganByIdSafe(id: HeroOrganId): HeroOrganConfig {
  return heroOrgans.find((organ) => organ.id === id) ?? heroOrgans[0];
}
