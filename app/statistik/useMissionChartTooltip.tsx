"use client";

import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import { gameIdFromChartEvent, nextPinnedGameId, type ChartGameEvent } from "@/lib/statistics/mission-chart-tooltip";
import styles from "./mission-tooltip.module.css";

type GamePoint = { gameId: string };

export function useMissionChartTooltip<T extends GamePoint>(data: T[], eligibleIds?: ReadonlySet<string>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const [insideTooltip, setInsideTooltip] = useState(false);
  const clearTimer = () => { if (timerRef.current) clearTimeout(timerRef.current); timerRef.current = null; };
  const scheduleClose = () => { clearTimer(); timerRef.current = setTimeout(() => { if (!pinnedId) setHoveredId(null); }, 250); };
  const gameFromEvent = (event: ChartGameEvent) => {
    const id = gameIdFromChartEvent(event, data);
    return id && (!eligibleIds || eligibleIds.has(id)) ? id : null;
  };
  const onMouseMove = (event: ChartGameEvent) => {
    if (pinnedId || insideTooltip) return;
    clearTimer();
    setHoveredId(gameFromEvent(event));
  };
  const onChartClick = (event: ChartGameEvent) => {
    const id = gameFromEvent(event);
    if (!id) return;
    clearTimer();
    setHoveredId(id);
    setPinnedId((current) => nextPinnedGameId(current, id));
  };
  useEffect(() => {
    if (pinnedId && eligibleIds && !eligibleIds.has(pinnedId)) setPinnedId(null);
    if (hoveredId && eligibleIds && !eligibleIds.has(hoveredId)) setHoveredId(null);
  }, [eligibleIds, pinnedId, hoveredId]);
  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (containerRef.current?.contains(event.target as Node)) return;
      setPinnedId(null); setHoveredId(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setPinnedId(null); setHoveredId(null); }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => { document.removeEventListener("pointerdown", onPointerDown); document.removeEventListener("keydown", onKeyDown); clearTimer(); };
  }, []);
  const selectedId = pinnedId ?? hoveredId;
  const tooltipProps = {
    onMouseEnter: () => { clearTimer(); setInsideTooltip(true); },
    onMouseLeave: () => { setInsideTooltip(false); scheduleClose(); },
    onMouseMove: (event: ReactMouseEvent) => event.stopPropagation(),
    onClick: (event: ReactMouseEvent) => event.stopPropagation(),
  };
  const renderTooltip = (content: ReactNode) => content && selectedId ? <div className={styles.overlay} {...tooltipProps}>{content}{pinnedId && <small className={styles.pinned}>Fixiert · Esc zum Lösen</small>}</div> : null;
  return { containerRef, selectedId, pinnedId, onMouseMove, onMouseLeave: scheduleClose, onChartClick, renderTooltip };
}
