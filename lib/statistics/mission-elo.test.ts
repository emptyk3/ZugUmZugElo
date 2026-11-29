import assert from "node:assert/strict";
import test from "node:test";
import { calculateMultiplayerElo } from "../elo/index.ts";
import { calculateGlobalMissionElo, calculatePlayerMissionElo, playerMissionKey, WITHOUT_MISSION_ID } from "./mission-elo.ts";
import { calculateMissionStatistics } from "./mission-statistics.ts";
import type { StatisticsGame } from "./types.ts";

const catalog = ["a", "b", "c", "d", "e", "f"].map((id, sortOrder) => ({ id, name: id, sortOrder }));
function game(id: string, day: number, rows: Array<[string, string, number, boolean?]>): StatisticsGame {
  return { id, playedAt: new Date(`2026-01-${String(day).padStart(2, "0")}T12:00:00Z`), createdAt: new Date(`2026-01-${String(day).padStart(2, "0")}T13:00:00Z`), participants: rows.map(([playerId, missionId, points, missionKept = true], index) => ({ id: `${id}-${index}`, playerId, missionId, missionKept, points, placement: index + 1, alias: playerId, imageUrl: null, ratingBefore: 1500, ratingChange: 0, ratingAfter: 1500 })) };
}
const first = game("first", 1, [["p1", "a", 120], ["p2", "b", 110, false], ["p3", "c", 100], ["p4", "d", 90]]);
const second = game("second", 2, [["p5", "a", 130], ["p6", "b", 120, false], ["p7", "c", 110], ["p8", "d", 100], ["p9", "e", 90, false]]);

test("globale Missionen starten bei 1500 und verwenden exakt die bestehende Mehrspieler-Elo", () => {
  const initial = calculateGlobalMissionElo([], catalog);
  assert.equal(initial.ratings.size, 7);
  assert.ok([...initial.ratings.values()].every((rating) => rating === 1500));
  const result = calculateGlobalMissionElo([first], catalog);
  const expected = calculateMultiplayerElo(first.participants.map((row) => ({ id: row.id, rating: 1500, points: row.points })));
  assert.equal(result.ratings.get("a"), expected.find(({ id }) => id === "first-0")!.ratingAfter);
  assert.equal(result.ratings.get(WITHOUT_MISSION_ID), expected.find(({ id }) => id === "first-1")!.ratingAfter);
  assert.equal(result.ratings.get("b"), 1500);
  assert.equal(result.ratings.get("f"), 1500);
});

test("mehrfach Ohne Mission verwendet denselben Vorwert und summiert Änderungen innerhalb einer Partie", () => {
  const result = calculateGlobalMissionElo([second, first], catalog);
  const prior = calculateGlobalMissionElo([first], catalog);
  const events = result.events.filter(({ gameId, missionId }) => gameId === "second" && missionId === WITHOUT_MISSION_ID);
  assert.equal(events.length, 2);
  assert.ok(events.every(({ ratingBefore }) => ratingBefore === prior.ratings.get(WITHOUT_MISSION_ID)));
  assert.ok(Math.abs(result.ratings.get(WITHOUT_MISSION_ID)! - (events[0].ratingBefore + events[0].ratingChange + events[1].ratingChange)) < 1e-9);
  assert.deepEqual(calculateGlobalMissionElo([first, second], catalog).ratings, result.ratings);
});

test("Vierer- und Fünferhistorie starten unabhängig und persönliche Kombinationen teilen keine Ratings", () => {
  const four = calculateGlobalMissionElo([first], catalog);
  const five = calculateGlobalMissionElo([second], catalog);
  const total = calculateGlobalMissionElo([first, second], catalog);
  assert.notEqual(total.ratings.get("a"), four.ratings.get("a"));
  assert.notEqual(total.ratings.get("a"), five.ratings.get("a"));
  const personal = calculatePlayerMissionElo([first, second], catalog);
  assert.equal(personal.ratings.get(playerMissionKey("p1", "b")), undefined);
  assert.equal(personal.ratings.get(playerMissionKey("p1", "a")), 1530);
  assert.equal(personal.ratings.get(playerMissionKey("p5", "a")), 1540);
  assert.equal(calculateMissionStatistics([first], catalog).rows[0].missionElo, four.ratings.get("a"));
});
