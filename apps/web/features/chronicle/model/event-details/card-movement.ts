import { faceupCorpHqDiscardCoverage } from "../faceup-corp-hq-discards";
import { isValidDrawInstallReceipt } from "@netgrid/shared";
import { delayedInstallCounterDetail } from "./counters";
import type { EventDetailContext } from "../event-detail-context";
import { programMemoryStep } from "../resolved-choices";
import { type ChronicleDetail } from "../detail-types";
import {
  cardDefinitionIdValue,
  cardDefinitionIdsFromCsv,
} from "../../../cards/card-definition-id";
import { chronicleServerLabel } from "../chronicle-public-location";
import { revealedCardTitles, quantity } from "../detail-payload";
import {
  isDataFortReclamationInstallPayload,
  isDataFortReclamationRezPayload,
} from "../../../actions/action-payload";

export function fortRebuildDetail(
  f: EventDetailContext,
): ChronicleDetail | undefined {
  if (f.hidden !== "ordered_fort_rebuild_sequence") return;
  const count = f.n("removedCardCount");
  const opening = f.b("orderedFortRebuildChoiceOpened");
  const paid = f.n("rezCostPaid");
  if (
    count === undefined ||
    opening === undefined ||
    (f.action === "rez_card" && paid === undefined) ||
    (!opening && f.n("installedRootCount") !== count)
  )
    throw Error("chronicle_fort_rebuild_result_unbound");
  const result = f.say(opening ? "fortRebuildChoice" : "fortRebuildResult", {
    count,
  });
  if (paid === undefined) return result;
  const rez = f.detail("fortRebuildRez", {
    source: f.source,
    credits: paid,
  });
  return {
    ...result,
    reportedRezPayment: true,
    title: `${rez} ${result.title}`,
  };
}

export function installedIcePositionDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { event, subject, server, t, p } = facts;
  if (event.type === "install_card" && typeof p.iceInstallIndex === "number")
    return {
      title: t("details.corpIcePositionInstalled", {
        subject,
        server,
        position: p.iceInstallIndex + 1,
      }),
      category: "card",
      visibility: "public",
    };
}

