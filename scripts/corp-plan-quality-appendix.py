"""Render a German, locally readable appendix from sanitized audit aggregates."""
import json
from pathlib import Path
import sys

MODULES = [
    ("corp.score_agenda", "Wertung", "score", "Wertungsweg, Fortschritt, Anschluss"),
    ("corp.establish_scoring_remote", "Wertungsfort", "remote", "delegierter Fortaufbau; kein eigener Executor erwartet"),
    ("corp.defend_servers", "Verteidigung", "defense", "ICE und Schutz; bestätigte Abdeckungslücke"),
    ("corp.economy", "Wirtschaft", "economy", "Kredite, Reserve, Finanzierung"),
    ("corp.respond_to_virus_pressure", "Virusbekämpfung", "purge", "Purge gegen Wertung/Wirtschaft; selten beobachtet"),
    ("corp.punish_campaign", "Bestrafung planen", "punish", "Tag-, Trace- und Schadenskampagne; Rolle geteilt"),
    ("corp.execute_punish_sequence", "Bestrafung ausführen", None, "gebundener Folgepfad; nicht separat als freie Rolle gezählt"),
    ("corp.ambush_and_bluff", "Fallen/Bluff", "ambush", "Serveraufbau und glaubwürdige Falle; interne Wirkung kontextabhängig"),
    ("corp.hand_and_agenda_management", "Handverwaltung", "hand", "Zieh-, Ablage- und Installationswahl; neue Information stoppt Probe"),
    ("corp.complete_turn", "Zugabschluss", None, "regulärer Abschluss ist keine freie Wahl zwischen strategischen Zielen"),
]
ROLES = [(row[1], row[2]) for row in MODULES if row[2]]
ACTIONS = {
    "install_card": "Karte installieren", "gain_credit": "einen Credit nehmen",
    "advance_card": "Karte vorantreiben", "activated_card_ability": "Kartenfähigkeit auslösen",
    "play_operation": "Operation spielen", "draw_card": "Karte ziehen", "draw": "Karte ziehen",
    "purge_virus": "Viren entfernen", "rez_card": "Karte rezzen",
    "play_corp_operation": "Corp-Operation spielen", "score_agenda": "Agenda werten",
    "end_turn": "Zug beenden",
}


def line(items):
    print("| " + " | ".join(map(str, items)) + " |")


def table(*headers):
    line(headers)
    line(["---"] * len(headers))


def describe(action):
    return ACTIONS.get(action, action or "nicht ausgewiesen")


def choice(q):
    role = next((label for label, key in ROLES if key == q["role"]), q["role"])
    if q.get("site"):
        role += ", Ziel " + q["site"]
    return f'{describe(q["action"])} ({role})'


def result(r):
    p = r["points"]
    winner = {"runner": "Runner", "corp": "Corp"}[r["winner"]]
    return f'{p["corp"]}:{p["runner"]}; {winner}-Sieg nach {r["actions"]} Aktionen'


