import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { productionStages } from "./production-contract.ts";
import {
  designCards,
  linkDesignCards,
  publishDesignCards,
  syncDesignCardStatus,
} from "./basic-design-cards.ts";
import {
  basicDraft,
  basicPlanningDetails,
  assertBasicApproval,
} from "./basic-design.ts";
import type { AgentInput } from "./adapter.ts";
import { hash } from "./sources.ts";
import { ensure, textValue } from "./validation.ts";
import { startBasicDesign } from "./basic-design-start.ts";
import type { State, StudioStore } from "./store.ts";
type Context = Pick<
  StudioStore,
  | "basicDesignState"
  | "importOriginalCards"
  | "writeMeta"
  | "basicDesignForRun"
  | "event"
  | "basicRun"
  | "enqueueBasicElaboration"
  | "resumeBasicOrder"
  | "beginBasicProduction"
  | "projects"
  | "basicTask"
  | "recordFailedOutcome"
  | "now"
  | "db"
  | "iso"
  | "reconcileBasicScopes"
  | "selectBasicOrder"
  | "executionRuns"
  | "requestBasicIteration"
  | "chargeTime"
  | "executionRun"
  | "assertBasicTargetsIdle"
  | "referenceCorpus"
  | "basicTargets"
  | "invalidateBasicApprovals"
  | "production"
  | "releaseBasicCard"
> &
  Parameters<typeof startBasicDesign>[0];
