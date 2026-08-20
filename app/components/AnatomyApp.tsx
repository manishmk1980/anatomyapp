"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import {
  ArrowRight,
  BookOpen,
  Bookmark,
  BrainCircuit,
  ChevronDown,
  CircleHelp,
  Compass,
  FileText,
  Globe,
  Heart,
  LibraryBig,
  Microscope,
  NotebookPen,
  Play,
  Search,
  Share2,
  Sparkles,
  Stethoscope,
  X,
} from "lucide-react";
import {
  LiverReportCompactSummary,
  LiverReportEntryDialog,
  AppliedClinicalAuditSummary,
  useLiverReportForm,
} from "./LiverReportPanel";
import { OrganViewer } from "./OrganViewer";
import { ReportUploadModal } from "./report/ReportUploadModal";
import { EducationalContextPanel } from "./EducationalContextPanel";
import type { OrganId } from "../lib/anatomy-data";
import { auditRawReport } from "../lib/report-auditor";
import { mapFindingsToVisualEffects } from "../lib/clinical-rules-engine";
import { EMPTY_LIVER_REPORT_VISUAL, type LiverReportVisualState } from "../lib/liver-report-visual";
import type { ClinicalVisualEffect, AuditedClinicalReport } from "../lib/types/clinical-report";
import type { LocaleConfig } from "../i18n/config";
import { locales } from "../i18n/config";
import { buildOrgans, indexOrgans, type Organ } from "../i18n/merge";
import { format, type Dictionary, type UiDictionary } from "../i18n/types";

type Modal = "lesson" | "quiz" | "animation" | "system" | null;
type LiverPanelMode = "learn" | "report";
type LiverLayer = "overview" | "vascular" | "biliary";

const SEGMENT_6_EFFECT: ClinicalVisualEffect = {
  id: "query-segment-6",
  organId: "liver",
  targetIds: ["liver.segment.6"],
  effect: "focal-marker",
  intensity: 2,
  source: "manual",
  localization: "segment",
  confidence: 0.9,
  explanation: "Loaded from route query parameter.",
};

function inferLiverLayer(effects: ClinicalVisualEffect[]): LiverLayer | null {
  if (effects.some((effect) => effect.targetIds.includes("liver.biliary-tree"))) {
    return "biliary";
  }
  if (effects.some((effect) => effect.targetIds.some((target) => target.startsWith("liver.segment.")))) {
    return "overview";
  }
  return null;
}

/**
 * Renders an organ illustration, or its accent glyph for organs that ship as a
 * 3D model without the painted asset set. Keeps every image slot filled instead
 * of leaving a broken `<img>` behind.
 */
function OrganArt({
  organ,
  asset,
  alt,
  size,
}: {
  organ: Organ;
  asset: "thumb" | "organ" | "microscopic" | "compare" | "location";
  alt: string;
  size?: number;
}) {
  if (!organ.illustrated) {
    // An empty alt means a surrounding control already names this, so the
    // glyph should be skipped rather than announced with no label.
    const labelling = alt ? { role: "img", "aria-label": alt } : { "aria-hidden": true };
    return (
      <span className="art-fallback" style={{ "--art-accent": organ.accent } as React.CSSProperties} {...labelling}>
        {organ.icon}
      </span>
    );
  }
  return (
    // Native img: organ art is a static public asset with mix-blend CSS; next/image is not required here.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={`${organ.id}-${asset}`}
      src={`/anatomy/${organ.id}/${asset}.webp`}
      alt={alt}
      width={size}
      height={size}
      loading={asset === "thumb" ? "eager" : "lazy"}
      decoding="async"
    />
  );
}


/**
 * Measurements like "250–350 g" begin with a digit, which Unicode treats as
 * neutral — inside an RTL paragraph the range gets visually reversed. Digits
 * are not "strong" characters, so `unicode-bidi: plaintext` cannot rescue it;
 * the run has to be isolated as LTR explicitly.
 */
