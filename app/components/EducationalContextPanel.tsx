"use client";

import type { ClinicalVisualEffect } from "../lib/types/clinical-report";

type Props = {
  effects: ClinicalVisualEffect[];
  onHoverEffect?: (effectId: string | null) => void;
};

export function EducationalContextPanel({ effects, onHoverEffect }: Props) {
  return (
    <aside className="rounded-xl border border-stone-200 bg-white p-4 font-sans shadow-sm">
      <h3 className="text-sm font-semibold text-stone-900">Educational Clinical Context</h3>
      <p className="mt-2 text-xs text-stone-600">
        Educational aid only. This visual layer does not diagnose disease and should not replace licensed medical advice.
      </p>
      <ul className="mt-3 space-y-2">
        {effects.length === 0 && (
          <li className="rounded-lg border border-stone-200 bg-stone-50 p-2 text-sm text-stone-700">
            No active clinical overlays.
          </li>
        )}
        {effects.map((effect) => (
          <li
            key={effect.id}
            className="rounded-lg border border-stone-200 bg-stone-50 p-2 text-sm text-stone-800"
            onMouseEnter={() => onHoverEffect?.(effect.id)}
            onMouseLeave={() => onHoverEffect?.(null)}
          >
            <p className="font-medium">{effect.effect}</p>
            <p className="text-xs text-stone-600">{effect.explanation}</p>
            <p className="mt-1 text-xs text-stone-500">Targets: {effect.targetIds.join(", ")}</p>
          </li>
        ))}
      </ul>
    </aside>
  );
}
