import type { VisibleEffectiveSubroutine } from "@netgrid/shared";
import type { AppLocale } from "./locale";

const messages = {
  de: {
    end: "Beende den Run.",
    pay: (n: number) =>
      `Beende den Run, es sei denn, der Runner zahlt ${n} ${n === 1 ? "Credit" : "Credits"}.`,
    gain: (n: number) =>
      `Die Korp erhält ${n} ${n === 1 ? "Credit" : "Credits"}.`,
    lose: (n: number) =>
      `Der Runner verliert bis zu ${n} ${n === 1 ? "Credit" : "Credits"}.`,
    tag: (n: number) => `Der Runner erhält ${n} ${n === 1 ? "Tag" : "Tags"}.`,
    trace: (n: number, tags: number) =>
      `Trace ${n}. Bei Erfolg erhält der Runner ${tags} ${tags === 1 ? "Tag" : "Tags"}.`,
    hardwareTrace: (n: number, damage: number) =>
      `Trace ${n}. Bei Erfolg: Beende den Run, trashe eine Hardware und verursache ${damage} Fleischschaden. Dieser Schaden kann nicht verhindert werden.`,
    trash: "Trashe 1 offen installiertes Runnerprogramm.",
  },
  en: {
    end: "End the run.",
    pay: (n: number) =>
      `End the run unless the Runner pays ${n} ${n === 1 ? "credit" : "credits"}.`,
    gain: (n: number) =>
      `The Corp gains ${n} ${n === 1 ? "credit" : "credits"}.`,
    lose: (n: number) =>
      `The Runner loses up to ${n} ${n === 1 ? "credit" : "credits"}.`,
    tag: (n: number) => `The Runner takes ${n} ${n === 1 ? "tag" : "tags"}.`,
    trace: (n: number, tags: number) =>
      `Trace ${n}. If successful, the Runner takes ${tags} ${tags === 1 ? "tag" : "tags"}.`,
    hardwareTrace: (n: number, damage: number) =>
      `Trace ${n}. If successful, end the run, trash a piece of hardware, and do ${damage} meat damage. This damage cannot be prevented.`,
    trash: "Trash 1 face-up installed Runner program.",
  },
  fr: {
    end: "Mettez fin au piratage.",
    pay: (n: number) =>
      `Mettez fin au piratage, sauf si le Runner paie ${n} ${n === 1 ? "crédit" : "crédits"}.`,
    gain: (n: number) =>
      `La Corpo gagne ${n} ${n === 1 ? "crédit" : "crédits"}.`,
    lose: (n: number) =>
      `Le Runner perd jusqu’à ${n} ${n === 1 ? "crédit" : "crédits"}.`,
    tag: (n: number) => `Le Runner reçoit ${n} ${n === 1 ? "tag" : "tags"}.`,
    trace: (n: number, tags: number) =>
      `Trace ${n}. En cas de réussite, le Runner reçoit ${tags} ${tags === 1 ? "tag" : "tags"}.`,
    hardwareTrace: (n: number, damage: number) =>
      `Trace ${n}. En cas de réussite, mettez fin au piratage, effacez une carte Matériel et infligez ${damage} dégâts physiques. Ces dégâts ne peuvent pas être prévenus.`,
    trash: "Effacez 1 programme du Runner installé face visible.",
  },
};

function amount(value: number | undefined): number {
  if (!Number.isSafeInteger(value) || value! < 0)
    throw new Error("subroutine_tooltip_amount_missing");
  return value!;
}

/** These primitives have complete public mechanical facts; no card-text parsing. */
export function primitiveSubroutineTooltip(
  routine: VisibleEffectiveSubroutine,
  locale: AppLocale,
): string | undefined {
  const text = messages[locale];
  switch (routine.type) {
    case "end_the_run":
      return text.end;
    case "end_the_run_unless_runner_pays":
      return text.pay(amount(routine.amount));
    case "corp_gain_credit":
      return text.gain(amount(routine.amount));
    case "runner_lose_credits":
      return text.lose(amount(routine.amount));
    case "give_runner_tag":
      return text.tag(amount(routine.amount));
    case "initiate_trace":
      if (
        routine.traceSuccessEffect?.type ===
        "end_run_trash_hardware_and_unpreventable_meat_damage"
      )
        return text.hardwareTrace(
          amount(routine.traceLimit),
          amount(routine.traceSuccessEffect.amount),
        );
      if (!routine.textSource && routine.traceSuccessEffect?.type === "add_tag")
        return text.trace(
          amount(routine.traceLimit),
          amount(routine.traceSuccessEffect.amount),
        );
      return undefined;
    case "trash_installed_program":
      if (
        !routine.textSource &&
        routine.programTarget === "faceup_runner_controlled_programs"
      )
        return text.trash;
      return undefined;
    default:
      return undefined;
  }
}
