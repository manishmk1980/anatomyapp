"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BrainCircuit,
  ChevronDown,
  FileUp,
  Globe,
  Layers3,
  Microscope,
  ScanLine,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  Upload,
} from "lucide-react";
import type { LocaleConfig } from "../../i18n/config";
import { locales } from "../../i18n/config";
import type { Dictionary } from "../../i18n/types";
import { HeroViewer } from "./HeroViewer";

type Props = {
  locale: LocaleConfig;
  dictionary: Dictionary;
};

function LanguageSwitcher({ locale, label }: { locale: LocaleConfig; label: string }) {
  return (
    <div className="language-switcher landing-language" title={label}>
      <Globe size={16} aria-hidden />
      <span className="language-current">{locale.code.toUpperCase()}</span>
      <ChevronDown size={14} aria-hidden />
      <select
        aria-label={label}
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

export function LandingPage({ locale, dictionary }: Props) {
  const router = useRouter();
  const t = dictionary.ui;

  const goExplore = useCallback(
    (query?: Record<string, string>) => {
      const params = new URLSearchParams(query);
      const suffix = params.toString();
      router.push(`/${locale.code}/explore${suffix ? `?${suffix}` : ""}`);
    },
    [locale.code, router],
  );

  const handleExploreOrgan = useCallback(
    (organId: string) => {
      goExplore({ organ: organId });
    },
    [goExplore],
  );

  return (
    <main className="landing-shell">
      <header className="landing-topbar">
        <a className="brand landing-brand" href={`/${locale.code}`}>
          <strong>Anatomy Care<sup>✦</sup></strong>
          <em>{t.brand.tagline}</em>
        </a>
        <nav className="landing-nav" aria-label="Landing navigation">
          <a href="#how-it-works">How it works</a>
          <a href="#quick-start">Quick start</a>
          <a href="#disclaimer">Disclaimer</a>
        </nav>
        <LanguageSwitcher locale={locale} label={t.language.choose} />
        <button type="button" className="landing-cta-compact" onClick={() => goExplore()}>
          Launch Explorer
        </button>
      </header>

      <section className="landing-hero" aria-labelledby="landing-hero-title">
        <div className="landing-hero-copy">
          <p className="landing-kicker">
            <Sparkles size={14} aria-hidden />
            Anatomy Atelier · Clinical Visualization
          </p>
          <h1 id="landing-hero-title">
            Anatomy Care: Unstructured Clinical Reports to Interactive 3D Anatomy
          </h1>
          <p className="landing-subtitle">
            Transform LFT scans, medical PDFs, and handwritten notes into precise, color-mapped 3D diagnostic
            visualizations.
          </p>
          <div className="landing-hero-actions">
            <button type="button" className="landing-btn-primary" onClick={() => goExplore()}>
              Launch 3D Explorer <ArrowRight size={17} />
            </button>
            <button
              type="button"
              className="landing-btn-secondary"
              onClick={() => goExplore({ upload: "1", organ: "liver" })}
            >
              <Upload size={16} /> Upload Clinical Report
            </button>
          </div>
        </div>

        <HeroViewer locale={locale.code} onExploreOrgan={handleExploreOrgan} />
      </section>

      <section className="landing-section" id="how-it-works" aria-labelledby="how-title">
        <div className="landing-section-head">
          <p className="landing-kicker">Product architecture</p>
          <h2 id="how-title">How It Works</h2>
          <p>Three integrated stages from unstructured report to living 3D tissue projection.</p>
        </div>
        <ol className="landing-steps">
          <li>
            <span className="landing-step-icon"><FileUp size={20} /></span>
            <div>
              <strong>Step 1 · Multi-Format Upload</strong>
              <p>
                Scanned PDFs, camera photos, or raw text processed via client-side OCR and Otsu binarization —
                entirely in your browser.
              </p>
            </div>
          </li>
          <li>
            <span className="landing-step-icon"><ScanLine size={20} /></span>
            <div>
              <strong>Step 2 · Intelligent NLP Audit</strong>
              <p>
                Automatic alias mapping for ALT/SGPT, AST/SGOT, and Couinaud segment detection with auditable
                extraction confidence.
              </p>
            </div>
          </li>
          <li>
            <span className="landing-step-icon"><Layers3 size={20} /></span>
            <div>
              <strong>Step 3 · Active 3D Visual Projection</strong>
              <p>
                Real-time emissive tissue tinting, focal markers, and segment focus mapped directly onto the liver
                specimen.
              </p>
            </div>
          </li>
        </ol>
      </section>

      <section className="landing-section" id="quick-start" aria-labelledby="quick-title">
        <div className="landing-section-head">
          <p className="landing-kicker">Onboarding</p>
          <h2 id="quick-title">Direct Entry Options</h2>
        </div>
        <div className="landing-cards">
          <button type="button" className="landing-card" onClick={() => goExplore({ organ: "heart" })}>
            <BrainCircuit size={22} />
            <strong>Explore Interactive Organs</strong>
            <span>Rotate specimens, label structures, and compare systems.</span>
            <em>Enter library <ArrowRight size={14} /></em>
          </button>
          <button
            type="button"
            className="landing-card"
            onClick={() => goExplore({ upload: "1", organ: "liver" })}
          >
            <Microscope size={22} />
            <strong>Upload Test Report</strong>
            <span>OCR a PDF or paste LFT values — audit before applying to 3D.</span>
            <em>Open upload portal <ArrowRight size={14} /></em>
          </button>
          <button
            type="button"
            className="landing-card landing-card--accent"
            onClick={() => goExplore({ sample: "fatty-liver-2", organ: "liver" })}
          >
            <Sparkles size={22} />
            <strong>View Sample Liver Case (Fatty Liver Grade II)</strong>
            <span>Pre-loaded diffuse steatosis pattern with elevated ALT visualization.</span>
            <em>Load sample case <ArrowRight size={14} /></em>
          </button>
        </div>
      </section>

      <footer className="landing-footer" id="disclaimer">
        <div className="landing-disclaimer-banner" role="note">
          <TriangleAlert size={22} aria-hidden />
          <p>
            <strong>STATUTORY WARNING &amp; MEDICAL DISCLAIMER:</strong> Anatomy Care is an educational and diagnostic
            visualization tool designed for reference purposes only. It does not provide medical advice, diagnosis, or
            treatment replacing licensed healthcare professionals.
          </p>
        </div>
        <div className="landing-privacy-badge">
          <ShieldCheck size={18} aria-hidden />
          <p>
            All OCR and report text extraction occurs 100% locally on your browser client. No medical documents are
            stored on remote servers.
          </p>
        </div>
        <p className="landing-footer-meta">
          © {new Date().getFullYear()} Anatomy Care · {t.brand.tagline}
        </p>
      </footer>
    </main>
  );
}
