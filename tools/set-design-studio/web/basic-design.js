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
      elaborating: "Ausarbeitung läuft",
      elaborated: "Ausarbeitung vorgelegt",
      paused: "Angehalten",
      attention: "Klärung erforderlich",
    };
    const openedSketches = new Set();
    const cardCount = (count) => count + (count === 1 ? " Karte" : " Karten");
    const sessions = () => {
      const s = getSnapshot();
      return [
        ...s.basicDesignHistory,
        ...(s.basicDesign ? [s.basicDesign] : []),
      ];
    };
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
        "Eine Idee pro Zeile; Arbeitsnamen und grobe Effekte genügen.",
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
            if (
              !newTitle.value.trim() ||
              !newBrief.value.trim() ||
              !ideas.length
            )
              throw new Error(
                "Bitte Setname, Motiv und mindestens eine Kartenidee eintragen.",
              );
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
            draftHash: session.latestDraft.hash,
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
      const current = ["elaborating", "elaborated"].includes(session.status)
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
    function historyView(history) {
      if (!history.length) return null;
      return panel(
        "Bisherige Designaufträge",
        el(
          "div",
          "panel-body basic-history",
          history
            .slice()
            .reverse()
            .map((item) => {
              const details = el(
                "details",
                "basic-history-item",
                el(
                  "summary",
                  "",
                  item.set.title +
                    " · " +
                    cardCount(item.scope.targetIds.length) +
                    " · " +
                    (statusNames[item.status] ?? item.status),
                ),
                el("p", "", item.directives),
                item.approval
                  ? el(
                      "p",
                      "task-subtitle",
                      "Freigabe gilt aktuell für " +
                        item.approval.activeTargetIds.length +
                        " von " +
                        item.approval.targetIds.length +
                        " Karten.",
                    )
                  : null,
                item.latestDraft
                  ? el(
                      "div",
                      "basic-sketch-grid",
                      item.latestDraft.cards.map((card) =>
                        sketch(card, "history:" + item.id),
                      ),
                    )
                  : null,
              );
              return details;
            }),
        ),
      );
    }
    function view() {
      const s = getSnapshot();
      const session = s.basicDesign;
      const start = button(
        "Grunddesign beginnen",
        () => openStart(),
        "button button-primary",
        !canWrite() || busy(),
      );
      const heading = sectionHeading(
        "Grunddesign",
        "Ideen entwickeln, aus drei Perspektiven überarbeiten und anschließend freigeben.",
        start,
      );
      if (!session)
        return el(
          "div",
          "stack",
          heading,
          panel(
            "Mit einem Set oder einer Auswahl beginnen",
            el(
              "div",
              "panel-body",
              el(
                "p",
                "",
                "Du kannst einzelne Karten, einen Kartentyp oder ein ganzes Set zur Überarbeitung auswählen. Für ein neues Set genügen Motiv und erste Ideen.",
              ),
              el(
                "p",
                "",
                "Arbeitsnamen und vorläufige Werte reichen im Grunddesign aus. Die genaue Ausarbeitung folgt nach deiner Freigabe.",
              ),
            ),
          ),
          historyView(s.basicDesignHistory),
        );
      const draft = session.latestDraft;
      const actions = el("div", "button-row");
      if (
        draft &&
        ["awaiting_approval", "elaborated", "paused", "attention"].includes(
          session.status,
        )
      )
        actions.append(
          button(
            "Mit Direktiven überarbeiten",
            () => openIteration(session),
            "button button-subtle",
            !canWrite() || busy(),
          ),
        );
      if (session.status === "awaiting_approval" && draft)
        actions.append(
          button(
            "Diesen Entwurf freigeben und ausarbeiten",
            async () => {
              try {
                await command("approve_basic_design", {
                  sessionId: session.id,
                  draftHash: draft.hash,
                  targetIds: session.scope.targetIds,
                });
              } catch (error) {
                helpers.showError(error.message);
              }
            },
            "button button-primary",
            !canWrite() || busy(),
          ),
        );
      const current = el(
        "div",
        "panel-body stack",
        phaseLine(session),
        el(
          "div",
          "badges",
          badge(
            statusNames[session.status] ?? session.status,
            session.status === "awaiting_approval" ? "amber" : "blue",
          ),
          badge(cardCount(session.scope.targetIds.length)),
          badge("Runde " + session.iteration),
        ),
        el(
          "details",
          "basic-history-item basic-directives",
          el("summary", "", "Auftrag und Direktiven"),
          el("p", "source-text", session.directives),
        ),
        session.reason && ["attention", "paused"].includes(session.status)
          ? el("p", "info-line", session.reason)
          : null,
        draft
          ? el(
              "details",
              "basic-history-item",
              el("summary", "", "Zusammenführung der Perspektiven"),
              el("p", "result-summary", draft.summary),
            )
          : el(
              "p",
              "task-subtitle",
              "Die drei Perspektiven arbeiten an der ersten Entwurfsfassung.",
            ),
        session.status === "awaiting_approval"
          ? el(
              "p",
              "info-line",
              "Die folgenden Skizzen sind der Stand für deine Entscheidung. Erst deine Freigabe eröffnet die Ausarbeitung genau dieser Karten.",
            )
          : null,
        actions,
      );
      const iterations = el(
        "div",
        "panel-body stack",
        session.iterations.map((iteration) => {
          const details = el(
            "details",
            "basic-history-item",
            el("summary", "", "Runde " + iteration.number),
          );
          if (iteration.draft?.summary)
            details.append(el("p", "", iteration.draft.summary));
          for (const report of iteration.perspectives) {
            const names = {
              "designer-systems": "Systeme und Deckbau",
              "designer-experience": "Spielerlebnis",
              "designer-world": "Welt und Setkohärenz",
            };
            details.append(
              el(
                "details",
                "basic-history-item",
                el("summary", "", names[report.roleId]),
                el("p", "source-text", report.summary),
                el(
                  "div",
                  "basic-sketch-grid",
                  report.cards.map((card) =>
                    sketch(
                      card,
                      session.id + ":" + iteration.number + ":" + report.roleId,
                    ),
                  ),
                ),
              ),
            );
          }
          return details;
        }),
      );
      const elaborations = session.elaborations.filter(
        (entry) => entry.draftHash === draft?.hash,
      );
      const elaboratedCards = elaborations.flatMap((entry) =>
        entry.cards.filter((card) => card.kind === "card"),
      );
      const elaboration = elaboratedCards.length
        ? panel(
            "Ausgearbeitete Karten",
            el(
              "div",
              "panel-body basic-sketch-grid",
              elaboratedCards.map((card) =>
                el(
                  "article",
                  "basic-sketch",
                  el("h3", "", card.texts.de.title),
                  el("p", "basic-effect", card.texts.de.rulesText),
                  el(
                    "details",
                    "",
                    el("summary", "", "Englische Fassung"),
                    el("h4", "", card.texts.en.title),
                    el("p", "basic-effect", card.texts.en.rulesText),
                  ),
                ),
              ),
            ),
          )
        : null;
      return el(
        "div",
        "stack",
        heading,
        panel(session.set.title, current),
        draft
          ? el(
              "div",
              "basic-sketch-grid",
              draft.cards.map((card) => sketch(card, "current:" + session.id)),
            )
          : null,
        elaboration,
        session.iterations.length
          ? panel("Designrunden und Perspektiven", iterations)
          : null,
        historyView(s.basicDesignHistory),
      );
    }
    function summary() {
      const session = getSnapshot().basicDesign;
      if (!session) return null;
      return panel(
        "Grunddesign · " + session.set.title,
        el(
          "div",
          "panel-body stack",
          phaseLine(session),
          el(
            "div",
            "badges",
            badge(statusNames[session.status] ?? session.status),
            badge(cardCount(session.scope.targetIds.length)),
          ),
          button(
            "Entwürfe und Freigabe öffnen",
            () => navigate("design"),
            "button button-primary",
          ),
        ),
      );
    }
    return { view, openStart, summary };
  },
};