export function revealedStackInstallationDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { n, s, d, b, name, known, say, detail, titles } = facts;
  if (s("hiddenZoneAction") === "operation_install_hq_ice_innermost") {
    const server = s("operationInnermostIceServerId");
    const credits = n("operationInnermostIceInstallCostPaid");
    const position = n("operationInnermostIcePosition");
    if (!server || credits !== 0 || position !== 1)
      throw Error("chronicle_innermost_ice_install_unbound");
    return say("operationInnermostIceInstalled", {
      server: chronicleServerLabel(server, facts.t),
      credits,
      position,
    });
  }
  const revealedInstallStatus = s("revealedStackInstallStatus");
  if (facts.event.revealedStackInstallPrimaryHandled) {
    // The local protection/MU results do not depend on accepting the primary
    // installation claim. Bind them against their actual public action facts.
    const boxId=d("trashPreventionCauseDefinitionId");
    const guardId=d("sourceDefinitionId");
    const boxName=name(boxId), guardName=name(guardId);
    const count=n("preventedTrashCount");
    const prevented=cardDefinitionIdsFromCsv(facts.p.preventedPublicCardDefinitionIds);
    const preventedTitles=prevented.map(name);
    const disposition=b("sourceTrashed") ? "trashed" : b("returnedSourceToGrip") ? "returned" : "retained";
    const parts:string[]=[];
    const protectedSource = s("imminentEventType")==="runner_installed_trash" && s("eventModificationDecision")==="apply" &&
      boxId!==undefined && guardId!==undefined && boxName && guardName && count!==undefined && count>0 &&
      prevented.length===count && prevented.includes(boxId) && preventedTitles.every(Boolean);
    if (protectedSource) {
      parts.push(detail("trashPreventionWithTargets",{source:guardName!,count:count!,targets:preventedTitles.join(", ")}));
      if (disposition==="trashed" && !b("returnedSourceToGrip")) parts.push(detail("sourceTrashed",{source:guardName!}));
      if (disposition==="returned") parts.push(detail("preventionSourceReturned",{source:guardName!}));
      const credits=n("paidCredits");
      if (credits!==undefined && credits>0) parts.push(detail("preventionCreditsPaid",{amount:credits}));
    }
    if (programMemoryStep(facts.p,facts.ability)==="install" && n("trashedCount")) {
      const cards=titles("trashedCardDefinitionIds");
      if (cards.length===n("trashedCount"))
        parts.push(detail("muTrashed",{cards:cards.join(", "),count:cards.length}));
    }
    if (!parts.length) return;
    return { title:parts.join(" "),visibility:"public",category:"card",
      groupLabel:facts.t("group.card"),chips:[],
      ...(protectedSource && disposition==="trashed" && !b("returnedSourceToGrip") && {reportedSourceTrash:true}) };
  }
  if (
    revealedInstallStatus === "installed" ||
    revealedInstallStatus === "memory" ||
    (revealedInstallStatus === "trash_prevention" &&
      b("eventModificationWindowOpened"))
  ) {
    const boxId = d("revealedStackInstallSourceDefinitionId");
    const programId = d("revealedStackInstallProgramDefinitionId");
    const boxName = name(boxId);
    const programName = name(programId);
    if (!boxId || !programId || !boxName || !programName)
      throw Error("chronicle_revealed_stack_install_unbound");
    const parts: string[] = [];
    const protectorId = d("revealedStackInstallPreventionSourceDefinitionId");
    if (protectorId !== undefined) {
      const protector = name(protectorId);
      const count = n("revealedStackInstallPreventedCount");
      const disposition = s("revealedStackInstallPreventionDisposition");
      if (
        !protector ||
        !count ||
        !["trashed", "returned", "retained"].includes(disposition ?? "")
      )
        throw Error("chronicle_revealed_stack_install_prevention_unbound");
      parts.push(
        detail("trashPreventionWithTargets", {
          source: protector,
          count,
          targets: boxName,
        }),
      );
      if (disposition === "trashed")
        parts.push(detail("sourceTrashed", { source: protector }));
      if (disposition === "returned")
        parts.push(detail("preventionSourceReturned", { source: protector }));
      const credits = n("revealedStackInstallPreventionPaidCredits");
      if (credits !== undefined && credits > 0)
        parts.push(detail("preventionCreditsPaid", { amount: credits }));
    }
    const backupId = d("revealedStackInstallBackupSourceDefinitionId");
    if (
      revealedInstallStatus === "installed" &&
      b("installDeferredForMemory") &&
      n("trashedCount")
    ) {
      const cards = titles("trashedCardDefinitionIds");
      if (cards.length !== n("trashedCount"))
        throw Error("chronicle_box_memory_result_missing");
      parts.push(
        detail("muTrashed", { cards: cards.join(", "), count: cards.length }),
      );
    }
    if (backupId !== undefined) {
      const backup = name(backupId);
      if (!backup)
        throw Error("chronicle_revealed_stack_install_backup_unbound");
      parts.push(detail("mysteryBackup", { source: boxName, backup }));
    }
    if (revealedInstallStatus === "installed" && backupId === undefined)
      parts.push(
        detail(b("selfTrashed") === true ? "sourceTrashed" : "sourceRemains", {
          source: boxName,
        }),
      );
    const result = say(
      revealedInstallStatus === "installed"
        ? "mysteryInstalled"
        : revealedInstallStatus === "memory"
          ? "mysteryInstallMemory"
          : "mysteryTrashPrevention",
      { source: boxName, program: programName, count: known(n("revealCount")) },
      undefined,
      "run",
    );
    return {
      ...result,
      title: [result.title, ...parts].join(" "),
      cardDefinitionId: boxId,
      cardTitle: boxName,
      chips: [boxName],
    };
  }
}

function programHost({ p, name }: EventDetailContext) {
  const id = cardDefinitionIdValue(p.hostDefinitionId ?? p.targets?.hostDefinitionId);
  const host = name(id);
  if (id && !host) throw Error("chronicle_program_install_host_missing");
  return host;
}

export function installedProgramLabel(facts: EventDetailContext, card: string) {
  const host = programHost(facts);
  return host ? facts.detail("accessRigHosted", { card, host }) : card;
}

export function heapInstallationAndProgramSwapDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { n, s, d, b, sourceId, name, say, detail } = facts;
  if (b("heapProgramInstalled")) {
    const program = name(d("installedProgramDefinitionId")),
      cost = n("installCostPaid");
    if (!sourceId || !program || cost === undefined)
      throw Error("heap_install_chronicle_incomplete");
    return paidProgramInstall(facts,
      say("heapProgramInstalled", { program: installedProgramLabel(facts, program), cost }), cost);
  }
  const status = s("programSwapStatus");
  if (!status) return;
  const returned = name(d("returnedProgramDefinitionId"));
  const same = b("programSwapSameProgram");
  if (!sourceId || !returned) throw Error("chronicle_program_swap_binding_missing");
  if (status === "installation_pending")
    return same
      ? say("programReinstallPending", { program: returned })
      : say("programSwapPending", { returned });

  const installed = name(d("installedProgramDefinitionId"));
  const cost = n("programSwapInstallCredits");
  if (!installed || cost === undefined || (status !== "installed" && status !== "exchanged"))
    throw Error("chronicle_program_swap_binding_missing");
  const program = installedProgramLabel(facts, installed);
  const tags = n("tagsAdded"), prevented = n("programSwapPreventedTags");
  const result = same
    ? say("programReinstallCompleted", { program, cost },
        tags ? detail("programReinstallTagApplied", { tags })
          : prevented ? detail("programReinstallTagPrevented", { tags: prevented })
          : undefined)
    : say(status === "exchanged" ? "programSwapCompleted" : "programSwapInstalled",
        { returned, program, cost });
  return paidProgramInstall(facts, result, cost);
}

export function upgradeAndScoreBuildDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { t, p, hidden, n, s, d, sourceId, name, known, say } = facts;
  if (hidden === "upgrade_exchange") {
    const status = s("upgradeExchangeStatus"),
      target = name(d("upgradeExchangePredecessorDefinitionId"));
    const serverId = s("upgradeExchangeServerId"),
      credits = n("upgradeExchangeCreditsPaid");
    if (sourceId === undefined || !target || !serverId || credits === undefined)
      throw Error("chronicle_upgrade_exchange_binding_missing");
    const values = {
      target,
      server: chronicleServerLabel(serverId, t),
      credits,
    };
    if (status === "search") return say("upgradeExchangeSearch", values);
    if (status === "declined") return say("upgradeExchangeDeclined", values);
    const replacement = name(d("upgradeExchangeReplacementDefinitionId"));
    if (
      !replacement ||
      !["installed", "complete"].includes(status ?? "") ||
      typeof p.upgradeExchangeRezzed !== "boolean"
    )
      throw Error("chronicle_upgrade_exchange_result_missing");
    return say(
      status === "installed"
        ? "upgradeExchangeInstalled"
        : "upgradeExchangeComplete",
      {
        ...values,
        replacement,
        rez: p.upgradeExchangeRezzed ? t("details.upgradeExchangeRez") : "",
      },
    );
  }
  if (hidden === "hq_upgrade_install") {
    const status = s("upgradeBuildStatus"),
      count = n("upgradeBuildInstalledCount");
    if (
      sourceId === undefined ||
      count === undefined ||
      n("upgradeBuildCreditsPaid") === undefined ||
      n("upgradeBuildDrawCount") === undefined
    )
      throw Error("chronicle_upgrade_build_binding_missing");
    if (status === "choice" && count === 0) return say("upgradeBuildChoice");
    if (
      !s("upgradeBuildServerId") ||
      !["choice", "installed", "drawing", "complete"].includes(status ?? "")
    )
      throw Error("chronicle_upgrade_build_result_missing");
    return say(
      status === "choice"
        ? "upgradeBuildNext"
        : status === "drawing" || p.strategicPlanningGroupChoiceResolved
          ? "upgradeBuildPlacement"
          : status === "installed"
            ? "upgradeBuildInstalled"
            : "upgradeBuildComplete",
      {
        count,
        credits: n("upgradeBuildCreditsPaid")!,
        amount: n("upgradeBuildDrawCount")!,
        server: chronicleServerLabel(s("upgradeBuildServerId"), t),
      },
    );
  }
  if (hidden === "scored_ice_install") {
    const status = s("scoreBuildStatus");
    if (status === "choice") return say("scoreIceInstallChoice");
    if (status === "declined") return say("scoreIceInstallDeclined");
    if (status === "unavailable") return say("scoreIceInstallUnavailable");
    if (status === "installed")
      return say("scoreIceInstalled", {
        amount: known(n("scoreBuildCreditsPaid")),
        position: known(n("scoreBuildIcePosition")),
        server: chronicleServerLabel(s("scoreBuildServerId"), t),
      });
  }
  if (hidden === "score_draw_or_install") {
    const status = s("scoreBuildStatus");
    if (status === "choice")
      return say("scoreBuildChoice", {
        amount: known(n("scoreBuildDrawCount")),
      });
    if (status === "drawn")
      return say("scoreBuildDrawn", {
        amount: known(n("scoreBuildDrawCount")),
      });
    if (status === "drawing") return say("scoreBuildDrawChosen");
    if (status === "installed")
      return say("scoreBuildInstalled", {
        amount: known(n("scoreBuildCreditsPaid")),
        server: chronicleServerLabel(s("scoreBuildServerId"), t),
      });
  }
}

