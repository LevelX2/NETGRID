"use strict";

window.NetgridBasicDesign = {
  create(helpers) {
    const {
      getSnapshot,
      activityConfirmed,
      el,
      button,
      badge,
      panel,
      sectionHeading,
      field,
      input,
      select,
      formDialog,
      navigate,
      canWrite,
      canApproveCard,
      render,
      command,
      request,
      notice,
    } = helpers;
    const typeNames = {
      agenda: "Agenda",
      ice: "ICE",
      asset: "Node",
      upgrade: "Upgrade",
      operation: "Operation",
      program: "Programm",
      hardware: "Hardware",
      resource: "Ressource",
      event: "Prep",
    };
    const subtypeNames = {
      access_control: "Zugriffsschutz",
      asset: "Anlage",
      black_ops: "Schwarze Operation",
      control_system: "Leittechnik",
      gray_ops: "Graue Operation",
      research: "Forschung",
    };
    const statusNames = {
      designing: "Grunddesign in Arbeit",
      design_queued: "Grunddesignrunde eingeplant",
      awaiting_approval: "Deine Freigabe steht aus",
      queued: "Freigegeben · Ausarbeitung vorgemerkt",
      elaborating: "Ausarbeitung läuft",
      elaborated: "Ausarbeitung vorgelegt",
      producing: "Umsetzung läuft",
      implemented: "Umgesetzt · im Kartenpool",
      paused: "Angehalten",
      attention: "Klärung erforderlich",
    };
    const roleNames = {
      "designer-systems": "Systeme und Deckbau",
      "designer-experience": "Spielerlebnis",
      "designer-world": "Welt und Setidee",
    };
    const productionStageNames = {
      implementation: "Regelumsetzung und Tests",
      illustration: "Illustration",
      layout: "Kartenlayout DE/EN",
    };
    const pendingResumes = new Set();
    const resumeErrors = new Map();
    const openedSketches = new Set();
    const approvalNotes = new Map();
    const pendingApprovals = new Set();
    const approvalErrors = new Map();
    function rememberDetails(node, key) {
      node.open = openedSketches.has(key);
      node.addEventListener("toggle", () => {
        if (node.open) openedSketches.add(key);
        else openedSketches.delete(key);
      });
    }
    const cardCount = (count) => count + (count === 1 ? " Karte" : " Karten");
    let archiveOrders = [],
      optionsBySet;
    const sessions = () => [
      ...getSnapshot().basicDesignOrders,
      ...archiveOrders,
    ];
    function setChoices() {
      const sets = new Map();
      const project = getSnapshot().setProject?.project;
      if (project)
        sets.set(project.id, { id: project.id, title: project.title.de });
      for (const set of getSnapshot().designSets ?? []) sets.set(set.id, set);
      for (const session of sessions()) sets.set(session.set.id, session.set);
      return [...sets.values()].filter((set) => !set.originalImport);
    }
    function targetsFor(setId) {
      if (optionsBySet) return optionsBySet.get(setId)?.targets ?? [];
      const s = getSnapshot();
      const cards = new Map();
      if (s.setProject?.project.id === setId) {
        const artifacts = s.setProject.artifacts;
        const skeleton = artifacts.find(
          (a) => a.content.kind === "set_skeleton",
        );
        for (const slot of skeleton?.content.slots ?? []) {
          if (slot.state !== "active") continue;
          const draft = artifacts.find(
            (a) => a.content.kind === "card" && a.content.slotId === slot.id,
          );
          cards.set("card:" + slot.id, {
            id: "card:" + slot.id,
            title: draft ? draft.content.texts.de.title : slot.function,
            side: slot.side,
            cardType: slot.cardType,
          });
        }
      }
      for (const session of sessions().filter(
        (item) => item.set.id === setId,
      )) {
        for (const target of session.scope.targets)
          cards.set(target.id, target);
        for (const draft of session.latestDraft?.cards ?? [])
          cards.set(draft.targetId, {
            id: draft.targetId,
            title: draft.workingTitle,
            side: draft.side,
            cardType: draft.cardType,
          });
      }
      return [...cards.values()];
    }
    function busy(order) {
      return getSnapshot().tasks.some(
        (task) =>
          task.status === "running" &&
          (!order ||
            task.basicDesign?.targetIds.some((id) =>
              order.scope.targetIds.includes(id),
            )),
      );
    }
    function textarea(value, id) {
      const node = el("textarea");
      node.value = value;
      node.id = id;
      node.rows = 5;
      return node;
    }
    function workingValues(text) {
      const rows = [];
      const notes = [];
      const patterns = [
        [/^(?:Rez|Rezkosten)\s+(.+)$/i, "Rezkosten"],
        [/^(?:Trash|Zugriffstrash|Trashkosten)\s+(.+)$/i, "Trashkosten"],
        [/^(?:Installation|Installationskosten)\s+(.+)$/i, "Installation"],
        [/^Spielkosten\s+(.+)$/i, "Spielkosten"],
        [/^(\d+\s*MU\b.*)$/i, "Speicher"],
        [/^((?:Common|Uncommon|Rare)\b.*)$/i, "Seltenheit"],
        [/^(einzigartig|nicht einzigartig)\.?$/i, "Einzigartigkeit"],
      ];
      for (const part of text
        .split(/;\s*|\n+|(?<=[.!?])\s+(?=[A-ZÄÖÜ])/)
        .filter(Boolean)) {
        const labelled = patterns.find(([pattern]) =>
          pattern.test(part.trim()),
        );
        if (labelled)
          rows.push([labelled[1], part.trim().match(labelled[0])[1]]);
        else notes.push(part.trim());
      }
      return el(
        "section",
        "basic-working-values",
        el("h4", "", "Arbeitswerte"),
        rows.length
          ? el(
              "table",
              "basic-values-table",
              el(
                "caption",
                "sr-only",
                "Grobe Werte des aktuellen Kartenentwurfs",
              ),
              el(
                "tbody",
                "",
                rows.map(([label, value]) =>
                  el("tr", "", el("th", "", label), el("td", "", value)),
                ),
              ),
            )
          : null,
        notes.length
          ? notes.join(" ").length > 500
            ? el(
                "details",
                "basic-history-item",
                el("summary", "", "Weitere Eckpunkte und Rechenbeispiele"),
                el(
                  "ul",
                  "basic-value-notes",
                  notes.map((note) => el("li", "", note)),
                ),
              )
            : el(
                "ul",
                "basic-value-notes",
                notes.map((note) => el("li", "", note)),
              )
          : null,
      );
    }
    async function openStart(options = {}) {
      if (getSnapshot().catalogEnabled) {
        try {
          optionsBySet = new Map(
            (await request("/api/design-options")).map((item) => [
              item.id,
              item,
            ]),
          );
        } catch (error) {
          helpers.showError(error.message);
          return;
        }
      }
      const choices = setChoices().filter(
        (set) =>
          !options.review ||
          options.review.setId === getSnapshot().reviewProjects[set.id],
      );
      if (options.review && !choices.length) {
        helpers.showError("Für dieses Set ist kein Designprojekt verfügbar.");
        return;
      }
      const setControl = select(
        choices.map((s) => [s.id, s.title]),
        options.setId ?? choices[0]?.id,
        "basic-design-set",
      );
      const mode = select(
        [
          ["cards", "Einzelne Karten"],
          ["type", "Alle Karten eines Typs"],
          ["all", "Ganzes Set"],
          ["additions", "Neue Karten ergänzen"],
          ...(options.review ? [] : [["new", "Neues Set"]]),
        ],
        options.mode ?? (choices.length ? "cards" : "new"),
        "basic-design-selection",
      );
      const type = select(
        Object.entries(typeNames).map(([id, name]) => [id, name]),
        options.cardType ?? "upgrade",
        "basic-design-type",
      );
      setControl.setAttribute("aria-label", "Set");
      mode.setAttribute("aria-label", "Umfang");
      type.setAttribute("aria-label", "Kartentyp");
      const directives = textarea(
        options.directives ?? "",
        "basic-design-directives",
      );
      directives.maxLength = 12000;
      const additionCount = input(
        "number",
        "",
        16,
        "basic-design-addition-count",
      );
      additionCount.min = "1";
      additionCount.max = "80";
      additionCount.step = "1";
      additionCount.setAttribute("aria-label", "Kartenanzahl");
      const sideAllocation = select(
        [
          ["balanced", "Je zur Hälfte"],
          ["runner", "Nur Runner"],
          ["corp", "Nur Corporation"],
          ["custom", "Eigene Aufteilung"],
        ],
        "balanced",
        "basic-design-side-allocation",
      );
      const runnerCount = input("number", "", 8, "basic-design-runner-count");
      const corpCount = input("number", "", 8, "basic-design-corp-count");
      for (const control of [runnerCount, corpCount]) {
        control.min = "0";
        control.max = "80";
        control.step = "1";
      }
      function additionSideCounts() {
        const total = additionCount.valueAsNumber;
        if (sideAllocation.value === "balanced")
          return { runner: total / 2, corp: total / 2 };
        if (sideAllocation.value === "runner")
          return { runner: total, corp: 0 };
        if (sideAllocation.value === "corp") return { runner: 0, corp: total };
        return {
          runner: runnerCount.valueAsNumber,
          corp: corpCount.valueAsNumber,
        };
      }
      const newTitle = input(
        "text",
        "Name des neuen Sets",
        "",
        "basic-design-new-title",
      );
      const newBrief = textarea("", "basic-design-new-brief");
      const seeds = textarea("", "basic-design-new-seeds");
      const search = input(
        "search",
        "Name oder Kartennummer",
        "",
        "basic-design-card-search",
      );
      const selectionList = el("div", "basic-selection-list");
      const selectionHint = options.review ? el("p", "task-subtitle") : null;
      const noMatches = el("p", "task-subtitle");
      noMatches.setAttribute("role", "status");
      const cardPicker = el(
        "div",
        "form-stack",
        selectionHint,
        field("Karten nach Namen oder Nummer filtern", search),
        selectionList,
        noMatches,
      );
      const count = el("p", "task-subtitle");
      let boxes = [];
      function updateCount() {
        if (mode.value === "additions") {
          const total = additionCount.valueAsNumber;
          const { runner, corp } = additionSideCounts();
          const valid =
            Number.isInteger(total) &&
            total >= 1 &&
            total <= 80 &&
            Number.isInteger(runner) &&
            runner >= 0 &&
            Number.isInteger(corp) &&
            corp >= 0 &&
            runner + corp === total;
          count.textContent = valid
            ? `${cardCount(total)} neu: ${runner} Runner, ${corp} Corporation. Kartentypen werden im Grunddesign gewählt.`
            : "Bitte Kartenanzahl und Seitenaufteilung passend festlegen.";
          return;
        }
        const selectedCards =
          mode.value === "cards" ? boxes.filter((box) => box.node.checked) : [];
        const selected =
          mode.value === "cards"
            ? selectedCards.length
            : mode.value === "type"
              ? targetsFor(setControl.value).filter(
                  (x) => x.cardType === type.value,
                ).length
              : targetsFor(setControl.value).length;
        const hiddenSelected = selectedCards.filter(
          (box) => !selectionList.contains(box.view),
        ).length;
        count.textContent =
          cardCount(selected) +
          " ausgewählt. Die Auswahl bleibt für diese Designrunde fest." +
          (hiddenSelected
            ? " Durch den Filter ausgeblendet: " +
              cardCount(hiddenSelected) +
              "."
            : "");
      }
      function filterCards() {
        const query = search.value.trim().toLocaleLowerCase("de");
        const matches = boxes.filter(
          (box) =>
            box.target.title.toLocaleLowerCase("de").includes(query) ||
            box.target.number?.toLocaleLowerCase("de").includes(query),
        );
        selectionList.replaceChildren(...matches.map((box) => box.view));
        selectionList.scrollTop = 0;
        selectionList.hidden = matches.length === 0;
        noMatches.hidden = matches.length > 0;
        noMatches.textContent = query
          ? "Keine passenden Karten."
          : "Dieses Set enthält keine auswählbaren Karten.";
        updateCount();
      }
      function fillCards() {
        boxes = targetsFor(setControl.value).map((target) => {
          const node = input("checkbox", "", undefined);
          node.checked = options.targetIds?.includes(target.id) ?? false;
          node.addEventListener("change", updateCount);
          return {
            target,
            node,
            view: el(
              "label",
              "basic-selection-row",
              node,
              el(
                "span",
                "",
                el("strong", "", target.title),
                el(
                  "small",
                  "",
                  [
                    target.number,
                    typeNames[target.cardType] ?? "Kartentyp noch offen",
                  ]
                    .filter(Boolean)
                    .join(" · "),
                ),
              ),
            ),
          };
        });
        if (selectionHint) {
          boxes.sort((a, b) => Number(b.node.checked) - Number(a.node.checked));
          const selected = boxes.filter((box) => box.node.checked);
          selectionHint.textContent = !selected.length
            ? "Keine eindeutige Vorauswahl. Bitte wähle die zu ändernden Karten aus."
            : selected.length !== options.targetIds.length
              ? "Ein Teil der genannten Karten fehlt im aktuellen Set. Bitte prüfe die Auswahl."
              : "Die Vorauswahl stammt aus der Prüfung. Bitte prüfe, welche Karten geändert werden sollen.";
        }
        filterCards();
      }
      const setField = field("Set", setControl);
      const typeField = field("Kartentyp", type);
      const titleField = field("Setname", newTitle);
      const briefField = field("Motiv und Ziel", newBrief);
      const seedsField = field(
        "Erste Kartenideen",
        seeds,
        "Optional: eine Idee pro Zeile. Ein neuer Setauftrag kann zunächst ohne Karten beginnen.",
      );
      const additionCountField = field(
        "Kartenanzahl",
        additionCount,
        "1 bis 80 neue Karten.",
      );
      const sideAllocationField = field("Seitenaufteilung", sideAllocation);
      const customCounts = el(
        "div",
        "form-grid",
        field("Runnerkarten", runnerCount),
        field("Corporation-Karten", corpCount),
      );
      const directivesField = field(
        "Direktiven",
        directives,
        "Zum Beispiel: konkurrenzfähiger machen, weniger Nebenregeln oder eine bestimmte Deckidee unterstützen.",
      );
      function updateMode() {
        const isNew = mode.value === "new";
        const isAddition = mode.value === "additions";
        const isCustom = isAddition && sideAllocation.value === "custom";
        setField.hidden = isNew;
        cardPicker.hidden = mode.value !== "cards";
        typeField.hidden = mode.value !== "type";
        count.hidden = isNew;
        titleField.hidden = !isNew;
        briefField.hidden = !isNew;
        seedsField.hidden = !isNew;
        additionCountField.hidden = !isAddition;
        sideAllocationField.hidden = !isAddition;
        customCounts.hidden = !isCustom;
        additionCount.disabled = !isAddition;
        sideAllocation.disabled = !isAddition;
        runnerCount.disabled = !isCustom;
        corpCount.disabled = !isCustom;
        directivesField.querySelector("span").textContent = isAddition
          ? "Auftragstext"
          : "Direktiven";
        directivesField.querySelector("small").textContent = isAddition
          ? "Beschreibe die gewünschten Funktionen, Schwerpunkte und Grenzen der neuen Karten."
          : "Zum Beispiel: konkurrenzfähiger machen, weniger Nebenregeln oder eine bestimmte Deckidee unterstützen.";
        updateCount();
      }
      mode.addEventListener("change", updateMode);
      setControl.addEventListener("change", fillCards);
      search.addEventListener("input", filterCards);
      search.addEventListener("keydown", (event) => {
        if (event.key === "Enter") event.preventDefault();
      });
      type.addEventListener("change", updateCount);
      sideAllocation.addEventListener("change", updateMode);
      for (const control of [additionCount, runnerCount, corpCount])
        control.addEventListener("input", updateCount);
      fillCards();
      updateMode();
      formDialog(
        options.review ? "Änderung ausarbeiten" : "Grunddesign beginnen",
        options.review
          ? "Prüfe die Kartenauswahl und passe die Direktiven bei Bedarf an. Die Umsetzung gibst du später für jeden Entwurf einzeln frei."
          : "Drei Designperspektiven arbeiten an dieser Auswahl. Deine Direktiven geben die Richtung vor.",
        el(
          "div",
          "form-stack",
          field("Umfang", mode),
          setField,
          cardPicker,
          typeField,
          additionCountField,
          sideAllocationField,
          customCounts,
          count,
          titleField,
          briefField,
          seedsField,
          directivesField,
        ),
        options.review ? "Überarbeitung starten" : "Grunddesign starten",
        async () => {
          if (mode.value === "new") {
            const ideas = seeds.value
              .split(/\r?\n/)
              .map((x) => x.trim())
              .filter(Boolean);
            if (!newTitle.value.trim() || !newBrief.value.trim())
              throw new Error("Bitte Setname und Motiv eintragen.");
            await command("start_basic_design", {
              newSet: {
                title: newTitle.value.trim(),
                brief: newBrief.value.trim(),
                seeds: ideas,
              },
              directives: directives.value.trim(),
            });
          } else if (mode.value === "additions") {
            if (!setControl.value)
              throw new Error("Bitte ein bestehendes Set auswählen.");
            const total = additionCount.valueAsNumber;
            const sideCounts = additionSideCounts();
            if (!Number.isInteger(total) || total < 1 || total > 80)
              throw new Error(
                "Bitte eine ganze Kartenanzahl zwischen 1 und 80 angeben.",
              );
            if (sideAllocation.value === "balanced" && total % 2 !== 0)
              throw new Error(
                "Für gleiche Hälften bitte eine gerade Kartenanzahl wählen oder die Seitenaufteilung ändern.",
              );
            if (
              !Number.isInteger(sideCounts.runner) ||
              sideCounts.runner < 0 ||
              !Number.isInteger(sideCounts.corp) ||
              sideCounts.corp < 0 ||
              sideCounts.runner + sideCounts.corp !== total
            )
              throw new Error(
                "Runner- und Corporation-Anzahl müssen zusammen der Kartenanzahl entsprechen.",
              );
            if (!directives.value.trim())
              throw new Error(
                "Bitte einen Auftragstext für die neuen Karten eintragen.",
              );
            await command("start_basic_design", {
              setId: setControl.value,
              ...(options.review
                ? {
                    recommendationId: options.review.id,
                    edition: optionsBySet.get(setControl.value)?.edition,
                  }
                : {}),
              selection: { kind: "additions", count: total, sideCounts },
              directives: directives.value.trim(),
            });
          } else {
            let selection;
            if (mode.value === "cards") {
              const targetIds = boxes
                .filter((box) => box.node.checked)
                .map((box) => box.target.id);
              if (!targetIds.length)
                throw new Error("Bitte mindestens eine Karte auswählen.");
              selection = { kind: "cards", targetIds };
            } else if (mode.value === "type") {
              if (
                !targetsFor(setControl.value).some(
                  (x) => x.cardType === type.value,
                )
              )
                throw new Error(
                  "Für diesen Kartentyp gibt es im gewählten Set keine Karten.",
                );
              selection = { kind: "type", cardType: type.value };
            } else selection = { kind: "all" };
            await command("start_basic_design", {
              setId: setControl.value,
              ...(options.review
                ? { recommendationId: options.review.id }
                : {}),
              edition: optionsBySet?.get(setControl.value)?.edition,
              selection,
              directives: directives.value.trim(),
            });
          }
          navigate("design");
        },
        true,
      );
    }
    function openOriginalImport() {
      const file = input("file", "", "", "original-card-manifest");
      file.accept = ".json,application/json";
      formDialog(
        "Originalkarten übernehmen",
        "Das Studio prüft die gebundenen Druckdaten und Dateihashes. Anschließend liegen die Originalfassungen zur Freigabe vor.",
        field(
          "Importdatei (JSON)",
          file,
          "Verwende eine vorbereitete Importdatei mit Set-ID, Kartendaten und Quellenpfaden im Quellcheckout.",
        ),
        "Quellen prüfen",
        async () => {
          if (!file.files.length)
            throw new Error("Bitte eine Importdatei auswählen.");
          let payload;
          try {
            payload = JSON.parse(await file.files[0].text());
          } catch {
            throw new Error("Die Importdatei enthält kein gültiges JSON.");
          }
          if (!payload || typeof payload !== "object" || Array.isArray(payload))
            throw new Error("Die Importdatei muss ein JSON-Objekt enthalten.");
          await command("import_original_cards", payload);
          navigate("design");
          notice("Die Originalfassungen stehen zur Freigabe bereit.", {
            toast: true,
          });
        },
        true,
      );
    }
    function openCardIteration(record) {
      const current = record.current;
      const directives = textarea("", "basic-design-card-revision-directives");
      directives.maxLength = 12000;
      formDialog(
        "Grunddesign überarbeiten",
        `„${current.sketch.workingTitle}“ · Fassung ${current.number}. Nur diese Karte erhält eine neue Designrunde.`,
        field("Was soll sich ändern?", directives),
        "Neue Designrunde starten",
        async () => {
          const feedback = directives.value.trim();
          if (!feedback)
            throw new Error(
              "Bitte beschreibe, was sich am Entwurf ändern soll.",
            );
          await command("start_basic_design", {
            setId: record.setId,
            selection: { kind: "cards", targetIds: [record.targetId] },
            versionHash: current.hash,
            directives: feedback,
          });
          notice(
            `Für „${current.sketch.workingTitle}“ ist eine neue Designrunde beauftragt.`,
            {
              toast: true,
              durationMs: 3000,
            },
          );
        },
      );
    }
    function openIteration(session) {
      const directives = textarea("", "basic-design-revision-directives");
      formDialog(
        "Grunddesign überarbeiten",
        "Die drei Perspektiven arbeiten am gezeigten Entwurf weiter. Eine frühere Freigabe gilt für diese Überarbeitung nicht.",
        field("Was soll sich ändern?", directives),
        "Neue Designrunde starten",
        async () => {
          if (!directives.value.trim())
            throw new Error(
              "Bitte eine konkrete Richtung für die Überarbeitung angeben.",
            );
          await command("iterate_basic_design", {
            sessionId: session.id,
            draftHash: session.latestDraft?.hash ?? null,
            directives: directives.value.trim(),
          });
        },
      );
    }
    function finalizedValues(values, title = "Ausgearbeitete Kartenwerte") {
      const labels = {
        installCost: "Installation",
        rezCost: "Rezkosten",
        playCost: "Spielkosten",
        trashCost: "Trashkosten",
        memoryCost: "Speicher (MU)",
        advancementRequirement: "Entwicklung",
        agendaPoints: "Agendapunkte",
        strength: "Stärke",
      };
      return el(
        "section",
        "basic-working-values",
        el("h4", "", title),
        el(
          "table",
          "basic-values-table",
          el(
            "tbody",
            "",
            Object.entries(labels)
              .filter(([field]) => values[field] !== null)
              .map(([field, label]) =>
                el(
                  "tr",
                  "",
                  el("th", "", label),
                  el(
                    "td",
                    "",
                    typeof values[field] === "object"
                      ? values[field].kind === "fixed"
                        ? values[field].value
                        : values[field].note
                      : values[field],
                  ),
                ),
              ),
          ),
        ),
        values.unique ? el("p", "task-subtitle", "Einzigartig") : null,
      );
    }
    function revision(record, order) {
      if (
        !order?.edition ||
        !order.editionSet ||
        !["cards", "type", "all"].includes(order.scope.selector.kind)
      )
        return null;
      // Use the immutable edition bound to this order, even after a catalog update.
      const target = order.scope.targets.find((t) => t.id === record.targetId);
      const before = JSON.parse(target.seed);
      if (
        before.id !== record.targetId ||
        before.setId !== order.editionSet ||
        before.digest !== target.sourceHash
      )
        throw new Error(
          "Die Ausgangskarte stimmt nicht mit dem Auftrag überein.",
        );
      const { numbers, rules } = helpers.cardDetails(before);
      const draft = record.current.sketch;
      return el(
        "div",
        "basic-revision",
        el(
          "section",
          "basic-proposed-rules",
          el("h4", "", "Vorher · " + before.title),
          el("p", "task-subtitle", numbers),
          el("p", "basic-effect", rules),
          before.facts.rulesEn
            ? el(
                "details",
                "basic-history-item",
                el("summary", "", "Englischer Regeltext"),
                el("p", "basic-effect", before.facts.rulesEn),
              )
            : null,
        ),
        el(
          "section",
          "basic-proposed-rules",
          el("h4", "", "Entwurf · " + draft.workingTitle),
          el("p", "task-subtitle", draft.workingValues),
          draft.proposedRulesText
            ? el("p", "basic-effect", draft.proposedRulesText)
            : [
                el("p", "task-subtitle", "Grundeffekt · Kartentext noch offen"),
                el("p", "basic-effect", draft.effect),
              ],
        ),
      );
    }
    function sketch(card, context, { elaboration, comparison } = {}) {
      const values = elaboration?.characteristics;
      const key = context + ":" + card.targetId;
      if (card.originalSource) {
        const { sourcePath, location, characteristics, rarity } =
          card.originalSource;
        const rarities = {
          common: "Häufig",
          uncommon: "Ungewöhnlich",
          rare: "Selten",
        };
        const node = el(
          "details",
          "basic-sketch",
          el(
            "summary",
            "basic-sketch-heading",
            el("span", "basic-card-title", el("strong", "", card.workingTitle)),
            badge(typeNames[card.cardType] ?? card.cardType),
          ),
          el("p", "task-subtitle", sourcePath + " · " + location),
          el(
            "p",
            "",
            [rarities[rarity], ...characteristics.subtypes].join(" · "),
          ),
          finalizedValues(characteristics, "Gedruckte Kartenwerte"),
          card.proposedRulesText
            ? el(
                "section",
                "basic-proposed-rules",
                el("h4", "", "Gedruckter Regeltext"),
                el("p", "basic-effect", card.proposedRulesText),
              )
            : null,
          elaboration
            ? el(
                "section",
                "basic-proposed-rules",
                el("h4", "", "Ausgearbeiteter Kartentext"),
                el("p", "basic-effect", elaboration.texts.de.rulesText),
              )
            : null,
        );
        rememberDetails(node, key);
        return node;
      }
      const cardText = elaboration
        ? elaboration.texts.de.rulesText
        : card.proposedRulesText;
      const subtypeIds = values?.subtypes ?? card.subtypeDesign?.ids;
      const subtypeChoice = subtypeIds?.length
        ? subtypeIds
            .map((id) =>
              Object.hasOwn(subtypeNames, id) ? subtypeNames[id] : id,
            )
            .join(" / ")
        : "Ohne Subtyp";
      const comparisons = el(
        "section",
        "basic-comparisons",
        el("h4", "", "Ähnlichste Vergleichskarten"),
        card.comparisons?.length
          ? card.comparisons.map((comparison) =>
              el(
                "article",
                "basic-comparison",
                el(
                  "div",
                  "basic-sketch-heading",
                  el("strong", "", comparison.title),
                  badge(typeNames[comparison.cardType] ?? comparison.cardType),
                ),
                el("p", "", comparison.similarity),
                el("p", "task-subtitle", comparison.difference),
                el(
                  "details",
                  "basic-history-item",
                  el("summary", "", "Gedruckter Regeltext (EN)"),
                  el(
                    "p",
                    "basic-effect",
                    comparison.rulesText.kind === "literal"
                      ? comparison.rulesText.value
                      : "Der gebundene Quelltext enthält einen nicht aufgelösten Regelausdruck.",
                  ),
                ),
              ),
            )
          : el("p", "task-subtitle", "Vergleichskarten sind noch offen."),
      );
      const node = el(
        "details",
        "basic-sketch",
        el(
          "summary",
          "basic-sketch-heading",
          el(
            "span",
            "basic-card-title",
            el("strong", "", card.workingTitle),
            el(
              "small",
              "",
              card.workingTitleEn ?? "Englischer Arbeitstitel noch offen",
            ),
          ),
          badge(typeNames[card.cardType] ?? card.cardType),
        ),
        comparison ?? [
          values ? finalizedValues(values) : workingValues(card.workingValues),
          el(
            "section",
            "basic-proposed-rules",
            el(
              "h4",
              "basic-effect-heading",
              elaboration
                ? "Ausgearbeiteter Kartentext"
                : "Voraussichtlicher Kartentext",
            ),
            cardText
              ? el("p", "basic-effect", cardText)
              : el(
                  "p",
                  "task-subtitle",
                  "Noch kein Kartentextentwurf vorhanden.",
                ),
          ),
        ],
        el(
          "section",
          "basic-name-rationale",
          el("h4", "", "Name, Motiv und Wirkung"),
          el("p", "", card.nameRationale ?? "Namensherleitung noch offen."),
        ),
        card.subtypeDesign || subtypeIds?.length
          ? el(
              "section",
              "basic-subtype-design",
              el("h4", "", "Subtypwahl"),
              el("p", "", subtypeChoice),
              card.subtypeDesign
                ? el("p", "", card.subtypeDesign.rationale)
                : null,
              card.subtypeDesign
                ? el("p", "", card.subtypeDesign.interactions)
                : null,
            )
          : null,
        el("h4", "basic-effect-heading", "Grundeffekt"),
        el("p", "basic-effect", card.effect),
        el(
          "dl",
          "basic-sketch-facts",
          el("dt", "", "Aufgabe im Set"),
          el("dd", "", card.function),
        ),
        el(
          "details",
          "basic-history-item",
          el("summary", "", "Stärken, Vergleiche und offene Fragen"),
          el(
            "dl",
            "basic-sketch-facts",
            el("dt", "", "Stärken und Einsatzgrund"),
            el("dd", "", card.strengths),
            el("dt", "", "Grenzen und offene Fragen"),
            el("dd", "", card.weaknesses),
          ),
        ),
        comparisons,
      );
      node.open = openedSketches.has(key);
      node.addEventListener("toggle", () => {
        if (node.open) openedSketches.add(key);
        else openedSketches.delete(key);
      });
      return node;
    }
    function phaseLine(session) {
      const current =
        session.status === "implemented"
          ? 3
          : session.approval ||
              [
                "queued",
                "elaborating",
                "elaborated",
                "producing",
                "implemented",
              ].includes(session.status)
            ? 2
            : session.status === "awaiting_approval"
              ? 1
              : 0;
      return el(
        "ol",
        "basic-phases",
        [
          session.set.originalImport ? "Quellenabgleich" : "Grunddesign",
          "Deine Freigabe",
          "Umsetzung",
        ].map((name, index) => {
          const node = el(
            "li",
            index === current
              ? "is-current"
              : index < current
                ? "is-complete"
                : "",
            el("span", "basic-phase-number", index + 1),
            name,
          );
          if (index === current) node.setAttribute("aria-current", "step");
          return node;
        }),
      );
    }
    function orderName(order) {
      return (
        order.title ??
        (order.linkedTargetIds?.length === 1
          ? (order.scope.targets[0]?.title ?? order.set.title) + " überarbeiten"
          : order.set.title +
            " · " +
            cardCount(
              order.linkedTargetIds?.length ?? order.scope.targetIds.length,
            ))
      );
    }
    function cardAnchor(record) {
      return "basic-card-" + record.setId + "-" + record.targetId;
    }
    let archiveFocus = null;
    function openCard(record) {
      if (Number.isInteger(record.archivePage)) {
        archiveFocus = cardAnchor(record);
        openedSketches.add("cards:true");
        pages.set("cards:true", record.archivePage);
        openedSketches.add("card:" + record.setId + ":" + record.targetId);
        if (location.hash === "#production") render();
        else navigate("production");
        return;
      }
      const view = inProduction(record) ? "production" : "design";
      openedSketches.add("card:" + record.setId + ":" + record.targetId);
      const reveal = () => {
        const node = document.getElementById(cardAnchor(record));
        if (node) {
          node.open = true;
          node.scrollIntoView({ block: "start", behavior: "smooth" });
        }
      };
      if (location.hash === "#" + view) reveal();
      else window.addEventListener("hashchange", reveal, { once: true });
      navigate(view);
    }
    function orderView(order, archivedCards) {
      const s = getSnapshot();
      const linked = (
        Array.isArray(archivedCards) ? archivedCards : s.basicDesignCards
      ).filter(
        (card) =>
          card.setId === order.set.id && card.orderIds.includes(order.id),
      );
      const current = linked.filter((card) => card.currentOrderId === order.id);
      const previous = linked.filter(
        (card) => card.currentOrderId !== order.id,
      );
      const cardLinks = (records) =>
        records.map((card) => {
          const link = el(
            "a",
            "",
            card.current?.sketch.workingTitle ?? card.target.title,
          );
          link.href = inProduction(card) ? "#production" : "#design";
          link.addEventListener("click", (event) => {
            event.preventDefault();
            openCard(card);
          });
          return el("p", "task-subtitle", link);
        });
      const draft = order.latestDraft;
      const actions = el("div", "button-row");
      if (order.needsElaboration)
        actions.append(
          button(
            "Ausarbeitung fortsetzen",
            async () => {
              try {
                await command("start", {
                  sessionId: order.id,
                  expectedOrderHash: order.controlHash,
                });
              } catch (error) {
                helpers.showError(error.message);
              }
            },
            "button button-primary",
            !canWrite() || busy(order),
          ),
        );
      if (
        order.scope.targetIds.length &&
        !order.set.originalImport &&
        ![
          "designing",
          "elaborating",
          "producing",
          "queued",
          "superseded",
        ].includes(order.status)
      )
        actions.append(
          button(
            "Mit Direktiven überarbeiten",
            () => openIteration(order),
            "button button-subtle",
            !canWrite() || busy(order),
          ),
        );
      if (order.status === "awaiting_approval" && draft)
        actions.append(
          button(
            order.set.originalImport
              ? "Originalfassungen zur Umsetzung freigeben"
              : "Diesen Entwurf freigeben und ausarbeiten",
            async () => {
              try {
                await command("approve_basic_design", {
                  sessionId: order.id,
                  expectedOrderHash: order.controlHash,
                  draftHash: draft.hash,
                  targetIds: order.scope.targetIds,
                });
                notice("Die Karten wurden in die Umsetzung übergeben.", {
                  toast: true,
                  durationMs: 3000,
                });
              } catch (error) {
                helpers.showError(error.message);
              }
            },
            "button button-primary",
            !canWrite() || busy(order),
          ),
        );
      const details = el(
        "details",
        "basic-order basic-history-item",
        el(
          "summary",
          "",
          orderName(order),
          " · ",
          cardCount(current.length),
          " aktuell",
        ),
        el("p", "task-subtitle", "Set: " + order.set.title),
        order.scope.targetIds.length ? phaseLine(order) : null,
        el("h4", "", "Vorgaben dieses Auftrags"),
        el(
          "p",
          "source-text",
          order.directives || "Keine zusätzlichen Direktiven.",
        ),
        el("div", "basic-order-links", cardLinks(current)),
        previous.length
          ? el(
              "details",
              "basic-history-item",
              el("summary", "", "Früher zugeordnet · " + previous.length),
              cardLinks(previous),
            )
          : null,
        order.reason ? el("p", "info-line", order.reason) : null,
        draft
          ? el(
              "details",
              "basic-history-item",
              el(
                "summary",
                "",
                order.set.originalImport
                  ? "Geprüfte Originalfassung"
                  : "Ergebnis dieser Designrunde",
              ),
              el("p", "result-summary", draft.summary),
            )
          : null,
        actions.childElementCount
          ? el(
              "details",
              "basic-history-item",
              el("summary", "", "Optionale Bedienung ohne Chat"),
              actions,
            )
          : null,
        order.iterations.length
          ? el(
              "details",
              "basic-history-item",
              el(
                "summary",
                "",
                "Arbeitsnotizen · " +
                  order.iterations.length +
                  (order.iterations.length === 1
                    ? " Designrunde"
                    : " Designrunden"),
              ),
              order.iterations.map((iteration) =>
                el(
                  "details",
                  "basic-history-item",
                  el("summary", "", "Runde " + iteration.number),
                  el("p", "", iteration.directives),
                  iteration.perspectives.map((report) =>
                    el(
                      "p",
                      "source-text",
                      roleNames[report.roleId] + ": " + report.summary,
                    ),
                  ),
                ),
              ),
            )
          : null,
      );
      details.dataset.orderId = order.id;
      [details, ...details.querySelectorAll("details")].forEach((node, index) =>
        rememberDetails(node, "order:" + order.id + ":" + index),
      );
      return details;
    }
    function productionControls(order) {
      const state = getSnapshot();
      const tasks = state.tasks.filter(
        (task) => task.basicDesign?.sessionId === order.id,
      );
      const stageName = (task) =>
        productionStageNames[task?.basicDesign?.productionStage] ??
        "Ausarbeitung";
      const running = tasks.filter((task) => task.status === "running");
      const interrupted = tasks.find((task) =>
        ["failed", "stale"].includes(task.status),
      );
      const queued = tasks.find((task) => task.status === "queued");
      const retry = tasks.find(
        (t) =>
          t.status === "queued" &&
          t.retryAt &&
          t.retryAt > Date.parse(state.serverTime),
      );
      const canResume = ["paused", "attention"].includes(order.status);
      const holder =
        order.production?.sharedWorkspace &&
        (!queued || queued.basicDesign?.productionStage === "layout") &&
        state.tasks.find(
          (task) => task.id === state.sharedProductionOwnerTaskId,
        );
      const otherOrder =
        holder &&
        sessions().find(
          (item) =>
            item.id === holder.basicDesign?.sessionId && item.id !== order.id,
        );
      let label;
      let reason;
      if (running.length) {
        label =
          (activityConfirmed() ? "In Arbeit · " : "Zuletzt aktiv · ") +
          running.map(stageName).join(" + ");
        if (order.production?.workerSlot)
          reason = "Studio-Worker " + order.production.workerSlot;
      } else if (order.resumeRequested) {
        label = "Wiederaufnahme vorgemerkt";
        reason = order.reason;
      } else if (canResume) {
        label = interrupted
          ? "Unterbrochen · " + stageName(interrupted)
          : statusNames[order.status];
        reason = order.reason ?? interrupted?.error?.message;
      } else if (otherOrder) {
        label = "Wartet auf den Produktionsplatz";
        const occupyingCard = state.basicDesignCards.find(
          (card) => card.currentOrderId === otherOrder.id,
        );
        const title =
          occupyingCard?.current?.sketch.workingTitle ?? otherOrder.title;
        reason = ["paused", "attention"].includes(otherOrder.status)
          ? title + " hält den Produktionsplatz und braucht eine Fortsetzung."
          : "Der Produktionsplatz ist durch „" + title + "“ belegt.";
      } else if (queued) {
        label = "Eingeplant · " + stageName(queued);
      } else {
        label =
          order.status === "producing"
            ? "Wartet auf den nächsten Arbeitsschritt"
            : (statusNames[order.status] ?? order.status);
        reason = order.reason;
      }
      if (retry)
        reason =
          stageName(retry) +
          " · Modell ausgelastet. Neuer Versuch ab " +
          new Date(retry.retryAt).toLocaleTimeString("de-DE");
      else if (
        activityConfirmed() &&
        state.productionStall &&
        order.status === "producing" &&
        !running.length
      )
        reason = state.productionStall;
      const pending = pendingResumes.has(order.id);
      const resume =
        canResume && !state.productionPaused && !order.resumeRequested
          ? button(
              pending ? "Wird fortgesetzt …" : "Umsetzung fortsetzen",
              async () => {
                if (pendingResumes.has(order.id)) return;
                pendingResumes.add(order.id);
                resumeErrors.delete(order.id);
                render();
                try {
                  const detail = await request(
                    `/api/runs/${encodeURIComponent(order.runId)}`,
                  );
                  for (const task of detail.tasks.filter(
                    (task) =>
                      task.basicDesign?.sessionId === order.id &&
                      ["failed", "stale"].includes(task.status),
                  ))
                    await command("retry", {
                      taskId: task.id,
                      sessionId: order.id,
                      expectedInputHash: task.inputHash,
                      expectedAttempt: task.attempt,
                    });
                  await command("start", {
                    sessionId: order.id,
                    expectedOrderHash: order.controlHash,
                  });
                } catch (error) {
                  resumeErrors.set(order.id, error.message);
                } finally {
                  pendingResumes.delete(order.id);
                  render();
                }
              },
              "button button-primary",
              pending ||
                !canWrite() ||
                running.some(
                  (task) =>
                    !(
                      order.production?.parallel || order.production?.workerSlot
                    ) ||
                    task.basicDesign?.kind !== "production" ||
                    task.basicDesign.productionStage === "layout",
                ),
            )
          : null;
      if (resume) resume.id = "resume-" + order.id;
      const failure = resumeErrors.get(order.id);
      return el(
        "div",
        "basic-production-controls",
        el("strong", "", label),
        reason ? el("p", "task-subtitle", reason) : null,
        failure && canResume
          ? Object.assign(el("p", "form-error", failure), { role: "alert" })
          : null,
        resume,
      );
    }
    function cardView(record) {
      const orders = sessions().filter((order) =>
        record.orderIds.includes(order.id),
      );
      const currentOrder = orders.find(
        (order) => order.id === record.currentOrderId,
      );
      const ready =
        record.current &&
        record.status === "awaiting_approval" &&
        currentOrder?.status === "awaiting_approval";
      const node = record.current
        ? sketch(record.current.sketch, "card:" + record.setId, {
            elaboration:
              record.approval && record.elaboration?.kind === "card"
                ? record.elaboration
                : undefined,
            comparison: ready ? revision(record, currentOrder) : null,
          })
        : el(
            "details",
            "basic-sketch",
            el(
              "summary",
              "basic-sketch-heading",
              el(
                "span",
                "basic-card-title",
                el("strong", "", record.target.title),
              ),
            ),
            el(
              "p",
              "",
              "Aus dieser Arbeitsidee entsteht der erste Kartenentwurf.",
            ),
          );
      node.id = cardAnchor(record);
      node.dataset.targetId = record.targetId;
      node.dataset.setId = record.setId;
      const active =
        activityConfirmed() &&
        getSnapshot().tasks.some(
          (task) =>
            task.status === "running" &&
            task.basicDesign?.sessionId === record.currentOrderId &&
            task.basicDesign.targetIds.includes(record.targetId),
        );
      if (active) {
        node.classList.add("is-active");
        const label = badge("Wird gerade bearbeitet", "green");
        label.classList.add("basic-active-badge");
        node.querySelector(":scope > summary .basic-card-title").append(label);
      }
      node.append(
        el(
          "div",
          "badges",
          badge(statusNames[record.status] ?? record.status),
          badge(
            record.current ? "Fassung " + record.current.number : "Arbeitsidee",
          ),
          badge(record.setTitle),
        ),
      );
      if (ready) {
        const key =
          record.setId + ":" + record.targetId + ":" + record.current.hash;
        const errorKey = record.setId + ":" + record.targetId;
        const note = input(
          "text",
          "Zum Beispiel: Rezkosten 3 statt 2",
          approvalNotes.get(key) ?? "",
          "approval-note-" + record.setId + "-" + record.targetId,
        );
        note.maxLength = 500;
        note.disabled = pendingApprovals.has(key);
        note.addEventListener("input", () =>
          approvalNotes.set(key, note.value),
        );
        const approve = button(
          pendingApprovals.has(key)
            ? "Wird übergeben …"
            : "Zur Umsetzung freigeben",
          async () => {
            if (pendingApprovals.has(key)) return;
            pendingApprovals.add(key);
            approvalErrors.delete(errorKey);
            approve.disabled = true;
            approve.textContent = "Wird übergeben …";
            note.disabled = true;
            try {
              await command("approve_basic_design_card", {
                setId: record.setId,
                targetId: record.targetId,
                versionHash: record.current.hash,
                ...(!currentOrder.set.originalImport
                  ? { note: note.value.trim() }
                  : {}),
              });
              approvalNotes.delete(key);
              approvalErrors.delete(errorKey);
              notice(
                `„${record.current.sketch.workingTitle}“ wurde in die Umsetzung übergeben.`,
                { toast: true, durationMs: 3000 },
              );
            } catch (error) {
              approvalErrors.set(errorKey, error.message);
              render();
            } finally {
              pendingApprovals.delete(key);
              render();
            }
          },
          "button button-primary",
          !canApproveCard() || pendingApprovals.has(key),
        );
        node.append(
          el(
            "section",
            "basic-card-release",
            currentOrder.set.originalImport
              ? null
              : field(
                  "Kurzer Hinweis zur Umsetzung (optional)",
                  note,
                  "Gilt verbindlich bei der Freigabe. Für einen neuen Entwurf wähle „Grunddesign überarbeiten“.",
                ),
            approvalErrors.has(errorKey)
              ? Object.assign(
                  el(
                    "p",
                    "form-error basic-release-error",
                    approvalErrors.get(errorKey),
                  ),
                  { role: "alert" },
                )
              : null,
            el(
              "div",
              "button-row",
              approve,
              currentOrder.set.originalImport
                ? null
                : button(
                    "Grunddesign überarbeiten",
                    () => openCardIteration(record),
                    "button button-subtle",
                    !canWrite() || pendingApprovals.has(key),
                  ),
            ),
            el(
              "p",
              "task-subtitle",
              currentOrder.set.originalImport
                ? "Gibt die gebundene Originalfassung zur Umsetzung frei."
                : "Gibt diese Kartenfassung frei und verschiebt sie sofort in die Umsetzung. Du bleibst hier bei den übrigen Grundentwürfen.",
            ),
          ),
        );
      }
      if (record.approval && currentOrder) {
        const personalImage =
          record.production?.personalImage ||
          currentOrder.set.production?.cards.find(
            (card) => card.targetId === record.targetId,
          )?.personalImage;
        const reports = currentOrder.specialistReports.filter(
          (report) => report.draftHash === currentOrder.latestDraft?.hash,
        );
        const stage = (roles, complete) => {
          if (complete) return "Liegt vor";
          const tasks = getSnapshot().tasks.filter(
            (task) =>
              task.basicDesign?.sessionId === currentOrder.id &&
              roles.includes(task.roleId),
          );
          if (tasks.some((task) => task.status === "running"))
            return activityConfirmed() ? "In Arbeit" : "Zuletzt aktiv";
          if (tasks.some((task) => ["failed", "stale"].includes(task.status)))
            return "Klärung erforderlich";
          return record.status === "queued"
            ? "Vorgemerkt"
            : record.status === "paused"
              ? "Angehalten"
              : "Ausstehend";
        };
        const productionStage = (name) => {
          if (
            record.production?.results.some((result) => result.stage === name)
          )
            return "Fertig";
          const task = getSnapshot().tasks.find(
            (task) =>
              task.basicDesign?.sessionId === currentOrder.id &&
              task.basicDesign?.productionStage === name,
          );
          return task?.status === "running"
            ? activityConfirmed()
              ? "In Arbeit"
              : "Zuletzt aktiv"
            : ["failed", "stale"].includes(task?.status)
              ? "Klärung erforderlich"
              : record.status === "paused"
                ? "Angehalten"
                : "Eingeplant";
        };
        node.append(
          el(
            "section",
            "basic-card-release",
            el("h4", "", "Zur Umsetzung freigegeben"),
            el(
              "p",
              "task-subtitle",
              "Freigabe für Fassung " +
                record.current.number +
                (record.approval.note ? " mit verbindlichem Hinweis:" : "."),
            ),
            record.approval.note
              ? el("p", "basic-approval-note source-text", record.approval.note)
              : null,
            el(
              "ul",
              "basic-release-progress",
              el(
                "li",
                "",
                "Kartentext DE/EN · " +
                  stage(["coordinator"], !!record.elaboration),
              ),
              el(
                "li",
                "",
                "Regel- und Namensprüfung · " +
                  stage(
                    ["rules-editor", "naming-editor"],
                    ["rules-editor", "naming-editor"].every((role) =>
                      reports.some((report) => report.roleId === role),
                    ),
                  ),
              ),
              currentOrder.purpose === "card_elaboration"
                ? [
                    currentOrder.set.originalImport
                      ? null
                      : !reports.some((r) => r.roleId === "art-director") &&
                          !getSnapshot().tasks.some(
                            (t) =>
                              t.basicDesign?.sessionId === currentOrder.id &&
                              t.basicDesign.kind === "specialist" &&
                              t.roleId === "art-director",
                          )
                        ? el(
                            "li",
                            "",
                            "Motiv und Bildbestand werden bei der Illustration geprüft.",
                          )
                        : el(
                            "li",
                            "",
                            "Bildauftrag · " +
                              stage(
                                ["art-director"],
                                reports.some(
                                  (report) => report.roleId === "art-director",
                                ),
                              ),
                          ),
                    el(
                      "li",
                      "",
                      "Regeltechnische Umsetzung vorbereiten · " +
                        stage(
                          ["implementation"],
                          reports.some(
                            (report) => report.roleId === "implementation",
                          ),
                        ),
                    ),
                  ]
                : null,
            ),
            record.production?.cleanupProblem
              ? el(
                  "p",
                  "form-error",
                  "Arbeitskopie konnte noch nicht entfernt werden: " +
                    record.production.cleanupProblem,
                )
              : null,
            currentOrder.purpose === "card_elaboration"
              ? el(
                  "section",
                  "basic-production-status",
                  el("h4", "", "Produktionsschritte"),
                  el(
                    "ul",
                    "basic-release-progress",
                    el(
                      "li",
                      "",
                      productionStageNames.implementation +
                        " · " +
                        productionStage("implementation"),
                    ),
                    personalImage
                      ? el(
                          "li",
                          "",
                          "Persönliches Originalbild · " +
                            (record.status === "implemented"
                              ? "Hinterlegt"
                              : "Zur Übernahme gebunden"),
                        )
                      : [
                          el(
                            "li",
                            "",
                            productionStageNames.illustration +
                              " · " +
                              productionStage("illustration"),
                          ),
                          el(
                            "li",
                            "",
                            productionStageNames.layout +
                              " · " +
                              productionStage("layout"),
                          ),
                        ],
                  ),
                  record.status === "implemented"
                    ? button("Im Kartenpool ansehen", () => navigate("cards"))
                    : null,
                )
              : null,
            reports.length
              ? el(
                  "details",
                  "basic-history-item",
                  el("summary", "", "Ergebnisse der Ausarbeitung"),
                  reports.map((report) =>
                    el(
                      "section",
                      "basic-specialist-report",
                      el(
                        "h4",
                        "",
                        {
                          "rules-editor": "Regelprüfung",
                          "naming-editor": "Namen",
                          "art-director": "Bildauftrag",
                          implementation: "Regelumsetzung",
                        }[report.roleId] ?? report.roleId,
                      ),
                      el(
                        "p",
                        "source-text",
                        JSON.parse(report.result.proposal.body).reason,
                      ),
                    ),
                  ),
                )
              : null,
          ),
        );
      }
      node.append(
        el(
          "details",
          "basic-history-item",
          el("summary", "", "Zugehörige Aufträge · " + orders.length),
          orders.map((order) =>
            el(
              "section",
              "basic-card-order",
              el("strong", "", orderName(order)),
              el(
                "p",
                "task-subtitle",
                record.currentOrderId === order.id
                  ? "Hier wird die Karte aktuell bearbeitet."
                  : "Früherer Arbeitsanlass; der aktuelle Kartenstand ist oben zu sehen.",
              ),
              el("p", "source-text", order.directives),
            ),
          ),
        ),
      );
      const reports = orders.flatMap((order) =>
        order.iterations.flatMap((iteration) =>
          iteration.perspectives.flatMap((report) =>
            report.cards
              .filter((card) => card.targetId === record.targetId)
              .map((card) => ({ order, iteration, report, card })),
          ),
        ),
      );
      if (reports.length)
        node.append(
          el(
            "details",
            "basic-history-item",
            el("summary", "", "Designperspektiven zur Karte"),
            reports.map(({ order, iteration, report, card }) =>
              el(
                "details",
                "basic-history-item",
                el(
                  "summary",
                  "",
                  orderName(order) +
                    " · Runde " +
                    iteration.number +
                    " · " +
                    roleNames[report.roleId],
                ),
                el("p", "", card.effect),
                el("p", "task-subtitle", card.workingValues),
                el("p", "", card.strengths),
                el("p", "", card.weaknesses),
              ),
            ),
          ),
        );
      if (record.elaboration?.kind === "card")
        node.append(
          el(
            "details",
            "basic-history-item",
            el("summary", "", "Ausgearbeitete Fassung"),
            el("p", "basic-effect", record.elaboration.texts.de.rulesText),
            el("h4", "", record.elaboration.texts.en.title),
            el("p", "basic-effect", record.elaboration.texts.en.rulesText),
          ),
        );
      if (record.production?.faces?.length)
        node.querySelector(":scope > summary").after(
          el(
            "section",
            "basic-produced-card",
            el("h4", "", "Fertige Kartenbilder · DE / EN"),
            el(
              "div",
              "basic-produced-faces",
              record.production.faces.map((face) => {
                const picture = el("img");
                picture.src = face.imageUrl;
                picture.alt =
                  (face.locale === "de" ? "Deutsche" : "Englische") +
                  " Kartenfassung: " +
                  record.current.sketch.workingTitle;
                picture.loading = "lazy";
                const link = el("a", "", picture);
                link.href = face.imageUrl;
                link.target = "_blank";
                link.rel = "noopener";
                return link;
              }),
            ),
          ),
        );
      node.append(
        el(
          "details",
          "basic-card-history basic-history-item",
          el(
            "summary",
            "",
            "Verlauf · " +
              record.history.length +
              (record.history.length === 1
                ? " frühere Fassung"
                : " frühere Fassungen"),
          ),
          record.history.length
            ? record.history
                .slice()
                .reverse()
                .map((version) =>
                  el(
                    "section",
                    "basic-history-version",
                    el(
                      "p",
                      "task-subtitle",
                      "Fassung " + version.number + " · " + version.reason,
                    ),
                    sketch(
                      version.sketch,
                      "version:" + record.setId + ":" + version.hash,
                    ),
                  ),
                )
            : el(
                "p",
                "task-subtitle",
                "Für diese Karte gibt es noch keine frühere Fassung.",
              ),
        ),
      );
      [...node.querySelectorAll("details")]
        .filter((item) => !item.classList.contains("basic-sketch"))
        .forEach((item, index) =>
          rememberDetails(
            item,
            "card-details:" +
              record.setId +
              ":" +
              record.targetId +
              ":" +
              index,
          ),
        );
      return record.approval && currentOrder && record.status !== "implemented"
        ? el(
            "article",
            "basic-production-card",
            node,
            productionControls(currentOrder),
          )
        : node;
    }
    const inProduction = (card) =>
      !!card.approval ||
      !!card.production ||
      [
        "queued",
        "elaborating",
        "elaborated",
        "producing",
        "implemented",
      ].includes(card.status);
    function cardGroups(records) {
      const groups = new Map();
      for (const card of records) {
        if (!groups.has(card.setId)) groups.set(card.setId, []);
        groups.get(card.setId).push(card);
      }
      return [...groups].map(([setId, cards]) => {
        const group = el(
          "section",
          "basic-set-group stack",
          el(
            "header",
            "section-heading",
            el(
              "div",
              "",
              el("h3", "", cards[0].setTitle),
              el("p", "task-subtitle", cardCount(cards.length)),
            ),
          ),
          el("div", "basic-sketch-grid", cards.map(cardView)),
        );
        group.dataset.setId = setId;
        return group;
      });
    }
    const productionBar = window.NetgridProductionPanel.create(
      helpers,
      productionStageNames,
    );
    const pages = new Map();
    function archiveSection(kind, title, total, local, production) {
      if (!total) return null;
      const key = kind + ":" + production;
      const node = el(
        "details",
        "basic-history-item basic-archive",
        el("summary", "", el("span", "", title), " · " + total),
      );
      rememberDetails(node, key);
      let loading = false;
      async function fill() {
        if (!node.open || loading || node.childElementCount > 1) return;
        loading = true;
        const page = pages.get(key) ?? 0;
        const content = el("div", "basic-history", "Archiv wird geladen …");
        node.append(content);
        try {
          const remote = getSnapshot().archive
            ? await request("/api/archive?kind=" + kind + "&page=" + page)
            : null;
          const items = remote
            ? remote[kind]
            : local.slice(page * 12, page * 12 + 12);
          archiveOrders = remote?.orders ?? [];
          const move = (step) => {
            pages.set(key, page + step);
            content.remove();
            void fill();
          };
          content.replaceChildren(
            ...(kind === "cards"
              ? cardGroups(items)
              : items.map((order) => orderView(order, remote?.cards))),
            el(
              "div",
              "button-row",
              page > 0 ? button("Zurück", () => move(-1)) : null,
              (page + 1) * 12 < total
                ? button("Weitere anzeigen", () => move(1))
                : null,
            ),
          );
          if (kind === "cards" && archiveFocus && content.isConnected) {
            const card = document.getElementById(archiveFocus);
            if (card) {
              card.open = true;
              card.scrollIntoView({ block: "start" });
              archiveFocus = null;
            }
          }
        } catch (error) {
          content.textContent = error.message;
        } finally {
          loading = false;
          archiveOrders = [];
        }
      }
      node.addEventListener("toggle", () => {
        if (node.open) void fill();
        else node.querySelector(".basic-history")?.remove();
      });
      if (node.open) void fill();
      return node;
    }
    function view(production = false) {
      const s = getSnapshot();
      const allCards = s.basicDesignCards.filter(
        (card) => inProduction(card) === production,
      );
      const completed = production
        ? allCards.filter((card) => card.status === "implemented")
        : [];
      const cards = allCards.filter((card) => !completed.includes(card));
      const originals = production
        ? []
        : cards.filter((card) => card.current?.sketch.originalSource);
      const drafts = originals.length
        ? cards.filter((card) => !originals.includes(card))
        : cards;
      const other = s.basicDesignCards.filter(
        (card) =>
          card.status !== "implemented" && inProduction(card) !== production,
      );
      const active = sessions().filter(
        (order) =>
          cards.some((card) => card.currentOrderId === order.id) &&
          !["superseded", "elaborated", "implemented"].includes(order.status),
      );
      const closed = sessions().filter(
        (order) =>
          allCards.some((card) => card.orderIds.includes(order.id)) &&
          ["superseded", "elaborated", "implemented"].includes(order.status),
      );
      const completedCount = production
        ? (s.archive?.cards ?? completed.length)
        : 0;
      const archive = archiveSection(
        "cards",
        "Umgesetzte Karten",
        completedCount,
        completed,
        production,
      );
      const history = archiveSection(
        "orders",
        "Abgeschlossene Aufträge",
        s.archive?.orders ?? closed.length,
        closed,
        production,
      );
      return el(
        "div",
        "stack",
        sectionHeading(
          production ? "Umsetzung" : "Grunddesign",
          production
            ? "Freigegebene Karten: Ausarbeitung, Regelumsetzung, Illustration und vollständige Kartenbilder."
            : "Entwürfe entwickeln und einzelne Karten zur Umsetzung freigeben.",
        ),
        el(
          "p",
          "info-line",
          production
            ? "Fertige Schritte bleiben an derselben Karte sichtbar. Eine erneute Designrunde führt sie ins Grunddesign zurück."
            : "Änderungswünsche und Freigaben besprechen wir im begleitenden Chat. Einzelne Karten kannst du hier auch direkt zur Umsetzung freigeben und einen kurzen Hinweis mitgeben.",
        ),
        production ? productionBar(s) : null,
        other.length
          ? button(
              (production ? "Zum Grunddesign · " : "Zur Umsetzung · ") +
                cardCount(other.length),
              () => navigate(production ? "design" : "production"),
            )
          : null,
        s.basicDesignNeedsReconciliation
          ? el(
              "p",
              "info-line",
              "Die bestehenden Aufträge müssen noch in den gemeinsamen Kartenbestand übernommen werden.",
            )
          : null,
        originals.length
          ? panel(
              "Originalkarten zur Freigabe",
              el("div", "panel-body stack", cardGroups(originals)),
            )
          : null,
        drafts.length
          ? cardGroups(drafts)
          : originals.length
            ? null
            : panel(
                production
                  ? completedCount
                    ? "Keine offenen Umsetzungen"
                    : "Noch keine Karten freigegeben"
                  : s.basicDesignCards.length || s.archive?.cards
                    ? "Keine offenen Grundentwürfe"
                    : "Noch keine Kartenentwürfe",
                el(
                  "div",
                  "panel-body",
                  production
                    ? completedCount
                      ? "Alle freigegebenen Karten sind umgesetzt. Du findest sie unten unter Umgesetzte Karten."
                      : "Freigegebene Karten wechseln automatisch vom Grunddesign hierher."
                    : "Neue Ideen entwickeln wir hier. Freigegebene Karten findest du unter Umsetzung.",
                ),
              ),
        active.length
          ? panel(
              "Aufträge und Vorgaben",
              el("div", "panel-body basic-history", active.map(orderView)),
            )
          : null,
        archive,
        history,
        !production
          ? el(
              "details",
              "basic-history-item",
              el("summary", "", "Auftrag ohne Chat anlegen"),
              button(
                "Grunddesign beginnen",
                () => openStart(),
                "button button-subtle",
                !canWrite(),
              ),
            )
          : null,
      );
    }
    function summary() {
      const s = getSnapshot();
      const cards = s.basicDesignCards;
      if (!cards.length && !sessions().length) return null;
      const currentCards = (order) =>
        cards.filter((card) => card.currentOrderId === order.id);
      const open = sessions().filter(
        (order) =>
          !["superseded", "elaborated", "implemented"].includes(order.status) &&
          (currentCards(order).length || !order.scope.targetIds.length),
      );
      const approvals = open.filter(
        (order) => order.status === "awaiting_approval",
      );
      const activeIds = new Set(
        s.tasks
          .filter((task) => task.status === "running")
          .map((task) => task.basicDesign?.sessionId),
      );
      const pending = open.filter(
        (order) =>
          order.status !== "awaiting_approval" && !activeIds.has(order.id),
      );
      const openOrder = (order) => {
        const record = currentCards(order)[0];
        if (record) openCard(record);
        else navigate("design");
      };
      const row = (order, approval) => {
        const owned = currentCards(order);
        const node = el(
          "article",
          "studio-order-row",
          el(
            "div",
            "studio-order-copy",
            el("h3", "", orderName(order)),
            el(
              "p",
              "text-small text-muted",
              (owned.length ? cardCount(owned.length) + " · " : "") +
                (order.resumeRequested
                  ? "Fortsetzung nach dem laufenden Auftrag vorgemerkt"
                  : (statusNames[order.status] ?? order.status)),
            ),
          ),
          button(
            approval
              ? order.set.originalImport
                ? "Originalfassungen prüfen"
                : "Entwürfe prüfen"
              : "Auftrag öffnen",
            () => openOrder(order),
            "button button-small " +
              (approval ? "button-primary" : "button-subtle"),
          ),
        );
        node.dataset.orderId = order.id;
        return node;
      };
      const approvalCount = approvals.reduce(
        (count, order) => count + currentCards(order).length,
        0,
      );
      return el(
        "div",
        "studio-order-summary",
        panel(
          "Deine Freigaben",
          approvals.length
            ? el(
                "div",
                "studio-order-list",
                approvals.map((order) => row(order, true)),
              )
            : el("p", "work-empty", "Im Moment ist keine Freigabe offen."),
          approvals.length
            ? cardCount(approvalCount) +
                (approvalCount === 1 ? " wartet" : " warten") +
                " auf deine Entscheidung"
            : null,
        ),
        pending.length
          ? panel(
              "Weitere offene Aufträge",
              el(
                "div",
                "studio-order-list",
                pending.map((order) => row(order, false)),
              ),
              "Vorgemerkte, angehaltene und noch zu klärende Arbeit",
            )
          : null,
      );
    }
    return {
      view: () => view(false),
      productionView: () => view(true),
      cardCounts: () => {
        const cards = getSnapshot().basicDesignCards;
        return {
          drafts: cards.filter((card) => !inProduction(card)).length,
          production: cards.filter(
            (card) => inProduction(card) && card.status !== "implemented",
          ).length,
        };
      },
      openStart,
      openCard,
      previewSketch: (record) =>
        sketch(record.current.sketch, "recommendation:" + record.setId, {
          comparison: revision(
            record,
            sessions().find((order) => order.id === record.currentOrderId),
          ),
        }),
      openOriginalImport,
      summary,
    };
  },
};
