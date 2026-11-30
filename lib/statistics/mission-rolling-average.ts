import type { MissionPlacementTimeline } from "./mission-placement-timeline.ts";

export const MISSION_ROLLING_WINDOW = 20;

export function rollingPlacementAverages(values: readonly number[], windowSize = MISSION_ROLLING_WINDOW): Array<number | null> {
  if (!Number.isInteger(windowSize) || windowSize < 1) throw new RangeError("Die Fenstergröße muss positiv sein.");
  let sum = 0;
  return values.map((value, index) => {
    sum += value;
    if (index >= windowSize) sum -= values[index - windowSize];
    return index + 1 < windowSize ? null : sum / windowSize;
  });
}

export type MissionRollingEntry = {
  gameId: string;
  playedAt: Date;
  visualPosition: number;
  missionValues: Record<string, number[]>;
  observations: Record<string, Array<{ participantId: string; playerAlias: string; placement: number; rollingAverage: number | null }>>;
};

export function buildMissionRollingTimeline(placement: MissionPlacementTimeline) {
  const windows = new Map(placement.series.map(({ id }) => [id, [] as number[]]));
  const sums = new Map(placement.series.map(({ id }) => [id, 0]));
  const entries: MissionRollingEntry[] = placement.entries.map((entry) => {
    const missionValues: Record<string, number[]> = {};
    const observations: MissionRollingEntry["observations"] = {};
    for (const mission of placement.series) {
      const window = windows.get(mission.id)!;
      let sum = sums.get(mission.id)!;
      const values: number[] = [];
      const results: MissionRollingEntry["observations"][string] = [];
      for (const result of entry.missionValues[mission.id].placements) {
        window.push(result.placement);
        sum += result.placement;
        if (window.length > MISSION_ROLLING_WINDOW) sum -= window.shift()!;
        const rollingAverage = window.length === MISSION_ROLLING_WINDOW ? sum / MISSION_ROLLING_WINDOW : null;
        if (rollingAverage !== null) values.push(rollingAverage);
        results.push({ ...result, rollingAverage });
      }
      sums.set(mission.id, sum);
      missionValues[mission.id] = values;
      observations[mission.id] = results;
    }
    return { gameId: entry.gameId, playedAt: entry.playedAt, visualPosition: entry.visualPosition, missionValues, observations };
  });
  return { series: placement.series, entries, hasValues: entries.some((entry) => Object.values(entry.missionValues).some((values) => values.length > 0)) };
}

export function rollingTooltipRows(entry: MissionRollingEntry, series: MissionPlacementTimeline["series"], visible: ReadonlySet<string>) {
  return series.flatMap((mission) => visible.has(mission.id)
    ? entry.observations[mission.id].map((result) => ({ missionId: mission.id, missionName: mission.name, ...result }))
    : []).sort((a, b) => a.placement - b.placement || a.participantId.localeCompare(b.participantId));
}

export function rollingLinePoints(entries: Array<Pick<MissionRollingEntry, "gameId" | "visualPosition" | "missionValues">>, missionId: string) {
  return entries.flatMap((entry) => entry.missionValues[missionId].map((value, observationIndex) => ({
    gameId: entry.gameId, visualPosition: entry.visualPosition, value, observationIndex,
  })));
}
