"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CartesianGrid, ComposedChart, ReferenceDot, ResponsiveContainer, Scatter, Tooltip, XAxis, YAxis } from "recharts";
import { missionPalette } from "@/lib/statistics/mission-colors";
import { selectTimelineTicks } from "@/lib/statistics/game-points-timeline-visuals";
import { MISSION_ROLLING_WINDOW, rollingGameIdNearestPosition, rollingHoverValues, rollingLinePoints, rollingTooltipRows, rollingVisibleEntries, type MissionRollingEntry } from "@/lib/statistics/mission-rolling-average";
import styles from "./page.module.css";
import { useMissionChartTooltip } from "./useMissionChartTooltip";

type Series = { id: string; name: string };
type Entry = Omit<MissionRollingEntry, "playedAt"> & { playedAt: string };
const shortDate = (timestamp: number) => new Intl.DateTimeFormat("de-AT", { day: "2-digit", month: "2-digit", year: "2-digit", timeZone: "Europe/Vienna" }).format(new Date(timestamp));
const fullDate = (timestamp: number) => new Intl.DateTimeFormat("de-AT", { dateStyle: "medium", timeZone: "Europe/Vienna" }).format(new Date(timestamp));
const placementNumber = (value: number) => new Intl.NumberFormat("de-AT", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);

