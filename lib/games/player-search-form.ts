export function keepNewerPlayerSearchFocus(currentId: number | null, blurredId: number) {
  return currentId === blurredId ? null : currentId;
}

export function excludePlayersSelectedElsewhere<T extends { id: string }>(
  matches: T[],
  participants: Array<{ id: number; playerId: string }>,
  participantId: number,
) {
  const selectedElsewhere = new Set(
    participants
      .filter((participant) => participant.id !== participantId)
      .map((participant) => participant.playerId)
      .filter(Boolean),
  );
  return matches.filter((player) => !selectedElsewhere.has(player.id));
}
