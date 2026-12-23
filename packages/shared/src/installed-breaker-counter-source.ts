import { choiceSource, type ChoiceSource } from "./choice-source";
import type { CardInstanceId, RunId } from "./identifiers";

export const INSTALLED_BREAKER_COUNTER_SOURCE =
  "subroutine.installed_breaker_strength_counter";

export type InstalledBreakerCounterSource = {
  runId: RunId;
  sourceIceId: CardInstanceId;
  sourceDefinitionId: number;
  subroutineIndex: number;
  subroutineId: string;
  amount: number;
  counterType?: "rip";
};

export function installedBreakerCounterSource(
  context: InstalledBreakerCounterSource,
): ChoiceSource {
  const source = choiceSource(
    INSTALLED_BREAKER_COUNTER_SOURCE,
    context.runId,
    encodeURIComponent(context.sourceIceId),
    context.sourceDefinitionId,
    context.subroutineIndex,
    encodeURIComponent(context.subroutineId),
    context.amount,
    ...(context.counterType ? [context.counterType] : []),
  );
  if (!readInstalledBreakerCounterSource(source))
    throw Error("installed_breaker_counter_source_invalid");
  return source;
}

export function readInstalledBreakerCounterSource(
  source: string,
): InstalledBreakerCounterSource | undefined {
  const parts = source.split(":");
  if (
    (parts.length !== 7 && (parts.length !== 8 || parts[7] !== "rip")) ||
    parts[0] !== INSTALLED_BREAKER_COUNTER_SOURCE
  )
    return undefined;
  const [runId, sourceDefinitionId, subroutineIndex, amount] = [
    parts[1],
    parts[3],
    parts[4],
    parts[6],
  ].map(Number);
  if (
    !Number.isSafeInteger(runId) ||
    runId! <= 0 ||
    !Number.isSafeInteger(sourceDefinitionId) ||
    sourceDefinitionId! <= 0 ||
    !Number.isSafeInteger(subroutineIndex) ||
    subroutineIndex! < 0 ||
    !Number.isSafeInteger(amount) ||
    amount! <= 0
  )
    return undefined;
  let sourceIceId: string;
  let subroutineId: string;
  try {
    sourceIceId = decodeURIComponent(parts[2]!);
    subroutineId = decodeURIComponent(parts[5]!);
  } catch {
    return undefined;
  }
  if (!sourceIceId || !subroutineId) return undefined;
  return {
    runId: runId as RunId,
    sourceIceId,
    sourceDefinitionId: sourceDefinitionId!,
    subroutineIndex: subroutineIndex!,
    subroutineId,
    amount: amount!,
    ...(parts[7] === "rip" ? { counterType: "rip" as const } : {}),
  };
}
