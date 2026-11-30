export type ChartGameEvent = {
  activeTooltipIndex?: number | string | null;
  activePayload?: Array<{ payload?: { gameId?: string } }>;
} | null;

export function gameIdFromChartEvent(event: ChartGameEvent, data: readonly { gameId: string }[]): string | null {
  const payloadId = event?.activePayload?.find((item) => item.payload?.gameId)?.payload?.gameId;
  if (payloadId) return payloadId;
  if (event?.activeTooltipIndex === null || event?.activeTooltipIndex === undefined) return null;
  const index = Number(event.activeTooltipIndex);
  return Number.isInteger(index) && index >= 0 && index < data.length ? data[index].gameId : null;
}

export function nextPinnedGameId(current: string | null, clicked: string): string | null {
  return current === clicked ? null : clicked;
}