function Measure({ children }: { children: string }) {
  return <bdi dir={/^[\d(]/.test(children.trim()) ? "ltr" : "auto"}>{children}</bdi>;
}

/**
 * Switches language by swapping the leading path segment, so the current
 * document is preserved rather than bouncing through the root redirect.
 *
 * The native <select> is stretched transparently over the whole pill rather
 * than sitting inline. A <label> only *focuses* a select when clicked — it does
 * not open it — so anything outside the select's own box (the globe, the
 * chevron, the padding) would otherwise be a dead zone. Overlaying it means a
 * click anywhere on the control opens the picker, while the visible row
 * underneath stays fully styleable.
 */
function LanguageSwitcher({ locale, t }: { locale: LocaleConfig; t: UiDictionary }) {
  return (
    <div className="language-switcher" title={t.language.label}>
      <Globe size={16} aria-hidden />
      <span className="language-current">{locale.code.toUpperCase()}</span>
      <ChevronDown size={14} aria-hidden />
      <select
        aria-label={t.language.choose}
        value={locale.code}
        onChange={(event) => {
          window.location.pathname = `/${event.target.value}`;
        }}
      >
        {locales.map((entry) => (
          <option key={entry.code} value={entry.code} lang={entry.code}>
            {entry.nativeName}
          </option>
        ))}
      </select>
    </div>
  );
}

const SAMPLE_FATTY_LIVER_TEXT = "Grade 2 fatty liver. ALT is 180 U/L";

export function AnatomyApp({
  locale,
  dictionary,
  initialFinding,
  initialUpload = false,
  initialOrgan,
  initialSample,
}: {
  locale: LocaleConfig;
  dictionary: Dictionary;
  initialFinding?: string;
  initialUpload?: boolean;
  initialOrgan?: OrganId;
  initialSample?: "fatty-liver-2";
}) {
  const t = dictionary.ui;
  const organs = useMemo(() => buildOrgans(dictionary.organs), [dictionary.organs]);
  const organById = useMemo(() => indexOrgans(organs), [organs]);

  const [organId, setOrganId] = useState<OrganId>(initialOrgan ?? "liver");
  const [autoRotate, setAutoRotate] = useState(true);
  const [compare, setCompare] = useState(false);
  const [modal, setModal] = useState<Modal>(null);
  const [query, setQuery] = useState("");
  const [mobileLibrary, setMobileLibrary] = useState(false);
  const [quizActive, setQuizActive] = useState(false);
  const [liverPanelMode, setLiverPanelMode] = useState<LiverPanelMode>("learn");
  const [liverLayer, setLiverLayer] = useState<LiverLayer>("overview");
  const [liverReportVisual, setLiverReportVisual] = useState<LiverReportVisualState>(EMPTY_LIVER_REPORT_VISUAL);
  const [clinicalEffects, setClinicalEffects] = useState<ClinicalVisualEffect[]>(
    () => (initialFinding === "segment-6" ? [SEGMENT_6_EFFECT] : []),
  );
  const [appliedClinicalReport, setAppliedClinicalReport] = useState<AuditedClinicalReport | null>(null);
  const [reportFocusNonce, setReportFocusNonce] = useState(0);
  const [uploadModalOpen, setUploadModalOpen] = useState(initialUpload);
  const [liverReportDialogOpen, setLiverReportDialogOpen] = useState(false);
  const liverReportOpenRef = useRef<HTMLButtonElement>(null);
  const liverReportDialogReturnRef = useRef<HTMLElement | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const liverReportPanelRef = useRef<HTMLDivElement>(null);
  const clearLiverReportVisual = useCallback(() => setLiverReportVisual(EMPTY_LIVER_REPORT_VISUAL), []);
  const closeLiverReportDialog = useCallback(() => setLiverReportDialogOpen(false), []);
  const liverReportForm = useLiverReportForm(clearLiverReportVisual);
  const prefetched = useRef(new Set<OrganId>());
  const organ = organById[organId];
  const reference = organById[organId === "heart" ? "brain" : "heart"];
  const isLiverReportMode = organId === "liver" && liverPanelMode === "report";
  const filteredOrgans = useMemo(
    () =>
      organs.filter((item) =>
        `${item.name} ${item.system}`.toLocaleLowerCase(locale.code).includes(query.toLocaleLowerCase(locale.code)),
      ),
    [organs, query, locale.code],
  );

  useEffect(() => {
    if (!contentRef.current) return;
    gsap.fromTo(contentRef.current.querySelectorAll("[data-reveal]"),
      { opacity: 0, y: 8 },
      { opacity: 1, y: 0, duration: 0.48, stagger: 0.035, ease: "power2.out", overwrite: true },
    );
  }, [organId]);

  useEffect(() => {
    if (!reportFocusNonce || liverPanelMode !== "report") return;
    contentRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    const panel = liverReportPanelRef.current ?? document.getElementById("liver-report-panel");
    panel?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    if (panel instanceof HTMLElement) {
      panel.focus({ preventScroll: true });
    }
  }, [reportFocusNonce, liverPanelMode]);

  const revealReportTab = useCallback(() => {
    setLiverPanelMode("report");
    setReportFocusNonce((current) => current + 1);
  }, []);

  const applyClinicalEffects = useCallback((effects: ClinicalVisualEffect[], report?: AuditedClinicalReport) => {
    setClinicalEffects(effects);
    if (report) setAppliedClinicalReport(report);
    const nextLayer = inferLiverLayer(effects);
    if (nextLayer) setLiverLayer(nextLayer);
    revealReportTab();
  }, [revealReportTab]);

  useEffect(() => {
    if (!initialSample) return;
    const report = auditRawReport(SAMPLE_FATTY_LIVER_TEXT);
    const effects = mapFindingsToVisualEffects(report);
    queueMicrotask(() => {
      applyClinicalEffects(effects, report);
    });
  }, [applyClinicalEffects, initialSample]);

  const selectOrgan = (id: OrganId) => {
    if (organById[id].illustrated) {
      ["organ", "microscopic", "compare", "location"].forEach((asset) => {
        const image = new Image();
        image.src = `/anatomy/${id}/${asset}.webp`;
      });
    }
    setOrganId(id);
    setMobileLibrary(false);
    setCompare(false);
    setQuizActive(false);
    setLiverPanelMode("learn");
    setLiverLayer("overview");
    setLiverReportVisual(EMPTY_LIVER_REPORT_VISUAL);
    setClinicalEffects([]);
    setAppliedClinicalReport(null);
    setLiverReportDialogOpen(false);
  };

  const openLiverReportDialog = (returnFocus: HTMLElement) => {
    liverReportDialogReturnRef.current = returnFocus;
    setLiverReportDialogOpen(true);
  };

  // Warms the model in the HTTP cache while the pointer is still travelling,
  // so the switch usually renders without a visible loading pass.
  const prefetchOrgan = (id: OrganId) => {
    if (id === organId || prefetched.current.has(id)) return;
    prefetched.current.add(id);
    void fetch(organById[id].model, { priority: "low" } as RequestInit).catch(() => {});
  };

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href={`/${locale.code}`} aria-label={t.brand.home}>
          <strong>Anatomy Care<sup>✦</sup></strong>
        </a>
        <nav className="main-nav" aria-label="Primary navigation">
          <button className="active"><Compass size={17} /> <span>{t.nav.explore}</span></button>
          <button><BrainCircuit size={17} /> <span>{t.nav.systems}</span></button>
          <button onClick={() => setModal("lesson")}><BookOpen size={17} /> <span>{t.nav.lessons}</span></button>
          <button><LibraryBig size={17} /> <span>{t.nav.library}</span></button>
          <button><NotebookPen size={17} /> <span>{t.nav.notes}</span></button>
        </nav>
        <label className="search-box">
          <Search size={17} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.search.placeholder} />
        </label>
        <LanguageSwitcher locale={locale} t={t} />
        <button className="profile" aria-label={t.profile.open}><span>MA</span><ChevronDown size={15} /></button>
        <button className="mobile-library-trigger" onClick={() => setMobileLibrary(true)} aria-label={t.library.open}><LibraryBig size={20} /></button>
      </header>

      <div className={`workspace ${isLiverReportMode ? "report-mode" : ""}`}>
        <aside className={`organ-library ${mobileLibrary ? "open" : ""}`}>
          <div className="panel-heading">
            <span>{t.library.title}</span>
            <button aria-label={t.library.close} className="mobile-close" onClick={() => setMobileLibrary(false)}><X size={17} /></button>
            <button aria-label={t.library.saved}><Bookmark size={17} /></button>
          </div>
          <div className="organ-list">
            {filteredOrgans.map((item) => (
              <button
                type="button"
                key={item.id}
                className={`organ-item ${organId === item.id ? "active" : ""}`}
                onClick={() => selectOrgan(item.id)}
                onPointerEnter={() => prefetchOrgan(item.id)}
                onFocus={() => prefetchOrgan(item.id)}
                style={{ "--item-accent": item.accent } as React.CSSProperties}
              >
                <span className="organ-glyph">
                  <OrganArt organ={item} asset="thumb" alt="" size={47} />
                </span>
                <span><b>{item.name}</b><small>{item.system}</small></span>
                {organId === item.id && <Heart className="favorite" size={14} fill="currentColor" />}
              </button>
            ))}
          </div>
          <button className="view-all" onClick={() => setQuery("")}>{t.library.viewAll} <ArrowRight size={14} /></button>
          <blockquote>
            <Sparkles size={18} />
            <p>{t.library.quoteLine1}<br />{t.library.quoteLine2}</p>
            <em>{t.library.quoteSign}</em>
          </blockquote>
        </aside>

        <OrganViewer
          organ={organ}
          t={t}
          autoRotate={autoRotate}
          onAutoRotate={setAutoRotate}
          compare={compare}
          onCompare={() => setCompare(!compare)}
          quizActive={quizActive}
          onQuizExit={() => setQuizActive(false)}
          reportVisual={organId === "liver" ? liverReportVisual : EMPTY_LIVER_REPORT_VISUAL}
          liverLayer={liverLayer}
          onLiverLayerChange={setLiverLayer}
          showLiverLayers={organId === "liver" && liverPanelMode === "learn" && !liverReportDialogOpen}
          activeVisualEffects={organId === "liver" ? clinicalEffects : []}
        />

        <aside className={`info-panel ${isLiverReportMode ? "liver-report-mode" : ""}`} ref={contentRef}>
          {organId === "liver" && (
            <div className="clinical-report-upload-toolbar">
              <button
                type="button"
                className="clinical-report-upload-trigger"
                aria-haspopup="dialog"
                aria-expanded={uploadModalOpen}
                onClick={() => setUploadModalOpen(true)}
              >
                Upload Clinical Report
              </button>
            </div>
          )}
          {organId === "liver" && (
            <div className="info-panel-tabs" role="tablist" aria-label="Liver panel views">
              {(["learn", "report"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  role="tab"
                  id={`liver-tab-${mode}`}
                  aria-selected={liverPanelMode === mode}
                  aria-controls={mode === "learn" ? "liver-learn-panel" : "liver-report-panel"}
                  tabIndex={liverPanelMode === mode ? 0 : -1}
                  className={liverPanelMode === mode ? "active" : ""}
                  onClick={() => setLiverPanelMode(mode)}
                  onKeyDown={(event) => {
                    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
                    event.preventDefault();
                    setLiverPanelMode(mode === "learn" ? "report" : "learn");
                  }}
                >
                  {mode === "learn" ? "Learn" : "My Liver Report"}
                </button>
              ))}
            </div>
          )}
          {organId === "liver" && liverPanelMode === "report" ? (
            <div
              id="liver-report-panel"
              ref={liverReportPanelRef}
              role="tabpanel"
              aria-labelledby="liver-tab-report"
              tabIndex={-1}
            >
              {appliedClinicalReport && (
                <AppliedClinicalAuditSummary
                  report={appliedClinicalReport}
                  effects={clinicalEffects}
                  onEditAudit={() => setUploadModalOpen(true)}
                />
              )}
              <LiverReportCompactSummary
                form={liverReportForm}
                visualApplied={liverReportVisual.applied}
                reportVisual={liverReportVisual}
                onOpenDialog={(trigger) => openLiverReportDialog(trigger)}
                onClearVisual={clearLiverReportVisual}
                openDialogRef={liverReportOpenRef}
              />
            </div>
          ) : (
            <div id="liver-learn-panel" role={organId === "liver" ? "tabpanel" : undefined} aria-labelledby={organId === "liver" ? "liver-tab-learn" : undefined}>
              <div className="info-kicker" data-reveal><Heart size={13} fill="currentColor" /> {format(t.info.kicker, { organ: organ.name })}</div>
              <div className="info-title-row" data-reveal>
                <div><h1>{organ.name}</h1><em>{organ.poetic}</em></div>
                <span className="specimen-stamp">
                  <OrganArt organ={organ} asset="organ" alt="" size={92} />
                </span>
              </div>
              <p className="description" data-reveal>{organ.description}</p>
              <div className="rule" />
              <h2 data-reveal>{t.info.keyFacts}</h2>
              <dl className="key-facts">
                <div data-reveal><dt><span>◇</span> {t.info.size}</dt><dd><Measure>{organ.size}</Measure></dd></div>
                <div data-reveal><dt><span>♙</span> {t.info.weight}</dt><dd><Measure>{organ.weight}</Measure></dd></div>
                <div data-reveal><dt><span>⌁</span> {t.info.daily}</dt><dd><Measure>{organ.dailyFact}</Measure></dd></div>
                <div data-reveal><dt><span>⌖</span> {t.info.location}</dt><dd><Measure>{organ.location}</Measure></dd></div>
                <div data-reveal><dt><span>❋</span> {t.info.bloodSupply}</dt><dd><Measure>{organ.bloodSupply}</Measure></dd></div>
                <div data-reveal><dt><span>◈</span> {t.info.function}</dt><dd><Measure>{organ.function}</Measure></dd></div>
              </dl>
              <div className="medical-note" data-reveal><Stethoscope size={16} /><p><b>{t.info.medical}</b>{organ.medical}</p></div>
              <div className="fun-note" data-reveal><Sparkles size={15} /><p><b>{t.info.didYouKnow}</b>{organ.funFact}</p></div>
              <button className="lesson-button" data-reveal onClick={() => setModal("lesson")}>{t.info.viewLesson} <ArrowRight size={16} /></button>
              <div className="action-grid" data-reveal>
                <button onClick={() => setModal("animation")}><Play size={15} /> {t.info.animate}</button>
                <button onClick={() => { setQuizActive(true); setModal(null); }}><CircleHelp size={15} /> {t.info.quiz}</button>
                <button onClick={() => setCompare(!compare)} className={compare ? "active" : ""}><Share2 size={15} /> {t.info.compare}</button>
              </div>
            </div>
          )}
          {organId === "liver" && (
            <div className="mt-4">
              <EducationalContextPanel effects={clinicalEffects} />
            </div>
          )}
        </aside>
      </div>

      {compare && (
        <section className="compare-strip" aria-label={t.compare.title}>
          <div className="compare-organ"><OrganArt organ={organ} asset="thumb" alt="" /><span>{t.compare.comparing}</span><strong>{organ.name}</strong><small>{organ.system}</small></div>
          <b>{t.compare.vs}</b>
          <div className="compare-organ"><OrganArt organ={reference} asset="thumb" alt="" /><span>{t.compare.reference}</span><strong>{reference.name}</strong><small>{reference.system}</small></div>
          <dl><div><dt>{t.compare.primaryRole}</dt><dd><Measure>{organ.function}</Measure></dd></div><div><dt>{t.compare.scale}</dt><dd><Measure>{organ.size}</Measure></dd></div></dl>
          <button onClick={() => setCompare(false)} aria-label={t.compare.close}><X size={16} /></button>
        </section>
      )}

      <section className="learning-cards" aria-label={format(t.cards.resources, { organ: organ.name })}>
        <article className="curiosity-card">
          <span>✿</span><p>{t.library.quoteLine1}<br />{t.library.quoteLine2}</p><em>{t.library.quoteSign}</em>
        </article>
        <article>
          <header><div><em>{t.cards.microscopic}</em><h3>{organ.tissue}</h3></div><Microscope size={17} /></header>
          <div className="microscope-visual organ-card-image"><OrganArt organ={organ} asset="microscopic" alt="" /></div>
          <button onClick={() => setModal("lesson")}>{t.cards.exploreTissue} <ArrowRight size={14} /></button>
        </article>
        <article>
          <header><div><em>{t.cards.compareOrgans}</em><h3>{organ.comparison}</h3></div><Share2 size={17} /></header>
          <div className="comparison-visual organ-card-image"><OrganArt organ={organ} asset="compare" alt="" /></div>
          <button onClick={() => setCompare(true)}>{t.cards.openComparison} <ArrowRight size={14} /></button>
        </article>
        <article>
          <header><div><em>{t.cards.functionAnimation}</em><h3>{organ.function}</h3></div><Play size={17} /></header>
          {/* The artwork itself is the control, so the play badge inside it is
              decorative rather than a nested button. */}
          <button
            type="button"
            className="function-visual organ-card-image"
            onClick={() => setModal("animation")}
            aria-label={format(t.cards.playAria, { organ: organ.name })}
          >
            <OrganArt organ={organ} asset="organ" alt="" />
            <i className="function-pulse" />
            <span className="play-badge"><Play size={18} fill="currentColor" /></span>
          </button>
          <button onClick={() => setModal("animation")}>{t.cards.playAnimation} <ArrowRight size={14} /></button>
        </article>
        <article>
          <header><div><em>{t.cards.clinicalNotes}</em><h3>{t.cards.commonConditions}</h3></div><FileText size={17} /></header>
          <ul>{organ.conditions.map((condition) => <li key={condition}>{condition}</li>)}</ul>
          <button onClick={() => setModal("lesson")}>{t.cards.seeAll} <ArrowRight size={14} /></button>
        </article>
        <article className="system-card">
          <header><div><em>{t.cards.whereItWorks}</em><h3>{organ.system}</h3></div><BrainCircuit size={17} /></header>
          <button
            type="button"
            className="system-visual organ-card-image"
            onClick={() => setModal("system")}
            aria-label={format(t.cards.systemAria, { organ: organ.name })}
          >
            <OrganArt organ={organ} asset="location" alt="" />
          </button>
          <button onClick={() => setModal("system")}>{t.cards.seeSystem} <ArrowRight size={14} /></button>
        </article>
      </section>

      {modal && <LearningModal type={modal} organ={organ} t={t} onClose={() => setModal(null)} />}
      {organId === "liver" && (
        <LiverReportEntryDialog
          open={liverReportDialogOpen}
          onClose={closeLiverReportDialog}
          onApply={setLiverReportVisual}
          form={liverReportForm}
          returnFocusRef={liverReportDialogReturnRef}
        />
      )}
      <ReportUploadModal
        open={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        onApplyEffects={applyClinicalEffects}
        onRevealReportTab={revealReportTab}
        savedReport={appliedClinicalReport}
      />
      {mobileLibrary && <button className="drawer-backdrop" aria-label={t.library.close} onClick={() => setMobileLibrary(false)} />}
    </main>
  );
}