def main(path):
    def load(name):
        return json.loads((path / f"corp-plan-quality-{name}.json").read_text())

    broad = load("broad-aggregate")
    f = load("eligibility-aggregate")["observedFunnel"]
    e = load("evidence-checkpoint")
    a, b = (broad["lanes"][x] for x in "AB")
    print("# NETGRID · Corporation-Planqualitätsaudit, technischer Anhang")
    print(f"\nEingefrorener Spielquellstand: {e['base']}. Kein Modelltraining und keine produktive Änderung.")
    print("""
## Architektur: vom Deck bis zur Engine

    Standarddeck + sichtbarer Zustand + Angebote der Engine
      → Deck-Doktrin und öffentliches Ressourcen-/Bedrohungsbild
      → Turn-Planning-Coverage: Modul-Owner und Timing einer legalen Aktion
      → Modul-Suchköpfe, lokale Projektion und Ressourcenverträge
      → Scheduler: Verpflichtung, fortgesetzte Route oder freie Wahl
          ├ A: regulärer Planpfad mit Modul-/Suchbelegen; kein B-Schlussbeleg
          └ B: gemeinsame freie Portfolioangebote; gleiche Erstbefehle zusammenführen
                → deterministische Referenzbewertung (kein lernendes Modell)
      → legal gebundener Engine-Befehl, Ergebnis und mögliche neue Information
      → Folgeschritt fortsetzen, neu binden oder nachvollziehbar abbrechen

Bezugspunkte im eingefrorenen Repository: packages/ai/src/deck-doctrine-strategy.ts,
plans/corp-turn-planning-coverage.ts, plans/corp-plan-offer-contract.ts,
plans/corp-strategy-choice.ts und corp/defense/defense-discovery.ts.
Die unabhängige Probe bindet einen isolierten Zustand und verändert nicht
den tatsächlichen Spielverlauf. A und B teilen Beobachtungspunkte, aber
nicht die letzte Portfolioquittung.

## Einzelmodule: ausgewiesene Beobachtungsgrenzen

Executor-Zuordnungen und Suchköpfe zählen Ereignisse, keine unabhängigen Stellungen. Freie
Angebote sind B-Portfoliorollen, keine vollständige Modulzuordnung.
Ein gemeinsamer Ausführungsbeleg ersetzt keine isolierte Modulprüfung.
""")
    table("Modul", "Erkennung A/B", "B-Angebotsvielfalt", "Ausführbarkeit", "Folgen", "Zusammenarbeit", "Trainingseignung")
    for module, label, key, facts in MODULES:
        x, y = (lane["nativeLayerExecutorCounts"].get(module) for lane in (a, b))
        executor = f"{x}/{y}" if x is not None and y is not None else "delegiert/unbeobachtet"
        heads = "/".join(str(lane["nativeLayerSearchHeadCounts"].get(module,"–")) for lane in (a,b))
        underlying = f"Executor {executor}; Kopf {heads}"
        offers = str(b["freeOfferRoles"].get(key, 0)) if key else "keine separate freie Rolle"
        checked = "Einschränkungen nachgewiesen" if key == "defense" else "im gemeinsamen Replay, nicht isoliert"
        consequence = "Schutzwirkung offen" if key == "defense" else "isoliert unzureichend untersucht"
        fitness = "Einschränkungen nachgewiesen" if key == "defense" else "Kandidatenquelle; nicht separat freigegeben"
        line([label, underlying, offers, checked, consequence, facts, fitness])

    print("\n## Interaktionsmatrix gemeinsamer freier Fenster (B)")
    print("\nNicht additiv; kein Kausalbeleg. Die Rolle Bestrafung umfasst beide Planabsichten.")
    table("Rolle", *(label for label, _ in ROLES))
    for label, key in ROLES:
        line([label, *("·" if other == key else b["competingGoals"].get(" / ".join(sorted((key, other))), 0)
                       for _, other in ROLES)])

    print("\n## Angebotsverteilung und Verlusttrichter")
    table("Unterschiedliche erste Angebote pro Fenster", "B-Fenster")
    for n, count in sorted(b["freeOfferCount"].items(), key=lambda entry: int(entry[0])):
        line([n, count])
    print("\nAuswahltrichter (getrennte Einheiten):")
    table("Stufe", "Anzahl", "Einheit")
    for n, k, unit in [
        ("Erfasste Corp-Entscheidung", "corpWindowsCaptured", "Fenster"),
        ("Gemeinsame freie Wahl", "free", "Fenster"),
        ("Mindestens zwei Angebote", "freeAtLeast2Offers", "Fenster"),
        ("Herausforderer vor Aktions-/Projektionsprüfung", "challengersBeforeActionAndProjectionChecks", "Alternativen"),
        ("Geeignet im beobachtenden Nachbau", "eligibleWindows", "Fenster"),
        ("Geeignet nach Angebotsprüfung", "eligibleAlternatives", "Alternativen"),
    ]:
        line([n, f[k], unit])
    line(["Versuchte Gegenprobe", e["boundCounterproofs"]["attemptedOrigins"], "Ursprünge"])
    line(["Native, gültige Alternative", e["boundCounterproofs"]["validPairs"], "Ursprünge"])
    print("\nFrühe Ausschlussereignisse können mehrfach pro Fenster auftreten; ihre Summe ist kein Verlustnenner:")
    table("Früher Ausschlussgrund", "Ereignisse")
    for k, n in sorted(b["nativeLayerExclusions"].items()):
        line([k, n])

    print("\n## Projektion und beobachtete Fortführung")
    table("Beobachtung ab Wahl bis Index +3", "Erstes Panel", "Weitere Decks")
    i, s = (e["independentSearch"][k] for k in ("initial", "supplement"))
    for event in sorted(i["distinctFollowEvents"].keys() | s["distinctFollowEvents"].keys()):
        line([event, i["distinctFollowEvents"].get(event,0), s["distinctFollowEvents"].get(event,0)])
    print("""
Dedupliziert pro Ursprung, Indexspanne und Ereignisart. Eine geplante
Informationsgrenze verlangt Neubewertung und ist kein Fehlplan.
Materielle Drift oder eine nicht mehr verfügbare Route sind Hinweise,
nicht per se Fehler. Diese kurze Beobachtung deckt keine vollständigen
Zugsequenzen oder unbekannte Karten ab.
""")
    print("\n## Zwölf tatsächlich gespielte gebundene Beispiele")
    print("\nDie Auswahl priorisiert Siegerwechsel. Corp-Punkte zuerst, keine repräsentative Fallhäufigkeit. Beide Angebote waren frei in B vorhanden.")
    for n, item in enumerate(e["illustrativeBoundPairs"], 1):
        d = item["decision"]
        print(f'\n{n}. **{item["origin"]}, Index {d["index"]}.** Stand {d["a"]["corpPointsBefore"]}:{d["a"]["runnerPoints"]}. '
              f'Referenz {choice(d["a"])} → {result(item["reference"])}. '
              f'Alternative {choice(d["b"])} → {result(item["alternative"])}.')
    print("\n## Zwölf native Diagnosefenster, ohne erfundene Folgen")
    table("Ursprung/Index", "Reale Corp-Aktion", "Credits vorher → nachher", "Runner-Punkte", "fehlende legale ICE-Einstiege", "zusätzliche Wertungswege")
    for x in e["illustrativeNativeWindows"]:
        cr = ["unbeobachtet" if q is None else str(q) for q in x["actualCredits"]]
        line([f'{x["origin"]}/{x["index"]}', describe(x["actualAction"]), " → ".join(cr),
              "unbeobachtet" if x["runnerPointsAtChoice"] is None else x["runnerPointsAtChoice"],
              x["legalIceStartsMissing"], x["extraScoringPaths"]])
    print("\nNull in dieser begrenzten Probe ist kein Beweis der Unmöglichkeit.")


if __name__ == "__main__":
    main(Path(sys.argv[1]) if len(sys.argv) > 1 else Path("docs/runbooks"))
