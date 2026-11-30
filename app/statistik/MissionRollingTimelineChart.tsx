"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CartesianGrid, ComposedChart, ResponsiveContainer, Scatter, Tooltip, XAxis, YAxis } from "recharts";
import { missionPalette } from "@/lib/statistics/mission-colors";
import { selectTimelineTicks } from "@/lib/statistics/game-points-timeline-visuals";
import { MISSION_ROLLING_WINDOW, rollingLinePoints, rollingTooltipRows, type MissionRollingEntry } from "@/lib/statistics/mission-rolling-average";
import styles from "./page.module.css";
import { useMissionChartTooltip } from "./useMissionChartTooltip";

type Series = { id: string; name: string };
type Entry = Omit<MissionRollingEntry, "playedAt"> & { playedAt: string };
const shortDate = (timestamp: number) => new Intl.DateTimeFormat("de-AT", { day: "2-digit", month: "2-digit", year: "2-digit", timeZone: "Europe/Vienna" }).format(new Date(timestamp));
const fullDate = (timestamp: number) => new Intl.DateTimeFormat("de-AT", { dateStyle: "medium", timeZone: "Europe/Vienna" }).format(new Date(timestamp));
const placementNumber = (value: number) => new Intl.NumberFormat("de-AT", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);

export default function MissionRollingTimelineChart({ series, entries, maximumPlacement, hasValues }: { series: Series[]; entries: Entry[]; maximumPlacement: number; hasValues: boolean }) {
  const [visible, setVisible] = useState<Set<string>>(() => new Set(series.map(({ id }) => id)));
  const data = useMemo(() => entries.map((entry) => ({ ...entry, timestamp: new Date(entry.playedAt).getTime() })), [entries]);
  const ticks = useMemo(() => selectTimelineTicks(data), [data]);
  const timestampsByPosition = useMemo(() => new Map(data.map((entry) => [entry.visualPosition, entry.timestamp])), [data]);
  const gamesById = useMemo(() => new Map(data.map((entry) => [entry.gameId, entry])), [data]);
  const points = useMemo(() => new Map(series.map((mission) => [mission.id, rollingLinePoints(data, mission.id)] as const)), [data, series]);
  const eligibleIds = useMemo(() => new Set(data.filter((entry) => series.some((mission) => visible.has(mission.id) && entry.missionValues[mission.id].length > 0)).map((entry) => entry.gameId)), [data, series, visible]);
  const interaction = useMissionChartTooltip(data, eligibleIds);
  const selectedGame = interaction.selectedId ? gamesById.get(interaction.selectedId) : undefined;
  const selectedRows = selectedGame ? rollingTooltipRows({ ...selectedGame, playedAt: new Date(selectedGame.playedAt) }, series, visible) : [];
  const hasSelectedAverage = selectedRows.some((row) => row.rollingAverage !== null);
  const toggle = (id: string) => setVisible((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const yTicks = Array.from({ length: maximumPlacement }, (_, index) => index + 1);

  return <article className={`${styles.timelineCard} ${styles.missionTimelineCard}`}>
    <h3>Platzierungsentwicklung – Rolling Average ({MISSION_ROLLING_WINDOW} Partien)</h3>
    <p className={styles.timelineDescription}>Durchschnittliche Platzierung über die letzten {MISSION_ROLLING_WINDOW} Einsätze der jeweiligen Mission.</p>
    <div className={styles.missionTimelineActions}><button type="button" onClick={() => setVisible(new Set())}>Alle ausblenden</button><button type="button" onClick={() => setVisible(new Set(series.map(({ id }) => id)))}>Alle einblenden</button></div>
    <div className={styles.missionTimelineControls}>{series.map((mission, index) => <fieldset key={mission.id} style={{ "--mission-color": missionPalette[index % missionPalette.length].dark } as React.CSSProperties}><legend>{mission.name}</legend><label><input type="checkbox" checked={visible.has(mission.id)} onChange={() => toggle(mission.id)} />Rolling Average ({MISSION_ROLLING_WINDOW})</label></fieldset>)}</div>
    {!hasValues ? <div className={styles.timelineEmpty}>Noch nicht genügend Daten für einen Rolling Average über {MISSION_ROLLING_WINDOW} Partien vorhanden.</div> : <div className={styles.missionTimelineChartScroll}><div ref={interaction.containerRef} className={styles.missionTimelineChart} style={{ position: "relative" }} role="img" aria-label="Rolling Average der Platzierungen nach Mission" onMouseLeave={interaction.onMouseLeave}>
      <ResponsiveContainer width="100%" height="100%"><ComposedChart data={data} margin={{ top: 12, right: 12, bottom: 8, left: 4 }} onMouseMove={interaction.onMouseMove} onClick={interaction.onChartClick}>
        <CartesianGrid stroke="#dcdad1" strokeDasharray="3 5" vertical={false} />
        <XAxis dataKey="visualPosition" type="number" scale="linear" domain={["dataMin", "dataMax"]} ticks={ticks.map((entry) => entry.visualPosition)} tickFormatter={(position) => shortDate(timestampsByPosition.get(position) ?? data[0].timestamp)} minTickGap={42} tick={{ fontSize: 11 }} />
        <YAxis domain={[1, maximumPlacement]} reversed ticks={yTicks} allowDecimals={false} width={48} tick={{ fontSize: 11 }} label={{ value: "Platz", angle: -90, position: "insideLeft", style: { fontSize: 11, fill: "#69746e" } }} />
        <Tooltip content={() => null} cursor={false} />
        {series.map((mission, index) => visible.has(mission.id) && <Scatter key={mission.id} data={points.get(mission.id)} dataKey="value" name={mission.name} fill={missionPalette[index % missionPalette.length].dark} line={{ stroke: missionPalette[index % missionPalette.length].dark, strokeWidth: 3 }} shape={() => <circle r={0} />} activeShape={{ r: 5 }} isAnimationActive={false} />)}
      </ComposedChart></ResponsiveContainer>
      {interaction.renderTooltip(selectedGame && hasSelectedAverage ? <div className={`${styles.timelineTooltip} ${styles.missionTimelineTooltip}`}><strong>{fullDate(selectedGame.timestamp)}</strong>{selectedRows.map((row) => <div key={`${row.missionId}-${row.participantId}`}><b style={{ color: missionPalette[series.findIndex(({ id }) => id === row.missionId) % missionPalette.length].dark }}>{row.missionName}{row.missionId === "without-mission" ? ` – ${row.playerAlias}` : ""}</b><span>Platz {row.placement}</span>{row.rollingAverage !== null && <span>Rolling Average ({MISSION_ROLLING_WINDOW}): {placementNumber(row.rollingAverage)}</span>}</div>)}<Link href={`/partien/${selectedGame.gameId}`}>Partie öffnen</Link></div> : null)}
    </div></div>}
  </article>;
}
