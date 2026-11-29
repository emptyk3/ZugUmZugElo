import { DEFAULT_INITIAL_RATING } from "../elo/constants.ts";
import { compressTimelineGap } from "./game-points-timeline-visuals.ts";
import type { MissionEloEvent } from "./mission-elo.ts";
import { compareGames, type MissionCatalogItem, type StatisticsGame } from "./types.ts";

export type MissionEloChange = { ratingBefore: number; ratingChange: number; ratingAfter: number };
export type MissionEloTimelineEntry = { gameId: string; playedAt: Date; visualPosition: number; ratings: Record<string, number>; changes: Record<string, MissionEloChange> };

export function buildMissionEloTimeline(games: StatisticsGame[], catalog: MissionCatalogItem[], events: MissionEloEvent[]) {
  const series = [...catalog.map(({ id, name }) => ({ id, name })), { id: "without-mission", name: "Ohne Mission" }];
  const ordered = [...games].sort(compareGames);
  if (!ordered.length) return { series, entries: [] as MissionEloTimelineEntry[] };
  const byGame = new Map<string, MissionEloEvent[]>();
  for (const event of events) byGame.set(event.gameId, [...(byGame.get(event.gameId) ?? []), event]);
  const ratings = Object.fromEntries(series.map(({ id }) => [id, DEFAULT_INITIAL_RATING]));
  const entries: MissionEloTimelineEntry[] = [{ gameId: "start", playedAt: ordered[0].playedAt, visualPosition: 0, ratings: { ...ratings }, changes: {} }];
  let visualPosition = 1;
  ordered.forEach((game, index) => {
    if (index > 0) visualPosition += compressTimelineGap(game.playedAt.getTime() - ordered[index - 1].playedAt.getTime());
    const changes: Record<string, MissionEloChange> = {};
    for (const event of byGame.get(game.id) ?? []) {
      const prior = changes[event.missionId];
      changes[event.missionId] = {
        ratingBefore: prior?.ratingBefore ?? ratings[event.missionId],
        ratingChange: (prior?.ratingChange ?? 0) + event.ratingChange,
        ratingAfter: 0,
      };
    }
    for (const [id, change] of Object.entries(changes)) {
      change.ratingAfter = change.ratingBefore + change.ratingChange;
      ratings[id] = change.ratingAfter;
    }
    entries.push({ gameId: game.id, playedAt: game.playedAt, visualPosition, ratings: { ...ratings }, changes });
  });
  return { series, entries };
}