export function basicControl(
  store: Context,
  state: State,
  command: string,
  p: Record<string, unknown>,
): void {
  const data = store.basicDesignState();
  if (command === "import_original_cards") {
    store.importOriginalCards(data, p);
    store.writeMeta("basic-design", data);
    return;
  }
  let current = data.sessions.find(
    (session) =>
      session.id ===
      (typeof p.sessionId === "string"
        ? p.sessionId
        : ["start", "pause", "cancel"].includes(command)
          ? store.basicDesignForRun(state.run?.id)?.id
          : data.currentId),
  );
  if (
    current?.resumeRequested &&
    current.runId !== state.run?.id &&
    ["pause", "cancel"].includes(command)
  ) {
    const run = state.previousRuns?.find((run) => run.id === current.runId);
    ensure(
      run,
      "BASIC_DESIGN_RUN_MISSING",
      "Der vorgemerkte Arbeitsblock fehlt.",
      409,
    );
    delete current.resumeRequested;
    current.status = "paused";
    current.reason =
      p.reason === undefined
        ? "Wiederaufnahme zurückgenommen; Auftrag bleibt angehalten."
        : textValue(p.reason, "Pausengrund", 6000);
    run.status = command === "cancel" ? "cancelled" : "paused";
    run.reason = current.reason;
    if (command === "cancel")
      for (const task of state.tasks.filter(
        (task) => task.runId === current.runId && task.status === "queued",
      ))
        task.status = "cancelled";
    syncDesignCardStatus(data, current);
    store.writeMeta("basic-design", data);
    store.event(
      "basic_design.resume_cancelled",
      null,
      `${current.title}: ${current.reason}`,
    );
    return;
  }
  if (
    command === "start" &&
    current &&
    (current.runId !== state.run?.id ||
      current.production?.workerSlot ||
      current.production?.parallel) &&
    (state.run?.status === "running" ||
      state.tasks.some((task) => task.status === "running"))
  ) {
    if (current.needsElaboration) {
      assertBasicApproval(
        current,
        current.latestDraft?.hash,
        current.approval?.decisionHash,
      );
      current.needsElaboration = false;
      store.basicRun(state, current, "elaborating");
      store.enqueueBasicElaboration(state, current);
      store.event(
        "basic_design.elaboration_started",
        null,
        `${current.title}: Kartenausarbeitung gestartet.`,
      );
    } else store.resumeBasicOrder(state, data, current);
    syncDesignCardStatus(data, current);
    store.writeMeta("basic-design", data);
    return;
  }
  const independentCommand = [
    "start_basic_design",
    "select_basic_design",
    "add_basic_design_cards",
    "iterate_basic_design",
    "complete_basic_design_details",
    "approve_basic_design",
  ].includes(command);
  ensure(
    !state.tasks.some(
      (task) => task.runId === state.run?.id && task.status === "running",
    ) ||
      independentCommand ||
      ["pause", "cancel"].includes(command),
    "BASIC_DESIGN_BUSY",
    "Aktive Aufträge zuerst bis zum Ergebnis auslaufen lassen.",
    409,
  );
  if (command === "revise_basic_design_card_text") {
    const production = current?.production;
    const previous = production?.artifact;
    ensure(
      current?.approval &&
        previous?.content.kind === "card" &&
        production &&
        state.run?.id === current.runId &&
        !current.returnToBasic &&
        p.artifactHash === previous.hash &&
        !production.editorialProposal,
      "EDITORIAL_REVISION_UNAVAILABLE",
      "Textkorrekturen benötigen die aktuelle freigegebene Karte ohne offene mechanische Änderung.",
      409,
    );
    if (
      !state.tasks.some(
        (task) =>
          task.runId === current.runId &&
          task.basicDesign?.kind === "production",
      )
    ) {
      ensure(
        state.tasks
          .filter((task) => task.runId === current.runId)
          .every((task) => task.status === "accepted"),
        "EDITORIAL_REVISION_UNAVAILABLE",
        "Die ursprünglichen Fachprüfungen müssen zuerst abgeschlossen sein.",
        409,
      );
      store.beginBasicProduction(state, current);
    }
    const layout = productionStages
      .map((stage) =>
        state.tasks.find(
          (task) =>
            task.runId === current.runId &&
            task.basicDesign?.productionStage === stage,
        ),
      )
      .find((task) => task && task.status !== "accepted");
    ensure(
      layout && ["queued", "failed", "stale"].includes(layout.status),
      "EDITORIAL_REVISION_UNAVAILABLE",
      "Offene Produktion zuerst beenden; fertige Karten benötigen einen neuen Arbeitsauftrag.",
      409,
    );
    ensure(
      Object.keys(p).every((key) =>
        [
          "sessionId",
          "artifactHash",
          "rulesText",
          "reason",
          "editorSessionId",
        ].includes(key),
      ) &&
        p.rulesText &&
        typeof p.rulesText === "object" &&
        !Array.isArray(p.rulesText) &&
        Object.keys(p.rulesText).sort().join("|") === "de|en",
      "INVALID_INPUT",
      "Nur vollständige deutsche und englische Regeltexte dürfen redaktionell geändert werden.",
      422,
    );
    const rules = p.rulesText as Record<string, unknown>;
    const content = structuredClone(previous.content);
    for (const locale of ["de", "en"] as const)
      content.texts[locale].rulesText = textValue(
        rules[locale],
        `${locale}-Regeltext`,
        30000,
      );
    const reason = textValue(p.reason, "Redaktionelle Begründung", 6000);
    const project = store.projects.getProject(previous.projectId);
    const proposed = store.projects.proposeArtifact(project.id, {
      expectedSetRevision: project.setRevision,
      predecessorRevisionId: previous.id,
      author: {
        taskId: `chat:${randomUUID()}`,
        inputHash: hash(JSON.stringify(p)),
        roleId: "coordinator",
        sessionId: p.editorSessionId,
      },
      content,
    });
    const review = store.basicTask(
      state,
      current,
      "specialist",
      "rules-editor",
      current.scope.targetIds,
      [],
    );
    review.objective = `Prüfe ausschließlich diese redaktionelle Kürzung unabhängig gegen die bisherige Fassung UND den unveränderten menschlich freigegebenen Grundentwurf. Zahlen, Kosten, Quellen, Zeitpunkt, gemeinsame Marker, Kopienstapelung, Persistenz und Verbrauch dürfen sich nicht ändern. Allgemeine Regelerläuterungen dürfen in den Designnotizen verbleiben. pass und outcome complete nur bei vollständig gleichbedeutendem DE/EN-Text; sonst verdict revise mit konkretem Textbefund. Keine erneute menschliche Freigabe und keine Regeländerung. ${JSON.stringify({ reason, previous: previous.content.texts, proposed: proposed.content.kind === "card" ? proposed.content.texts : null, proposedHash: proposed.hash })}`;
    production.editorialProposal = {
      artifact: structuredClone(proposed),
      reason,
      reviewTaskId: review.id,
    };
    if (layout.attempt > 0 && layout.startedAt)
      store.recordFailedOutcome(layout);
    layout.status = "queued";
    layout.error = null;
    layout.result = null;
    layout.sessionId = null;
    delete layout.leadRetry;
    delete layout.submissionBlock;
    layout.dependsOn.push(review.id);
    layout.sourceRevision = state.sourceRevision;
    layout.roleRevision = state.roles.find(
      (role) => role.id === layout.roleId,
    )!.revision;
    current.status = "producing";
    current.reason =
      "Regelredaktion prüft den gekürzten Drucktext; Grunddesignfreigabe bleibt erhalten.";
    state.run.status = "running";
    state.run.reason = current.reason;
    state.chargedAt = store.now();
    syncDesignCardStatus(data, current);
    store.writeMeta("basic-design", data);
    store.event("basic_design.editorial_proposed", review.id, current.reason);
    return;
  }
  if (command === "reconcile_basic_design") {
    ensure(
      state.run?.status !== "running",
      "BASIC_DESIGN_BUSY",
      "Laufende Arbeit vor der Bestandsbereinigung pausieren.",
      409,
    );
    if (!data.cards) {
      data.cards = [];
      for (const order of data.sessions) {
        linkDesignCards(data, order);
        for (const iteration of order.iterations) {
          if (iteration.inputDraft === undefined) {
            const original = store.db
              .prepare(
                "SELECT value FROM inputs WHERE taskId=? ORDER BY attempt LIMIT 1",
              )
              .get(iteration.taskIds[0] ?? "") as { value: string } | undefined;
            if (original) {
              const context = (JSON.parse(original.value) as AgentInput)
                .basicDesign;
              ensure(
                context?.sessionId === order.id &&
                  context.iteration === iteration.number,
                "BASIC_DESIGN_INPUT_MISSING",
                "Ursprüngliche Eingabe dieser Designrunde ist nicht korrekt gebunden.",
                409,
              );
              iteration.inputDraft = context.previousDraft;
            } else {
              ensure(
                iteration.number === 1,
                "BASIC_DESIGN_INPUT_MISSING",
                "Ursprüngliche Eingabe einer späteren Designrunde fehlt.",
                409,
              );
              iteration.inputDraft = null;
            }
          }
          if (iteration.draft)
            publishDesignCards(
              data,
              order,
              iteration.draft.cards,
              store.iso(),
              `Übernommene Designrunde ${iteration.number}`,
              iteration.number,
            );
        }
        if (order.latestDraft)
          publishDesignCards(
            data,
            order,
            order.latestDraft.cards,
            store.iso(),
            "Zuletzt vorgelegter Entwurf dieses Auftrags",
          );
        syncDesignCardStatus(data, order);
      }
    }
    if (p.titles !== undefined) {
      ensure(
        p.titles && typeof p.titles === "object" && !Array.isArray(p.titles),
        "INVALID_INPUT",
        "Auftragstitel als Zuordnung von ID zu Titel angeben.",
        422,
      );
      for (const [id, title] of Object.entries(
        p.titles as Record<string, unknown>,
      )) {
        const order = data.sessions.find((order) => order.id === id);
        ensure(
          order,
          "BASIC_DESIGN_NOT_FOUND",
          "Auftrag für die Umbenennung fehlt.",
          404,
        );
        order.title = textValue(title, "Auftragstitel", 160);
      }
    }
    store.reconcileBasicScopes(state, data);
    store.writeMeta("basic-design", data);
    store.event(
      "basic_design.cards_reconciled",
      null,
      `${designCards(data).length} gemeinsame Karteneinträge mit Auftragsverknüpfungen und getrennten früheren Fassungen.`,
    );
    return;
  }
  designCards(data);
  if (command !== "start_basic_design" && typeof p.sessionId === "string") {
    ensure(
      current,
      "BASIC_DESIGN_NOT_FOUND",
      "Designauftrag nicht gefunden.",
      404,
    );
    store.selectBasicOrder(
      state,
      data,
      current,
      ["start", "pause", "cancel"].includes(command) &&
        state.run?.status !== "running",
    );
  }
  if (command === "select_basic_design") {
    store.writeMeta("basic-design", data);
    return;
  }
  if (command === "start_basic_design") {
    startBasicDesign(store, state, data, p);
  } else {
    ensure(
      current &&
        (state.run?.id === current.runId ||
          independentCommand ||
          (["start", "pause", "cancel"].includes(command) &&
            store
              .executionRuns(state)
              .some((run) => run.id === current.runId))),
      "BASIC_DESIGN_NOT_FOUND",
      "Kein aktueller Basisdesignzyklus vorhanden.",
      409,
    );
    if (command === "add_basic_design_cards") {
      ensure(
        current.iteration === 0 &&
          current.scope.targetIds.length === 0 &&
          current.set.kind === "new",
        "BASIC_DESIGN_SCOPE_MISMATCH",
        "Erste Kartenideen können einem neuen Setauftrag ohne Karten zugeordnet werden.",
        409,
      );
      ensure(
        Array.isArray(p.seeds) && p.seeds.length > 0 && p.seeds.length <= 80,
        "BASIC_DESIGN_EMPTY_SELECTION",
        "Eine bis 80 Kartenideen angeben.",
        422,
      );
      current.scope.targets = p.seeds.map((seed, index) => ({
        id: `card:${current.set.id}-${index + 1}`,
        title: `Arbeitsidee ${index + 1}`,
        side: null,
        cardType: null,
        seed: textValue(seed, "Arbeitsidee", 6000),
        sourceHash: null,
      }));
      current.scope.targetIds = current.scope.targets.map(
        (target) => target.id,
      );
      current.linkedTargetIds = [...current.scope.targetIds];
      linkDesignCards(data, current);
      store.requestBasicIteration(state, current, current.directives, data);
    } else if (["start", "pause", "cancel"].includes(command)) {
      if (command === "start" && current.needsElaboration) {
        assertBasicApproval(
          current,
          current.latestDraft?.hash,
          current.approval?.decisionHash,
        );
        current.needsElaboration = false;
        store.basicRun(state, current, "elaborating");
        store.enqueueBasicElaboration(state, current);
      } else if (command === "start") {
        store.resumeBasicOrder(state, data, current);
      } else {
        delete current.resumeRequested;
        store.chargeTime(state);
        const run = store.executionRun(state, current.runId);
        run.status = command === "cancel" ? "cancelled" : "paused";
        current.status = "paused";
        current.reason =
          p.reason === undefined
            ? "Basisdesign angehalten; Entwürfe und Ergebnisse bleiben erhalten."
            : textValue(p.reason, "Pausengrund", 6000);
        run.reason = current.reason;
        if (command === "cancel")
          for (const task of state.tasks.filter(
            (task) =>
              task.runId === current.runId &&
              ["running", "queued"].includes(task.status),
          )) {
            task.status = "cancelled";
            task.attemptToken = null;
            task.leaseUntil = null;
          }
      }
    } else {
      ensure(
        !current.set.originalImport ||
          !["iterate_basic_design", "complete_basic_design_details"].includes(
            command,
          ),
        "ORIGINAL_CARD_DESIGN_UNAVAILABLE",
        "Diese Kartenfassung ist an das Original gebunden.",
        409,
      );
      ensure(
        p.sessionId === current.id &&
          p.draftHash === (current.latestDraft?.hash ?? null) &&
          (current.latestDraft || command === "iterate_basic_design"),
        "BASIC_DESIGN_STALE_APPROVAL",
        "Dieser Entwurf wurde inzwischen ersetzt. Aktuelle Fassung neu prüfen.",
        409,
      );
      for (const card of designCards(data).filter(
        (card) =>
          current!.latestDraft &&
          card.currentOrderId === current!.id &&
          card.current,
      ))
        ensure(
          current.latestDraft?.cards.some(
            (sketch) =>
              sketch.targetId === card.targetId &&
              isDeepStrictEqual(sketch, card.current!.sketch),
          ),
          "BASIC_DESIGN_CARD_CHANGED",
          "Der Auftrag muss den gemeinsamen aktuellen Kartenstand verwenden.",
          409,
        );
      if (command === "complete_basic_design_details") {
        const draft = current.latestDraft!;
        ensure(
          ["awaiting_approval", "design_queued"].includes(current.status) &&
            !current.approval,
          "BASIC_DESIGN_APPROVAL_REQUIRED",
          "Planungsdetails werden am noch nicht freigegebenen Grundentwurf ergänzt.",
          409,
        );
        ensure(
          Array.isArray(p.cards) &&
            p.cards.length > 0 &&
            new Set(p.cards.map((card) => card?.targetId)).size ===
              p.cards.length &&
            p.cards.every((card) =>
              current.scope.targetIds.includes(card?.targetId),
            ),
          "BASIC_DESIGN_SCOPE_MISMATCH",
          "Planungsdetails müssen eindeutige Ziele dieses Entwurfs benennen.",
          422,
        );
        ensure(
          p.cards.every((card) =>
            Object.keys(card).every((field) =>
              [
                "targetId",
                "workingTitle",
                "workingTitleEn",
                "nameRationale",
                "proposedRulesText",
                "comparisons",
              ].includes(field),
            ),
          ),
          "INVALID_INPUT",
          "Planungsdetails ergänzen Arbeitstitel, Namensherleitung, voraussichtlichen Kartentext und Vergleichskarten; Änderungen der Mechanik gehören in die Designrunde.",
          422,
        );
        store.assertBasicTargetsIdle(
          state,
          data,
          current.set.id,
          p.cards.map((card) => card.targetId),
        );
        const updates = new Map(
          // This command supplements the review display; mechanics use the design loop.
          p.cards.map((card) => [
            card.targetId,
            {
              ...basicPlanningDetails(
                {
                  ...draft.cards.find(
                    (sketch) => sketch.targetId === card.targetId,
                  ),
                  ...card,
                },
                store.referenceCorpus?.cards ?? [],
              ),
              ...(card.workingTitle === undefined
                ? {}
                : {
                    workingTitle: textValue(
                      card.workingTitle,
                      "Deutscher Arbeitstitel",
                      160,
                    ),
                  }),
            },
          ]),
        );
        const previousHash = draft.hash;
        const replacements = new Map<string, string>();
        for (const card of draft.cards) {
          const details = updates.get(card.targetId);
          if (!details) continue;
          if (
            details.workingTitle &&
            details.workingTitle !== card.workingTitle
          )
            replacements.set(card.workingTitle, details.workingTitle);
          if (
            card.workingTitleEn &&
            details.workingTitleEn !== card.workingTitleEn
          )
            replacements.set(card.workingTitleEn, details.workingTitleEn);
        }
        // Explicit grammatical forms keep German name references readable
        // when a former single noun becomes a phrase. These are editorial
        // references to an identified renamed card, not new card effects.
        ensure(
          p.nameReferenceEdits === undefined ||
            Array.isArray(p.nameReferenceEdits),
          "INVALID_INPUT",
          "Namensverweise benötigen eine Liste.",
          422,
        );
        const currentText = [
          draft.summary,
          ...draft.cards.flatMap((card) => [
            card.effect,
            card.workingValues,
            card.function,
            card.strengths,
            card.weaknesses,
            card.nameRationale ?? "",
            card.proposedRulesText ?? "",
            ...(card.comparisons ?? []).flatMap((comparison) => [
              comparison.similarity,
              comparison.difference,
            ]),
          ]),
        ].join("\n");
        for (const edit of p.nameReferenceEdits ?? []) {
          const original = draft.cards.find(
            (card) => card.targetId === edit?.targetId,
          );
          const changed = updates.get(edit?.targetId);
          const from = textValue(edit?.from, "Bisheriger Namensverweis", 500);
          const to = textValue(edit?.to, "Neuer Namensverweis", 500);
          ensure(
            original &&
              changed &&
              (from.includes(original.workingTitle) ||
                (original.workingTitleEn &&
                  from.includes(original.workingTitleEn))) &&
              (to.includes(changed.workingTitle ?? original.workingTitle) ||
                to.includes(changed.workingTitleEn)) &&
              currentText.includes(from),
            "BASIC_DESIGN_NAME_REFERENCE_INVALID",
            "Namenskorrektur benötigt einen vorhandenen Verweis auf die gebundene umbenannte Karte.",
            422,
          );
          replacements.set(from, to);
        }
        // Protect already updated names from matching a shorter old title,
        // for example Airlock inside the new title Inner Airlock.
        for (const card of draft.cards) {
          const details = updates.get(card.targetId);
          for (const title of [details?.workingTitle, details?.workingTitleEn])
            if (title && !replacements.has(title))
              replacements.set(title, title);
        }
        const escaped = [...replacements.keys()]
          .sort((a, b) => b.length - a.length)
          .map((title) => title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
        const reference = escaped.length
          ? new RegExp(
              `(?<![\\p{L}\\p{N}_])(?:${escaped.join("|")})(?![\\p{L}\\p{N}_])`,
              "gu",
            )
          : null;
        const rename = (text: string) =>
          reference
            ? text.replace(reference, (matched) => replacements.get(matched)!)
            : text;
        current.latestDraft = basicDraft(
          current.iteration,
          rename(draft.summary),
          draft.cards.map((card) => {
            const details = updates.get(card.targetId);
            const updated = { ...card, ...details };
            for (const field of [
              "effect",
              "workingValues",
              "function",
              "strengths",
              "weaknesses",
            ] as const)
              updated[field] = rename(updated[field]);
            if (updated.nameRationale)
              updated.nameRationale = rename(updated.nameRationale);
            if (updated.proposedRulesText)
              updated.proposedRulesText = rename(updated.proposedRulesText);
            if (updated.comparisons)
              updated.comparisons = updated.comparisons.map((comparison) => ({
                ...comparison,
                similarity: rename(comparison.similarity),
                difference: rename(comparison.difference),
              }));
            return updated;
          }),
        );
        publishDesignCards(
          data,
          current,
          current.latestDraft.cards,
          store.iso(),
          "Arbeitstitel, Motiv, Kartentext oder Vergleichsbelege im Chat ergänzt",
        );
        store.event(
          "basic_design.details_updated",
          null,
          `Arbeitstitel, Namensherleitung, voraussichtlichen Kartentext oder belegte Vergleichskarten ergänzt: ${previousHash} → ${current.latestDraft.hash}. Eigene Namensverweise aktualisiert; Mechanik und Werte unverändert.`,
        );
      } else if (command === "iterate_basic_design") {
        current.set = store.basicTargets(current.set.id).set;
        store.invalidateBasicApprovals(data, current);
        store.requestBasicIteration(
          state,
          current,
          textValue(p.directives, "Überarbeitungsanweisungen", 12000),
          data,
        );
      } else {
        ensure(
          command === "approve_basic_design" &&
            current.status === "awaiting_approval",
          "BASIC_DESIGN_APPROVAL_REQUIRED",
          "Nur ein zur menschlichen Prüfung vorgelegter Basisentwurf kann freigegeben werden.",
          409,
        );
        ensure(
          Array.isArray(p.targetIds) &&
            p.targetIds.length === current.scope.targetIds.length &&
            new Set(p.targetIds).size === current.scope.targetIds.length &&
            current.scope.targetIds.every((id) =>
              (p.targetIds as unknown[]).includes(id),
            ),
          "BASIC_DESIGN_STALE_APPROVAL",
          "Freigabe muss genau die angezeigte fixierte Kartenmenge binden.",
          409,
        );
        const owned = designCards(data).filter(
          (c) =>
            c.setId === current!.set.id &&
            current!.scope.targetIds.includes(c.targetId),
        );
        ensure(
          owned.length === current.scope.targetIds.length &&
            current.scope.targetIds.every((id) =>
              owned.some(
                (c) =>
                  c.targetId === id &&
                  c.currentOrderId === current!.id &&
                  c.current &&
                  c.current.hash ===
                    hash(
                      JSON.stringify(
                        current!.latestDraft!.cards.find(
                          (sketch) => sketch.targetId === id,
                        ),
                      ),
                    ),
              ),
            ),
          "BASIC_DESIGN_CARD_CHANGED",
          "Mindestens eine Karte wurde geändert oder gehört zu einem anderen Auftrag.",
          409,
        );
        const approval = {
          draftHash: current.latestDraft!.hash,
          targetIds: [...current.scope.targetIds],
          activeTargetIds: [...current.scope.targetIds],
          approvedAt: store.iso(),
        };
        if (store.production) {
          current.approvalHistory.push(structuredClone(approval));
          const cards = designCards(data).filter(
            (card) =>
              card.setId === current!.set.id &&
              current!.scope.targetIds.includes(card.targetId),
          );
          for (const card of cards)
            store.releaseBasicCard(state, data, {
              setId: card.setId,
              targetId: card.targetId,
              versionHash: card.current!.hash,
            });
          store.writeMeta("basic-design", data);
          return;
        }
        current.approval = approval;
        current.approvalHistory.push(structuredClone(approval));
        const queued =
          (state.run?.status === "running" ||
            state.tasks.some((task) => task.status === "running")) &&
          state.run?.id !== current.runId;
        store.basicRun(state, current, "elaborating", queued);
        current.needsElaboration = queued;
        if (!queued) store.enqueueBasicElaboration(state, current);
        store.event(
          "basic_design.human_approved",
          null,
          `Menschliche Freigabe des exakten Entwurfs ${approval.draftHash}: ${approval.targetIds.join(", ")}.`,
        );
      }
    }
    syncDesignCardStatus(data, current);
  }
  store.writeMeta("basic-design", data);
}
