import { planInstanceIdForProposal } from "../../plans/plan-instance";

export const RUNNER_DEFENSE_IDENTITY = {
  moduleId: "runner.defense_and_recovery",
  dedupeKey: "runner",
} as const;

export const RUNNER_DEFENSE_PLAN_ID = planInstanceIdForProposal(
  RUNNER_DEFENSE_IDENTITY,
);
