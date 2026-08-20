import { notFound, redirect } from "next/navigation";
import { LandingPage } from "../components/landing/LandingPage";
import { getDictionary } from "../i18n/dictionaries";
import { getLocale, isLocale } from "../i18n/config";

export default async function Home({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    finding?: string;
    upload?: string;
    organ?: string;
    sample?: string;
  }>;
}) {
  const { locale } = await params;
  const query = await searchParams;
  if (!isLocale(locale)) notFound();

  // Preserve deep links that target the interactive explorer.
  if (query.finding || query.upload === "1" || query.organ || query.sample) {
    const qs = new URLSearchParams();
    if (query.finding) qs.set("finding", query.finding);
    if (query.upload === "1") qs.set("upload", "1");
    if (query.organ) qs.set("organ", query.organ);
    if (query.sample) qs.set("sample", query.sample);
    redirect(`/${locale}/explore?${qs.toString()}`);
  }

  const dictionary = await getDictionary(locale);
  return <LandingPage locale={getLocale(locale)} dictionary={dictionary} />;
}
