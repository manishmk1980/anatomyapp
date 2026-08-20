import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import Script from "next/script";
import { getLocale, isLocale, localeCodes, locales } from "../i18n/config";
import { fontClassName } from "../i18n/fonts";
import { getDictionary } from "../i18n/dictionaries";
import "../globals.css";

export function generateStaticParams() {
  return localeCodes.map((locale) => ({ locale }));
}

/**
 * Absolute URLs for og:image and friends. Local QA uses localhost so icon
 * and metadata requests never hit a hardcoded preview domain.
 */
const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.NODE_ENV === "production"
    ? "https://kreatorbox.com/anatomy"
    : "http://localhost:3000")
).replace(/\/$/, "");

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const config = getLocale(locale);
  const { ui } = await getDictionary(locale);

  return {
    metadataBase: new URL(`${siteUrl}/`),
    title: ui.meta.title,
    description: ui.meta.description,
    applicationName: "Anatomy Care",
    alternates: {
      canonical: `/${locale}`,
      // Lets search engines serve the right language and offer the rest.
      languages: {
        ...Object.fromEntries(locales.map((entry) => [entry.code, `/${entry.code}`])),
        "x-default": "/en",
      },
    },
    manifest: "/site.webmanifest",
    icons: {
      icon: [
        { url: "/favicon.svg", type: "image/svg+xml" },
        { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
        { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
      shortcut: "/favicon.svg",
      apple: [
        {
          url: "/apple-touch-icon.png",
          sizes: "180x180",
          type: "image/png",
        },
      ],
    },
    openGraph: {
      type: "website",
      siteName: "Anatomy Care",
      locale: config.intl,
      alternateLocale: locales.filter((entry) => entry.code !== locale).map((entry) => entry.intl),
      title: ui.meta.ogTitle,
      description: ui.meta.ogDescription,
    },
    twitter: {
      card: "summary",
      title: ui.meta.ogTitle,
      description: ui.meta.ogDescription,
    },
  };
}

export const viewport: Viewport = { themeColor: "#f7f0e7" };

export default async function LocaleLayout({
  children,
  params,
}: Readonly<{ children: React.ReactNode; params: Promise<{ locale: string }> }>) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const config = getLocale(locale);
  const medicalJsonLd = {
    "@context": "https://schema.org",
    "@type": "MedicalWebPage",
    name: "Anatomy Care - Liver Learning",
    about: [
      { "@type": "MedicalCondition", name: "Hepatic steatosis" },
      { "@type": "MedicalCondition", name: "Cholestasis" },
      { "@type": "AnatomicalStructure", name: "Liver segment VI" },
    ],
    inLanguage: config.code,
    educationalUse: "medical-education",
  };

  return (
    <html lang={config.code} dir={config.dir}>
      <body className={fontClassName(config.script)} suppressHydrationWarning={true}>
        <Script
          id="medical-education-jsonld"
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(medicalJsonLd) }}
        />
        {children}
      </body>
    </html>
  );
}
