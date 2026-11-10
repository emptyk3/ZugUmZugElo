import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { excludePlayersSelectedElsewhere, keepNewerPlayerSearchFocus } from "./player-search-form.ts";

const players = ["mshoe", "fabi", "anna", "bert", "clara"].map((id) => ({ id, alias: id }));

test("verzögertes Blur eines alten Feldes schließt ein inzwischen fokussiertes Feld nicht", () => {
  assert.equal(keepNewerPlayerSearchFocus(2, 1), 2);
  assert.equal(keepNewerPlayerSearchFocus(1, 1), null);
  assert.equal(keepNewerPlayerSearchFocus(null, 1), null);
});

test("jedes von fünf Teilnehmerfeldern erhält Ergebnisse unabhängig von der Reihenfolge", () => {
  const participants = [1, 2, 3, 4, 5].map((id) => ({ id, playerId: "" }));
  for (const participantId of [5, 2, 4, 1, 3]) {
    assert.deepEqual(excludePlayersSelectedElsewhere(players, participants, participantId), players);
  }
});

test("bereits anderswo ausgewählte Spieler werden ausgeschlossen und nach Aufheben wieder angeboten", () => {
  const participants = [
    { id: 1, playerId: "mshoe" },
    { id: 2, playerId: "fabi" },
    { id: 3, playerId: "" },
    { id: 4, playerId: "" },
  ];
  assert.deepEqual(excludePlayersSelectedElsewhere(players, participants, 3).map(({ id }) => id), ["anna", "bert", "clara"]);
  assert.equal(excludePlayersSelectedElsewhere(players, participants, 1).some(({ id }) => id === "mshoe"), true);
  participants[0].playerId = "";
  assert.equal(excludePlayersSelectedElsewhere(players, participants, 3).some(({ id }) => id === "mshoe"), true);
});

test("Formular hält Suchergebnisse pro Feld und verwirft überholte asynchrone Antworten", () => {
  const source = readFileSync("app/partie-eintragen/page.tsx", "utf8");
  assert.match(source, /Record<number, PlayerSearchResult>/);
  assert.match(source, /\[participantId\]: \{ query, matches \}/);
  assert.match(source, /result\?\.query === participant\.playerQuery/);
  assert.match(source, /if \(active\)/);
  assert.match(source, /keepNewerPlayerSearchFocus\(current, participant\.id\)/);
  assert.match(source, /playerId: player\.id, player: player\.alias, playerQuery: player\.alias/);
});
