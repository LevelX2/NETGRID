import { actionCreditCost } from "../../runtime/action-cost";
import {
  corpIceRezPaymentBalance,
  type AiDecisionInput,
  type CorpIceRezPaymentQuote,
  type CorpIceRezPaymentSelection,
  type LegalAction,
} from "@netgrid/shared";
import {
  validateCorpIceRezPaymentFacts,
  validateCorpIceRezPaymentQuote,
} from "../../actions/corp-ice-rez-payment-facts";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";

export type CorpDefenseIceRezPayment = Readonly<{
  quote: CorpIceRezPaymentQuote;
  selection: readonly CorpIceRezPaymentSelection[];
  regularCredits: number;
}>;

/** Defense allocates only optional purpose credits after Engine-bound compulsory
 * contributions. Exposed optional pools precede other optional pools. */
export function allocateCurrentIceRezPayment(
  input: AiDecisionInput,
  quote: CorpIceRezPaymentQuote,
  normalCredits = input.playerView.own.credits,
): CorpDefenseIceRezPayment | undefined {
  if (
    input.side !== "corp" ||
    quote.stateVersion !== input.playerView.stateVersion ||
    quote.regularCreditsAvailable !== normalCredits
  )
    return undefined;
  const discount = quote.derezDiscount;
  if (discount) {
    const source = input.playerView.servers
      .find((s) => s.id === discount.sourceServerId)
      ?.root.find((c) => c.instanceId === discount.sourceCardInstanceId);
    const donor = input.playerView.servers
      .find((s) => s.id === discount.donorServerId)
      ?.ice.find((c) => c.instanceId === discount.donorIceInstanceId);
    if (
      input.playerView.run?.runId !== discount.runId ||
      !source?.known ||
      source.definitionId !== discount.sourceDefinitionId ||
      source.rezzed !== true ||
      source.maintenance ||
      !donor?.known ||
      donor.definitionId !== discount.donorDefinitionId ||
      donor.rezzed !== true ||
      donor.maintenance ||
      donor.rezCost !== discount.donorPrintedRezCredits ||
      !planningCardByDefinitionId(
        discount.sourceDefinitionId,
      )?.engine.fortRunWindows?.some(
        (w) =>
          w.capabilityKey === discount.sourceCapabilityKey &&
          w.kind === "derez_other_fort_ice_for_rez_discount",
      ) ||
      discount.donorServerId === quote.serverId
    )
      return undefined;
  }
  const server = input.playerView.servers.find((s) => s.id === quote.serverId);
  const target = server?.ice.find(
    (i) => i.instanceId === quote.targetCardInstanceId,
  );
  if (
    !target?.known ||
    target.definitionId !== quote.targetDefinitionId ||
    target.rezzed !== false
  )
    return undefined;
  const ownSources = [
    ...input.playerView.own.scoreArea,
    ...input.playerView.servers.flatMap((s) => s.root),
  ];
  for (const s of quote.sources) {
    const source = ownSources.find(
      (c) => c.instanceId === s.sourceCardInstanceId,
    );
    if (
      !source?.known ||
      source.definitionId !== s.sourceDefinitionId ||
      source.controller !== "corp" ||
      source.maintenance ||
      (source.counters?.bit ?? 0) !== s.available ||
      (s.availability === "corp_scored"
        ? !input.playerView.own.scoreArea.includes(source)
        : s.availability !== "corp_rezzed_root" ||
          source.rezzed !== true ||
          !input.playerView.servers.some((server) =>
            server.root.includes(source),
          ))
    )
      return undefined;
  }
  const automatic = corpIceRezPaymentBalance(quote, []);
  if (!automatic) return undefined;
  let remaining = automatic.regularCredits;
  const selection: CorpIceRezPaymentSelection[] = [];
  const ordered = quote.sources
    .filter((s) => s.automaticAmount === undefined)
    .sort(
      (a, b) =>
        Number(b.availability === "corp_rezzed_root") -
          Number(a.availability === "corp_rezzed_root") ||
        a.sourceCardInstanceId.localeCompare(b.sourceCardInstanceId),
    );
  for (const source of ordered) {
    const amount = Math.min(remaining, source.available);
    if (amount > 0)
      selection.push({
        sourceCardInstanceId: source.sourceCardInstanceId,
        amount,
      });
    remaining -= amount;
  }
  const balance = corpIceRezPaymentBalance(quote, selection);
  return balance?.canPay
    ? { quote, selection, regularCredits: balance.regularCredits }
    : undefined;
}

export function currentDefenseIceRezPayment(
  input: AiDecisionInput,
  action: LegalAction,
): CorpDefenseIceRezPayment | undefined {
  const q = validateCorpIceRezPaymentQuote(action);
  const prior =
    action.type === "play_operation"
      ? actionCreditCost(action)
      : 0;
  return q
    ? allocateCurrentIceRezPayment(
        input,
        q,
        input.playerView.own.credits - prior,
      )
    : undefined;
}

export function currentDefenseIceRezPaymentChoice(
  input: AiDecisionInput,
): CorpDefenseIceRezPayment | undefined {
  const choice = input.playerView.pendingChoice;
  const q = validateCorpIceRezPaymentFacts(choice?.corpIceRezPayment);
  if (
    !choice ||
    choice.side !== "corp" ||
    choice.source !== "corp.ice_rez_payment" ||
    choice.stateVersion !== input.playerView.stateVersion ||
    choice.kind !== "select_option" ||
    !q ||
    choice.sourceCardInstanceId !== q.targetCardInstanceId ||
    choice.sourceCardDefinitionId !== q.targetDefinitionId ||
    choice.minSelections !== 0 ||
    choice.maxSelections !==
      q.sources.filter((s) => s.automaticAmount === undefined).length ||
    choice.options.length !==
      q.sources.filter((s) => s.automaticAmount === undefined).length ||
    choice.options.some((o) => {
      const s = o.metadata?.corpIceRezPaymentSource;
      return (
        !s ||
        s.automaticAmount !== undefined ||
        o.selectable === false ||
        o.id !== `ice_rez_credit:${s.sourceCardInstanceId}` ||
        JSON.stringify(
          q.sources.find(
            (qs) => qs.sourceCardInstanceId === s.sourceCardInstanceId,
          ),
        ) !== JSON.stringify(s)
      );
    })
  )
    return undefined;
  return allocateCurrentIceRezPayment(input, q);
}
