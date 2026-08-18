import assert from "node:assert/strict";
import test from "node:test";
import {
  buildLayerEducationalHotspots,
  getLiverStructuresForLayer,
  hasRenderableMarkerPosition,
  isReportStructure,
  isValidMarkerPosition,
  LIVER_STRUCTURES,
  REQUIRED_BILIARY_IDS,
  REQUIRED_SEGMENT_IDS,
  REQUIRED_VASCULAR_IDS,
  VALID_CATEGORIES,
} from "../app/lib/liver-structure-registry.ts";

test("all semantic ids are unique", () => {
  const ids = LIVER_STRUCTURES.map((structure) => structure.id);
  assert.equal(ids.length, new Set(ids).size);
});

test("every registered structure has a valid category", () => {
  for (const structure of LIVER_STRUCTURES) {
    assert.ok(VALID_CATEGORIES.has(structure.category), `${structure.id} has invalid category`);
  }
});

test("every marker target has a valid position", () => {
  for (const structure of LIVER_STRUCTURES) {
    if (structure.target.kind !== "marker") continue;
    assert.ok(
      isValidMarkerPosition(structure.target.position),
      `${structure.id} has invalid marker position`,
    );
  }
});

test("planned structures have no renderable marker position", () => {
  for (const structure of LIVER_STRUCTURES) {
    if (structure.availability !== "planned") continue;
    assert.equal(hasRenderableMarkerPosition(structure), false, structure.id);
    assert.notEqual(structure.target.kind, "marker", structure.id);
  }
});

test("overview returns right and left lobe only", () => {
  const structures = getLiverStructuresForLayer("overview");
  assert.equal(structures.length, 2);
  assert.deepEqual(
    structures.map((structure) => structure.id),
    ["liver.lobe.right", "liver.lobe.left"],
  );
});

test("vascular returns the main portal vein only", () => {
  const structures = getLiverStructuresForLayer("vascular");
  assert.equal(structures.length, 1);
  assert.equal(structures[0].id, "liver.vessel.portal.main");
});

test("biliary returns no renderable structures", () => {
  const structures = getLiverStructuresForLayer("biliary");
  assert.equal(structures.length, 0);
});

test("report markers are not included in educational layer results", () => {
  const localized = [
    {
      id: "right-lobe",
      ta: "Lobus hepatis dexter",
      position: [-0.75, 0.35, 0.75] as [number, number, number],
      color: "#ee7c6a",
      label: "Right Lobe",
      detail: "Largest hepatic lobe",
    },
    {
      id: "left-lobe",
      ta: "Lobus hepatis sinister",
      position: [0.85, 0.25, 0.75] as [number, number, number],
      color: "#f2a33b",
      label: "Left Lobe",
      detail: "Crosses the midline",
    },
    {
      id: "portal",
      ta: "Vena portae hepatis",
      position: [0.1, -0.3, 0.82] as [number, number, number],
      color: "#6393d8",
      label: "Portal Vein",
      detail: "Nutrient-rich inflow",
    },
  ];

  for (const layer of ["overview", "vascular", "biliary"] as const) {
    const hotspots = buildLayerEducationalHotspots(layer, localized);
    assert.ok(hotspots.every((hotspot) => !hotspot.id.startsWith("report-")));
    assert.ok(
      getLiverStructuresForLayer(layer).every((structure) => !isReportStructure(structure)),
    );
  }
});

test("registry contains all specified Couinaud segment ids", () => {
  const ids = new Set(LIVER_STRUCTURES.map((structure) => structure.id));
  for (const id of REQUIRED_SEGMENT_IDS) {
    assert.ok(ids.has(id), `missing segment ${id}`);
  }
});

test("registry contains all required vascular and biliary semantic ids", () => {
  const ids = new Set(LIVER_STRUCTURES.map((structure) => structure.id));
  for (const id of REQUIRED_VASCULAR_IDS) {
    assert.ok(ids.has(id), `missing vascular ${id}`);
  }
  for (const id of REQUIRED_BILIARY_IDS) {
    assert.ok(ids.has(id), `missing biliary ${id}`);
  }
});

test("overview educational hotspots reuse localized labels", () => {
  const localized = [
    {
      id: "right-lobe",
      ta: "Lobus hepatis dexter",
      position: [-0.75, 0.35, 0.75] as [number, number, number],
      color: "#ee7c6a",
      label: "Right Lobe",
      detail: "Largest hepatic lobe",
    },
    {
      id: "left-lobe",
      ta: "Lobus hepatis sinister",
      position: [0.85, 0.25, 0.75] as [number, number, number],
      color: "#f2a33b",
      label: "Left Lobe",
      detail: "Crosses the midline",
    },
    {
      id: "portal",
      ta: "Vena portae hepatis",
      position: [0.1, -0.3, 0.82] as [number, number, number],
      color: "#6393d8",
      label: "Portal Vein",
      detail: "Nutrient-rich inflow",
    },
  ];

  const hotspots = buildLayerEducationalHotspots("overview", localized);
  assert.equal(hotspots[0].label, "Right Lobe");
  assert.equal(hotspots[1].label, "Left Lobe");
  assert.deepEqual(hotspots[0].position, [-0.75, 0.35, 0.75]);
});
