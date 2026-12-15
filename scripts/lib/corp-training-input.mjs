import assert from "node:assert/strict";

// The only admissible model input is the frozen, pre-commitment v2 request.
// Reject schema drift, including nested fields. Never project a debug object.
const fields = {
  "": "schema context alternatives",
  context: "deck intent pointsToWin position tools",
  "context.deck": "automatic external reviewed",
  "context.deck.automatic": "opportunities primary secondary",
  "context.deck.automatic.opportunities":
    "budget goal minCopies missing reconsider scarce sharesToolsWith",
  "context.deck.reviewed":
    "avoidUnfundedDiscard economyAgendaFirst exposedBankLimit opening preferFourAdvanceWindow raceAfterFreePass reuseFinancedFort",
  "context.deck.external": "source revision hypotheses",
  "context.deck.external.hypotheses": "goal reconsiderOn",
  "context.tools": "goal groups",
  "context.tools.groups": "inDeck inHand name",
  "context.intent": "active decisions phase reserve",
  "context.intent.reserve": "available kind required satisfied",
  "context.position":
    "centralPressureEvents clicks corpCredits corpPoints hqAgendas hqCards hqIce hqOperations hqPressure ice installRezOnlyCredits installedAgendas installedCardsKnownToRunner rdCards rdPressure remoteEventShare remoteForts remotePressure remotePressureEvents rezzedIce runnerCredits runnerEventPlays runnerHandSize runnerInstalls runnerPoints runnerRunStarts runnerTags turnSerial visibleBreakers visibleRigCards",
  alternatives:
    "role provider site investment immediate score remote defense protection economy funding hand ambush virus punish horizon forecast",
  "alternatives.immediate": "clicks credits agendaPoints",
  "alternatives.funding": "balance gain kind remaining target",
  "alternatives.forecast":
    "benefits boundary remainingClicks remainingCredits reserve steps values",
  "alternatives.forecast.steps": "provider role use",
  "alternatives.forecast.remainingCredits": "maximum minimum",
  "alternatives.forecast.remainingClicks": "maximum minimum",
  "alternatives.forecast.reserve": "requiredClicks requiredCredits",
  "alternatives.forecast.benefits": "amount dimension kind",
  "alternatives.score":
    "advances afterDefense closeout credits deadline direct fundingGap phase points pressure response runnerMatchPoint timing",
  "alternatives.score.timing":
    "advancesRequired agendaClicks agendaCredits guaranteedNext maximumNow",
  "alternatives.score.afterDefense": "clicks credits",
  "alternatives.score.response.afterStop":
    "beforeRetry clicks credits preparationClicks withInstall",
  "alternatives.defense": "kind phase pressure",
  "alternatives.hand": "agendas limit phase size",
  "alternatives.remote": "available need phase recoveryTurns",
  "alternatives.protection":
    "access funded protectsScore requiredClicks requiredCredits rez",
  "alternatives.protection.access": "denominator numerator",
  "alternatives.ambush": "phase plannedAdvances known compromised",
  "alternatives.virus": "counters critical drawRescue",
  "alternatives.punish": "phase guarantee terminal route",
  "alternatives.punish.route": "clicks credits response",
};
function validate(path, value) {
  if (value === null || typeof value === "boolean") return;
  if (typeof value === "number") {
    assert(Number.isFinite(value), "corp_training:nonfinite");
    return;
  }
  if (typeof value === "string") {
    assert(
      /^[a-z][a-z0-9._-]*$/i.test(value) &&
        !/^([cr][0-9]+|[a-f0-9]{24,}|standard_|ng-learn-)/i.test(value),
      "corp_training:identifier:" + path,
    );
    return;
  }
  if (Array.isArray(value)) {
    for (const element of value) validate(path, element);
    return;
  }
  assert(
    value && Object.getPrototypeOf(value) === Object.prototype,
    "corp_training:object:" + path,
  );
  let spec = fields[path];
  if (path === "alternatives.forecast.values") {
    for (const [key, n] of Object.entries(value)) {
      assert(
        [
          // The planner's pre-choice utility for punish and ambush lines.
          "terminal_outcome",
          "agenda_progress",
          "continuity",
          "defense",
          "economy",
          "flexibility",
          "hand_quality",
          "risk",
        ].includes(key) && Number.isFinite(n),
        "corp_training:dimension:" + key,
      );
    }
    return;
  }
  if (path === "alternatives.score.response")
    spec = ["repeat_open", "single_attempt_at_most"].includes(value.scope)
      ? "scope basicClicks afterStop publicPreparations unseenInstallPossible"
      : "scope";
  assert(spec, "corp_training:unrecognized:" + path);
  assert.deepEqual(
    Object.keys(value).sort(),
    spec.split(" ").sort(),
    "corp_training:fields:" + path,
  );
  for (const [k, v] of Object.entries(value))
    validate(path ? path + "." + k : k, v);
}
export function checkCorpTrainingInput(input) {
  assert.equal(input?.schema, "corp-strategy-options-v2");
  validate("", input);
  const { context, alternatives } = input;
  assert(Number.isSafeInteger(context.pointsToWin) && context.pointsToWin > 0);
  assert(
    context.deck.automatic &&
      Array.isArray(context.tools) &&
      context.intent.reserve,
  );
  assert(
    Number.isSafeInteger(context.position.clicks) &&
      context.position.clicks >= 0,
  );
  assert(Array.isArray(alternatives) && alternatives.length >= 2);
  for (const o of alternatives) {
    assert(
      [
        "score",
        "remote",
        "defense",
        "economy",
        "hand",
        "ambush",
        "purge",
        "punish",
      ].includes(o.role),
    );
    assert(o.forecast.steps.length > 0 && o.forecast.steps[0].role === o.role);
    for (const amount of Object.values(o.immediate))
      assert(Number.isSafeInteger(amount) && amount >= 0);
  }
  return input;
}
