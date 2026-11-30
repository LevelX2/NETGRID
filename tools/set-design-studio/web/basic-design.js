"use strict";

window.NetgridBasicDesign = {
  create(helpers) {
    const {
      getSnapshot,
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
      command,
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
      event: "Event",
    };
    const statusNames = {
      designing: "Grunddesign in Arbeit",
      awaiting_approval: "Deine Freigabe steht aus",
      queued: "Freigegeben · Ausarbeitung vorgemerkt",
      elaborating: "Ausarbeitung läuft",
      elaborated: "Ausarbeitung vorgelegt",
      paused: "Angehalten",
      attention: "Klärung erforderlich",
    };
    const roleNames = {
      "designer-systems": "Systeme und Deckbau",
      "designer-experience": "Spielerlebnis",
      "designer-world": "Welt und Setidee",
    };
    const openedSketches = new Set();
    const approvalNotes = new Map();
    const pendingApprovals = new Set();
    function rememberDetails(node, key) {
      node.open = openedSketches.has(key);
      node.addEventListener("toggle", () => {
        if (node.open) openedSketches.add(key);
        else openedSketches.delete(key);
      });
    }
    const cardCount = (count) => count + (count === 1 ? " Karte" : " Karten");
    const sessions = () => getSnapshot().basicDesignOrders;
    function setChoices() {
      const sets = new Map();
      const project = getSnapshot().setProject?.project;
      if (project)
        sets.set(project.id, { id: project.id, title: project.title.de });
      for (const session of sessions()) sets.set(session.set.id, session.set);
      return [...sets.values()];
    }
    function targetsFor(setId) {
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
    function busy() {
      return getSnapshot().tasks.some((t) => t.status === "running");
    }
    function textarea(value, id) {
      const node = el("textarea");
      node.value = value;
      node.id = id;
      node.rows = 5;
      return node;
    }
    function openStart(options = {}) {
      const choices = setChoices();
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
          ["new", "Neues Set"],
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
      const newTitle = input(
        "text",
        "Name des neuen Sets",
        "",
        "basic-design-new-title",
      );
      const newBrief = textarea("", "basic-design-new-brief");
      const seeds = textarea("", "basic-design-new-seeds");
      const selectionList = el("div", "basic-selection-list");
      const count = el("p", "task-subtitle");
      let boxes = [];
      function updateCount() {
        const selected =
          mode.value === "cards"
            ? boxes.filter((x) => x.node.checked).length
            : mode.value === "type"
              ? targetsFor(setControl.value).filter(
                  (x) => x.cardType === type.value,
                ).length
              : targetsFor(setControl.value).length;
        count.textContent =
          cardCount(selected) +
          " ausgewählt. Die Auswahl bleibt für diese Designrunde fest.";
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
                  typeNames[target.cardType] ?? "Kartentyp noch offen",
                ),
              ),
            ),
          };
        });
        selectionList.replaceChildren(...boxes.map((box) => box.view));
        updateCount();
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
      function updateMode() {
        const isNew = mode.value === "new";
        setField.hidden = isNew;
        selectionList.hidden = mode.value !== "cards";
        typeField.hidden = mode.value !== "type";
        count.hidden = isNew;
        titleField.hidden = !isNew;
        briefField.hidden = !isNew;
        seedsField.hidden = !isNew;
        updateCount();
      }
      mode.addEventListener("change", updateMode);
      setControl.addEventListener("change", fillCards);
      type.addEventListener("change", updateCount);
      fillCards();
      updateMode();
      formDialog(
        "Grunddesign beginnen",
        "Drei Designperspektiven arbeiten an dieser Auswahl. Deine Direktiven geben die Richtung vor.",
        el(
          "div",
          "form-stack",
          field("Umfang", mode),
          setField,
          typeField,
          selectionList,
          count,
          titleField,
          briefField,
          seedsField,
          field(
            "Direktiven",
            directives,
            "Zum Beispiel: konkurrenzfähiger machen, weniger Nebenregeln oder eine bestimmte Deckidee unterstützen.",
          ),
        ),
        "Grunddesign starten",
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
              selection,
              directives: directives.value.trim(),
            });
          }
          navigate("design");
        },
        true,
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
    function sketch(card, context) {
      const key = context + ":" + card.targetId;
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
        el(
          "section",
          "basic-name-rationale",
          el("h4", "", "Name, Motiv und Wirkung"),
          el("p", "", card.nameRationale ?? "Namensherleitung noch offen."),
        ),
        el("h4", "basic-effect-heading", "Grundeffekt"),
        el("p", "basic-effect", card.effect),
        el(
          "dl",
          "basic-sketch-facts",
          el("dt", "", "Arbeitswerte"),
          el("dd", "", card.workingValues),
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
        session.approval ||
        ["queued", "elaborating", "elaborated"].includes(session.status)
          ? 2
          : session.status === "awaiting_approval"
            ? 1
            : 0;
      return el(
        "ol",
        "basic-phases",
        ["Grunddesign", "Deine Freigabe", "Ausarbeitung"].map((name, index) => {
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
    function orderView(order) {
      const s = getSnapshot();
      const linked = s.basicDesignCards.filter(
        (card) =>
          card.setId === order.set.id && card.orderIds.includes(order.id),
      );
      const draft = order.latestDraft;
      const actions = el("div", "button-row");
      if (order.needsElaboration)
        actions.append(
          button(
            "Ausarbeitung fortsetzen",
            async () => {
              try {
                await command("start", { sessionId: order.id });
              } catch (error) {
                helpers.showError(error.message);
              }
            },
            "button button-primary",
            !canWrite() || busy(),
          ),
        );
      if (
        order.scope.targetIds.length &&
        !["designing", "elaborating", "superseded"].includes(order.status)
      )
        actions.append(
          button(
            "Mit Direktiven überarbeiten",
            () => openIteration(order),
            "button button-subtle",
            !canWrite() || busy(),
          ),
        );
      if (order.status === "awaiting_approval" && draft)
        actions.append(
          button(
            "Diesen Entwurf freigeben und ausarbeiten",
            async () => {
              try {
                await command("approve_basic_design", {
                  sessionId: order.id,
                  draftHash: draft.hash,
                  targetIds: order.scope.targetIds,
                });
              } catch (error) {
                helpers.showError(error.message);
              }
            },
            "button button-primary",
            !canWrite() || busy(),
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
          cardCount(linked.length),
          " betroffen · ",
          cardCount(order.scope.targetIds.length),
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
        el(
          "div",
          "basic-order-links",
          linked.map((card) => {
            const link = el(
              "a",
              "",
              card.current?.sketch.workingTitle ?? card.target.title,
            );
            link.href = "#design";
            link.addEventListener("click", (event) => {
              event.preventDefault();
              const node = document.getElementById(cardAnchor(card));
              if (node) {
                node.open = true;
                node.scrollIntoView({ block: "center", behavior: "smooth" });
              }
            });
            return el(
              "p",
              "task-subtitle",
              link,
              card.currentOrderId === order.id
                ? " · hier in Bearbeitung"
                : " · aktueller Stand in neuerem Auftrag",
            );
          }),
        ),
        order.reason ? el("p", "info-line", order.reason) : null,
        draft
          ? el(
              "details",
              "basic-history-item",
              el("summary", "", "Ergebnis dieser Designrunde"),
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
    function cardView(record) {
      const node = record.current
        ? sketch(record.current.sketch, "card:" + record.setId)
        : el(
            "details",
            "basic-sketch",
            el("summary", "", record.target.title),
            el(
              "p",
              "",
              "Aus dieser Arbeitsidee entsteht der erste Kartenentwurf.",
            ),
          );
      node.id = cardAnchor(record);
      node.dataset.targetId = record.targetId;
      node.dataset.setId = record.setId;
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
      const orders = sessions().filter((order) =>
        record.orderIds.includes(order.id),
      );
      const currentOrder = orders.find(
        (order) => order.id === record.currentOrderId,
      );
      if (
        record.current &&
        record.status === "awaiting_approval" &&
        currentOrder?.status === "awaiting_approval"
      ) {
        const key =
          record.setId + ":" + record.targetId + ":" + record.current.hash;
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
          "Zur Umsetzung freigeben",
          async () => {
            if (pendingApprovals.has(key)) return;
            pendingApprovals.add(key);
            approve.disabled = true;
            note.disabled = true;
            try {
              await command("approve_basic_design_card", {
                setId: record.setId,
                targetId: record.targetId,
                versionHash: record.current.hash,
                note: note.value.trim(),
              });
              approvalNotes.delete(key);
            } catch (error) {
              helpers.showError(error.message);
            } finally {
              pendingApprovals.delete(key);
              approve.disabled = !canWrite();
              note.disabled = false;
            }
          },
          "button button-primary",
          !canWrite() || pendingApprovals.has(key),
        );
        node.append(
          el(
            "section",
            "basic-card-release",
            field(
              "Kurzer Hinweis zur Umsetzung (optional)",
              note,
              "Gilt verbindlich für diese Karte. Größere Änderungen besprechen wir im Chat.",
            ),
            approve,
            el(
              "p",
              "task-subtitle",
              "Gibt nur diese Kartenfassung frei. Startet die Ausarbeitung oder reiht sie hinter laufender Arbeit ein.",
            ),
          ),
        );
      }
      if (record.approval && currentOrder) {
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
            return "In Arbeit";
          if (tasks.some((task) => ["failed", "stale"].includes(task.status)))
            return "Klärung erforderlich";
          return record.status === "queued"
            ? "Vorgemerkt"
            : record.status === "paused"
              ? "Angehalten"
              : "Ausstehend";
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
                    el(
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
            currentOrder.reason
              ? el("p", "task-subtitle", currentOrder.reason)
              : null,
            el(
              "p",
              "task-subtitle",
              "Bilderzeugung bei Bedarf, Kartenlayout und Codeumsetzung führen wir anschließend über den Chat aus. Vorhandene Bilder werden auf Eignung geprüft.",
            ),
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
      return node;
    }
    function view() {
      const s = getSnapshot();
      const cards = s.basicDesignCards;
      const active = sessions().filter(
        (order) => !["superseded", "elaborated"].includes(order.status),
      );
      const closed = sessions().filter((order) =>
        ["superseded", "elaborated"].includes(order.status),
      );
      return el(
        "div",
        "stack",
        sectionHeading(
          "Grunddesign",
          "Jede Karte hat einen aktuellen Stand. Aufträge halten Anlass und Vorgaben fest.",
        ),
        el(
          "p",
          "info-line",
          "Änderungswünsche und Freigaben besprechen wir im begleitenden Chat. Einzelne Karten kannst du hier auch direkt zur Umsetzung freigeben und einen kurzen Hinweis mitgeben.",
        ),
        s.basicDesignNeedsReconciliation
          ? el(
              "p",
              "info-line",
              "Die bestehenden Aufträge müssen noch in den gemeinsamen Kartenbestand übernommen werden.",
            )
          : null,
        cards.length
          ? el("div", "basic-sketch-grid", cards.map(cardView))
          : panel(
              "Noch keine Kartenentwürfe",
              el(
                "div",
                "panel-body",
                "Ein Auftrag kann mit einer Setidee beginnen. Die Karten entstehen während des Grunddesigns.",
              ),
            ),
        active.length
          ? panel(
              "Aufträge und Vorgaben",
              el("div", "panel-body basic-history", active.map(orderView)),
            )
          : null,
        closed.length
          ? panel(
              "Abgeschlossene Aufträge",
              el("div", "panel-body basic-history", closed.map(orderView)),
            )
          : null,
        el(
          "details",
          "basic-history-item",
          el("summary", "", "Auftrag ohne Chat anlegen"),
          button(
            "Grunddesign beginnen",
            () => openStart(),
            "button button-subtle",
            !canWrite() || busy(),
          ),
        ),
      );
    }
    function summary() {
      const cards = getSnapshot().basicDesignCards;
      if (!cards.length && !sessions().length) return null;
      return panel(
        "Grunddesign",
        el(
          "div",
          "panel-body stack",
          el(
            "p",
            "",
            cardCount(cards.length) +
              " mit gemeinsamem aktuellem Stand · " +
              sessions().filter(
                (order) => !["superseded", "elaborated"].includes(order.status),
              ).length +
              " offene Aufträge",
          ),
          button(
            "Kartenentwürfe öffnen",
            () => navigate("design"),
            "button button-primary",
          ),
        ),
      );
    }
    return { view, openStart, summary };
  },
};
