import { assessFirstBlood } from "@netgrid/ai/first-blood";
import { isDeckCardEntry, type EditableDeck } from "@netgrid/decks";
import { standardDeckCatalogData as catalog } from "@netgrid/runtime-data/standard-decks";
import {
  CORP_AI_VARIANTS,
  isApiMatchCardPool,
  isCorpAiVariant,
  isRulesFormatId,
} from "@netgrid/shared";
import type {
  AdviceRequest,
  AdviceResult,
  DeckWarning,
  RouteSupport,
} from "../../../../features/match-start/first-blood-selection";
import { isEditableDeckLike } from "./strategy-profile-data";
import { projectPlan } from "./first-blood-plan";

type Ready = Extract<ReturnType<typeof assessFirstBlood>, { status: "ready" }>;
type ExecutionReport = {
  path: string;
  stages: readonly {
    capability: "setup" | "transition" | "finish" | "pivot";
    executions: readonly { status: string; conditions: string }[];
  }[];
};

export function warningDetails(
  paths: Ready["analysis"]["strategy"]["paths"],
  assessments: readonly ExecutionReport[],
) {
  const warnings: DeckWarning[] = [];
  for (const path of paths) {
    if (path.position === "contribution") continue;
    const assessment = assessments.find((a) => a.path === path.id);
    for (const stage of assessment?.stages ?? []) {
      const missed = stage.executions.filter((e) => e.status === "unsupported");
      if (!missed.length) continue;
      const hit =
        path.id === "runner.direct_publicity" &&
        stage.capability === "finish" &&
        missed.some(
          (e) =>
            e.conditions ===
              "six_bp_five_credits_last_click_hit_only_no_response" ||
            e.conditions ===
              "six_bp_five_credits_last_click_hit_loan_neto_no_response",
        );
      warnings.push({
        method: path.id.replace(".", "_") as DeckWarning["method"],
        secondary: path.position === "secondary",
        reason: hit ? "missedHit" : stage.capability,
      });
    }
  }
  return warnings;
}

// A reviewed route verdict has priority. The current Runner also has a
// narrower product capability (FB-08). It covers only the immediate finish,
// never a whole deck, a Connection conversion or a run for Publicity.
export function routeSupport(
  plan: ReturnType<typeof projectPlan>,
  profileId: string,
  assessments: readonly Pick<
    Ready["assessments"][number]["paths"][number],
    "path" | "status"
  >[],
): RouteSupport[] {
  return plan.goals.flatMap(({ goal, methods }) =>
    methods.map((method): RouteSupport => {
      const assessment = assessments.find(
        (a) => a.path.replace(".", "_") === method,
      );
      // Even an inconclusive verdict for a bound build stays inconclusive.
      if (assessment) return { goal, method, level: assessment.status };
      if (
        method === "runner_direct_publicity" &&
        plan.directSource?.cardId === 166 &&
        (profileId === "runner-ai-v0.9-normal" ||
          profileId === "runner-ai-v0.9-hard")
      ) {
        // A single prepared finish is a profile capability, not a
        // connected execution of the leading strategy.
        return { goal, method, level: "unverified", scope: "immediateHit" };
      }
      return { goal, method, level: "unverified" };
    }),
  );
}

function selectedDeck(list: AdviceRequest["list"]): EditableDeck | undefined {
  if (list?.source === "local") {
    const deck = list.deck;
    if (isEditableDeckLike(deck) && deck.cards.every(isDeckCardEntry))
      return deck;
    return;
  }
  if (list?.source !== "snapshot") return;
  const source = catalog.decks.find(
    (d) =>
      d.status === "active" &&
      d.standardDeckId === list.id &&
      d.version === list.version,
  );
  if (!source || (source.side !== "corp" && source.side !== "runner")) return;
  return {
    ...source,
    side: source.side,
    deckId: source.standardDeckId,
    deckVersion: source.version,
    createdAt: catalog.curatedAt,
    updatedAt: catalog.curatedAt,
  };
}

// No client-provided profile, revision or analysis can establish evidence.
export function matchAdvice(
  body: unknown,
  softwareRevision: string | undefined,
): AdviceResult {
  const unavailable = { status: "unavailable" } as const;
  if (!body || typeof body !== "object") return unavailable;
  const {
    side,
    variant,
    difficulty,
    format,
    pool,
    traceRules,
    agendaPointsToWin,
    list,
  } = body as AdviceRequest;
  if (
    !isRulesFormatId(format) ||
    !isApiMatchCardPool(pool) ||
    !["modern_open", "classic_blind", "classic_blind_corp_ties"].includes(
      traceRules,
    ) ||
    !Number.isSafeInteger(agendaPointsToWin) ||
    agendaPointsToWin <= 0 ||
    !["easy", "normal", "hard"].includes(difficulty) ||
    !(
      (side === "runner" && variant === "runner") ||
      (side === "corp" && isCorpAiVariant(variant))
    )
  )
    return unavailable;
  const deck = selectedDeck(list);
  if (!deck || deck.side !== side) return unavailable;
  const profileId =
    variant === "runner"
      ? "runner-ai-v0.9-" + difficulty
      : "corp-" +
        (variant === "oldboy" ? "ai" : variant) +
        "-v" +
        CORP_AI_VARIANTS[variant].version +
        "-" +
        difficulty;
  const report = assessFirstBlood(
    deck,
    { format, pool, traceRules, agendaPointsToWin },
    softwareRevision
      ? [{ variant, profileId, difficulty, softwareRevision }]
      : [],
  );
  if (report.status !== "ready") return unavailable;
  const plan = projectPlan(report.analysis);
  const paths = report.assessments[0]?.paths ?? [];
  const warnings = warningDetails(report.analysis.strategy.paths, paths);
  return {
    status: "ready",
    plan,
    support: routeSupport(plan, profileId, paths),
    warnings,
  };
}
