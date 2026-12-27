import { planInstanceIdForProposal } from "../plans/plan-instance";
import type { CorpStrategyBatch } from "./corp-strategy-recorder";
import { planPriceSlots, type PlanExecution } from "./corp-plan-competition";
import { leadingPlanPrices } from "./corp-plan-ranking";

type Frame = CorpStrategyBatch["windows"][number];
type Receipt = NonNullable<
  NonNullable<Frame["domain"]>["search"]["strategicChoice"]
>;

type Observation = NonNullable<Frame["observation"]>;
type Outlook = NonNullable<Receipt["options"][number]["outlook"]>;

export function matchesPlanPreview(
  p: Observation["previews"][number],
  option: number,
  outlook: Outlook,
  followUps: readonly { source: string; server: string | null }[],
) {
  return (
    p.option === option &&
    p.stop === outlook.stop &&
    JSON.stringify(p.path) ===
      JSON.stringify(outlook.steps.map((s) => s.type)) &&
    JSON.stringify(p.followUps) === JSON.stringify(followUps) &&
    JSON.stringify(p.position?.after) === JSON.stringify(outlook.after)
  );
}

// The planner already priced the endings. Bind its original slots to the
// commands actually applied, including a confirmed prefix before replanning.
function executionOf(
  batch: CorpStrategyBatch,
  c: Receipt,
  execution: PlanExecution,
) {
  const windows = batch.study.agendaWindows;
  const start = windows.findIndex((a) => a.actionIndex === c.index);
  const observation = batch.windows[start]?.observation;
  const followUps = observation?.plannedFollowUps;
  const outlook = c.options[c.selected]!.outlook;
  const visit =
    outlook &&
    followUps &&
    observation?.previews.findIndex((p) =>
      matchesPlanPreview(p, c.selected, outlook, followUps),
    );
  const { expectedSteps, confirmedSteps, status } = execution;
  if (
    !outlook ||
    !followUps ||
    visit === undefined ||
    visit < 0 ||
    followUps.length + 1 !== expectedSteps ||
    outlook.steps.length !== expectedSteps ||
    !Number.isSafeInteger(confirmedSteps) ||
    confirmedSteps < 1 ||
    confirmedSteps > expectedSteps ||
    !["prefix", "confirmed", "replanned"].includes(status) ||
    (status === "confirmed") !== (confirmedSteps === expectedSteps)
  )
    throw Error("corp_explanation:plan_execution");
  const last = windows[start + confirmedSteps - 1];
  if (
    status !== "confirmed" &&
    (status === "prefix") !==
      (last?.stateHashAfter === batch.study.finalStateHash)
  )
    throw Error("corp_explanation:plan_execution");
  for (let i = 0; i < confirmedSteps; i++) {
    const actual = windows[start + i];
    const command = batch.windows[start + i]?.observation?.legal.find(
      (a) => a.action === actual?.actionId,
    );
    if (
      !actual ||
      actual.actionIndex !== c.index + i ||
      actual.stateVersion !== c.version + i ||
      actual.turnSerial !== windows[start]?.turnSerial ||
      actual.selection !== "direct" ||
      actual.actionType !== outlook.steps[i]!.type ||
      (i > 0 &&
        (command?.source !== followUps[i - 1]!.source ||
          command.site !== followUps[i - 1]!.server))
    )
      throw Error("corp_explanation:plan_execution");
  }
  return { ...execution, preview: visit, followUps };
}

function checkPaths(c: Receipt, observation: Observation) {
  const p = c.paths;
  if (!p) return;
  const n = c.options.length;
  const rows = c.competition?.rows;
  if (
    !rows ||
    rows.length !== n ||
    p.selected.length !== n ||
    p.original.length !== n ||
    p.scores.length !== n + p.extra.length ||
    p.extra.some(
      ({ option, outlook, followUps }, j) =>
        !rows[option] ||
        !observation.previews.some((v) =>
          matchesPlanPreview(v, option, outlook, followUps),
        ) ||
        (p.selected[option] === n + j &&
          c.selected === option &&
          observation.plannedFollowUps &&
          JSON.stringify(observation.plannedFollowUps) !==
            JSON.stringify(followUps)),
    )
  )
    throw Error("corp_explanation:competition_paths");
  for (const row of rows) {
    const i = row.index;
    const slot = p.selected[i]!;
    const slots = [
      i,
      ...p.extra.flatMap((e, j) => (e.option === i ? [n + j] : [])),
    ];
    const outlook = slot < n ? p.original[slot] : p.extra[slot - n]?.outlook;
    if (
      !slots.includes(slot) ||
      !outlook ||
      p.scores[slot] !== row.total ||
      JSON.stringify(outlook) !== JSON.stringify(c.options[i]!.outlook) ||
      row.endings?.length !== slots.length ||
      slots.some((k, j) => p.scores[k] !== row.endings![j]!.total)
    )
      throw Error("corp_explanation:competition_paths");
  }
}

