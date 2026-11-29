import { buildActionSemanticCandidates } from "../../../packages/ai/src/action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../../packages/ai/src/actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../../packages/ai/src/runtime/visible-source-definitions";
import type { AiDecisionInput } from "../../../packages/shared/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import type { GameState } from "../../../packages/shared/src/index";
import { fixture, offer } from "./fixture";
export function exactHq(state: GameState, ids: string[]) {
  const picked = new Set(ids);
  for (const id of state.corp.hq.filter((id) => !picked.has(id))) {
    state.corp.rd.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  state.corp.rd = state.corp.rd.filter((id) => !picked.has(id));
  state.corp.archives = state.corp.archives.filter((id) => !picked.has(id));
  state.corp.hq = ids.slice();
  for (const id of ids)
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "corp", zone: "hq" },
      faceup: false,
      rezzed: false,
    });
}
export function emptyRdToFaceupArchives(state: GameState) {
  for (const id of state.corp.rd) {
    state.corp.archives.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "corp", zone: "archives" },
      faceup: true,
    });
  }
  state.corp.rd = [];
}
export function input(state: GameState, side: "corp" | "runner" = "runner") {
  const counts = new Map<number, number>();
  for (const c of Object.values(state.cardInstances).filter(
    (c) => c.owner === side,
  ))
    counts.set(c.definitionId, (counts.get(c.definitionId) ?? 0) + 1);
  return buildAiDecisionInput(state, side, {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "repair-reactive",
      side,
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}
export function pairFixture() {
  const f = fixture([677, 660, 651]),
    source = f.installed[677]![0]!,
    breaker = f.installed[660]![0]!,
    income = f.installed[651]![0]!;
  f.state.cardInstances[breaker]!.maintenance = true;
  f.state.cardInstances[income]!.maintenance = true;
  const action = offer(
    f.state,
    "runner",
    (a) =>
      a.source === source &&
      a.payload?.maintenanceRepairSecondTargetId !== undefined,
  );
  return { ...f, source, breaker, income, action };
}

export function candidates(input: AiDecisionInput) {
  return buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: input.side,
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
}
