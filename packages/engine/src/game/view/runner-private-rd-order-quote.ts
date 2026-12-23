import { isChoiceSourceOf } from "@netgrid/shared";
import { knownAccessDamageOutcomes } from "./known-access-damage-outcomes";
import type {
  GameState,
  LegalAction,
  RunnerPrivateRdOrderOutcome,
  RunnerPrivateRdOrderQuote,
  RunnerKnownAccessTree,
  RunnerKnownAccessOutcome,
} from "@netgrid/shared";
import { projectLegalActionForQuote } from "../action-quote-projection";
import { agendaPoints } from "../win-conditions";
import { visibleCorpCard } from "./card-view";

const MAX_TRANSITIONS = 4096;
/** Enumerates mechanical outcomes, never a preferred order or strategic action. */
export function visibleRunnerPrivateRdOrderQuote(
  state: GameState,
  action: LegalAction,
  offers: (state: GameState) => LegalAction[],
): RunnerPrivateRdOrderQuote | undefined {
  const choice = state.pendingChoice,
    run = state.run;
  if (
    action.side !== "runner" ||
    action.type !== "resolve_choice" ||
    !isChoiceSourceOf(choice?.source, "pre_access.top_rd_reorder_prefix")
  )
    return;
  if (
    !run ||
    choice.side !== "runner" ||
    run.attackedServerId !== "rd" ||
    choice.stateVersion !== state.stateVersion ||
    action.payload?.choiceId !== choice.choiceId ||
    choice.sourceCardInstanceId !== run.successfulRunSourceCardId ||
    choice.sourceCardDefinitionId !== run.successfulRunSourceDefinitionId ||
    !choice.sourceCardInstanceId ||
    !choice.sourceCardDefinitionId
  )
    throw Error("private_rd_order_quote_unbound");
  const ids = choice.options.map((o) => o.id);
  if (
    !ids.length ||
    ids.some((id, i) => state.corp.rd[i] !== id) ||
    new Set(ids).size !== ids.length
  )
    throw Error("private_rd_order_quote_prefix_invalid");
  const frame = {
    schemaVersion: "runner-private-rd-order-v1" as const,
    visibility: "runner_private" as const,
    condition:
      "ordinary_known_accesses_until_new_information_or_response" as const,
    actionId: action.actionId,
    choiceId: choice.choiceId,
    stateVersion: state.stateVersion,
    runId: run.runId,
    sourceCardInstanceId: choice.sourceCardInstanceId,
    sourceDefinitionId: choice.sourceCardDefinitionId,
    optionIds: ids,
    creditsBefore: state.runner.credits,
    gripCountBefore: state.runner.grip.length,
    agendaPointsBefore: agendaPoints(state, "runner"),
  };
  if (ids.length === 1)
    return { ...frame, complete: false, reason: "not_required_single_order" };
  const reorder = (order: string[]) =>
    projectLegalActionForQuote(state, action, {
      choiceId: choice.choiceId,
      selectedOptionIds: order,
    });
  const first = reorder(ids);
  const knownAccessCount = first.run?.breach?.queue.filter(
    (e) => e.zone === "rd" && ids.includes(e.cardInstanceId),
  ).length;
  if (knownAccessCount === undefined)
    return {
      ...frame,
      complete: false,
      reason: "response_before_known_access",
    };
  const prefix = new Set(ids);
  const allowed = new Set(ids);
  for (const rootId of state.corp.servers.find((s) => s.id === "rd")!.root)
    if (visibleCorpCard(state, rootId, "runner", "root").known)
      allowed.add(rootId);
  let transitions = 1,
    exhausted = false;
  const outcomes: RunnerPrivateRdOrderOutcome[] = [];
  const unknown = (
    reason: "new_information" | "response_window" | "unknown_access",
  ): RunnerKnownAccessTree => ({ kind: "unknown", reason });
  const result = (
    s: GameState,
    touched: Set<string>,
    pointsByAccess: number[],
  ): RunnerKnownAccessOutcome => ({
    kind: "outcome",
    agendaPointsAfter: agendaPoints(s, "runner"),
    creditsAfter: s.runner.credits,
    gripCountAfter: s.runner.grip.length,
    winner: s.winner ?? null,
    accessesResolved: touched.size,
    pointsByAccess,
    trashedCards: s.corp.archives.filter(
      (id) => !state.corp.archives.includes(id) && allowed.has(id),
    ).length,
  });
  function walk(
    s: GameState,
    touched: Set<string>,
    milestones: number[],
    depth = 0,
  ): RunnerKnownAccessTree {
    if (depth > 128) {
      exhausted = true;
      return unknown("response_window");
    }
    if (exhausted) return unknown("response_window");
    if (
      s.winner ||
      !s.run ||
      (!s.run.accessedCardId && touched.size >= knownAccessCount!)
    )
      return result(s, touched, milestones);
    if ((s.pendingChoice?.side ?? s.activeSide) !== "runner")
      return unknown("response_window");
    const pending = s.pendingChoice;
    let actions: { action: LegalAction; optionId?: string }[];
    if (pending) {
      if (
        !isChoiceSourceOf(
          pending.source,
          "v120.event_modification.automatic_tag_avoidance",
          "v120.event_modification.avoid",
          "v120.event_modification.increase",
          "v120.event_modification.interrupt",
          "v120.event_modification.prevent",
          "v120.event_modification.trash_targets",
        ) ||
        pending.kind !== "select_option" ||
        pending.side !== "runner" ||
        pending.minSelections !== 1 ||
        pending.maxSelections !== 1
      )
        return unknown("response_window");
      const resolution = offers(s).find((a) => a.type === "resolve_choice");
      if (!resolution) throw Error("private_rd_order_prevention_offer_missing");
      actions = pending.options
        .filter((o) => o.selectable !== false)
        .map((o) => ({ action: resolution, optionId: o.id }));
    } else {
      const current =
        s.run.accessedCardId ??
        s.run.breach?.queue[s.run.breach.currentIndex]?.cardInstanceId;
      if (!current || !allowed.has(current)) return unknown("unknown_access");
      actions = offers(s)
        .filter((a) =>
          [
            "access_card",
            "steal_agenda",
            "decline_trash",
            "trash_accessed_card",
          ].includes(a.type),
        )
        .map((action) => ({ action }));
      if (!actions.length) return unknown("response_window");
    }
    const children = actions.map((step) => {
      const execute = (at: GameState) => {
        if (++transitions > MAX_TRANSITIONS) {
          exhausted = true;
          return;
        }
        return projectLegalActionForQuote(
          at,
          step.action,
          step.optionId
            ? {
                choiceId: pending!.choiceId,
                selectedOptionIds: [step.optionId],
              }
            : undefined,
        );
      };
      const next = execute(s);
      if (!next) return unknown("response_window");
      const continueAfter = (after: GameState) => {
        const expectedRd = ["steal_agenda", "trash_accessed_card"].includes(
          step.action.type,
        )
          ? s.corp.rd.filter((id) => id !== s.run?.accessedCardId)
          : s.corp.rd;
        if (
          JSON.stringify(after.runner.stack) !==
            JSON.stringify(s.runner.stack) ||
          JSON.stringify(after.corp.hq) !== JSON.stringify(s.corp.hq) ||
          JSON.stringify(after.corp.rd) !== JSON.stringify(expectedRd)
        )
          return unknown("new_information");
        const nextTouched = new Set(touched);
        if (step.action.type === "access_card") {
          const id =
            s.run!.breach?.queue[s.run!.breach.currentIndex]?.cardInstanceId;
          if (id && prefix.has(id)) nextTouched.add(id);
        }
        const points =
          nextTouched.size > milestones.length &&
          (!after.run?.accessedCardId || after.winner)
            ? [...milestones, agendaPoints(after, "runner")]
            : milestones;
        return walk(after, nextTouched, points, depth + 1);
      };
      if (next.randomCounter !== s.randomCounter) {
        const possibilities = knownAccessDamageOutcomes(s, next, execute);
        if (!possibilities?.length) return unknown("new_information");
        return {
          kind: "chance" as const,
          children: possibilities.map(continueAfter),
        };
      }
      return continueAfter(next);
    });
    return { kind: "runner_choice", children };
  }
  function enumerate(head: string[], remaining: string[]): void {
    if (exhausted) return;
    if (head.length === knownAccessCount || !remaining.length) {
      const order = [...head, ...remaining];
      if (++transitions > MAX_TRANSITIONS) {
        exhausted = true;
        return;
      }
      const start = reorder(order);
      outcomes.push({
        order,
        result:
          start.randomCounter !== state.randomCounter
            ? unknown("new_information")
            : walk(start, new Set(), []),
      });
      return;
    }
    for (const id of remaining)
      enumerate(
        [...head, id],
        remaining.filter((other) => other !== id),
      );
  }
  enumerate([], ids);
  if (exhausted)
    return { ...frame, complete: false, reason: "projection_budget" };
  return { ...frame, complete: true, knownAccessCount, outcomes };
}