export function archivesRootInstallationDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { n, b, known, say } = facts;
  if (b("archivesRootInstalled") === true)
    return say("archivesRootInstalled", {
      amount: known(n("installCreditsPaid")),
    });
}

export function archivesAccessReturnDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { hidden, n, s, known, say } = facts;
  if (
    hidden === "archives_faceup_to_rd" ||
    s("accessReplacement") === "archives_faceup_to_rd"
  ) {
    return say(
      "archivesToRd",
      {
        amount: known(n("movedCount")),
        shuffled: known(n("shuffledFaceUpArchivesCount")),
      },
      undefined,
      "run",
    );
  }
}

export function corpHiddenZoneMovementDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { hidden, n, s, known, titles, say, detail } = facts;
  if (hidden === "classic_corporate_shuffle_hq_to_rd" && n("movedCount") !== undefined)
    return say("corporateShuffle", { count: n("movedCount")! }, detail("privateHq"));
  if (
    hidden === "v1922_corp_archives_to_hq" &&
    n("archivesRevealCount") !== undefined
  ) {
    const count = n("archivesRevealCount");
    const cards = revealedCardTitles(facts.p.archivesRevealDefinitionIds,
      facts.p.archivesRevealTitles, facts.name);
    if (!quantity(count) || count !== cards.length)
      throw Error("chronicle_archives_reveal_count_unbound");
    return say("reclamation", { count },
      cards.length ? detail("revealed", { cards: cards.join(", ") }) : undefined);
  }
}

export function hqRetentionDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { ability, n, known, say } = facts;
  if (ability === "successful_hq_run_corp_pay_to_retain_hq") {
    const coverage = faceupCorpHqDiscardCoverage(facts.faceupHqDiscards, n("discardedCount"));
    return say(coverage === "hidden" ? "retainHq" : "retainHqReceipt", {
      retained: known(n("retainedCount")),
      discarded: known(n("discardedCount")),
      amount: coverage === "hidden"
        ? n("retainedCount") === undefined ? known(undefined) : n("retainedCount")! * 2
        : known(n("paidCredits")),
      coverage,
    }, undefined, "hidden");
  }
}

