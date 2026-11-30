import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { buildMissionStatisticsView } from "./mission-view.ts";
import { MISSION_ROLLING_WINDOW, rollingGameIdNearestPosition, rollingHoverValues, rollingLinePoints, rollingPlacementAverages, rollingTooltipRows, rollingVisibleEntries } from "./mission-rolling-average.ts";
import type { StatisticsGame } from "./types.ts";

const catalog = ["a", "b", "c", "d", "e", "f"].map((id, sortOrder) => ({ id, name: id, sortOrder }));
const game = (index: number, count: 4 | 5 = 4, without = false): StatisticsGame => ({
  id: `g${index}`, playedAt: new Date(Date.UTC(2026, 0, index + 1, 12)), createdAt: new Date(Date.UTC(2026, 0, index + 1, 13)),
  participants: Array.from({ length: count }, (_, participantIndex) => ({
    id: `g${index}-p${participantIndex}`, playerId: `p${participantIndex}`, alias: `P${participantIndex}`, imageUrl: null,
    points: 150 - participantIndex * 10, placement: participantIndex + 1,
    ratingBefore: 1500, ratingChange: 0, ratingAfter: 1500,
    missionId: participantIndex === 0 ? "a" : participantIndex === 1 ? "b" : "c",
    missionKept: !(without && participantIndex > 0),
  })),
});

test("Fenster benötigt exakt 20 Beobachtungen und verschiebt sich ab der 21.", () => {
  assert.equal(MISSION_ROLLING_WINDOW, 20);
  assert.deepEqual(rollingPlacementAverages([]), []);
  assert.deepEqual(rollingPlacementAverages([1]), [null]);
  const values = Array.from({ length: 22 }, (_, index) => index + 1);
  const result = rollingPlacementAverages(values);
  assert.ok(result.slice(0, 19).every((value) => value === null));
  assert.equal(result[19], 10.5);
  assert.equal(result[20], 11.5);
  assert.equal(result[21], 12.5);
  assert.equal(rollingPlacementAverages(Array(19).fill(2)).at(-1), null);
  assert.equal(rollingPlacementAverages([1, ...Array(19).fill(2)])[19], 1.95);
});

test("jede Mission beginnt beim 20. eigenen Einsatz und endet bei ihrem letzten Einsatz", () => {
  const games = Array.from({ length: 22 }, (_, index) => game(index));
  games[20].participants[0].missionId = "b";
  const view = buildMissionStatisticsView(games, catalog, "4");
  const entries = view.rollingTimeline.entries;
  assert.equal(entries.length, 22);
  assert.ok(entries.slice(0, 19).every((entry) => entry.missionValues.a.length === 0));
  assert.equal(entries[19].missionValues.a[0], 1);
  assert.equal(entries[20].missionValues.a.length, 0);
  assert.equal(entries[21].missionValues.a[0], 1);
  assert.equal(entries[19].visualPosition, view.timeline.entries[19].visualPosition);
  assert.equal(entries[20].visualPosition, view.timeline.entries[20].visualPosition);
  assert.equal(rollingTooltipRows(entries[18], view.rollingTimeline.series, new Set(["a"]))[0].rollingAverage, null);
  const display = rollingVisibleEntries(entries, ["a"]);
  assert.equal(display[0].gameId, entries[19].gameId);
  assert.equal(display.at(-1)?.gameId, entries[21].gameId);
  assert.deepEqual(rollingHoverValues(entries, "a", 18), []);
  assert.deepEqual(rollingHoverValues(entries, "a", 19), [1]);
  assert.deepEqual(rollingHoverValues(entries, "a", 20), [1]);
  assert.deepEqual(rollingLinePoints(display, "a").map((point) => point.gameId), [entries[19].gameId, entries[21].gameId]);
  assert.deepEqual(rollingTooltipRows(entries[20], view.rollingTimeline.series, new Set(["a"])), []);
});

test("gerade Linien nutzen nur echte Werte; Mouseover interpoliert ausschließlich zwischen ihnen", () => {
  const entries = [
    { gameId: "before", visualPosition: 1, missionValues: { a: [], b: [] } },
    { gameId: "start", visualPosition: 2, missionValues: { a: [2], b: [] } },
    { gameId: "pause", visualPosition: 3, missionValues: { a: [], b: [3] } },
    { gameId: "resume", visualPosition: 4, missionValues: { a: [2.5, 2.6], b: [] } },
    { gameId: "after", visualPosition: 5, missionValues: { a: [], b: [] } },
  ];
  const display = rollingVisibleEntries(entries, ["a", "b"]);
  assert.deepEqual(display.map((entry) => entry.gameId), ["start", "pause", "resume"]);
  assert.deepEqual(entries.map((entry) => entry.missionValues.a), [[], [2], [], [2.5, 2.6], []]);
  assert.deepEqual(rollingHoverValues(entries, "a", 0), []);
  assert.deepEqual(rollingHoverValues(entries, "a", 2), [2.25]);
  assert.deepEqual(rollingHoverValues(entries, "a", 3), [2.5, 2.6]);
  assert.deepEqual(rollingHoverValues(entries, "a", 4), []);
  assert.deepEqual(rollingHoverValues(entries, "b", 2), [3]);
  assert.equal(display[1].visualPosition, rollingLinePoints(display, "b")[0].visualPosition);
  assert.deepEqual(rollingLinePoints(display, "a").map(({ gameId, visualPosition, value }) => [gameId, visualPosition, value]), [
    ["start", 2, 2], ["resume", 4, 2.5], ["resume", 4, 2.6],
  ]);
  assert.equal(rollingGameIdNearestPosition(display, 3), "pause");
  assert.equal(rollingGameIdNearestPosition(display, 3.8), "resume");
  assert.equal(rollingGameIdNearestPosition(display, Number.NaN), null);
});

