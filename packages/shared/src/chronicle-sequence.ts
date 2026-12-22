import { isCardDefinitionId, type CardDefinitionId } from "./identifiers";
import type { Side } from "./game-types";

export type ChronicleSequenceStatus =
  | "open"
  | "completed"
  | "declined"
  | "aborted";

type ChronicleSequencePart = {
  /** Match-local public origin; no action/choice IDs or card-instance IDs. */
  originStateVersion: number;
  step: number;
  role: "start" | "progress" | "finish" | "single";
  status: ChronicleSequenceStatus;
  source: CardDefinitionId;
  owner: Side;
  /** Only this event's primary narration belongs to the sequence. */
  replacesAction: boolean;
};

type PaidHqReview = {
  family: "paid_hq_review";
  data: {
    phase: "choose" | "shown" | "empty" | "done";
    paidCard: CardDefinitionId;
    printedPrice: number;
    count: number;
  };
};

export type SearchInstallPhase =
  | "searching"
  | "found"
  | "offered"
  | "installing"
  | "unavailable"
  | "kept"
  | "installed"
  | "empty"
  | "aborted";

type RevealedSearchInstall = {
  family: "revealed_search_install";
  data: {
    phase: SearchInstallPhase;
    revealed: CardDefinitionId[];
    shuffled: boolean;
    payment?: { poolCredits: number; hostedCredits: number };
    installed?: { target: CardDefinitionId; credits: number };
  };
};

export type PublicChronicleSequence = ChronicleSequencePart &
  (PaidHqReview | RevealedSearchInstall);

function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function fields(
  value: Record<string, unknown>,
  expected: readonly string[],
): boolean {
  return (
    Object.keys(value).length === expected.length &&
    expected.every((key) => Object.hasOwn(value, key))
  );
}

function integer(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

/** Positive allowlist for transport/replay and view consumers. */
export function readPublicChronicleSequence(
  value: unknown,
): PublicChronicleSequence | undefined {
  const part = record(value);
  if (
    !part ||
    !fields(part, [
      "originStateVersion",
      "step",
      "role",
      "status",
      "source",
      "owner",
      "replacesAction",
      "family",
      "data",
    ])
  )
    return;
  const {
    originStateVersion,
    step,
    role,
    status,
    source,
    owner,
    replacesAction,
    family,
  } = part;
  if (
    !integer(originStateVersion) ||
    originStateVersion === 0 ||
    !integer(step) ||
    !isCardDefinitionId(source) ||
    (owner !== "runner" && owner !== "corp") ||
    typeof replacesAction !== "boolean" ||
    (role !== "start" &&
      role !== "progress" &&
      role !== "finish" &&
      role !== "single") ||
    (status !== "open" &&
      status !== "completed" &&
      status !== "declined" &&
      status !== "aborted") ||
    (role === "start" || role === "single") !== (step === 0) ||
    (role === "start" || role === "progress") !== (status === "open")
  )
    return;
  const data = record(part.data);
  if (!data) return;
  const common = {
    originStateVersion,
    step,
    role,
    status,
    source,
    owner,
    replacesAction,
  } as const;
  if (family === "revealed_search_install") {
    const { phase, revealed, shuffled, installed, payment } = data;
    const paid = record(payment);
    if (
      payment !== undefined &&
      (phase !== "searching" ||
        !paid ||
        !fields(paid, ["poolCredits", "hostedCredits"]) ||
        !integer(paid.poolCredits) ||
        !integer(paid.hostedCredits))
    )
      return;
    if (
      !fields(data, [
        "phase",
        "revealed",
        "shuffled",
        ...(installed === undefined ? [] : ["installed"]),
        ...(payment === undefined ? [] : ["payment"]),
      ]) ||
      owner !== "runner" ||
      typeof shuffled !== "boolean" ||
      !Array.isArray(revealed) ||
      !revealed.every(isCardDefinitionId)
    )
      return;
    if (phase === "searching") {
      if (
        role !== "start" ||
        shuffled ||
        revealed.length ||
        installed !== undefined
      )
        return;
    } else {
      if (!shuffled || role === "single" || role === "start") return;
      switch (phase) {
        case "found":
        case "offered":
        case "installing":
          if (
            role !== "progress" ||
            !revealed.length ||
            installed !== undefined
          )
            return;
          break;
        case "empty":
          if (
            status !== "completed" ||
            revealed.length ||
            installed !== undefined
          )
            return;
          break;
        case "unavailable":
          if (
            status !== "completed" ||
            !revealed.length ||
            installed !== undefined
          )
            return;
          break;
        case "kept":
          if (
            status !== "declined" ||
            !revealed.length ||
            installed !== undefined
          )
            return;
          break;
        case "aborted":
          if (
            status !== "aborted" ||
            !revealed.length ||
            installed !== undefined
          )
            return;
          break;
        case "installed": {
          const outcome = record(installed);
          if (
            status !== "completed" ||
            !outcome ||
            !fields(outcome, ["target", "credits"]) ||
            !isCardDefinitionId(outcome.target) ||
            !revealed.includes(outcome.target) ||
            !integer(outcome.credits)
          )
            return;
          return {
            ...common,
            family,
            data: {
              phase,
              revealed: [...revealed],
              shuffled,
              installed: { target: outcome.target, credits: outcome.credits },
            },
          };
        }
        default:
          return;
      }
    }
    return {
      ...common,
      family,
      data: {
        phase,
        revealed: [...revealed],
        shuffled,
        ...(paid
          ? {
              payment: {
                poolCredits: Number(paid.poolCredits),
                hostedCredits: Number(paid.hostedCredits),
              },
            }
          : {}),
      },
    };
  }
  if (
    family !== "paid_hq_review" ||
    !data ||
    !fields(data, ["phase", "paidCard", "printedPrice", "count"])
  )
    return;
  const { phase, paidCard, printedPrice, count } = data;
  if (
    (phase !== "choose" &&
      phase !== "shown" &&
      phase !== "empty" &&
      phase !== "done") ||
    !isCardDefinitionId(paidCard) ||
    !integer(printedPrice) ||
    !integer(count) ||
    count > printedPrice ||
    (phase === "empty") !== (count === 0)
  )
    return;
  if (
    (phase === "choose" && role !== "start") ||
    (phase === "shown" && role !== "progress") ||
    (phase === "empty" && (role !== "single" || status !== "completed")) ||
    (phase === "done" && role !== "finish")
  )
    return;
  return {
    originStateVersion,
    step,
    role,
    status,
    source,
    owner,
    replacesAction,
    family,
    data: { phase, paidCard, printedPrice, count },
  };
}
