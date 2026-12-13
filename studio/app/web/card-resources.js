"use strict";
window.NetgridCardResources = {
  create({ studioState, request, render }) {
    let proposalSnapshot = null;

    let proposalState = null;

    let cardResourcesPromise = null;

    let cardResourcesQueued = false;

    let cardResourcesLoaded = false;

    const cardResources = Object.fromEntries(
      ["artworks", "evidence", "proposals", "implementations", "previews"].map(
        (key) => [
          key,
          { data: null, error: "Noch kein bestätigter Nachweis geladen." },
        ],
      ),
    );

    function proposedCards() {
      if (proposalSnapshot === studioState.snapshot) return proposalState;
      proposalSnapshot = studioState.snapshot;
      try {
        const current = studioState.snapshot.setProject;
        if (!current) return (proposalState = { cards: [], error: null });
        const source = cardResources.proposals;
        if (source.error) throw new Error(source.error);
        const data = source.data;
        if (
          !data ||
          data.projectId !== current.project.id ||
          data.runId !== current.runId ||
          data.setRevision !== current.project.setRevision ||
          !Array.isArray(data.proposals)
        )
          throw new Error(
            "Gespeicherte Vorschläge gehören nicht zum aktuellen Setauftrag und Setstand. Stand erneut laden.",
          );
        const slots = current.artifacts.find(
          (r) => r.content.kind === "set_skeleton",
        )?.content.slots;
        const tasks = studioState.snapshot.tasks.filter(
          (task) =>
            task.workflow?.projectId === current.project.id &&
            task.runId === current.runId &&
            task.workflow.kind === "design" &&
            ["submitted", "accepted"].includes(task.status),
        );
        const expected = tasks.flatMap(
          (task) => task.workflow.proposedRevisionIds,
        );
        if (
          new Set(expected).size !== expected.length ||
          expected.length !== data.proposals.length ||
          data.proposals.some((p) => !expected.includes(p.revision?.id))
        )
          throw new Error(
            "Taskstand und gespeicherte Vorschlagsfassungen stimmen nicht überein. Stand erneut laden.",
          );
        const latest = new Map();
        for (const entry of data.proposals) {
          const revision = entry.revision;
          const task = tasks.find((t) => t.id === entry.taskId);
          const content = revision?.content;
          const slot = slots?.find(
            (s) => s.id === content?.slotId && s.state === "active",
          );
          if (
            !task ||
            !slot ||
            content?.kind !== "card" ||
            revision.projectId !== current.project.id ||
            revision.artifactId !== "card:" + content.slotId ||
            !task.workflow.targetIds.includes(revision.artifactId) ||
            !task.workflow.proposedRevisionIds.includes(revision.id) ||
            revision.author?.taskId !== task.id ||
            revision.author.inputHash !== task.inputHash ||
            revision.author.sessionId !== task.sessionId ||
            revision.author.roleId !== task.roleId ||
            !/^[0-9a-f]{64}$/.test(revision.hash) ||
            slot.side !== content.side ||
            slot.cardType !== content.cardType
          )
            throw new Error(
              "Widersprüchliche Autoren-, Slot- oder Hashbindung im Vorschlagsbeleg.",
            );
          const time = Date.parse(task.startedAt || task.createdAt);
          if (!Number.isFinite(time))
            throw new Error(
              "Vorschlagsreihenfolge ist nicht zeitlich gebunden.",
            );
          const candidate = {
            slot,
            content,
            task,
            revisionId: revision.id,
            revision,
            time,
          };
          const previous = latest.get(revision.artifactId);
          if (
            !previous ||
            revision.baseSetRevision > previous.revision.baseSetRevision ||
            (revision.baseSetRevision === previous.revision.baseSetRevision &&
              time > previous.time)
          )
            latest.set(revision.artifactId, candidate);
          else if (time === previous.time && task.id !== previous.task.id)
            throw new Error(
              "Mehrdeutige neueste Vorschlagsfassung für denselben Slot.",
            );
        }
        return (proposalState = {
          cards: [...latest.values()].sort((a, b) =>
            a.content.slotId.localeCompare(b.content.slotId),
          ),
          error: null,
        });
      } catch (error) {
        return (proposalState = { cards: null, error: error.message });
      }
    }

    function loadCardResources(force = false) {
      if (cardResourcesPromise) {
        cardResourcesQueued ||= force;
        return cardResourcesPromise;
      }
      if (cardResourcesLoaded && !force) return Promise.resolve(cardResources);
      const epoch = studioState.connectionEpoch;
      cardResourcesPromise = Promise.allSettled([
        request("/api/artworks").then((value) => {
          if (
            value?.schemaVersion !== "netgrid.set-design-art-assets.v1" ||
            value.setId !== "maintenance-window" ||
            !Array.isArray(value.assets)
          )
            throw new Error("Ungültiger Bildmanifestvertrag.");
          const ids = new Set();
          for (const asset of value.assets) {
            if (
              !/^[a-z0-9][a-z0-9-]{0,127}$/.test(asset.id) ||
              ids.has(asset.id) ||
              asset.status !== "draft" ||
              typeof asset.cardId !== "string" ||
              !/^[0-9a-f]{64}$/.test(asset.artifactHash) ||
              !/^[0-9a-f]{64}$/.test(asset.sha256) ||
              asset.imageUrl !==
                `/api/artworks/${asset.id}/${asset.sha256}.png` ||
              typeof asset.title?.de !== "string" ||
              typeof asset.title?.en !== "string" ||
              typeof asset.brief !== "string"
            )
              throw new Error(
                "Bildkennung, Entwurfsbindung oder Bildadresse ist widersprüchlich.",
              );
            ids.add(asset.id);
          }
          return value;
        }),
        request("/api/card-evidence").then((value) => {
          if (
            value?.schemaVersion !==
              "netgrid.set-design-external-evidence.v2" ||
            !Array.isArray(value.records)
          )
            throw new Error(
              "Ungültiger Vertrag für gebundene Kartenprüfungen und Spielnachweise.",
            );
          for (const record of value.records) {
            if (
              typeof record.cardId !== "string" ||
              !/^[0-9a-f]{64}$/.test(record.artifactHash) ||
              record.content?.kind !== "card" ||
              record.cardId !== `card:${record.content.slotId}` ||
              !Array.isArray(record.checks) ||
              record.checks.length === 0 ||
              record.checks.some(
                (check) =>
                  !["engine", "ai"].includes(check.kind) ||
                  check.status !== "pass" ||
                  !Number.isSafeInteger(check.count) ||
                  check.count <= 0,
              )
            )
              throw new Error(
                "Kartenfassung oder technische Prüfstufe ist unvollständig.",
              );
            if (record.games !== null) {
              const games = record.games;
              if (
                !games ||
                games.status !== "completed" ||
                ![
                  "controlGames",
                  "candidateGames",
                  "regularResults",
                  "replayPassed",
                  "illegalActions",
                ].every(
                  (key) => Number.isSafeInteger(games[key]) && games[key] >= 0,
                ) ||
                games.candidateGames <= 0 ||
                games.regularResults >
                  games.controlGames + games.candidateGames ||
                games.replayPassed >
                  games.controlGames + games.candidateGames ||
                !/^[0-9a-f]{64}$/.test(games.sourceHash) ||
                !Array.isArray(games.pairingIds) ||
                games.pairingIds.length === 0 ||
                new Set(games.pairingIds).size !== games.pairingIds.length ||
                !games.pairingIds.every(
                  (id) => typeof id === "string" && /^\d+$/.test(id),
                )
              )
                throw new Error(
                  "Spielstufe benötigt games:null oder gebundene abgeschlossene Partien.",
                );
            }
          }
          return value;
        }),
        request("/api/card-proposals").then((value) => {
          if (
            !value ||
            !Array.isArray(value.proposals) ||
            !Array.isArray(value.reviewTasks) ||
            !("projectId" in value) ||
            !("runId" in value)
          )
            throw new Error(
              "Gespeicherte Vorschlagsbelege sind unvollständig.",
            );
          return value;
        }),
        request("/api/card-implementations").then((value) => {
          if (
            value?.schemaVersion !==
              "netgrid.set-design-normal-implementations.v2" ||
            !Array.isArray(value.records) ||
            !Array.isArray(value.sets)
          )
            throw new Error(
              "Ungültiger Vertrag für normale Kartenimplementierungen.",
            );
          const ids = new Set();
          for (const record of value.records) {
            if (
              !/^card:[a-z0-9][a-z0-9-]{0,154}$/.test(record.cardId) ||
              ids.has(record.cardId) ||
              !/^[a-z0-9][a-z0-9-]*$/.test(record.setId) ||
              typeof record.printingId !== "string" ||
              !record.printingId.trim() ||
              typeof record.collectorNumber !== "string" ||
              !record.collectorNumber.trim() ||
              !Number.isSafeInteger(record.cardDefinitionId) ||
              record.cardDefinitionId <= 0 ||
              !/^[0-9a-f]{64}$/.test(record.artifactHash) ||
              !/^[0-9a-f]{64}$/.test(record.specSHA256) ||
              typeof record.artifactRevisionId !== "string" ||
              typeof record.matchesPrintedDraft !== "boolean" ||
              typeof record.matchesStudioReference !== "boolean"
            )
              throw new Error(
                "Normale Kartenregistrierung oder Entwurfsbindung ist widersprüchlich.",
              );
            ids.add(record.cardId);
          }
          return value;
        }),
        request("/api/card-previews").then((value) => {
          if (
            value?.schemaVersion !== "netgrid.set-design-card-previews.v1" ||
            value.setId !== "maintenance-window" ||
            !["rendered", "not_rendered"].includes(value.status) ||
            !Array.isArray(value.records)
          )
            throw new Error(
              "Ungültiger Vertrag für vollständige Kartenproben.",
            );
          const ids = new Set();
          for (const record of value.records) {
            if (
              !/^[a-z0-9][a-z0-9-]{0,154}-(de|en)$/.test(record.id) ||
              ids.has(record.id) ||
              record.cardId !== `card:${record.id.slice(0, -3)}` ||
              record.locale !== record.id.slice(-2) ||
              !/^[0-9a-f]{64}$/.test(record.artifactHash) ||
              !/^[0-9a-f]{64}$/.test(record.sha256) ||
              record.imageUrl !==
                `/api/card-previews/${record.id}/${record.sha256}.png` ||
              typeof record.title !== "string" ||
              record.width !== 756 ||
              record.height !== 1056 ||
              record.completeRules !== true ||
              typeof record.layout?.belowProfileMinimum !== "boolean" ||
              !Number.isFinite(record.layout.printedFontPt)
            )
              throw new Error(
                "Sprache, Entwurfsbindung oder Satzbefund der Kartenprobe ist widersprüchlich.",
              );
            ids.add(record.id);
          }
          return value;
        }),
      ])
        .then((results) => {
          if (
            epoch !== studioState.connectionEpoch ||
            studioState.pageSuspended
          )
            return;
          for (const [index, key] of [
            "artworks",
            "evidence",
            "proposals",
            "implementations",
            "previews",
          ].entries()) {
            const result = results[index];
            cardResources[key] =
              result.status === "fulfilled"
                ? { data: result.value, error: null }
                : { data: null, error: result.reason.message };
          }
          proposalSnapshot = null;
          cardResourcesLoaded = true;
          render();
          return cardResources;
        })
        .finally(() => {
          if (epoch !== studioState.connectionEpoch) return;
          cardResourcesPromise = null;
          if (cardResourcesQueued) {
            cardResourcesQueued = false;
            void loadCardResources(true);
          }
        });
      return cardResourcesPromise;
    }
    function cancelCardResourceRequests() {
      cardResourcesPromise = null;
      cardResourcesQueued = false;
    }
    function hasLoadedCardResources() {
      return cardResourcesLoaded;
    }
    return {
      loadCardResources,
      proposedCards,
      cardResources,
      cancelCardResourceRequests,
      hasLoadedCardResources,
    };
  },
};