test("Ohne Mission zählt mehrere Ergebnisse derselben Partie einzeln und Tooltip zeigt alle Platzierungen", () => {
  const games = Array.from({ length: 11 }, (_, index) => game(index, 4, true));
  const view = buildMissionStatisticsView(games, catalog, "4");
  const entries = view.rollingTimeline.entries;
  assert.equal(entries[5].missionValues["without-mission"].length, 0);
  assert.equal(entries[6].missionValues["without-mission"].length, 2);
  assert.equal(entries[6].visualPosition, view.timeline.entries[6].visualPosition);
  const rows = rollingTooltipRows(entries[6], view.rollingTimeline.series, new Set(["without-mission"]));
  assert.equal(rows.length, 3);
  assert.deepEqual(rows.map((row) => row.placement), [2, 3, 4]);
  assert.equal(rows[0].rollingAverage, null);
  assert.ok(rows.slice(1).every((row) => row.rollingAverage !== null));
  const display = rollingVisibleEntries(entries, ["without-mission"]);
  const line = rollingLinePoints(display, "without-mission");
  const expected = rollingPlacementAverages(Array.from({ length: 11 }, () => [2, 3, 4]).flat()).filter((value): value is number => value !== null);
  assert.deepEqual(line.map((point) => point.value), expected);
  assert.equal(line.length, 14);
  assert.equal(line.filter((point) => point.gameId === entries[6].gameId).length, 2);
  assert.equal(line.filter((point) => point.gameId === entries[6].gameId)[0].visualPosition, line.filter((point) => point.gameId === entries[6].gameId)[1].visualPosition);
  assert.equal(line.at(-1)?.gameId, entries.at(-1)?.gameId);
  assert.deepEqual(rollingTooltipRows(entries[6], view.rollingTimeline.series, new Set()), []);
});

test("Gesamt, Vierer und Fünfer berechnen ihre ersten 20 Einsätze unabhängig", () => {
  const games = Array.from({ length: 20 }, (_, index) => game(index, index % 2 ? 5 : 4));
  const total = buildMissionStatisticsView(games, catalog, "gesamt").rollingTimeline;
  const four = buildMissionStatisticsView(games, catalog, "4").rollingTimeline;
  const five = buildMissionStatisticsView(games, catalog, "5").rollingTimeline;
  assert.equal(total.entries.at(-1)!.missionValues.a.length, 1);
  assert.ok(four.entries.every((entry) => entry.missionValues.a.length === 0));
  assert.ok(five.entries.every((entry) => entry.missionValues.a.length === 0));
  assert.equal(buildMissionStatisticsView([], catalog, "gesamt").rollingTimeline.hasValues, false);
});

test("partiebasierte Anzeige beginnt in allen drei Filtern erst beim 20. tatsächlichen Einsatz", () => {
  const games = Array.from({ length: 42 }, (_, index) => game(index, index % 2 ? 5 : 4));
  for (const filter of ["gesamt", "4", "5"] as const) {
    const timeline = buildMissionStatisticsView(games, catalog, filter).rollingTimeline;
    const display = rollingVisibleEntries(timeline.entries, ["a"]);
    assert.equal(display[0].gameId, timeline.entries[19].gameId);
    assert.equal(display.at(-1)?.gameId, timeline.entries.at(-1)?.gameId);
    assert.deepEqual(display[0].missionValues.a, [1]);
    assert.equal(rollingLinePoints(display, "a").length, timeline.entries.length - 19);
  }
});

test("Diagramm nutzt gemeinsame Farben, einzelne Checkboxen und steht zwischen den bestehenden Diagrammen", () => {
  const page = readFileSync("app/statistik/page.tsx", "utf8");
  const chart = readFileSync("app/statistik/MissionRollingTimelineChart.tsx", "utf8");
  assert.ok(page.indexOf("<MissionPlacementTimelineChart") < page.indexOf("<MissionRollingTimelineChart"));
  assert.ok(page.indexOf("<MissionRollingTimelineChart") < page.indexOf("<MissionEloTimelineChart"));
  assert.match(chart, /missionPalette/);
  assert.match(chart, /MISSION_ROLLING_WINDOW/);
  assert.match(chart, /Alle ausblenden/);
  assert.match(chart, /Alle einblenden/);
  assert.match(chart, /reversed ticks=\{yTicks\}/);
  assert.match(chart, /Noch nicht genügend Daten/);
  assert.match(chart, /shape=\{\(\) => <circle r=\{0\} \/>\}/);
  assert.match(chart, /activeShape=\{\(\) => <circle r=\{0\} \/>\}/);
  assert.match(chart, /<ReferenceDot/);
  assert.match(chart, /rollingGameIdNearestPosition/);
  assert.match(chart, /rollingTooltipRows/);
  assert.match(chart, /rollingHoverValues\(data, mission\.id, selectedGameIndex\)/);
  assert.match(chart, /rollingVisibleEntries/);
  assert.match(chart, /x=\{selectedGame\.visualPosition\}/);
});
