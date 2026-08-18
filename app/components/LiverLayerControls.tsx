"use client";

import { useCallback, useRef } from "react";
import {
  getLayerStatusSummary,
  LIVER_LAYER_LABELS,
  type LiverEducationalLayer,
} from "../lib/liver-structure-registry";

const LAYERS: LiverEducationalLayer[] = ["overview", "vascular", "biliary"];

type Props = {
  layer: LiverEducationalLayer;
  onLayerChange: (layer: LiverEducationalLayer) => void;
};

export function LiverLayerControls({ layer, onLayerChange }: Props) {
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const focusTab = useCallback((index: number) => {
    tabRefs.current[index]?.focus();
  }, []);

  const handleKeyDown = (event: React.KeyboardEvent, index: number) => {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      const next = event.key === "ArrowRight"
        ? (index + 1) % LAYERS.length
        : (index - 1 + LAYERS.length) % LAYERS.length;
      onLayerChange(LAYERS[next]);
      focusTab(next);
    }
    if (event.key === "Home") {
      event.preventDefault();
      onLayerChange("overview");
      focusTab(0);
    }
    if (event.key === "End") {
      event.preventDefault();
      onLayerChange("biliary");
      focusTab(LAYERS.length - 1);
    }
  };

  const status = getLayerStatusSummary(layer);

  return (
    <div className="liver-layer-controls" aria-label="Liver educational layers">
      <div className="liver-layer-toggle" role="tablist" aria-label="Liver structure layers">
        {LAYERS.map((entry, index) => (
          <button
            key={entry}
            type="button"
            role="tab"
            ref={(node) => { tabRefs.current[index] = node; }}
            id={`liver-layer-${entry}`}
            aria-selected={layer === entry}
            aria-controls={`liver-layer-panel-${entry}`}
            tabIndex={layer === entry ? 0 : -1}
            className={layer === entry ? "active" : ""}
            onClick={() => onLayerChange(entry)}
            onKeyDown={(event) => handleKeyDown(event, index)}
          >
            {LIVER_LAYER_LABELS[entry]}
          </button>
        ))}
      </div>
      <div
        id={`liver-layer-panel-${layer}`}
        role="tabpanel"
        aria-labelledby={`liver-layer-${layer}`}
        className="liver-layer-status"
      >
        {layer === "biliary" ? (
          <p className="liver-layer-unavailable">
            Biliary structures require the upcoming semantic liver model.
          </p>
        ) : (
          <>
            <span className="liver-layer-available">
              {status.availableCount} available now
            </span>
            {status.plannedNote && (
              <span className="liver-layer-planned">{status.plannedNote}</span>
            )}
          </>
        )}
      </div>
    </div>
  );
}