export function fortReclamationDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { p, n, known, say, s, b, d, name, detail } = facts;
  const opened = b("hqToNewRemoteInstallRezChoiceOpened");
  if (opened !== undefined) {
    if (opened)
      return {
        ...say("fortChoiceOpened", {}, undefined, "agenda"),
        includeActionTitle: true,
      };
    const returned = n("temporaryCreditsReturned");
    const lock = d("newDataFortLockSourceDefinitionId");
    const blocker = name(lock);
    if (returned === undefined || (lock !== undefined && !blocker))
      throw Error("chronicle_fort_unavailable_unbound");
    return {
      ...say(
        blocker ? "fortCreationBlocked" : "fortNoTargets",
        {
          returned,
          ...(blocker ? { blocker } : {}),
        },
        undefined,
        "agenda",
      ),
      includeActionTitle: true,
    };
  }
  const step = s("hiddenZoneAction");
  if (
    step === "hq_to_new_remote_install_sequence" ||
    step === "hq_to_new_remote_rez_sequence"
  ) {
    const returned = n("temporaryCreditsReturned");
    const count = n("installedCount");
    const fort = s("createdServerId");
    if (count === 0 && returned !== undefined)
      return say("fortDeclined", { returned });
    if (!fort || count === undefined)
      throw Error("chronicle_fort_install_unbound");
    const server = chronicleServerLabel(fort, facts.t);
    const lines = [
      detail("fortInstalled", { source: facts.source, server, count }),
    ];
    if (step === "hq_to_new_remote_rez_sequence") {
      const target = name(d("rezzedCardDefinitionId"));
      const rezzed = n("rezzedCount");
      if (rezzed === 1 && target)
        lines.push(detail("fortCardRezzed", { target }));
      else if (rezzed === 0) lines.push(detail("fortRezDeclined"));
      else throw Error("chronicle_fort_rez_unbound");
    }
    const temporary = n("temporaryCreditsSpent");
    const other = n("corpCreditsSpent");
    if (temporary !== undefined && other !== undefined && (temporary || other))
      lines.push(detail("fortBudgetSpent", { temporary, other }));
    if (b("hqToNewRemoteInstallRezRezChoiceOpened"))
      lines.push(detail("fortRezOffered"));
    if (returned !== undefined)
      lines.push(detail("fortBudgetReturned", { returned }));
    return { title: lines.join(" "), category: "card" };
  }
  if (isDataFortReclamationInstallPayload(p))
    return {
      ...say("fortInstall", {
        count: known(n("installedCount")),
        ice: known(n("installedIceCount")),
        roots: known(n("installedRootCount")),
        credits: known(n("temporaryCreditsProvided")),
        candidates: known(n("dataFortReclamationRezCandidateCount")),
      }),
      category: "hidden",
      visibility: "redacted",
      cardDetailLines: [],
    };
  if (isDataFortReclamationRezPayload(p))
    return say("fortRez", {
      count: known(n("rezzedCount")),
      ice: known(n("rezzedIceCount")),
      roots: known(n("rezzedRootCount")),
      temporary: known(n("temporaryCreditsSpent")),
      normal: known(n("corpCreditsSpent")),
    });
}

export function gripShuffleDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { n, s, b, say } = facts;
  if (b("classicIndiscriminateResponseTeam") === true) {
    if (s("interventionDecision") === "decline")
      return { ...say("gripShuffleDeclined"), importance: "important" };
    const count = n("runnerGripShuffledIntoStackCount");
    const drawn = n("runnerCardsDrawnAfterGripShuffle");
    return {
      ...(count === undefined || drawn === undefined
        ? say("gripShuffleResultMissing")
        : say("gripShuffled", { count, drawn })),
      importance: "important",
    };
  }
}

function trashedPrograms(facts: EventDetailContext, count: number | undefined, error: string) {
  const csv = facts.s("trashedCardDefinitionIds");
  const ids = cardDefinitionIdsFromCsv(csv);
  if (count !== ids.length || (!count && csv)) throw Error(error);
  const cards = ids.map((id) => {
    const title = facts.name(id);
    if (!title) throw Error(error);
    return title;
  });
  return { ids, cards };
}

// An installation named by its own receipt can also have required a MU choice.
export function paidProgramInstall(
  facts: EventDetailContext,
  result: ChronicleDetail & { title: string },
  reportedInstallCost: number,
): ChronicleDetail {
  if (programMemoryStep(facts.p, facts.ability) !== "install" || !facts.b("installed"))
    return { ...result, reportedInstallCost };
  const { cards } = trashedPrograms(facts, facts.n("trashedCount"),
    "chronicle_runner_program_install_result_unbound");
  const trash = cards.length && facts.detail("muTrashed", {
    count: cards.length, cards: cards.join(", "),
  });
  return {
    ...result, reportedInstallCost, importance: "important",
    ...(trash && { title: `${result.title} ${trash}` }),
  };
}

