import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";

async function render(path = "/en") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request(`http://localhost${path}`, {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

test("server-renders the anatomy landing page", async () => {
  const response = await render("/en");
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /Anatomy Care/i);
  assert.match(html, /Learn anatomy like an artist/i);
  assert.match(html, /Unstructured Clinical Reports to Interactive 3D Anatomy/i);
  assert.match(html, /application-name" content="Anatomy Care"/i);
});

test("server-renders the interactive explorer shell", async () => {
  const response = await render("/en/explore");
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /Anatomy Care/i);

  const ssrAssetsDir = new URL("../dist/server/ssr/assets/", import.meta.url);
  const ssrFiles = await readdir(ssrAssetsDir);
  const anatomyBundle = ssrFiles.find((file) => file.startsWith("AnatomyApp-") && file.endsWith(".js"));
  assert.ok(anatomyBundle, "expected AnatomyApp SSR bundle");
  const bundle = await readFile(new URL(anatomyBundle, ssrAssetsDir), "utf8");
  assert.match(bundle, /className: "app-shell"/);
  assert.match(bundle, /info-panel/);
  assert.match(bundle, /className:.*viewer-shell/);
  assert.match(bundle, /organ-library/);
  assert.match(bundle, /t\.library\.title/);
  assert.match(bundle, /t\.info\.keyFacts/);
});

test("liver report source includes required educational copy", async () => {
  const [panel, anatomyApp, dialog, popover] = await Promise.all([
    readFile(new URL("../app/components/LiverReportPanel.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/components/AnatomyApp.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/components/LiverReportDialog.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/components/InfoPopover.tsx", import.meta.url), "utf8"),
  ]);

  assert.match(panel, /My Liver Report/);
  assert.match(panel, /This tool explains values using the reference ranges entered from your report/);
  assert.match(panel, /does not[\s\S]*diagnose a condition or replace advice from a qualified healthcare professional/);
  assert.match(panel, /Questions to discuss with your doctor/);
  assert.match(panel, /Apply report to 3D liver/);
  assert.match(anatomyApp, /My Liver Report/);
  assert.match(anatomyApp, /role="tablist"/);
  assert.match(anatomyApp, /aria-selected/);
  assert.match(anatomyApp, /LiverReportEntryDialog/);
  assert.match(anatomyApp, /LiverReportCompactSummary/);
  assert.match(anatomyApp, /AppliedClinicalAuditSummary/);
  assert.match(anatomyApp, /revealReportTab/);
  assert.doesNotMatch(anatomyApp, /openLiverReportDialog\(liverReportTabRef/);
  assert.doesNotMatch(anatomyApp, /if \(mode === "report"\) openLiverReportDialog/);
  assert.match(dialog, /role="dialog"/);
  assert.match(dialog, /aria-modal="true"/);
  assert.match(dialog, /focusin/);
  assert.match(dialog, /focusReturnTarget/);
  assert.match(panel, /Open liver report/);
  assert.match(panel, /Edit report/);
  assert.match(panel, /Edit Audit Data/);
  assert.match(panel, /Completed tests/);
  assert.match(panel, /Abnormal results/);
  assert.match(panel, /InfoPopover id=\{test\.id\}/);
  assert.match(popover, /About \$\{title\}/);
  assert.match(popover, /What this test relates to/);
  assert.doesNotMatch(panel, /<p>\{test\.explanation\}<\/p>/);
  assert.doesNotMatch(panel, /you have liver disease|Your liver is damaged|This confirms/i);
});

test("built client bundle includes liver report strings", async () => {
  const assetsDir = new URL("../dist/client/assets/", import.meta.url);
  const files = await readdir(assetsDir);
  const bundles = files.filter((file) => file.endsWith(".js"));
  const contents = await Promise.all(
    bundles.map((file) => readFile(new URL(file, assetsDir), "utf8")),
  );
  const merged = contents.join("\n");

  assert.match(merged, /My Liver Report/);
  assert.match(
    merged,
    /This tool explains values using the reference ranges entered from your report/,
  );
  assert.doesNotMatch(merged, /you have liver disease|Your liver is damaged|This confirms/i);
});

test("classify helper stays deterministic", async () => {
  const panelUrl = new URL("../app/components/LiverReportPanel.tsx", import.meta.url);
  const source = await readFile(panelUrl, "utf8");
  assert.match(source, /export function classifyLiverTest/);
  assert.match(source, /if \(parsedResult === null \|\| parsedMin === null \|\| parsedMax === null\)/);
  assert.match(source, /if \(parsedMin > parsedMax\)/);
  assert.doesNotMatch(source, /openai|gpt|infer disease/i);
});

function maxWidthMediaBlocks(css) {
  const blocks = [];
  const opener = /@media \(max-width: (\d+)px\)\s*\{/g;
  let match;
  while ((match = opener.exec(css))) {
    let depth = 1;
    let index = match.index + match[0].length;
    const start = index;
    while (index < css.length && depth > 0) {
      const character = css[index];
      if (character === "{") depth += 1;
      else if (character === "}") depth -= 1;
      index += 1;
    }
    blocks.push({ width: Number(match[1]), body: css.slice(start, index - 1) });
  }
  return blocks;
}

test("responsive CSS uses shrinking grid tracks and in-flow liver layers", async () => {
  const css = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
  assert.match(css, /overflow-x:\s*clip/);
  assert.match(css, /grid-template-columns:\s*minmax\(0,\s*285px\)\s*minmax\(0,\s*1fr\)\s*minmax\(0,\s*330px\)/);
  assert.match(css, /@media \(max-width: 1199px\)/);

  const mobileCss = maxWidthMediaBlocks(css)
    .filter((block) => block.width < 768)
    .map((block) => block.body)
    .join("\n");
  assert.match(mobileCss, /\S/, "expected a mobile breakpoint below 768px");
  assert.match(
    mobileCss,
    /\.main-nav(?:\s+button(?:\s+span)?)?\s*\{[^}]*display:\s*none/,
    "expected mobile rules to hide or compact desktop navigation",
  );
  assert.match(
    mobileCss,
    /\.brand em\s*\{[^}]*display:\s*none/,
    "expected mobile rules to hide or compact the desktop tagline",
  );
  assert.match(
    mobileCss,
    /\.workspace(?:,\s*\.workspace\.report-mode)?\s*\{[^}]*flex-direction:\s*column/,
    "expected mobile layout to become a single-column flow",
  );

  assert.match(css, /@media \(max-width: 1024px\)[\s\S]*?\.liver-layer-controls[\s\S]*?position:\s*relative/);
  assert.doesNotMatch(css, /minmax\(620px/);
});

test("metadata uses the public site URL instead of a preview domain", async () => {
  const layout = await readFile(new URL("../app/[locale]/layout.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(layout, /anatomy-atelier\.openai\.site/);
  assert.match(layout, /NEXT_PUBLIC_SITE_URL/);
  assert.match(layout, /http:\/\/localhost:3000/);
  assert.match(layout, /\/site\.webmanifest/);
});
