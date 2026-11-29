import { calculateMultiplayerElo } from "../elo/index.ts";
import { DEFAULT_INITIAL_RATING } from "../elo/constants.ts";
import { compareGames, type MissionCatalogItem, type StatisticsGame } from "./types.ts";

type EloGame = Pick<StatisticsGame, "id" | "playedAt" | "createdAt"> & { participants: Array<Pick<StatisticsGame["participants"][number], "id" | "playerId" | "points" | "placement" | "missionId" | "missionKept">> };

export const WITHOUT_MISSION_ID = "without-mission";
export const missionCategory = (row: { missionId: string; missionKept: boolean }) => row.missionKept ? row.missionId : WITHOUT_MISSION_ID;
export const playerMissionKey = (playerId: string, missionId: string) => JSON.stringify([playerId, missionId]);

export type MissionEloEvent = { gameId: string; playedAt: Date; missionId: string; playerId?: string; ratingBefore: number; ratingChange: number; ratingAfter: number };

function replay(games: EloGame[], key: (playerId: string, missionId: string) => string, catalog: MissionCatalogItem[]) {
  const ratings = new Map<string, number>();
  const played = new Set<string>();
  const events: MissionEloEvent[] = [];
  for (const mission of [...catalog.map(({ id }) => id), WITHOUT_MISSION_ID]) {
    if (key("", mission) === mission) ratings.set(mission, DEFAULT_INITIAL_RATING);
  }
  for (const game of [...games].sort(compareGames)) {
    if (![4, 5].includes(game.participants.length) || game.participants.some(({ points }) => !Number.isInteger(points))) continue;
    const rows = game.participants.map((row) => {
      const missionId = missionCategory(row);
      const identity = key(row.playerId, missionId);
      return { row, missionId, identity, before: ratings.get(identity) ?? DEFAULT_INITIAL_RATING };
    });
    const tied = new Map<number, typeof rows>();
    for (const entry of rows) tied.set(entry.row.points, [...(tied.get(entry.row.points) ?? []), entry]);
    const results = calculateMultiplayerElo(rows.map((entry) => ({
      id: entry.row.id, rating: entry.before, points: entry.row.points,
      tiebreakRank: tied.get(entry.row.points)!.length > 1
        ? [...tied.get(entry.row.points)!].sort((a, b) => a.row.placement - b.row.placement).findIndex((item) => item.row.id === entry.row.id) + 1
        : undefined,
    })));
    const byId = new Map(rows.map((entry) => [entry.row.id, entry]));
    const changes = new Map<string, number>();
    for (const result of results) {
      const entry = byId.get(result.id)!;
      changes.set(entry.identity, (changes.get(entry.identity) ?? 0) + result.ratingChange);
      played.add(entry.identity);
      events.push({ gameId: game.id, playedAt: game.playedAt, missionId: entry.missionId,
        playerId: key("", entry.missionId) === entry.missionId ? undefined : entry.row.playerId,
        ratingBefore: entry.before, ratingChange: result.ratingChange, ratingAfter: entry.before + result.ratingChange });
    }
    for (const [identity, change] of changes) ratings.set(identity, (ratings.get(identity) ?? DEFAULT_INITIAL_RATING) + change);
  }
  return { ratings, played, events };
}

export const calculateGlobalMissionElo = (games: EloGame[], catalog: MissionCatalogItem[]) => replay(games, (_playerId, missionId) => missionId, catalog);
export const calculatePlayerMissionElo = (games: EloGame[], catalog: MissionCatalogItem[]) => replay(games, playerMissionKey, catalog);