export function programInstallationMemoryDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const {
    context,
    p,
    ability,
    hidden,
    n,
    s,
    d,
    b,
    name,
    target,
    known,
    titles,
    say,
    detail,
  } = facts;
  if(facts.event.temporaryProgramInstallPrimaryHandled&&(programMemoryStep(p,ability)==="install"||hidden==="p3_38_stack_or_trash_program_install"||hidden==="temporary_program_install_end_turn_return"))return;
  if(facts.event.directStackInstallPrimaryHandled&&programMemoryStep(p,ability)==="install"){
    const count=n("trashedCount");
    if(!count)return;
    const {cards}=trashedPrograms(facts,count,"chronicle_runner_program_install_result_unbound");
    return {title:detail("muTrashed",{count,cards:cards.join(", ")}),visibility:"public",category:"card",groupLabel:facts.t("group.card"),chips:[]};
  }
  const stackInstall =
    hidden === "search_stack" && s("searchDestination") === "install_program";
  if (
    hidden === "self_modifying_code_install_program" ||
    (hidden === "hidden_stack_program_install" &&
      s("publicRevealKind") === "reveal" &&
      d("publicRevealDefinitionId") !== undefined) ||
    stackInstall ||
    hidden === "sneak_preview_install_program"
  ) {
    const deferred =
      b("installDeferredForMemory") === true ||
      b("installPendingMemoryTrash") === true;
    const installed =
      b("installed") === true ||
      b("installSucceeded") === true ||
      s("searchDestination") === "runner_rig";
    const publicStackSearch = stackInstall && s("searchReveal") === "public";
    const searchSourceTitle = name(d("sourceDefinitionId")) ?? s("sourceTitle");
    const showSearchSource =
      !publicStackSearch || searchSourceTitle !== undefined;
    let description = b("temporaryInstall") === true || hidden === "sneak_preview_install_program"
      ? detail("returnsAtTurnEnd") : undefined;
    if (!installed && !deferred && p.installBlockedReason !== undefined) {
      const reasons = {
        insufficient_credits: "programInstallBlockedCredits",
        insufficient_memory: "programInstallBlockedMemory",
        unique_already_installed: "programInstallBlockedUnique",
      } as const;
      const reason = s("installBlockedReason");
      if (!reason || !Object.hasOwn(reasons, reason))
        throw Error("chronicle_program_install_blocked_reason_invalid");
      description = detail(reasons[reason as keyof typeof reasons]);
    }
    if (s("publicRevealKind") === "reveal") {
      const program = name(d("publicRevealDefinitionId", "installedProgramDefinitionId", "cardDefinitionId")) ??
        s("publicRevealTitle", "title") ?? target;
      description = [detail("programStackReveal", { program }), description].filter(Boolean).join(" ");
    }
    return say(
      deferred
        ? "programPendingMu"
        : installed
          ? showSearchSource
            ? "programInstalled"
            : "programInstalledFromStack"
          : showSearchSource
            ? "programNotInstalled"
            : "programNotInstalledFromStack",
      {
        ...(searchSourceTitle ? { source: searchSourceTitle } : {}),
        program:
          name(
            d(
              "publicRevealDefinitionId",
              "installedProgramDefinitionId",
              "cardDefinitionId",
            ),
          ) ??
          (publicStackSearch ? s("publicRevealTitle", "title") : undefined) ??
          context.cardTitle ??
          target,
      },
      description,
    );
  }
  if (
    hidden === "temporary_program_install" ||
    hidden === "p3_38_stack_or_trash_program_install"
  ) {
    const reveal = s("searchReveal");
    if (s("searchDestination") !== "install_program" || (reveal !== "public" && reveal !== "hidden"))
      throw Error("chronicle_temporary_program_origin_missing");
    return say(
      "temporaryProgramInstall",
      { program: name(d("installedProgramDefinitionId")) ?? target,
        origin: detail(reveal === "public" ? "temporaryInstallFromStack" : "temporaryInstallFromHeap") },
      detail("returnsAtTurnEnd"),
    );
  }
  if (hidden === "temporary_program_install_end_turn_return") {
    const count = n("trashedCount");
    const cards = count !== undefined || s("trashedCardDefinitionIds") !== undefined
      ? trashedPrograms(facts, count, "chronicle_return_hosted_trash_unbound").cards
      : [];
    return {
      ...say(
        "temporaryProgramReturn",
        {
          count: known(n("returnedCount")),
          cards: titles("returnedCardDefinitionIds").join(", "),
        },
        cards.length
          ? detail("hostedProgramsTrashed", {
              count: cards.length, cards: cards.join(", "),
            })
          : undefined,
      ),
      chips: [detail("temporaryProgramReturnRoute")],
    };
  }
  const step = programMemoryStep(p, ability);
  if (step === "install" && facts.event.revealedStackInstallPrimaryHandled) return;
  // The draw/install sequence owns this private memory continuation; its
  // completed receipt has already replaced the earlier open result.
  if (step === "install" && p.drawInstallStatus === "installing" &&
      facts.event.settledReceipts?.has("drawInstall") &&
      isValidDrawInstallReceipt(p)) return;
  if (step) {
    if (step === "checkpoint") {
      const count = n("trashedProgramCount");
      const error = "chronicle_runner_memory_checkpoint_unbound";
      if (!count) throw Error(error);
      const { ids, cards } = trashedPrograms(facts, count, error);
      const { cardDefinitionId, cardTitle, ...receipt } = say(
        "memoryCheckpoint", { cards: cards.join(", "), count }, undefined,
        context.runGroupServerId ? "run" : "card",
      );
      return {
        ...receipt,
        importance: "important",
        replaceCardContext: true,
        ...(count === 1 && { cardDefinitionId: ids[0]!, cardTitle: cards[0]! }),
        chips: cards,
      };
    }
    const programId = cardDefinitionIdValue(
      p.installedProgramDefinitionId ?? p.targets?.installedProgramDefinitionId,
    );
    const program = name(programId);
    if (!programId || !program)
      throw Error("chronicle_runner_program_install_target_unbound");
    const host = programHost(facts);
    const card = {
      cardDefinitionId: programId, cardTitle: program,
      replaceCardContext: true as const, chips: [program],
    };
    if (b("installDeferredForMemory") === true)
      return {
        ...(host
          ? say("programPendingHost", { program, host })
          : say("programPendingMu", { program })),
        ...card,
      };
    if (b("installed") === false)
      return {
        ...(host ? say("programHostCancelled", { program, host })
          : say("programInstallCancelled", { program })),
        ...card,
      };
    const count = n("trashedCount");
    const error = "chronicle_runner_program_install_result_unbound";
    if (b("installed") !== true) throw Error(error);
    const { cards } = trashedPrograms(facts, count, error);
    if (host && !count) throw Error("chronicle_program_install_host_trash_missing");
    const key = host ? "programHostedAfterTrash"
      : count ? "programInstalledAfterTrash" : "programInstalledDirect";
    return {
      ...say(key, { program, ...(host && { host }), cards: cards.join(", ") }),
      ...card,
      importance: "important",
      chips: [program, ...cards],
    };
  }
  if (hidden === "self_modifying_code_free_mu") {
    const deferred = b("installDeferredForMemory") === true;
    return say(
      deferred ? "programPendingMu" : "programInstalled",
      {
        program:
          name(d("installedProgramDefinitionId", "publicRevealDefinitionId")) ??
          target,
      },
      deferred
        ? undefined
        : detail("muTrashed", {
            cards: titles("trashedCardDefinitionIds").join(", "),
            count: known(
              n("trashedCount", "programTrashCount", "trashedProgramCount"),
            ),
          }),
    );
  }
  if (b("uniqueCleanupResolved") === true)
    return say("uniqueCleanup", {
      card: name(d("uniqueDefinitionId")) ?? target,
      count: known(n("uniqueCleanupCount")),
    });
}

