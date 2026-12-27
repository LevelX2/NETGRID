import { createHash } from "node:crypto";
import { canonicalSerialize } from "@netgrid/cards/planning";
import {
  classicFormatProfile,
  createDeckSnapshot,
  type EditableDeck,
} from "@netgrid/decks";
import { RUNTIME_CARDS } from "./ai-hints";
import { buildDeckTactics } from "./deck-tactics";
import { buildDeckStrategyProfile } from "./deck-doctrine-strategy";
import { buildCorpDeckPlaybook } from "./corp-deck-playbook";
import type { FirstBloodProfile } from "./first-blood-facts";
import {
  bindingMismatch,
  judgePath,
  capabilities,
  judgeExecution,
  judgeAlternatives,
  unverified,
  type EvidenceBinding,
  type EvidenceScope,
  type Step,
  type FirstBloodController,
} from "./first-blood-capabilities";
import {
  FIRST_BLOOD_EVIDENCE_REVISION,
  reviewedEvidence,
} from "./first-blood-evidence";

type Analysis = {
  revision: string;
  strategy: {
    paths: readonly { id: string }[];
    cards: readonly {
      cardId: number;
      uses: readonly Pick<Step, "purpose" | "use">[];
    }[];
  };
};

function digest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

// Reuse the effective policy owners. Merely having the same mechanics or
// retaining a historical deck ID is insufficient to receive reviewed tactics.
function policy(deck: EditableDeck, profile: FirstBloodProfile) {
  const { format, pool } = profile.rules;
  const snapshot = createDeckSnapshot(deck, {
    profile: classicFormatProfile(format),
    cardsById: RUNTIME_CARDS,
    ...(pool === null ? {} : { matchCardPool: pool }),
  });
  const tactic = buildDeckTactics(snapshot);
  const playbook =
    deck.side === "corp"
      ? buildCorpDeckPlaybook(snapshot, buildDeckStrategyProfile(snapshot))
      : undefined;
  const preference = playbook?.source === "curated" ? playbook : undefined;
  if (!tactic && !preference) return null;
  return digest(
    canonicalSerialize({
      source: snapshot.sourceDeckId,
      version: snapshot.deckVersion,
      tactic: tactic ?? null,
      preference: preference ?? null,
    }),
  );
}

function compatible(analysis: Analysis, step: Step) {
  return analysis.strategy.cards.some(
    (c) =>
      c.cardId === step.cardId &&
      c.uses.some((u) => u.purpose === step.purpose && u.use === step.use),
  );
}

export function assessPath(
  analysis: Analysis,
  path: string,
  binding: EvidenceBinding,
  records: readonly EvidenceScope[],
) {
  const stages = capabilities.map((capability) => {
    const candidates = records.filter(
      (r) => r.path === path && r.capability === capability,
    );
    const matches = candidates.filter(
      (r) => !bindingMismatch(binding, r.binding),
    );
    const unknown = (reason: string) => ({
      capability,
      ...unverified(reason),
      executions: [],
    });
    if (!candidates.length) return unknown("no_evidence");
    if (!matches.length) {
      const mismatches = candidates.map((r) =>
        bindingMismatch(binding, r.binding),
      );
      return {
        ...unknown("context_mismatch"),
        mismatches: [...new Set(mismatches)],
      };
    }
    const [scope] = matches;
    if (!scope || matches.length !== 1) return unknown("conflicting_scopes");
    if (
      scope.executions.some((e) =>
        e.steps.some((s) => !compatible(analysis, s)),
      )
    )
      return unknown("card_use_mismatch");
    if (
      new Set(scope.executions.map((e) => e.id)).size !==
        scope.executions.length ||
      new Set(scope.executions.map((e) => e.conditions)).size !==
        scope.executions.length
    )
      return unknown("conflicting_situations");
    const executions = scope.executions.map((e) =>
      judgeExecution(e, capability),
    );
    return {
      capability,
      executions,
      ...judgeAlternatives(executions, scope.exhaustive),
    };
  });
  return { path, ...judgePath(stages), stages };
}

// Only the private entry point supplies this function with a validated list.
// No observations, policy overrides or review records come from the client.
export function assessControllers(
  deck: EditableDeck,
  profile: FirstBloodProfile,
  analysis: Analysis,
  controllers: readonly FirstBloodController[],
) {
  const factsKey = digest(profile.binding);
  const preferenceKey = policy(deck, profile);
  return controllers.map((controller) => {
    if ((controller.variant === "runner") !== (deck.side === "runner"))
      throw Error("first_blood_controller_side_mismatch");
    const binding = {
      ...controller,
      factsKey,
      preferenceKey,
      analysisRevision: analysis.revision,
      evidenceRevision: FIRST_BLOOD_EVIDENCE_REVISION,
    };
    return {
      binding,
      paths: analysis.strategy.paths.map((p) =>
        assessPath(analysis, p.id, binding, reviewedEvidence),
      ),
    };
  });
}
