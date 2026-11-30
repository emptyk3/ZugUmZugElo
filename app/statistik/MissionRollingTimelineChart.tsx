"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CartesianGrid, ComposedChart, ResponsiveContainer, Scatter, Tooltip, XAxis, YAxis } from "recharts";
import { missionPalette } from "@/lib/statistics/mission-colors";
import { selectTimelineTicks } from "@/lib/statistics/game-points-timeline-visuals";
import { MISSION_ROLLING_WINDOW, rollingTooltipRows, type MissionRollingEntry } from "@/lib/statistics/mission-rolling-average";
import styles from "./page.module.css";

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
  const branches = useMemo(() => new Map(series.map((mission) => {
    const count = Math.max(0, ...data.map((entry) => entry.missionValues[mission.id].length));
    return [mission.id, Array.from({ length: count }, (_, branchIndex) => data.flatMap((entry) => {
      const value = entry.missionValues[mission.id][branchIndex];
      return value === undefined ? [] : [{ gameId: entry.gameId, visualPosition: entry.visualPosition, value }];
    }))] as const;
  })), [data, series]);
  const toggle = (id: string) => setVisible((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const yTicks = Array.from({ length: maximumPlacement }, (_, index) => index + 1);

  return <article className={`${styles.timelineCard} ${styles.missionTimelineCard}`}>
    <h3>Platzierungsentwicklung – Rolling Average ({MISSION_ROLLING_WINDOW} Partien)</h3>
    <p className={styles.timelineDescription}>Durchschnittliche Platzierung über die letzten {MISSION_ROLLING_WINDOW} Einsätze der jeweiligen Mission.</p>
    <div className={styles.missionTimelineActions}><button type="button" onClick={() => setVisible(new Set())}>Alle ausblenden</button><button type="button" onClick={() => setVisible(new Set(series.map(({ id }) => id)))}>Alle einblenden</button></div>
    <div className={styles.missionTimelineControls}>{series.map((mission, index) => <fieldset key={mission.id} style={{ "--mission-color": missionPalette[index % missionPalette.length].dark } as React.CSSProperties}><legend>{mission.name}</legend><label><input type="checkbox" checked={visible.has(mission.id)} onChange={() => toggle(mission.id)} />Rolling Average ({MISSION_ROLLING_WINDOW})</label></fieldset>)}</div>
    {!hasValues ? <div className={styles.timelineEmpty}>Noch nicht genügend Daten für einen Rolling Average über {MISSION_ROLLING_WINDOW} Partien vorhanden.</div> : <div className={styles.missionTimelineChartScroll}><div className={styles.missionTimelineChart} role="img" aria-label="Rolling Average der Platzierungen nach Mission">
      <ResponsiveContainer width="100%" height="100%"><ComposedChart data={data} margin={{ top: 12, right: 12, bottom: 8, left: 4 }}>
        <CartesianGrid stroke="#dcdad1" strokeDasharray="3 5" vertical={false} />
        <XAxis dataKey="visualPosition" type="number" scale="linear" domain={["dataMin", "dataMax"]} ticks={ticks.map((entry) => entry.visualPosition)} tickFormatter={(position) => shortDate(timestampsByPosition.get(position) ?? data[0].timestamp)} minTickGap={42} tick={{ fontSize: 11 }} />
        <YAxis domain={[1, maximumPlacement]} reversed ticks={yTicks} allowDecimals={false} width={48} tick={{ fontSize: 11 }} label={{ value: "Platz", angle: -90, position: "insideLeft", style: { fontSize: 11, fill: "#69746e" } }} />
        <Tooltip shared content={({ active, payload }) => { const point = payload?.[0]?.payload as { gameId?: string } | undefined; const game = point?.gameId ? gamesById.get(point.gameId) : undefined; const rows = game ? rollingTooltipRows({ ...game, playedAt: new Date(game.playedAt) }, series, visible) : []; return active && game && rows.length ? <div className={`${styles.timelineTooltip} ${styles.missionTimelineTooltip}`}><strong>{fullDate(game.timestamp)}</strong>{rows.map((row) => <div key={`${row.missionId}-${row.index}`}><b style={{ color: missionPalette[series.findIndex(({ id }) => id === row.missionId) % missionPalette.length].dark }}>{row.missionName}</b><span>Rolling Average ({MISSION_ROLLING_WINDOW}): {placementNumber(row.value)}</span></div>)}<Link href={`/partien/${game.gameId}`}>Partie öffnen</Link></div> : null; }} />
        {series.flatMap((mission, index) => visible.has(mission.id) ? branches.get(mission.id)?.map((branch, branchIndex) => <Scatter key={`${mission.id}-${branchIndex}`} data={branch} dataKey="value" name={mission.name} fill={missionPalette[index % missionPalette.length].dark} line={{ stroke: missionPalette[index % missionPalette.length].dark, strokeWidth: 3 }} shape="circle" isAnimationActive={false} />) ?? [] : [])}
      </ComposedChart></ResponsiveContainer>
    </div></div>}
  </article>;
}
