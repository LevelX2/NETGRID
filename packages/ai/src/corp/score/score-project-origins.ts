import type {
  CorpScoreProjectSignal as Project,
  CorpScoreSelectionReason,
} from "../../plans/corp-score-contracts";

// Indices are local to one decision. A surviving project can have more
// than one source when the reducer actually combined actions or reserves.
export type ScoreSelection = {
  cut: CorpScoreSelectionReason | null;
  via: readonly number[];
  reconciled: number | null;
};

export type ScoreAlternative = { project: Project; selection: ScoreSelection };

export function trackScoreOrigins(
  discovered: readonly Project[],
  dominated: ReadonlySet<string>,
  proposed: readonly Project[],
) {
  // The funding pass maps the non-dominated observations in discovery
  // order. Project and action IDs are not unique at this point.
  let next = 0;
  const proposals = discovered.map((original) =>
    dominated.has(original.projectId) ? original : proposed[next++]!,
  );
  const origins = new Map<Project, number[]>();
  proposals.forEach((project, index) => origins.set(project, [index]));
  function merge(result: Project, left: Project, right: Project) {
    origins.set(result, [...origins.get(left)!, ...origins.get(right)!]);
  }
  function finish(
    sites: readonly Project[],
    reduced: readonly Project[],
    prepared: readonly Project[],
    reconciled: readonly Project[],
  ): ScoreAlternative[] {
    // All passes between reduction and preparation map one-to-one.
    // Only the bank-slot filter can remove a prepared project here.
    const selected = new Map(
      reduced.map((project, i) => {
        const index = reconciled.indexOf(prepared[i]!);
        return [
          project.projectId,
          { project, via: origins.get(project)!, index },
        ];
      }),
    );
    return proposals.map((project) => {
      function removed(cut: CorpScoreSelectionReason): ScoreAlternative {
        return { project, selection: { cut, via: [], reconciled: null } };
      }
      if (dominated.has(project.projectId)) return removed("preserve_asset");
      if (!sites.includes(project))
        return removed(
          project.routeAssessment === "corp_uncontested_decoy_bluff"
            ? "better_window"
            : project.phase === "convert_agenda"
              ? "prepared_conversion"
              : "prepared_install",
        );
      const winner = selected.get(project.projectId)!;
      // A resident project can keep its identity when changing sites.
      // Its other target did not supply a route for this place or agenda.
      if (
        winner.project.serverId !== project.serverId ||
        winner.project.agendaInstanceId !== project.agendaInstanceId
      )
        return removed("same_project");
      if (winner.index < 0) return removed("reserve_bank_slot");
      return {
        project,
        selection: {
          cut: winner.project === project ? null : "same_project",
          via: winner.via,
          reconciled: winner.index,
        },
      };
    });
  }
  function sources(project: Project): readonly number[] {
    return origins.get(project)!;
  }
  return { merge, finish, sources };
}
