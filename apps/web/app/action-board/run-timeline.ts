import type { LegalAction, PlayerView } from "../../lib/presented-player-view";

export const RUN_TIMELINE_STEPS = [
  { id: "target", label: "Ziel" },
  { id: "approach_ice", label: "Annäherung" },
  { id: "encounter_ice", label: "Begegnung" },
  { id: "break", label: "Brechen" },
  { id: "movement", label: "Bewegung" },
  { id: "access", label: "Zugriff" },
  { id: "complete", label: "Abschluss" },
] as const;

export type RunTimelineStepId = (typeof RUN_TIMELINE_STEPS)[number]["id"];

export type RunPhaseOpportunityKind =
  | "target"
  | "complete"
  | "choice"
  | "ice_rez"
  | "card_rez"
  | "breaker"
  | "ability"
  | "access"
  | "continue"
  | "jack_out"
  | "pass";

const RUN_PHASE_OPPORTUNITY_ORDER: readonly RunPhaseOpportunityKind[] = [
  "target",
  "complete",
  "choice",
  "ice_rez",
  "card_rez",
  "breaker",
  "ability",
  "access",
  "continue",
  "jack_out",
  "pass",
];

// Learning cues only. Availability always comes from the current LegalActions.
const RUN_STEP_OPPORTUNITIES: Record<
  RunTimelineStepId,
  readonly RunPhaseOpportunityKind[]
> = {
  target: ["target"],
  approach_ice: ["ice_rez", "card_rez", "ability", "pass"],
  encounter_ice: ["choice", "ability", "continue"],
  break: ["breaker", "ability", "continue"],
  movement: ["card_rez", "ability", "continue", "jack_out", "pass"],
  access: ["access", "choice", "ability"],
  complete: ["complete"],
};

export function runStepOpportunities(
  step: RunTimelineStepId,
  currentStep: RunTimelineStepId | null,
  actions: readonly Pick<LegalAction, "type">[],
): { kind: RunPhaseOpportunityKind; active: boolean }[] {
  const available =
    step === currentStep ? runPhaseOpportunityKinds(actions) : [];
  const kinds = new Set([...RUN_STEP_OPPORTUNITIES[step], ...available]);
  return RUN_PHASE_OPPORTUNITY_ORDER.filter((kind) => kinds.has(kind)).map(
    (kind) => ({ kind, active: available.includes(kind) }),
  );
}

export function runPhaseOpportunityKinds(
  actions: readonly Pick<LegalAction, "type">[],
): RunPhaseOpportunityKind[] {
  const available = new Set<RunPhaseOpportunityKind>();
  for (const action of actions) {
    switch (action.type) {
      case "start_run":
        available.add("target");
        break;
      case "resolve_choice":
        available.add("choice");
        break;
      case "rez_ice":
        available.add("ice_rez");
        break;
      case "rez_card":
        available.add("card_rez");
        break;
      case "pump_breaker":
      case "break_subroutine":
        available.add("breaker");
        break;
      case "activated_card_ability":
      case "trigger_ability":
        available.add("ability");
        break;
      case "access_card":
      case "steal_agenda":
      case "trash_accessed_card":
      case "decline_trash":
        available.add("access");
        break;
      case "continue_run":
        available.add("continue");
        break;
      case "jack_out":
        available.add("jack_out");
        break;
      case "decline_rez":
        available.add("pass");
        break;
    }
  }
  return RUN_PHASE_OPPORTUNITY_ORDER.filter((kind) => available.has(kind));
}

export function currentRunTimelineStep(
  view: PlayerView,
  actions: LegalAction[],
): RunTimelineStepId | null {
  if (!view.run) return null;
  if (
    view.run.accessedCard ||
    actions.some((action) =>
      [
        "access_card",
        "trash_accessed_card",
        "decline_trash",
        "steal_agenda",
      ].includes(action.type),
    )
  )
    return "access";
  if (view.run.phase === "access") return "access";
  if (view.run.phase === "movement") return "movement";
  if (
    view.run.phase === "encounter_ice" &&
    actions.some(
      (action) =>
        action.type === "pump_breaker" || action.type === "break_subroutine",
    )
  )
    return "break";
  if (view.run.phase === "encounter_ice") return "encounter_ice";
  if (view.run.phase === "approach_ice") return "approach_ice";
  return "target";
}

export function runTargetServerIds(view: PlayerView): string[] {
  if (!view.run) return [];
  return view.servers.some((server) => server.id === view.run?.attackedServerId)
    ? [view.run.attackedServerId]
    : [];
}
