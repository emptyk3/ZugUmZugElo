"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatElo, formatEloChange } from "@/lib/format/elo";
import { missionPalette } from "@/lib/statistics/mission-colors";
import { selectTimelineTicks } from "@/lib/statistics/game-points-timeline-visuals";
import type { MissionEloTimelineEntry } from "@/lib/statistics/mission-elo-timeline";
import styles from "./page.module.css";
import { useMissionChartTooltip } from "./useMissionChartTooltip";

type Series = { id: string; name: string };
type Entry = Omit<MissionEloTimelineEntry, "playedAt"> & { playedAt: string };
const shortDate = (timestamp: number) => new Intl.DateTimeFormat("de-AT", { day: "2-digit", month: "2-digit", year: "2-digit", timeZone: "Europe/Vienna" }).format(new Date(timestamp));
const fullDate = (timestamp: number) => new Intl.DateTimeFormat("de-AT", { dateStyle: "medium", timeZone: "Europe/Vienna" }).format(new Date(timestamp));

export default function MissionEloTimelineChart({ series, entries }: { series: Series[]; entries: Entry[] }) {
  const [visible, setVisible] = useState<Set<string>>(() => new Set(series.map(({ id }) => id)));
  const data = useMemo(() => entries.map((entry) => ({ ...entry, timestamp: new Date(entry.playedAt).getTime() })), [entries]);
  const ticks = useMemo(() => selectTimelineTicks(data), [data]);
  const timestampsByPosition = useMemo(() => new Map(data.map((entry) => [entry.visualPosition, entry.timestamp])), [data]);
  const gamesById = useMemo(() => new Map(data.map((entry) => [entry.gameId, entry])), [data]);
  const values = data.flatMap((entry) => series.filter(({ id }) => visible.has(id)).map(({ id }) => entry.ratings[id]));
  const low = Math.min(1500, ...values);
  const high = Math.max(1500, ...values);
  const padding = Math.max(10, (high - low) * .08);
  const toggle = (id: string) => setVisible((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const interaction = useMissionChartTooltip(data);
  const selectedGame = interaction.selectedId ? gamesById.get(interaction.selectedId) : undefined;
  const selectedChanges = selectedGame ? series.filter(({ id }) => visible.has(id) && selectedGame.changes[id]) : [];

  return <article className={`${styles.timelineCard} ${styles.missionTimelineCard}`}>
    <h3>Elo-Entwicklung nach Mission</h3>
    <p className={styles.timelineDescription}>Entwicklung der Missions-Elo im Zeitverlauf.</p>
    <div className={styles.missionTimelineActions}><button type="button" onClick={() => setVisible(new Set())}>Alle ausblenden</button><button type="button" onClick={() => setVisible(new Set(series.map(({ id }) => id)))}>Alle einblenden</button></div>
    <div className={styles.missionTimelineControls}>{series.map((mission, index) => <fieldset key={mission.id} style={{ "--mission-color": missionPalette[index % missionPalette.length].dark } as React.CSSProperties}><legend>{mission.name}</legend><label><input type="checkbox" checked={visible.has(mission.id)} onChange={() => toggle(mission.id)} />Missions-Elo</label></fieldset>)}</div>
    {!data.length ? <div className={styles.timelineEmpty}>Noch keine Missionsdaten vorhanden.</div> : <div className={styles.missionTimelineChartScroll}><div ref={interaction.containerRef} className={styles.missionTimelineChart} style={{ position: "relative" }} role="img" aria-label="Elo-Entwicklung der ausgewählten Missionen" onMouseLeave={interaction.onMouseLeave}>
      <ResponsiveContainer width="100%" height="100%"><LineChart data={data} margin={{ top: 12, right: 12, bottom: 8, left: 4 }} onMouseMove={interaction.onMouseMove} onClick={interaction.onChartClick}>
        <CartesianGrid stroke="#dcdad1" strokeDasharray="3 5" vertical={false} />
        <XAxis dataKey="visualPosition" type="number" scale="linear" domain={["dataMin", "dataMax"]} ticks={ticks.map((entry) => entry.visualPosition)} tickFormatter={(position) => shortDate(timestampsByPosition.get(position) ?? data[0].timestamp)} minTickGap={42} tick={{ fontSize: 11 }} />
        <YAxis domain={[low - padding, high + padding]} tickFormatter={formatElo} allowDecimals={false} width={58} tick={{ fontSize: 11 }} label={{ value: "Missions-Elo", angle: -90, position: "insideLeft", style: { fontSize: 11, fill: "#69746e" } }} />
        <ReferenceLine y={1500} stroke="#8a948d" strokeDasharray="3 5" />
        <Tooltip content={() => null} cursor={false} />
        {series.map((mission, index) => visible.has(mission.id) && <Line key={mission.id} type="monotone" dataKey={(entry: typeof data[number]) => entry.ratings[mission.id]} name={mission.name} stroke={missionPalette[index % missionPalette.length].dark} strokeWidth={3} dot={false} activeDot={{ r: 5 }} isAnimationActive={false} />)}
      </LineChart></ResponsiveContainer>
      {interaction.renderTooltip(selectedGame && selectedGame.gameId !== "start" && selectedChanges.length ? <div className={`${styles.timelineTooltip} ${styles.missionTimelineTooltip}`}><strong>{fullDate(selectedGame.timestamp)}</strong>{selectedChanges.map((mission) => { const change = selectedGame.changes[mission.id]; const color = missionPalette[series.findIndex(({ id }) => id === mission.id) % missionPalette.length].dark; return <div key={mission.id}><b style={{ color }}>{mission.name}</b><span>Elo vorher: {formatElo(change.ratingBefore)}</span><span>Elo-Veränderung: {formatEloChange(change.ratingChange)}</span><span>Elo nachher: {formatElo(change.ratingAfter)}</span></div>; })}<Link href={`/partien/${selectedGame.gameId}`}>Partie öffnen</Link></div> : null)}
    </div></div>}
  </article>;
}
