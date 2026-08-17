import assert from "node:assert/strict";
import test from "node:test";
import { buildLiverReportVisualState } from "../app/lib/liver-report-visual.ts";

test("ALT above range produces a tissue alert marker", () => {
  const state = buildLiverReportVisualState([{ id: "alt", status: "above" }]);
  assert.equal(state.applied, true);
  assert.equal(state.tissueAlert, true);
  assert.equal(state.bileFlowAlert, false);
  assert.equal(state.functionAlert, false);
  assert.equal(state.markers.length, 1);
  assert.equal(state.markers[0].category, "tissue");
  assert.deepEqual(state.markers[0].position, [-0.75, 0.35, 0.75]);
});

test("AST within range does not produce a tissue alert by itself", () => {
  const state = buildLiverReportVisualState([{ id: "ast", status: "within" }]);
  assert.equal(state.tissueAlert, false);
  assert.equal(state.markers.length, 0);
});

test("GGT above range produces a bile-flow alert marker", () => {
  const state = buildLiverReportVisualState([{ id: "ggt", status: "above" }]);
  assert.equal(state.bileFlowAlert, true);
  assert.equal(state.tissueAlert, false);
  assert.equal(state.markers.length, 1);
  assert.equal(state.markers[0].category, "bile-flow");
  assert.deepEqual(state.markers[0].position, [0.1, -0.3, 0.82]);
});

test("Albumin below range produces a function alert without a 3D marker", () => {
  const state = buildLiverReportVisualState([{ id: "albumin", status: "below" }]);
  assert.equal(state.functionAlert, true);
  assert.equal(state.tissueAlert, false);
  assert.equal(state.bileFlowAlert, false);
  assert.equal(state.markers.length, 0);
});

test("all completed values within range produce no alert markers", () => {
  const state = buildLiverReportVisualState([
    { id: "alt", status: "within" },
    { id: "ast", status: "within" },
    { id: "alp", status: "within" },
    { id: "ggt", status: "within" },
    { id: "total-bilirubin", status: "within" },
    { id: "direct-bilirubin", status: "within" },
    { id: "albumin", status: "within" },
    { id: "total-protein", status: "within" },
    { id: "pt-inr", status: "within" },
  ]);
  assert.equal(state.applied, true);
  assert.equal(state.tissueAlert, false);
  assert.equal(state.bileFlowAlert, false);
  assert.equal(state.functionAlert, false);
  assert.equal(state.markers.length, 0);
});

test("incomplete and invalid rows do not generate markers", () => {
  const state = buildLiverReportVisualState([
    { id: "alt", status: "incomplete" },
    { id: "ast", status: "invalid-value" },
    { id: "ggt", status: "invalid-range" },
    { id: "albumin", status: "incomplete" },
  ]);
  assert.equal(state.tissueAlert, false);
  assert.equal(state.bileFlowAlert, false);
  assert.equal(state.functionAlert, false);
  assert.equal(state.markers.length, 0);
});