export default function MissionRollingTimelineChart({ series, entries, maximumPlacement, hasValues }: { series: Series[]; entries: Entry[]; maximumPlacement: number; hasValues: boolean }) {
  const [visible, setVisible] = useState<Set<string>>(() => new Set(series.map(({ id }) => id)));
  const data = useMemo(() => rollingVisibleEntries(entries.map((entry) => ({ ...entry, timestamp: new Date(entry.playedAt).getTime() })), series.map(({ id }) => id)), [entries, series]);
  const ticks = useMemo(() => selectTimelineTicks(data), [data]);
  const timestampsByPosition = useMemo(() => new Map(data.map((entry) => [entry.visualPosition, entry.timestamp])), [data]);
  const gamesById = useMemo(() => new Map(data.map((entry) => [entry.gameId, entry])), [data]);
  const points = useMemo(() => new Map(series.map((mission) => [mission.id, rollingLinePoints(data, mission.id)] as const)), [data, series]);
  const eligibleIds = useMemo(() => new Set(data.filter((_, gameIndex) => series.some((mission) => visible.has(mission.id) && rollingHoverValues(data, mission.id, gameIndex).length > 0)).map((entry) => entry.gameId)), [data, series, visible]);
  const interaction = useMissionChartTooltip(data, eligibleIds);
  const forSelectedGame = (clientX: number) => {
    const axis = interaction.containerRef.current?.querySelector(".recharts-xAxis .recharts-cartesian-axis-line");
    const bounds = axis?.getBoundingClientRect();
    if (!bounds || bounds.width <= 0 || clientX < bounds.left || clientX > bounds.right) return null;
    const first = data[0]?.visualPosition;
    const last = data.at(-1)?.visualPosition;
    if (first === undefined || last === undefined) return null;
    const position = first + (clientX - bounds.left) / bounds.width * (last - first);
    const id = rollingGameIdNearestPosition(data, position);
    return id ? { activePayload: [{ payload: { gameId: id } }] } : null;
  };
  const selectedGame = interaction.selectedId ? gamesById.get(interaction.selectedId) : undefined;
  const selectedGameIndex = selectedGame ? data.findIndex((entry) => entry.gameId === selectedGame.gameId) : -1;
  const selectedRows = selectedGame ? rollingTooltipRows({ ...selectedGame, playedAt: new Date(selectedGame.playedAt) }, series, visible) : [];
  const toggle = (id: string) => setVisible((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const yTicks = Array.from({ length: maximumPlacement }, (_, index) => index + 1);

  return <article className={`${styles.timelineCard} ${styles.missionTimelineCard}`}>
    <h3>Platzierungsentwicklung – Rolling Average ({MISSION_ROLLING_WINDOW} Partien)</h3>
    <p className={styles.timelineDescription}>Durchschnittliche Platzierung über die letzten {MISSION_ROLLING_WINDOW} Einsätze der jeweiligen Mission.</p>
    <div className={styles.missionTimelineActions}><button type="button" onClick={() => setVisible(new Set())}>Alle ausblenden</button><button type="button" onClick={() => setVisible(new Set(series.map(({ id }) => id)))}>Alle einblenden</button></div>
    <div className={styles.missionTimelineControls}>{series.map((mission, index) => <fieldset key={mission.id} style={{ "--mission-color": missionPalette[index % missionPalette.length].dark } as React.CSSProperties}><legend>{mission.name}</legend><label><input type="checkbox" checked={visible.has(mission.id)} onChange={() => toggle(mission.id)} />Rolling Average ({MISSION_ROLLING_WINDOW})</label></fieldset>)}</div>
    {!hasValues ? <div className={styles.timelineEmpty}>Noch nicht genügend Daten für einen Rolling Average über {MISSION_ROLLING_WINDOW} Partien vorhanden.</div> : <div className={styles.missionTimelineChartScroll}><div ref={interaction.containerRef} className={styles.missionTimelineChart} style={{ position: "relative" }} role="img" aria-label="Rolling Average der Platzierungen nach Mission" onMouseLeave={interaction.onMouseLeave}>
      <ResponsiveContainer width="100%" height="100%"><ComposedChart data={data} margin={{ top: 12, right: 12, bottom: 8, left: 4 }} onMouseMove={(_, mouseEvent) => interaction.onMouseMove(forSelectedGame((mouseEvent.nativeEvent as MouseEvent).clientX))} onClick={(_, mouseEvent) => interaction.onChartClick(forSelectedGame((mouseEvent.nativeEvent as MouseEvent).clientX))}>
        <CartesianGrid stroke="#dcdad1" strokeDasharray="3 5" vertical={false} />
        <XAxis dataKey="visualPosition" type="number" scale="linear" domain={[data[0].visualPosition, data.at(-1)!.visualPosition]} ticks={ticks.map((entry) => entry.visualPosition)} tickFormatter={(position) => shortDate(timestampsByPosition.get(position) ?? data[0].timestamp)} minTickGap={42} tick={{ fontSize: 11 }} />
        <YAxis domain={[1, maximumPlacement]} reversed ticks={yTicks} allowDecimals={false} width={48} tick={{ fontSize: 11 }} label={{ value: "Platz", angle: -90, position: "insideLeft", style: { fontSize: 11, fill: "#69746e" } }} />
        <Tooltip content={() => null} cursor={false} />
        {series.map((mission, index) => visible.has(mission.id) && <Scatter key={mission.id} data={points.get(mission.id)} dataKey="value" name={mission.name} fill={missionPalette[index % missionPalette.length].dark} line={{ stroke: missionPalette[index % missionPalette.length].dark, strokeWidth: 3 }} shape={() => <circle r={0} />} activeShape={() => <circle r={0} />} isAnimationActive={false} />)}
        {selectedGame && series.flatMap((mission, index) => visible.has(mission.id) ? rollingHoverValues(data, mission.id, selectedGameIndex).map((value, pointIndex) => <ReferenceDot key={`${mission.id}-${pointIndex}`} x={selectedGame.visualPosition} y={value} r={5} fill={missionPalette[index % missionPalette.length].dark} stroke="#fffdf8" strokeWidth={1.5} ifOverflow="hidden" />) : [])}
      </ComposedChart></ResponsiveContainer>
      {interaction.renderTooltip(selectedGame ? <div className={`${styles.timelineTooltip} ${styles.missionTimelineTooltip}`}><strong>{fullDate(selectedGame.timestamp)}</strong>{selectedRows.map((row) => <div key={`${row.missionId}-${row.participantId}`}><b style={{ color: missionPalette[series.findIndex(({ id }) => id === row.missionId) % missionPalette.length].dark }}>{row.missionName}{row.missionId === "without-mission" ? ` – ${row.playerAlias}` : ""}</b><span>Platz {row.placement}</span>{row.rollingAverage !== null && <span>Rolling Average ({MISSION_ROLLING_WINDOW}): {placementNumber(row.rollingAverage)}</span>}</div>)}<Link href={`/partien/${selectedGame.gameId}`}>Partie öffnen</Link></div> : null)}
    </div></div>}
  </article>;
}
