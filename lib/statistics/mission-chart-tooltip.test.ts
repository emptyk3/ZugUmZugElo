import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { gameIdFromChartEvent, nextPinnedGameId } from "./mission-chart-tooltip.ts";

const games = [{ gameId: "first" }, { gameId: "second" }];

test("Chart-Mouseover wählt die tatsächliche Partie und ignoriert leere Ereignisse", () => {
  assert.equal(gameIdFromChartEvent({ activeTooltipIndex: 1 }, games), "second");
  assert.equal(gameIdFromChartEvent({ activeTooltipIndex: 0, activePayload: [{ payload: { gameId: "second" } }] }, games), "second");
  assert.equal(gameIdFromChartEvent({ activeTooltipIndex: null }, games), null);
  assert.equal(gameIdFromChartEvent({}, games), null);
  assert.equal(gameIdFromChartEvent({ activeTooltipIndex: 3 }, games), null);
});

test("Klick fixiert, wechselt und löst die Partie wieder", () => {
  assert.equal(nextPinnedGameId(null, "first"), "first");
  assert.equal(nextPinnedGameId("first", "second"), "second");
  assert.equal(nextPinnedGameId("first", "first"), null);
});

test("alle drei Missionsdiagramme verwenden die gemeinsame interaktive Tooltip-Steuerung", () => {
  for (const chartName of ["MissionPlacementTimelineChart", "MissionRollingTimelineChart", "MissionEloTimelineChart"]) {
    const chart = readFileSync(`app/statistik/${chartName}.tsx`, "utf8");
    assert.match(chart, /useMissionChartTooltip\(/);
    assert.match(chart, /interaction\.renderTooltip/);
    assert.match(chart, /interaction\.onChartClick/);
    assert.match(chart, /interaction\.onMouseLeave/);
    assert.match(chart, /selectedGame\.gameId/);
  }
  const hook = readFileSync("app/statistik/useMissionChartTooltip.tsx", "utf8");
  assert.match(hook, /onMouseEnter:.*setInsideTooltip\(true\)/);
  assert.match(hook, /event\.stopPropagation\(\)/);
  assert.match(hook, /pointerdown/);
  assert.match(hook, /Escape/);
});
