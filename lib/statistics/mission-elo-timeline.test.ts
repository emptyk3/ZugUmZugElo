import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { calculateGlobalMissionElo } from "./mission-elo.ts";
import { buildMissionEloTimeline } from "./mission-elo-timeline.ts";
import { buildMissionStatisticsView } from "./mission-view.ts";
import type { StatisticsGame } from "./types.ts";

const catalog = ["a", "b", "c", "d", "e", "f"].map((id, sortOrder) => ({ id, name: id, sortOrder }));
const game = (id: string, day: number, rows: Array<[string, boolean, number]>): StatisticsGame => ({
  id, playedAt: new Date(`2026-01-${String(day).padStart(2, "0")}T12:00:00Z`), createdAt: new Date(`2026-01-${String(day).padStart(2, "0")}T13:00:00Z`),
  participants: rows.map(([missionId, missionKept, points], index) => ({ id: `${id}-${index}`, playerId: `${id}-p${index}`, alias: "P", imageUrl: null, points, placement: index + 1, ratingBefore: 1500, ratingChange: 0, ratingAfter: 1500, missionId, missionKept })),
});
const four = game("four", 1, [["a", true, 120], ["b", false, 110], ["c", true, 100], ["d", true, 90]]);
const five = game("five", 2, [["a", true, 130], ["b", false, 120], ["c", true, 110], ["d", true, 100], ["e", false, 90]]);

test("Zeitreihen beginnen gemeinsam bei 1500 und enden exakt auf den Tabellenwerten", () => {
  for (const filter of ["gesamt", "4", "5"] as const) {
    const view = buildMissionStatisticsView([five, four], catalog, filter);
    const { entries, series } = view.eloTimeline;
    assert.equal(entries[0].gameId, "start");
    assert.ok(series.every(({ id }) => entries[0].ratings[id] === 1500));
    assert.ok(series.every(({ id }) => entries.at(-1)!.ratings[id] === view.statistics.rows.find((row) => row.id === id)!.missionElo));
  }
});

test("Nicht gespielte Missionen bleiben stehen; mehrfach Ohne Mission erscheint aggregiert", () => {
  const replay = calculateGlobalMissionElo([four, five], catalog);
  const entries = buildMissionEloTimeline([five, four], catalog, replay.events).entries;
  assert.equal(entries.length, 3);
  assert.equal(entries[1].ratings.f, 1500);
  assert.equal(entries[2].ratings.f, 1500);
  assert.equal(entries[2].changes["without-mission"].ratingChange,
    replay.events.filter((event) => event.gameId === "five" && event.missionId === "without-mission").reduce((sum, event) => sum + event.ratingChange, 0));
  assert.equal(Object.keys(entries[2].changes).filter((id) => id === "without-mission").length, 1);
  assert.equal(entries[2].changes.b, undefined);
});

test("Leere Auswertung und beide Diagrammsteuerungen bleiben unabhängig", () => {
  assert.deepEqual(buildMissionEloTimeline([], catalog, []).entries, []);
  const eloChart = readFileSync("app/statistik/MissionEloTimelineChart.tsx", "utf8");
  const placementChart = readFileSync("app/statistik/MissionPlacementTimelineChart.tsx", "utf8");
  const page = readFileSync("app/statistik/page.tsx", "utf8");
  assert.match(eloChart, /missionPalette/);
  assert.match(eloChart, /Alle einblenden/);
  assert.match(eloChart, /Alle ausblenden/);
  assert.match(eloChart, /setVisible/);
  assert.match(placementChart, /setVisible/);
  assert.ok(page.indexOf("<MissionPlacementTimelineChart") < page.indexOf("<MissionEloTimelineChart"));
});
