import type { CorpDecisionObservation } from "../plans/corp-decision-observation";
import type { CorpStrategicInput } from "../plans/corp-strategy-choice";
import { compareLinearEndings } from "./corp-linear-comparison";

type Preview = CorpDecisionObservation["previews"][number];

// Re-price only already visited, measured turn ends. The search owner
// retains its order, legal bindings and budget. Never join by action or
// by after-state alone: different providers may reach the same endpoint.
export function compareLinearSearch(
  input: CorpStrategicInput,
  previews: readonly Preview[],
  fixed: ReturnType<typeof compareLinearEndings>,
) {
  if (!input.portfolio || !fixed.rows || fixed.extra !== 0) return null;
  if (previews.some((p) => p.stop === "game_over")) return null;
  const ends = previews.flatMap((p, index) => {
    if (p.stop !== "turn_complete" || !p.position?.after.attack) return [];
    const option = input.alternatives[p.option];
    const o = option?.outlook;
    if (
      !option ||
      !o ||
      p.value === null ||
      p.path.length !== p.followUps.length + 1
    )
      throw Error("corp_linear:unbound_preview");
    const { role, provider } = option;
    return [
      {
        index,
        preview: p,
        facts: {
          role,
          provider,
          outlook: {
            before: o.before,
            after: p.position.after,
            limited: o.limited,
            stop: p.stop,
          },
        },
      },
    ];
  });
  const result = compareLinearEndings(
    input.context.pointsToWin,
    ends.map((e) => e.facts),
    0,
  );
  if (!result.rows) return null;
  const values = result.rows;
  const fixedRows = fixed.rows;
  const groups = input.alternatives.map(({ outlook }, option) => {
    const entries = ends.flatMap(({ index, preview }, i) =>
      preview.option === option
        ? [
            {
              index,
              value: values[i]!.total,
              components: values[i]!.components,
            },
          ]
        : [],
    );
    const retained = previews
      .map((p) => p.option === option && p.preferred)
      .lastIndexOf(true);
    const chosen = previews[retained];
    const slot = entries.find((r) => r.index === retained);
    if (
      !outlook ||
      !chosen ||
      !slot ||
      slot.value !== fixedRows[option]?.total ||
      JSON.stringify(chosen.path) !==
        JSON.stringify(outlook.steps.map((s) => s.type)) ||
      JSON.stringify(chosen.position?.after) !== JSON.stringify(outlook.after)
    )
      throw Error("corp_linear:retained_preview");

    const highest = Math.max(...entries.map((r) => r.value));
    const leaders = entries
      .filter((r) => highest - r.value <= 1e-9)
      .map((r) => r.index);
    const open = previews.flatMap((p, i) =>
      p.option === option &&
      p.stop === "turn_complete" &&
      !p.position?.after.attack
        ? [i]
        : [],
    );
    return {
      option,
      retained,
      entries,
      open,
      leaders,
      first: leaders[0]!,
      highest,
      gain: highest - slot.value,
    };
  });
  const maximum = Math.max(...groups.map((g) => g.highest));
  const leaders = groups
    .filter((g) => maximum - g.highest <= 1e-9)
    .map((g) => g.option);
  return { groups, leaders };
}
