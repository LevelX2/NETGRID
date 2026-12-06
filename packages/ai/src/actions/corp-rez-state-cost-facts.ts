import type {
  AiDecisionInput,
  CorpRezStateCostQuote,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import { validateCorpIceRezPaymentQuote } from "./corp-ice-rez-payment-facts";
import { actionMatchesCurrentDecision } from "./current-legal-action";

const fail = (): never => {
  throw Error("corp_rez_state_cost_quote_unbound");
};
const text = (v: unknown): v is string => typeof v === "string" && v.length > 0;
const integer = (v: unknown) => Number.isSafeInteger(v) && Number(v) >= 0;

/** Copy only current contract fields; VisibleCard projection remains at the
 * common DTO boundary rather than a second interpretation of card rules. */
export function sanitizeCorpRezStateCostQuote(
  action: LegalAction,
  card: (value: VisibleCard) => VisibleCard,
): CorpRezStateCostQuote | undefined {
  const q = action.corpRezStateCostQuote;
  const required = validateCorpIceRezPaymentQuote(action)?.derezDiscount;
  if (!q) {
    if (required) return fail();
    return;
  }
  if (
    q.schemaVersion !== 1 ||
    q.actionId !== action.actionId ||
    q.stateVersion !== action.expiresAtStateVersion ||
    !integer(q.stateVersion) ||
    !integer(q.runId) ||
    !text(q.sourceCardInstanceId) ||
    !text(q.donorIceInstanceId) ||
    q.targetIceInstanceId !== action.source ||
    q.scope !==
      "after_state_costs_and_target_rez_before_credit_payment_and_responses" ||
    !required ||
    required.sourceCardInstanceId !== q.sourceCardInstanceId ||
    required.donorIceInstanceId !== q.donorIceInstanceId ||
    required.runId !== q.runId
  )
    return fail();
  const frame = {
    schemaVersion: 1 as const,
    actionId: q.actionId,
    stateVersion: q.stateVersion,
    runId: q.runId,
    sourceCardInstanceId: q.sourceCardInstanceId,
    donorIceInstanceId: q.donorIceInstanceId,
    targetIceInstanceId: q.targetIceInstanceId,
    scope: q.scope,
  };
  if (q.complete === false) {
    if (
      ![
        "post_rez_projection_unavailable",
        "unproven_runner_visibility",
        "unresolved_automatic_credit_gain",
      ].includes(q.reason)
    )
      return fail();
    return { ...frame, complete: false, reason: q.reason };
  }
  if (
    q.complete !== true ||
    !Array.isArray(q.servers) ||
    !Array.isArray(q.runnerRig) ||
    q.servers.some((s) => !s || typeof s !== "object") ||
    new Set(q.servers.map((s) => s.id)).size !== q.servers.length
  )
    return fail();
  const projectCard = (value: VisibleCard) => {
    if (
      !value ||
      !value.known ||
      !text(value.instanceId) ||
      !integer(value.definitionId) ||
      (value.strength !== undefined && !Number.isSafeInteger(value.strength))
    )
      return fail();
    return card(value);
  };
  return {
    ...frame,
    complete: true,
    runnerRig: q.runnerRig.map(projectCard),
    servers: q.servers.map((s) => {
      if (!text(s.id) || !Array.isArray(s.ice) || !Array.isArray(s.root))
        return fail();
      return {
        id: s.id,
        ice: s.ice.map(projectCard),
        root: s.root.map(projectCard),
      };
    }),
  };
}

/** Strict current-frame binding. Projected numbers come exclusively from the
 * Engine; only identities, geometry and the declared transition are checked. */
export function currentCorpRezStateCostFacts(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const q = sanitizeCorpRezStateCostQuote(action, (c) => c);
  const payment = validateCorpIceRezPaymentQuote(action);
  if (!q) {
    if (payment?.derezDiscount) return fail();
    return;
  }
  if (
    input.side !== "corp" ||
    action.side !== "corp" ||
    action.type !== "rez_ice" ||
    !actionMatchesCurrentDecision(input, action) ||
    q.actionId !== action.actionId ||
    q.stateVersion !== input.playerView.stateVersion ||
    q.runId !== input.playerView.run?.runId ||
    q.targetIceInstanceId !== action.source ||
    q.sourceCardInstanceId !== payment?.derezDiscount?.sourceCardInstanceId ||
    q.donorIceInstanceId !== payment.derezDiscount.donorIceInstanceId
  )
    return fail();
  if (!q.complete) return q;
  if (q.servers.length !== input.playerView.servers.length) return fail();
  for (const projected of q.servers) {
    const actual = input.playerView.servers.find((s) => s.id === projected.id);
    if (!actual) return fail();
    for (const zone of ["ice", "root"] as const) {
      if (projected[zone].length !== actual[zone].length) return fail();
      projected[zone].forEach((c, i) => {
        const before = actual[zone][i];
        if (
          !c.known ||
          !before?.known ||
          c.instanceId !== before.instanceId ||
          c.definitionId !== before.definitionId ||
          c.controller !== "corp" ||
          (zone === "ice" && c.rezzed && !c.effectiveRunQuote)
        )
          fail();
      });
    }
  }
  const board = q.servers.flatMap((s) => [...s.root, ...s.ice]);
  if (
    board.find((c) => c.instanceId === q.sourceCardInstanceId)?.maintenance !==
      true ||
    board.find((c) => c.instanceId === q.donorIceInstanceId)?.rezzed !==
      false ||
    board.find((c) => c.instanceId === q.targetIceInstanceId)?.rezzed !== true
  )
    return fail();
  const rig = input.playerView.opponent.rig ?? [];
  if (
    q.runnerRig.length !== rig.length ||
    q.runnerRig.some(
      (c, i) =>
        !c.known ||
        c.instanceId !== rig[i]?.instanceId ||
        c.definitionId !== rig[i]?.definitionId,
    )
  )
    return fail();
  return q;
}
