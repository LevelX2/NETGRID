import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import type { GameState } from "../../../packages/shared/src/index";
import { fixture, offer } from "./fixture";
export function input(state: GameState, side: "corp" | "runner" = "runner") {
  const counts = new Map<number, number>();
  for (const c of Object.values(state.cardInstances).filter((c) => c.owner === side)) counts.set(c.definitionId, (counts.get(c.definitionId) ?? 0) + 1);
  return buildAiDecisionInput(state, side, { difficulty: "hard", ownDeckSnapshot: { deckSnapshotId: "repair-reactive", side, cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })) } });
}
export function pairFixture() {
  const f = fixture([677, 660, 651]), source = f.installed[677]![0]!, breaker = f.installed[660]![0]!, income = f.installed[651]![0]!;
  f.state.cardInstances[breaker]!.maintenance = true; f.state.cardInstances[income]!.maintenance = true;
  const action = offer(f.state, "runner", (a) => a.source === source && a.payload?.maintenanceRepairSecondTargetId !== undefined);
  return { ...f, source, breaker, income, action };
}
