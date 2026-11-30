import { buildMissionPlacementTimeline } from "./mission-placement-timeline.ts";
import { calculateMissionStatistics } from "./mission-statistics.ts";
import { calculateGlobalMissionElo } from "./mission-elo.ts";
import { buildMissionEloTimeline } from "./mission-elo-timeline.ts";
import { buildMissionRollingTimeline } from "./mission-rolling-average.ts";
import type { MissionCatalogItem, StatisticsGame } from "./types.ts";

export type MissionPlayerCountFilter = "gesamt" | "4" | "5";

export function resolveMissionPlayerCountFilter(value: string | undefined): MissionPlayerCountFilter {
  return value === "4" || value === "5" ? value : "gesamt";
}

export function filterMissionGames(games: StatisticsGame[], filter: MissionPlayerCountFilter): StatisticsGame[] {
  if (filter === "gesamt") return games;
  const playerCount = Number(filter);
  return games.filter((game) => game.participants.length === playerCount);
}

export function missionChartMaximumPlacement(filter: MissionPlayerCountFilter): 4 | 5 {
  return filter === "4" ? 4 : 5;
}

export function buildMissionStatisticsView(games: StatisticsGame[], catalog: MissionCatalogItem[], filter: MissionPlayerCountFilter) {
  const filteredGames = filterMissionGames(games, filter);
  const missionElo = calculateGlobalMissionElo(filteredGames, catalog);
  const timeline = buildMissionPlacementTimeline(filteredGames, catalog);
  return {
    games: filteredGames,
    statistics: calculateMissionStatistics(filteredGames, catalog, missionElo),
    eloTimeline: buildMissionEloTimeline(filteredGames, catalog, missionElo.events),
    timeline,
    rollingTimeline: buildMissionRollingTimeline(timeline),
    chartMaximumPlacement: missionChartMaximumPlacement(filter),
  };
}
