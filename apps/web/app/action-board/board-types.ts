import type { VisibleCard } from "@netgrid/shared";

export const ACTION_CUE_POSITION_STORAGE_KEY = "netgrid.actionCuePosition.v1";

export type ActionContext = {
  kind: "card" | "server";
  id: string;
  label: string;
};

export type ActionSlotVisual = {
  index: number;
  state: "available" | "spent";
  bonus: boolean;
};

export type ActionSlotDisplay = {
  label: string;
  available: number;
  spent: number;
  capacity: number;
  baseCapacity: number;
  slots: ActionSlotVisual[];
};

export type AiPacingTriggerMode = "fast" | "paced" | "manual";

export type CostChipView = {
  kind: "action" | "credit" | "maintenance";
  amount: number;
  label: string;
};

export type ActionButtonTone = "default" | "danger" | "warning";

export type CardCreditCounterVisual = {
  safeAmount: number;
  showCount: boolean;
  iconCount: number;
  iconColumns: number;
};

export type CardCounterBadgeView = {
  amount: number;
  label: string;
  ariaLabel: string;
  shortLabel: string;
  testId: string;
  tooltip: string;
};

export type IdentityCounterChipView = {
  key: string;
  amount: number;
  label: string;
  ariaLabel: string;
  tooltip: string;
};

export type ServerCounterChipView = {
  key: string;
  amount: number;
  label: string;
  ariaLabel: string;
  tooltip: string;
};

export type ServerStatusChipView = {
  key: string;
  label: string;
  ariaLabel: string;
  tooltip: string;
  tone:
    | "blocking"
    | "cost_increase"
    | "cost_reduction"
    | "payment_restriction"
    | "rez_support";
};

export type RunnerProgramInstallTrashChoiceInfo = {
  title: string;
  question: string;
  effectHint: string;
  submitLabel: string;
  canSubmit: boolean;
  requiredMemoryToFree: number;
  selectedMemoryFreed: number;
};

export type FieldCardChoiceInfo = {
  title: string;
  prompt: string;
  counterLabel: string;
  canSubmit: boolean;
  canClear: boolean;
  submitLabel: string;
  clearLabel: string;
};

export type IceModifierBadgeView = {
  key: string;
  sourceDefinitionId?: NonNullable<VisibleCard["definitionId"]>;
  shortLabel: string;
  ariaLabel: string;
  tooltip: string;
  testId: string;
  icon?: "subroutine" | "none";
  tone?: "subtype";
};

export type AdvancementCounterDisplay = {
  amount: number;
  ariaLabel: string;
  visibleGemCount: number;
  overflowLabel: string | null;
};
