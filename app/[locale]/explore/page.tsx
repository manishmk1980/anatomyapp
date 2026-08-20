import { notFound } from "next/navigation";
import { AnatomyApp } from "../../components/AnatomyApp";
import { getDictionary } from "../../i18n/dictionaries";
import { getLocale, isLocale } from "../../i18n/config";
import type { OrganId } from "../../lib/anatomy-data";

const VALID_ORGANS = new Set<OrganId>([
  "heart",
  "brain",
  "lungs",
  "liver",
  "kidneys",
  "eyeball",
  "intestine",
  "pancreas",
  "skin",
]);

export default async function ExplorePage({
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
  const { finding, upload, organ, sample } = await searchParams;
  if (!isLocale(locale)) notFound();

  const dictionary = await getDictionary(locale);
  const initialOrgan =
    organ && VALID_ORGANS.has(organ as OrganId) ? (organ as OrganId) : undefined;

  return (
    <AnatomyApp
      locale={getLocale(locale)}
      dictionary={dictionary}
      initialFinding={finding}
      initialUpload={upload === "1"}
      initialOrgan={initialOrgan}
      initialSample={sample === "fatty-liver-2" ? "fatty-liver-2" : undefined}
    />
  );
}