export function automaticStoredInstallationDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  if (facts.ability === "resolve_delayed_install_memory")
    return delayedInstallCounterDetail(facts);
}

export function resourceTrashDetail(facts: EventDetailContext): ChronicleDetail | undefined {
  const { action, b, n, say, titles } = facts;
  if (
    action === "play_operation" &&
    b("runnerInstalledMultiTrashChoiceOpened") &&
    n("eligibleResourceCount") !== undefined
  ) {
    const limit = n("runnerInstalledMultiTrashMaximumTargets");
    if (limit === undefined || limit < 1) throw Error("chronicle_resource_trash_limit_invalid");
    return say("resourceTrashOpened", { limit }, undefined, "danger");
  }
  const count = n("trashedResourceCount");
  if (count === undefined) return;
  const cards = titles("trashedResourceDefinitionIds");
  if (cards.length !== count) throw Error("chronicle_resource_trash_result_unbound");
  if (count === 0)
    return say(action === "play_operation" ? "resourceTrashNoTarget" : "resourceTrashDeclined");
  return say("resourceTrashResolved", { count, cards: cards.join(", ") }, undefined, "danger");
}

export function publicZoneTransitionDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { action, s, b, say } = facts;
  const genericKey = (
    {
      decline_trash: "accessAcknowledged",
      move_to_set_aside: "setAside",
      move_to_removed_from_game: "removedFromGame",
      return_from_set_aside: "returnedFromSetAside",
      change_card_control: "controlChanged",
    } as Record<string, string>
  )[action];
  if (genericKey && b("hiddenZoneBarrier") !== true && !s("redactedKind"))
    return say(genericKey);
}