// A card supporting a score can occupy a different site. Match its own
// installation to the command and its purpose to the final score project.
function matchesInstallation(
  w: Frame,
  binding: Receipt["bindings"][number],
  option: Receipt["options"][number],
  action: Observation["legal"][number],
) {
  if (
    option.role !== "score" ||
    (option.provider !== "hand" && option.provider !== "economy")
  )
    return action.site === binding.site;
  const parent = w.domain?.final.find(
    (p) =>
      planInstanceIdForProposal({
        moduleId: "corp.score_agenda",
        dedupeKey: p.project,
      }) === binding.root,
  );
  if (!parent || parent.fort !== binding.site) return false;
  const support =
    option.provider === "hand"
      ? parent.setup?.need === binding.need &&
        parent.setup.action === binding.action &&
        parent.setup.source === action.source
      : w.domain?.resources.admittedIncome.some(
          (n) =>
            n.parent?.module === "corp.score_agenda" &&
            n.parent.plan === binding.root &&
            n.parent.need === binding.need &&
            n.actions.includes(binding.action) &&
            planInstanceIdForProposal({
              moduleId: "corp.economy",
              dedupeKey: n.id,
            }) === binding.plan,
        );
  const step = w.domain?.resources.steps.find(
    (s) => s.actionId === binding.action,
  );
  return (
    support &&
    step?.version === w.before.stateVersion &&
    step.type === action.type &&
    step.source === action.source &&
    step.fort === action.site
  );
}

// A plan competition has its own receipt. A missing full vector can mean
// a partial decision, a tie, a veto, or a wholly open comparison.
export function explainPlanCompetition(
  batch: CorpStrategyBatch,
  w: Frame,
  c: Receipt,
) {
  const mode = w.observation?.procedure;
  const receipt = c.competition;
  const records =
    batch.planExecutions?.filter((x) => x.index === w.index) ?? [];
  if (!receipt) {
    if (
      records.length ||
      (mode === "plan_competition" && !c.block) ||
      (mode &&
        (c.values || w.observation?.scoring || c.selected !== c.reference))
    )
      throw Error("corp_explanation:missing_competition");
    return null;
  }
  if (
    mode !== "plan_competition" ||
    c.block ||
    w.observation?.scoring ||
    c.paths?.measured ||
    c.measuredTrial ||
    c.agendaAfterIce ||
    c.bindings.some(
      (binding, i) =>
        !w.observation!.legal.some(
          (a) =>
            a.action === binding.action &&
            a.type === c.options[i]!.forecast.steps[0]?.use &&
            (a.type !== "install_card" ||
              matchesInstallation(w, binding, c.options[i]!, a)),
        ),
    )
  )
    throw Error("corp_explanation:competition_binding");
  const { rows, leaders, reason } = receipt;
  const hidden = "hidden" in receipt ? receipt.hidden : [];
  const decided = reason === "change" || reason === "reference";
  const {
    slots,
    boundary,
    hidden: expectedHidden,
  } = planPriceSlots(c.options, c.reference);
  const full = decided && rows?.length === c.options.length;
  if (
    (reason === "restricted_credits"
      ? hidden.length > 0 || !!rows
      : JSON.stringify(hidden) !== JSON.stringify(expectedHidden) ||
        (boundary
          ? reason !== boundary || !!rows
          : [
              "limited",
              "open_reference",
              "single_known",
              "conditional_access",
              "unpriced_punish_effect",
            ].includes(reason))) ||
    (reason === "conditional_reference" && !rows) ||
    (rows &&
      (rows.length < 2 ||
        rows.length !== slots.length ||
        slots.includes(c.reference) === (reason === "conditional_reference") ||
        rows.some((row, j) => {
          const sum = Object.values(row.components).reduce((a, b) => a + b, 0);
          return (
            row.index !== slots[j] ||
            !Number.isFinite(row.total) ||
            (row.endings &&
              !row.endings.some(
                (end) =>
                  end.total === row.total &&
                  JSON.stringify(end.path) ===
                    JSON.stringify(
                      c.options[row.index]!.outlook?.steps.map((s) => s.type),
                    ),
              )) ||
            !Number.isFinite(sum) ||
            Math.abs(sum - row.total) > 1e-9
          );
        }))) ||
    !!c.values !== full ||
    c.values?.some((v, i) => v !== rows?.[i]?.total)
  )
    throw Error("corp_explanation:competition_prices");
  const top = rows ? leadingPlanPrices(rows).map((r) => r.index) : [];
  const tie = "tieBreak" in receipt ? receipt.tieBreak : undefined;
  if (
    JSON.stringify(tie?.linearLeaders ?? leaders) !== JSON.stringify(top) ||
    (tie &&
      (top.length < 2 ||
        !top.includes(tie.selected) ||
        leaders.length !== 1 ||
        leaders[0] !== tie.selected)) ||
    records.length !== Number(decided) ||
    !!w.observation?.plannedFollowUps !== decided ||
    (rows === null
      ? leaders.length || decided || reason === "tie"
      : !leaders.length ||
        (reason !== "conditional_reference" &&
          (reason === "tie") !== leaders.length > 1)) ||
    (reason === "change"
      ? c.selected === c.reference || c.selected !== leaders[0]
      : c.selected !== c.reference) ||
    (reason === "reference" && c.reference !== leaders[0])
  )
    throw Error("corp_explanation:competition_selection");
  checkPaths(c, w.observation!);
  return {
    ...receipt,
    scope: !rows
      ? ("open" as const)
      : rows.length < c.options.length
        ? ("partial" as const)
        : ("complete" as const),
    execution: records[0] ? executionOf(batch, c, records[0]) : null,
  };
}
