"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  Box,
  CircleDashed,
  Layers3,
  Maximize2,
  RotateCcw,
  ScanLine,
  Search,
  Check,
  Crosshair,
  Sparkles,
  X,
} from "lucide-react";
import type { Hotspot, Organ } from "../i18n/merge";
import { format, type UiDictionary } from "../i18n/types";
import type { AnatomyViewer } from "../lib/three/viewer";
import { EMPTY_LIVER_REPORT_VISUAL, type LiverReportVisualState } from "../lib/liver-report-visual";
import type { ClinicalVisualEffect } from "../lib/types/clinical-report";
import { anatomyPinLabel } from "../lib/clinical-visual-reaction";
import {
  buildLayerEducationalHotspots,
  semanticIdForHotspot,
  type LiverEducationalLayer,
} from "../lib/liver-structure-registry";
import { LiverLayerControls } from "./LiverLayerControls";

type Props = {
  organ: Organ;
  t: UiDictionary;
  autoRotate: boolean;
  onAutoRotate: (enabled: boolean) => void;
  compare: boolean;
  onCompare: () => void;
  quizActive: boolean;
  onQuizExit: () => void;
  reportVisual?: LiverReportVisualState;
  liverLayer?: LiverEducationalLayer;
  onLiverLayerChange?: (layer: LiverEducationalLayer) => void;
  showLiverLayers?: boolean;
  activeVisualEffects?: ClinicalVisualEffect[];
};

/** Fisher–Yates. The quiz asks for every structure once, in a fresh order. */
function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

type PickRef = { current: (hotspot: Hotspot) => void };

/**
 * The labelling quiz. Owns its own round state and is mounted with a `key` per
 * organ, so switching specimens restarts it without a resetting effect.
 */
