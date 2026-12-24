/**
 * Positions recorded before public installations existed name an approached ICE
 * by one value only. The recording is evidence and stays unchanged on disk;
 * this gives its offers and its expose memory the current field names. Any
 * value that is stable inside the recording can stand in for the installation.
 */
export function withApproachedInstallations<T>(recorded: T): T {
  return JSON.parse(JSON.stringify(recorded), (_key, value: unknown) => {
    if (typeof value !== "object" || value === null) return value;
    const record = value as Record<string, unknown>;
    if (
      typeof record.iceId === "string" &&
      (record.approachIceExposeDecision ??
        record.approachIceExposeViewDecision ??
        record.approachIceExposeJackOut)
    )
      return { ...record, approachedIceInstallation: record.iceId };
    if (
      Array.isArray(record.runnerExposeInformationMemory) &&
      record.runnerExposeInformationMemory.length > 0
    )
      return {
        ...record,
        runnerExposeInformationMemory: record.runnerExposeInformationMemory.map(
          ({ targetIceInstanceId, ...memory }: Record<string, unknown>) => ({
            iceInstallation: targetIceInstanceId,
            ...memory,
          }),
        ),
      };
    return value;
  }) as T;
}