const MODAL_ICON: Record<Exclude<Modal, null>, string> = {
  quiz: "?",
  animation: "▶",
  system: "⌖",
  lesson: "✦",
};

function LearningModal({
  type,
  organ,
  t,
  onClose,
}: {
  type: Exclude<Modal, null>;
  organ: Organ;
  t: UiDictionary;
  onClose: () => void;
}) {
  const vars = { organ: organ.name, location: organ.location };
  const title =
    type === "quiz" ? format(t.modal.quizTitle, vars)
    : type === "animation" ? format(t.modal.motionTitle, vars)
    // Avoids gluing onto `system`, whose wording varies per organ, and stays
    // grammatical for the plural organs too.
    : type === "system" ? format(t.modal.bodyTitle, vars)
    : format(t.modal.insideTitle, vars);

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section
        className={`learning-modal ${type === "system" ? "wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button className="modal-close" onClick={onClose} aria-label={t.modal.close}><X size={18} /></button>
        <span className="modal-icon">{MODAL_ICON[type]}</span>
        <em>{t.modal.guided}</em>
        <h2 id="modal-title">{title}</h2>
        {type === "quiz" ? (
          <div className="quiz-options">
            <p>{format(t.modal.quizPrompt, vars)}</p>
            <button onClick={onClose}>{t.modal.quizA}</button>
            <button onClick={onClose}>{t.modal.quizB}</button>
            <button onClick={onClose}>{t.modal.quizC}</button>
          </div>
        ) : type === "system" ? (
          <>
            <p>{format(t.modal.systemIntro, vars)}</p>
            {/* Shown whole rather than cropped into the circular demo — the
                point of this view is the figure and its vessels. */}
            <figure className="modal-figure">
              <OrganArt organ={organ} asset="location" alt="" />
            </figure>
            <dl className="modal-facts">
              <div><dt>{t.modal.system}</dt><dd>{organ.system}</dd></div>
              <div><dt>{t.modal.primaryRole}</dt><dd><Measure>{organ.function}</Measure></dd></div>
              <div><dt>{t.modal.bloodSupply}</dt><dd><Measure>{organ.bloodSupply}</Measure></dd></div>
            </dl>
            <button className="lesson-button" onClick={onClose}>{t.modal.continueExploring} <ArrowRight size={16} /></button>
          </>
        ) : (
          <>
            <p>{t.modal.lessonBody}</p>
            <div className={`modal-demo ${type === "animation" ? "moving" : ""}`}><OrganArt organ={organ} asset="organ" alt="" /></div>
            <button className="lesson-button" onClick={onClose}>{t.modal.continueExploring} <ArrowRight size={16} /></button>
          </>
        )}
      </section>
    </div>
  );
}