function LabelQuiz({
  hotspots, t, pickRef, flash, screenY, onExit,
}: {
  hotspots: Hotspot[];
  t: UiDictionary;
  pickRef: PickRef;
  flash: (id: string, correct: boolean) => void;
  screenY: (id: string) => number | null;
  onExit: () => void;
}) {
  const [seed, setSeed] = useState(0);
  const [step, setStep] = useState(0);
  const [score, setScore] = useState(0);
  const [answer, setAnswer] = useState<{ correct: boolean; picked: string; target: string; atTop: boolean } | null>(null);
  const [results, setResults] = useState<boolean[]>([]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const order = useMemo(() => shuffle(hotspots), [hotspots, seed]);
  const target = order[step];
  const finished = step >= order.length;

  // Refreshed after every render so the viewer's long-lived callback always
  // sees the current question. Writing a ref in an effect is safe; writing one
  // during render is not.
  useEffect(() => {
    pickRef.current = (hotspot) => {
      if (!target || answer) return;   // ignore extra clicks while feedback shows
      const correct = hotspot.id === target.id;
      flash(hotspot.id, correct);
      // A miss also marks where the answer actually was — otherwise the learner
      // is told they were wrong but never shown the right structure.
      if (!correct) flash(target.id, true);
      // Sit the card on the opposite half from the structure being revealed —
      // otherwise the panel hides the dot it is telling the learner to look at.
      const revealed = screenY(correct ? hotspot.id : target.id);
      setAnswer({ correct, picked: hotspot.label, target: target.label, atTop: (revealed ?? 0) > 0.55 });
      setResults((list) => [...list, correct]);
      if (correct) setScore((value) => value + 1);
      window.setTimeout(() => {
        setAnswer(null);
        setStep((value) => value + 1);
      }, correct ? 1200 : 2400);   // a miss carries more to read
    };
  });

  const retry = () => {
    setStep(0);
    setScore(0);
    setAnswer(null);
    setResults([]);
    setSeed((value) => value + 1);
  };

  return (
    <>
      {target && (
        <div className="quiz-bar" role="status" aria-live="polite">
          <div className="quiz-prompt">
            <em>{t.quiz.find}</em>
            <strong>{target.label}</strong>
          </div>
          <div className="quiz-meta">
            <span className="quiz-progress">{format(t.quiz.progress, { current: String(step + 1), total: String(order.length) })}</span>
            <ol className="quiz-pips" aria-hidden>
              {order.map((hotspot, index) => (
                <li
                  key={hotspot.id}
                  className={index < results.length ? (results[index] ? "ok" : "no") : index === step ? "now" : ""}
                />
              ))}
            </ol>
            <small>{t.quiz.hint}</small>
          </div>
          <button type="button" onClick={onExit} aria-label={t.quiz.exit}><X size={16} /></button>
        </div>
      )}

      {answer && (
        <div className={`quiz-answer ${answer.correct ? "ok" : "no"} ${answer.atTop ? "at-top" : ""}`} role="status" aria-live="assertive">
          <span className="quiz-answer-icon">{answer.correct ? <Check size={22} /> : <X size={22} />}</span>
          <div>
            <strong>{answer.correct ? t.quiz.correct : t.quiz.wrong}</strong>
            {answer.correct ? (
              <span>{answer.target}</span>
            ) : (
              <>
                <span>{format(t.quiz.reveal, { label: answer.picked })}</span>
                <span className="quiz-answer-hint">{format(t.quiz.answer, { label: answer.target })}</span>
              </>
            )}
          </div>
        </div>
      )}

      {finished && (
        <div className="quiz-summary" role="dialog" aria-modal="true">
          <span className="modal-icon">{score === order.length ? "★" : "✓"}</span>
          <h2>{t.quiz.done}</h2>
          <p>{format(t.quiz.score, { score: String(score), total: String(order.length) })}</p>
          <div className="quiz-summary-actions">
            <button type="button" className="lesson-button" onClick={retry}>{t.quiz.retry}</button>
            <button type="button" onClick={onExit}>{t.quiz.exit}</button>
          </div>
        </div>
      )}
    </>
  );
}

/** `?authoring=1` is read from the URL without a hydration mismatch. */
function useAuthoringFlag() {
  return useSyncExternalStore(
    () => () => {},
    () => new URLSearchParams(window.location.search).get("authoring") === "1",
    () => false,
  );
}

export function OrganViewer({
  organ,
  t,
  autoRotate,
  onAutoRotate,
  compare,
  onCompare,
  quizActive,
  onQuizExit,
  reportVisual = EMPTY_LIVER_REPORT_VISUAL,
  liverLayer = "overview",
  onLiverLayerChange,
  showLiverLayers = false,
  activeVisualEffects = [],
}: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<AnatomyViewer | null>(null);
  const organRef = useRef(organ);
  const autoRotateRef = useRef(autoRotate);
  const canvasLabelRef = useRef(t.viewer.canvas);
  const reportVisualRef = useRef(reportVisual);
  const reportViewRef = useRef(true);
  const liverLayerRef = useRef(liverLayer);
  const activeVisualEffectsRef = useRef(activeVisualEffects);
  const prevOrganIdRef = useRef(organ.id);
  const prevLiverLayerRef = useRef(liverLayer);
  const [selected, setSelected] = useState<Hotspot | null>(null);
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(0);
  const [slowLoad, setSlowLoad] = useState(false);
  const [activeTool, setActiveTool] = useState<string | null>(null);
  const [reportViewEnabled, setReportViewEnabled] = useState(true);
  const [appliedVisual, setAppliedVisual] = useState(reportVisual);
  if (reportVisual !== appliedVisual) {
    setAppliedVisual(reportVisual);
    if (reportVisual.applied) setReportViewEnabled(true);
  }

  // Opt-in coordinate probe for placing hotspots — not a user-facing feature.
  const authoring = useAuthoringFlag();
  const authoringRef = useRef(authoring);
  const [authorPoint, setAuthorPoint] = useState<{ x: number; y: number; z: number } | null>(null);
  const [copied, setCopied] = useState(false);

  // The viewer captures its callbacks once, so live handlers go through refs.
  const pickRef = useRef<(hotspot: Hotspot) => void>(() => {});
  const selectRef = useRef<(hotspot: Hotspot | null) => void>(() => {});
  const authorRef = useRef<(point: { x: number; y: number; z: number }) => void>(() => {});
  useEffect(() => {
    authorRef.current = setAuthorPoint;
  }, []);
  useEffect(() => {
    authoringRef.current = authoring;
  }, [authoring]);

  // A typical organ is ready well inside a second — flashing a loading panel for
  // that reads as jank. It only appears if the fetch is genuinely slow; the flag
  // is cleared by onLoading when the next load starts.
  useEffect(() => {
    if (!loading) return;
    const timer = window.setTimeout(() => setSlowLoad(true), 900);
    return () => window.clearTimeout(timer);
  }, [loading]);

  useEffect(() => {
    organRef.current = organ;
  }, [organ]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    reportVisualRef.current = reportVisual;
  }, [reportVisual]);

  useEffect(() => {
    reportViewRef.current = reportViewEnabled;
  }, [reportViewEnabled]);

  useEffect(() => {
    liverLayerRef.current = liverLayer;
  }, [liverLayer]);
  useEffect(() => {
    activeVisualEffectsRef.current = activeVisualEffects;
  }, [activeVisualEffects]);

  const educationalHotspots = useMemo(() => {
    if (organ.id !== "liver") return organ.hotspots;
    return buildLayerEducationalHotspots(liverLayer, organ.hotspots);
  }, [organ.id, organ.hotspots, liverLayer]);

  const handleSelect = useCallback((hotspot: Hotspot | null) => {
    setSelected(hotspot);
    if (hotspot && organ.id === "liver" && !hotspot.id.startsWith("report-")) {
      const semanticId = semanticIdForHotspot(hotspot.id);
      if (semanticId) viewerRef.current?.focusLiverStructure(semanticId);
    }
  }, [organ.id]);

  useEffect(() => {
    selectRef.current = handleSelect;
  }, [handleSelect]);

  useEffect(() => {
    canvasLabelRef.current = t.viewer.canvas;
    viewerRef.current?.setCanvasLabel(t.viewer.canvas);
  }, [t.viewer.canvas]);

  useEffect(() => {
    let cancelled = false;
    let viewer: AnatomyViewer | null = null;

    void import("../lib/three/viewer").then(({ AnatomyViewer: Viewer }) => {
      if (cancelled || !mountRef.current) return;
      const activeViewer = new Viewer(mountRef.current, {
        onSelect: (hotspot) => selectRef.current(hotspot),
        onLoading: (isLoading, value) => {
          setLoading(isLoading);
          setProgress(value);
          if (isLoading) setSlowLoad(false);
        },
        onPick: (hotspot) => pickRef.current(hotspot),
        onAuthorPoint: (point) => authorRef.current(point),
      });
      viewer = activeViewer;
      viewerRef.current = activeViewer;
      activeViewer.setCanvasLabel(canvasLabelRef.current);
      activeViewer.setAutoRotate(autoRotateRef.current);
      activeViewer.setAuthoring(authoringRef.current);
      activeViewer.setClinicalVisualEffects(activeVisualEffectsRef.current);
      activeViewer.attachCallout(calloutNodeRef.current);
      activeViewer.attachClinicalPin(clinicalPinNodeRef.current);
      const current = organRef.current;
      const initialHotspots = current.id === "liver"
        ? buildLayerEducationalHotspots(liverLayerRef.current, current.hotspots)
        : current.hotspots;
      activeViewer.setOrgan(current.model, initialHotspots, current.accent).then(() => {
        if (cancelled) return;
        const visual = reportVisualRef.current;
        activeViewer.setReportVisualState(visual.applied ? visual : null);
        activeViewer.setReportViewEnabled(reportViewRef.current && visual.applied);
        activeViewer.setClinicalVisualEffects(activeVisualEffectsRef.current);
      }).catch(() => {
        setLoading(false);
        setProgress(0);
      });
    });

    return () => {
      cancelled = true;
      viewerRef.current = null;
      viewer?.dispose();
    };
  }, []);

  useEffect(() => {
    const loadHotspots = organ.id === "liver"
      ? buildLayerEducationalHotspots(liverLayerRef.current, organ.hotspots)
      : organ.hotspots;
    viewerRef.current?.setOrgan(organ.model, loadHotspots, organ.accent).then(() => {
      const viewer = viewerRef.current;
      if (!viewer) return;
      const visual = reportVisualRef.current;
      const live = visual.applied && organ.id === "liver";
      viewer.setReportVisualState(live ? visual : null);
      viewer.setReportViewEnabled(reportViewRef.current && live);
      viewer.setClinicalVisualEffects(activeVisualEffectsRef.current);
    }).catch(() => {
      setLoading(false);
      setProgress(0);
    });
  }, [organ]);

  useEffect(() => {
    if (organ.id !== "liver" || quizActive) {
      prevOrganIdRef.current = organ.id;
      prevLiverLayerRef.current = liverLayer;
      return;
    }
    if (prevOrganIdRef.current !== organ.id) {
      prevOrganIdRef.current = organ.id;
      prevLiverLayerRef.current = liverLayer;
      return;
    }
    if (prevLiverLayerRef.current === liverLayer) return;
    prevLiverLayerRef.current = liverLayer;
    viewerRef.current?.setAnatomyHotspots(educationalHotspots);
  }, [organ.id, liverLayer, educationalHotspots, quizActive]);

  // A spinning specimen makes "click the mitral valve" a game of chance, so the
  // quiz holds the model still and restores the user's setting on exit.
  useEffect(() => viewerRef.current?.setAutoRotate(autoRotate && !quizActive), [autoRotate, quizActive]);
  useEffect(() => viewerRef.current?.setQuizMode(quizActive), [quizActive]);
  useEffect(() => viewerRef.current?.setAuthoring(authoring), [authoring]);
  useEffect(() => {
    viewerRef.current?.setReportVisualState(reportVisual.applied ? reportVisual : null);
  }, [reportVisual]);
  useEffect(() => {
    viewerRef.current?.setReportViewEnabled(reportViewEnabled && reportVisual.applied && organ.id === "liver");
  }, [reportViewEnabled, reportVisual.applied, organ.id]);
  useEffect(() => {
    viewerRef.current?.setClinicalVisualEffects(activeVisualEffects);
  }, [activeVisualEffects]);


  // The viewer drives the callout's position directly, so a spinning model
  // never costs a React render.
  const calloutNodeRef = useRef<HTMLDivElement | null>(null);
  const clinicalPinNodeRef = useRef<HTMLDivElement | null>(null);

  const calloutRef = useCallback((node: HTMLDivElement | null) => {
    calloutNodeRef.current = node;
    viewerRef.current?.attachCallout(node);
  }, []);

  const clinicalPinRef = useCallback((node: HTMLDivElement | null) => {
    clinicalPinNodeRef.current = node;
    viewerRef.current?.attachClinicalPin(node);
  }, []);

  const handleTool = (tool: string) => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    if (tool === "rotate") onAutoRotate(!autoRotate);
    if (tool === "zoom") viewer.zoom(-1);
    if (tool === "isolate") setActiveTool(viewer.toggleIsolate() ? tool : null);
    if (tool === "section") setActiveTool(viewer.toggleCrossSection() ? tool : null);
    if (tool === "layers") setActiveTool(viewer.toggleLayers() ? tool : null);
    if (tool === "compare") onCompare();
    if (tool === "reset") {
      viewer.clearClinicalVisualEffects();
      viewer.reset();
      setActiveTool(null);
    }
  };

  const clinicalPinLabel = organ.id === "liver" && activeVisualEffects.length > 0
    ? anatomyPinLabel(activeVisualEffects)
    : null;

  const tools = [
    { id: "rotate", label: t.tools.rotate, icon: RotateCcw },
    { id: "zoom", label: t.tools.zoom, icon: Search },
    { id: "isolate", label: t.tools.isolate, icon: CircleDashed },
    { id: "section", label: t.tools.section, icon: ScanLine },
    { id: "layers", label: t.tools.layers, icon: Layers3 },
    { id: "compare", label: t.tools.compare, icon: Box },
    { id: "reset", label: t.tools.reset, icon: RotateCcw },
  ];

  return (
    <section
      className={`viewer-shell${showLiverLayers && !quizActive ? " has-liver-layers" : ""}`}
      aria-label={format(t.viewer.title, { organ: organ.name })}
    >
      <div className="viewer-stage">
      <div className="viewer-glow" style={{ "--organ-accent": organ.accent } as React.CSSProperties} />
      <div ref={mountRef} className="three-mount" />

      {clinicalPinLabel && !quizActive && (
        <>
          <div className="clinical-anatomy-pin" ref={clinicalPinRef} data-side="right">
            <span className="clinical-anatomy-pin-body">
              <i className="clinical-anatomy-pin-dot" aria-hidden />
              <strong>{clinicalPinLabel}</strong>
            </span>
          </div>
          <div className="clinical-hud-badge" role="status">
            <span className="clinical-hud-badge-kicker">Live overlay</span>
            <strong>{clinicalPinLabel}</strong>
          </div>
        </>
      )}

      <div className="viewer-tools" aria-label={t.tools.label}>
        {tools.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={`tool-button ${(activeTool === id || (id === "compare" && compare)) ? "active" : ""}`}
            onClick={() => handleTool(id)}
            aria-pressed={activeTool === id || (id === "compare" && compare)}
            title={label}
          >
            <Icon size={19} strokeWidth={1.65} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {organ.id === "liver" && reportVisual.applied && !quizActive && (
        <div className="report-view-controls">
          <div className="report-view-toggle" role="tablist" aria-label="Liver view mode">
            <button
              type="button"
              role="tab"
              aria-selected={!reportViewEnabled}
              className={!reportViewEnabled ? "active" : ""}
              onClick={() => setReportViewEnabled(false)}
            >
              Standard anatomy
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={reportViewEnabled}
              className={reportViewEnabled ? "active" : ""}
              onClick={() => setReportViewEnabled(true)}
            >
              Report-linked view
            </button>
          </div>
          {reportViewEnabled && (
            <>
              <div className="report-view-legend-card">
                <h4 className="report-view-legend-title">Active report-linked indicators</h4>
                <ul className="report-view-legend">
                  <li className={reportVisual.tissueAlert ? "active" : "inactive"}>
                    <i className="report-swatch tissue" aria-hidden />
                    <span>Liver-cell related marker</span>
                  </li>
                  <li className={reportVisual.bileFlowAlert ? "active" : "inactive"}>
                    <i className="report-swatch bile" aria-hidden />
                    <span>Bile-flow related marker</span>
                  </li>
                  <li className={reportVisual.functionAlert ? "active" : "inactive"}>
                    <i className="report-swatch function" aria-hidden />
                    <span>Function alert</span>
                  </li>
                </ul>
              </div>
              {reportVisual.functionAlert && (
                <p className="report-function-badge" role="status">
                  A production or function related result is outside the range you entered. This is a
                  viewer reminder only and does not locate a structure on the model.
                </p>
              )}
            </>
          )}
        </div>
      )}

      {!quizActive && !clinicalPinLabel && (
      <aside className="tip-note" aria-label={t.viewer.tip}>
        <span><Sparkles size={15} /> {t.viewer.tip}</span>
        <p>{t.viewer.tipDrag}<br />{t.viewer.tipScroll}<br />{t.viewer.tipClick}</p>
      </aside>
      )}

      {selected && !quizActive && (
        <div className="hotspot-callout" ref={calloutRef} data-side="right">
          <div className={`callout-body${selected.id.startsWith("report-") ? " report-callout" : ""}`} style={{ "--hotspot-color": selected.color } as React.CSSProperties}>
            <button className="callout-close" type="button" onClick={() => viewerRef.current?.clearSelection()} aria-label={t.modal.close}>
              <X size={13} />
            </button>
            <b>{selected.label}</b>
            <small>{selected.detail}</small>
          </div>
        </div>
      )}

      {/* Screen-reader equivalent of the dots, which live in the canvas. */}
      <ul className="hotspot-index" aria-label={t.viewer.structures}>
        {(showLiverLayers && !quizActive ? educationalHotspots : organ.hotspots).map((hotspot) => (
          <li key={hotspot.id}>{hotspot.label}: {hotspot.detail}</li>
        ))}
      </ul>

      {quizActive && (
        <LabelQuiz
          key={organ.id}
          hotspots={organ.hotspots}
          t={t}
          pickRef={pickRef}
          flash={(id, correct) => viewerRef.current?.flash(id, correct)}
          screenY={(id) => viewerRef.current?.hotspotScreenY(id) ?? null}
          onExit={onQuizExit}
        />
      )}

      {authoring && (
        <div className="authoring-panel">
          <span><Crosshair size={13} /> authoring</span>
          {authorPoint ? (
            <>
              <code>{`{ id: "", ta: "", position: [${authorPoint.x}, ${authorPoint.y}, ${authorPoint.z}], color: "#ee7c6a" },`}</code>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard
                    .writeText(`{ id: "", ta: "", position: [${authorPoint.x}, ${authorPoint.y}, ${authorPoint.z}], color: "#ee7c6a" },`)
                    .then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1200); });
                }}
              >
                {copied ? "copied" : "copy"}
              </button>
            </>
          ) : (
            <code>click the model to sample a point</code>
          )}
        </div>
      )}

      {loading && slowLoad && (
        <div className="model-loader" role="status" aria-live="polite">
          <div className="loader-orbit"><Maximize2 size={20} /></div>
          <strong>{format(t.viewer.loading, { organ: organ.name })}</strong>
          <span>{Math.max(8, Math.round(progress * 100))}%</span>
        </div>
      )}

      {!quizActive && (
      <button className="auto-rotate" type="button" onClick={() => onAutoRotate(!autoRotate)} aria-pressed={autoRotate}>
        <RotateCcw size={14} /> {t.viewer.autoRotate}
        <span className={`switch ${autoRotate ? "on" : ""}`}><i /></span>
      </button>
      )}

      <div className="view-caption">
        <span>{t.viewer.caption}</span>
        <strong>{organ.scientificName}</strong>
      </div>
      </div>
      {showLiverLayers && onLiverLayerChange && !quizActive && (
        <LiverLayerControls layer={liverLayer} onLayerChange={onLiverLayerChange} />
      )}
    </section>
  );
}
