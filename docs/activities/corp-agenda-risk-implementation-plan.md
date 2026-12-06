# Corp-Agenden: situationsabhängiges Risiko und nutzbare Wertungsfenster

Stand: 2026-12-06. Aktiver Umsetzungsplan; die Umsetzung läuft paketweise im
zugeordneten Arbeitsbranch, die finale lokale Integration steht noch aus.
Auftrag: konkrete Planung nach der Besprechung
der letzten drei menschlichen Partien und der Ein-ICE-Rush-Beispiele.

## Ziel und Abnahmebeispiel

Die Corp vergleicht eine finanzierbare Wertung mit dem tatsächlichen Risiko
weiterer Vorbereitung. Ein Remote mit einem wirksamen ICE kann für die Agenda
genügen. Die Zahl der Schichten entscheidet weder über Sicherheit noch allein
über die Installationszulassung.

Positiver Leitfall: Die Corp hält eine Agenda und ein ICE in HQ, kann dessen
Installation, Rez und die nötigen Entwicklungen bezahlen, und der Runner hat
im betrachteten Zeitfenster keinen gequoteten passenden Zugang. Die KI darf
einen neuen Remote mit diesem ICE aufbauen, die Agenda dort installieren und
im erreichbaren Wertungsfenster abschließen. Ein weiterer Fall beginnt mit
einem bereits vorhandenen Ein-ICE-Remote und ungeschütztem HQ.

Bereits vor HQ installiertes ICE ist davon getrennt: Es wird nur über eine
aktuell angebotene Verschiebeaktion verlagert. Ein Handkarten-Install wird
niemals als kostenlose Versetzung eines installierten ICE modelliert.

## Belegte Ausgangslage und offene Bewertung

Gelesener Hauptstand: main, 2247cdec3021afeb557cf3acb8be171bbec3362e.
Der Arbeitsbaum enthält parallel laufende Änderungen; vor Umsetzung den
aktuellen Stand und die Ownerverträge erneut auf Änderungen prüfen.

- [Score-Signale](../../packages/ai/src/corp/score/score-project-signals.ts)
  sperren die normale Installation in vorhandene Remotes mit weniger als zwei
  ICE, wenn Runnerpunkte plus Agendapunkte mindestens Siegschwelle minus eins
  erreichen. Diese Bedingung vergleicht nicht mit dem Verbleib in HQ.
- [Schutzpolitik](../../packages/ai/src/corp/score/score-protection-needs.ts)
  koppelt die derzeitigen Risikogrenzen 0, 1/4 und 1/2 ebenfalls an Druck und
  Schichtzahl. Das Entfernen nur der ersten Sperre löst diesen Zusammenhang
  deshalb nicht vollständig.
- [Agenda-Zuglinien](../../packages/ai/src/corp/score/corp-agenda-turn-planning.ts)
  setzen für fund_setup Risiko 0 und für safe_setup Risiko 4 an. Das ist noch
  kein vollständiger Vergleich der währenddessen in HQ verbleibenden Agenden.
- Vorhanden sind finanzierte Defense-Quotes, HQ-/R&D-Exposition, aktuelle
  Installations- und Scorehorizonte sowie gebundene Defense-/Economy-Provider.
  Sie werden erweitert und zusammengeführt, statt einen zweiten Chooser zu bauen.
- In match_0c6031cf6b8baaba war D86 unter anderem durch
  corp_near_matchpoint_remote_maturity_required auffällig. Die damalige
  Gesamtlage beweist noch keine bessere finanzierte Installationslinie.
  Der historische Gegencheck darf auch weiterhin begründet ablehnen.
- Die offene Activity zur HQ-zu-Remote-Install-/Rez-Modularisierung betrifft
  eine andere Engine-Sequenz und wird durch diesen Auftrag nicht aktiviert.

## Fachliche Festlegungen

### Vergleichbare Alternativen und Horizont

Für eine konkrete Agenda entstehen nur aus vorhandenen Ownern gebundene Wege:

1. Installation in einen zulässigen bestehenden Remote mit anschließender Wertung.
2. Genau ein legaler ICE-Aufbauschritt aus HQ für einen neuen oder vorhandenen
   Remote, danach neue Beobachtung und Agenda-Fortsetzung.
3. Ein konkret finanzierender oder schutzverbessernder Vorbereitungsschritt,
   während die Agenda zunächst in HQ bleibt.
4. Bereits verfügbare vollständige Same-Turn-Konversion.

Der Vergleich reicht standardmäßig über den nächsten Runnerzug bis zum nächsten
erreichbaren eigenen Wertungsfenster. Eine längere Linie nutzt ausschließlich
die bestehenden, ausdrücklich zertifizierten Mehrzugverträge. Reine zukünftige
Ziehwünsche begründen weder Schutz noch eine finanzierte Scorefolge. Warten
erscheint als Kosten und Exposition der wirklichen vorbereitenden LegalAction,
nicht als erfundene No-op-Action.

### Fakten statt erfundener Wahrscheinlichkeiten

Je Weg werden Agenda, Ziel, aktuelle Action, StateVersion und Projekt gebunden.
Die Bewertung benötigt:

- frühestes zertifiziertes Wertungsfenster und Anzahl exponierter Runnerzüge;
- alle Installations-, Rez-, Entwicklungs- und Vorbereitungskosten in ihrer
  Zahlungsreihenfolge, einschließlich Punktkosten und gebundener Creditpools;
- vollständige bekannte Pflichtreserven und den Guthabenstand nach Scoreeffekten;
- gequoteten Runner-Zugang, mögliche tatsächliche Steal-Kosten und Folgeeffekte;
- HQ-Population und verbleibende Agenden nach jedem eigenen Präfix;
- Risiko der übrigen exponierten Forts und Zentralen unter demselben Budget;
- unmittelbare Diebstahlsiege und kombinierte Zugriffe im betrachteten Runnerzug;
- Kenntnisstand, Annahmen und Grenzen jeder Quote.

Eine Zugriffswahrscheinlichkeit ist keine Wahrscheinlichkeit, dass der Runner
das Ziel wählt, die Agenda tatsächlich stehlen kann oder anschließend die Corp
wertet. Solche Größen werden nicht durch bloßes Multiplizieren oder durch
eins minus Zugriffswahrscheinlichkeit erfunden. Mehrere Angriffe teilen
Credits, Aktionen und endliche Quellen; ihre Risiken werden nicht unabhängig
addiert. Ein angenommenes Angriffsziel erhält keine frei erfundene Gewichtung.

Bekanntes Rig, öffentliche Rückhol-/Suchmöglichkeiten und zulässige
Creditvorbereitung bilden nachvollziehbare Reaktionsszenarien. Der bestehende
Heap-Vorbereitungsdienst deckt nur einen begrenzten mechanischen Scope ab;
weitere sichtbare Antworten gelten ohne passende Quote nicht als abgedeckt.
Verdeckte Runnerkarten bleiben eine ausgewiesene strategische Unsicherheit.
Sie blockieren nicht automatisch jede Rush-Linie. Fehlende, veraltete oder
widersprüchliche notwendige technische Fakten sperren dagegen die betroffene
Route mit konkreter Diagnose. Unknown wird weder zu sicherem Schutz noch zu
einer behaupteten numerischen Verlustwahrscheinlichkeit.

### Default für Risikobereitschaft

Es gibt zunächst ein situationsabhängiges Standardverhalten ohne neuen
Aggressivitätsregler, zufällige Mutprobe oder Karten-ID-Sonderbehandlung:

1. Legalität, Zahlungsfähigkeit, gemeinsame Reserven und echte Fristen bleiben
   Voraussetzungen. Ein bloßer Installationsklick beweist keinen Abschluss.
2. Ein tatsächlich unmittelbar gewinnender Score behält seine bestehende
   Priorität. Ein Sieg erst nach einem Runnerfenster bleibt diesem Risiko ausgesetzt.
3. Vermeidbare unmittelbare Niederlage hat Vorrang vor gewöhnlichem Punktnutzen.
   Eine vollständig finanzierte gewinnende Alternative wird nicht für einen
   bloßen Schutzaufbau vertagt. Eine unvermeidbar gefährdete Lage führt nicht
   zum pauschalen Verbot sämtlicher realer Gewinnversuche.
4. Ein Weg, der unter denselben bekannten Reaktionsszenarien in keinem
   Verlustkriterium schlechter ist und ein früheres Wertungsfenster oder eine
   strengere Risikoverringerung bietet, dominiert den schlechteren Weg.
5. Bei echten Zielkonflikten vergleicht die bestehende Zugbewertung Punktnutzen,
   nichtterminale Agendaexposition, vollständige Ressourcen und Verzögerung auf
   derselben Skala. Jeder Beitrag wird pro Linie genau einmal verbucht.
   Risiko- und Verzögerungskomponenten werden über native Grenzfälle kalibriert,
   nicht durch eine neue allgemeine ICE-Zahl oder pauschale Prozentfreigabe.

Das bedeutet: ohne erreichbaren passenden Breaker wird ein finanziertes kurzes
Fenster offensiv genutzt. Mit erreichbarem Breaker oder unfinanziertem Rez wird
der Weg schlechter oder unzulässig. Mehr Zeit zum Runneraufbau macht einen
langsamen Pfad nicht automatisch sicherer. Ein bloßer Punkterückstand gibt
keinen vom tatsächlich verbesserten Gewinnweg losgelösten Mutbonus.

## Architektur und Zuständigkeit

| Schicht / Owner | Aufgabe und Grenze |
| --- | --- |
| Engine und Corp-Projektion | Tatsächliche Kosten, Effekte, Zugriffs- und Nachherfakten; bedingte Projektionen über dieselben nativen Mutationspfade. Keine Zielpräferenz. |
| corp.defend_servers | Globale ICE-Verteilung, wirksamer Schutz, finanzierte Installations-/Rez-Varianten und alternative Verwendung desselben ICE. |
| corp.score_agenda | Agenda-, Ziel- und Zeithorizontbindung, Installationszulassung und Interpretation des Risikos für die konkrete Wertung. |
| corp.establish_scoring_remote / corp.economy | Genau gebundene Aufbau- beziehungsweise Finanzierungsbedarfe; keine eigene ICE- oder Agendaentscheidung. |
| Bestehender TurnPlanner | Vergleich kohärenter Restzuglinien, Ressourcen- und Value-Claims, Commitment und Revalidierung. |
| Diagnose | Tatsächliche Vergleichsgründe sichtbar machen; keine zusätzliche Entscheidungsautorität. |

Eine geplante lokale typisierte Risikoprojektion ist ein Faktenvertrag dieser
Owner, kein globaler Risikomanager. Finale Feldnamen entstehen im ersten Paket.
AI erhält weiterhin nur zulässige PlayerViews, PublicEvents, LegalActions und
erlaubte Metadaten; niemals einen GameState oder gegnerische Privatkarten.

### Architekturentscheidung: vorhandene Planungsebene erweitern

Ein zusätzliches übergeordnetes Planmodul ist für diesen Scope nicht nötig.
Der produktive Corp-TurnPlanner sammelt bereits Agenda-, Defense- und
Economy-Beiträge, vergleicht ihre Zuglinien und bindet anschließend den
aktuellen Executor. Residente Kampagnen erhalten das Wertungsziel über den
Runnerzug. Die benötigte Hierarchie existiert damit bereits:

- TurnPlanner: verfügbare kohärente Linien und ihre Ressourcenkonflikte vergleichen;
- Scorekampagne: konkrete Agenda, Wertungsfenster, Ziel und Bedarfe führen;
- Defense-/Economy-Support: exakt gebundene aktuelle Vorbereitung ausführen.

Der wiederverwendbare Risikovertrag aus P1 darf in einem gemeinsamen
Bewertungshelfer umgesetzt werden. Er erhält weder Modulregistrierung noch
Portfolioinstanz, eigenen Executor oder Befugnis, eine gewählte Action zu
ersetzen. ICE-Allokation bleibt bei Defense; fachliche Risikozulassung für die
Agenda bleibt bei Score. Karten- und Schutzregeln wandern nicht in den Kernel.

### Kritischer Anschluss: Kandidaten vor der Linienwahl erhalten

Aktuell koppelt scoreModule die Route an signal.feasible; die
[Scheduler-Enumeration](../../packages/ai/src/plans/plan-scheduler.ts) sieht nur
ausführbare Heads oder Heads nach exakt gebundenem aktuellem Support. Der
[Corp-Adapter](../../packages/ai/src/plans/corp-turn-planner-shadow.ts) führt die
Agenda-Zuglinien in diese vorhandene Planung ein. P2 und P4 müssen daher
technische Ausführbarkeit und fachliche Risikoabwägung sauber unterscheiden:

1. Eine illegale, unbezahlbare oder technisch ungequotete aktuelle Aktion
   bleibt gesperrt. Bloßes Zukunftspotenzial ist kein aktueller Head.
2. Ein legaler, finanzierbarer aktueller Head darf nicht allein wegen einer
   noch ausstehenden Risikoabwägung vor deren Vergleich verschwinden.
3. Fehlt vor der Agenda noch Schutz oder Geld, repräsentiert ausschließlich
   ein exakt gebundener ausführbarer Provider den aktuellen Vorbereitungskopf.
4. Score und Defense veröffentlichen die passenden Fakten und Bewertungen;
   der vorhandene TurnPlanner wählt die Linie und den Leaf-Executor. Danach
   werden unveränderte LegalAction und aktuelle StateVersion erneut gebunden.

Ein nativer Anschlussnachweis muss zeigen, dass der relevante Rush- und der
Vorbereitungsweg tatsächlich in denselben Vergleich gelangen. Ein nachträglicher
Override, ein zweiter Selector oder allein das Heraufsetzen von feasible
erfüllt diese Anforderung nicht. Das präzisiert P2/P4, ohne den Paketumfang um
eine neue Planungsschicht zu erweitern.

## Sequenzielle Pakete

| Paket | Konkretes Ergebnis | Abhängigkeit |
| --- | --- | --- |
| [P1 – Fakten und Projektion](inbox/act-2026-12-06-corp-agenda-risk-01-facts.md) | Vergleichbare, aktuelle HQ-/Remote-, Kosten- und Horizontfakten mit nativen Gegenproben. | keine |
| [P2 – Installationszulassung](inbox/act-2026-12-06-corp-agenda-risk-02-admission.md) | Nachgewiesen geschütztes Ein-ICE-Fenster zulassen; Schichtzahl durch wirksamen Schutz ersetzen. | P1 |
| [P3 – Defense-Aufbau](inbox/act-2026-12-06-corp-agenda-risk-03-defense-setup.md) | ICE aus HQ für die konkrete Scorelinie allokieren, neuen Remote binden und bis zur Agenda fortsetzen. | P2 |
| [P4 – Risiko der Zugfolgen](inbox/act-2026-12-06-corp-agenda-risk-04-turn-comparison.md) | Installation und Vorbereitung einschließlich HQ-Risiko, Verzögerung und begründetem Restrisiko vergleichen. | P3 |
| [P5 – Gesamtregression](inbox/act-2026-12-06-corp-agenda-risk-05-native-verification.md) | Native Matrix, Revalidierung, Diagnose und historischer Kontrollpunkt; Verträge nachführen. | P4 |

Jedes Paket enthält seinen eigenen kleinsten belastbaren Regressionstest und
einen lokalen Paketcommit. P5 ergänzt die paketübergreifenden Folgen und ist
kein Ersatz für die Nachweise der früheren Pakete. Keine automatische Delegation.

## Verbindliche Abnahmematrix

| Fall | Erwartetes Verhalten / Nachweis |
| --- | --- |
| Ein wirksames ICE, passender Breaker nicht erreichbar, alles bezahlt | Einbau und tatsächliche Wertung im zertifizierten Fenster; normale Zwei-ICE-Sperre greift nicht mehr. |
| Derselbe Fall mit erreichbarem passenden Breaker | Frische höhere Exposition; kein behaupteter sicherer Schutz. Die konkrete bessere Alternative entscheidet. |
| Zwei vollständig überwindbare ICE | Schichtzahl allein liefert weder Sicherheit noch Zulassung. |
| Ein-ICE-Remote, offene HQ-Hand mit Agenda | Verlagerung der Agenda kann wegen geringerer Gesamtexposition gewinnen. |
| Geschütztes HQ, erreichbarer Remote | Verbleib und konkrete Vorbereitung können die riskante Installation schlagen. |
| Agenda plus ICE in HQ-Hand, noch kein Remote | Defense installiert das ICE für denselben Scoreparent; reale Remote-ID, Agenda und Wertung folgen über neue LegalActions. |
| Ein einziges bereits vor HQ installiertes ICE ohne Verschiebeaktion | Keine erfundene Versetzung; nur tatsächlich legale Alternativen. |
| HQ enthält nach dem Einbau weitere Agenden | Neue Handgröße, Multiaccess und verbleibende terminale HQ-Gefahr werden mitbewertet. |
| Public Heap/Suche oder auszahlbarer Creditpool eröffnet Zugang | Vorbereitung kostet ihre tatsächlichen Aktionen und Credits; keine vorschnelle Unbrechbarkeitsbehauptung. |
| Guthaben reicht für Einbau, aber nicht für Rez und Advances zusammen | Vollständigen Gap finanzieren, sofern fristgerecht erreichbar; sonst diese Route ablehnen. |
| Agenda-Steal gewinnt sofort; sichere Alternative vorhanden | Vermeidbare Niederlage nicht durch gewöhnlichen Punkt- oder Tempobonus erlauben. |
| Zwei angreifbare Agenden ermöglichen kombinierten Sieg | Gemeinsames Runnerbudget und Reihenfolge beachten; keine isolierte Einzelagenda-Freigabe. |
| Alle übrigen Wege verlieren nachweisbar vor dem eigenen Abschluss | Vorhandenen realen Gewinnversuch nicht allein wegen nichtnull Restrisiko ausschließen. |
| Zusätzlicher Vorbereitungszug verschlechtert das Fenster | Verzögerung und HQ-Exposition können den schnellen Weg bevorzugen; kein festes Gratisrisiko für fund_setup. |
| Runner installiert Breaker / Corp verliert Mittel / Ziel wird geleert | Quote und Commitment neu validieren; richtige Fortsetzung oder begründeter Planwechsel. |
| Veraltete, falsch gebundene oder fehlende Pflichtquote | Betroffene Route diagnostisch blockiert; kein Zahlenersatz, keine Ersatzaction. |
| Gleicher side-sicherer Input bei anderer verdeckter Runnerhand | Identische Entscheidung und Diagnose; keine Privatdatenabhängigkeit. |
| Same-Turn-Sieg und geschützter letzter Installationsklick | Bestehende zulässige Konversionen bleiben erhalten; native Engine-Anwendung und Replay. |
| match_0c6031cf6b8baaba D86 | Historische Lage vollständig begründen; kein erzwungener Install als Abnahmevorgabe. |

## Prüfung, Integration und Abschluss

- Während der Umsetzung zunächst den betroffenen neuen Test und unmittelbar
  angrenzende Regressionen ausführen. AI-Typecheck bei Typflächen, zusätzlich
  Engine-/Shared-Typechecks bei deren Vertragsänderung. Strukturgates nur
  entsprechend der tatsächlich geänderten Struktur.
- Windows-Teststarter verwenden, falls vorhanden. Äußeres Prozessfenster für
  fokussierte AI-Tests mindestens 180 Sekunden; laufende IDs weiterverfolgen.
- Keine neuen Selbstspiele, vollständigen AI-Shards, Workspace-Builds oder
  Browserläufe aus diesem Planungsauftrag ableiten. Breite Integrationsgates
  werden beim tatsächlichen Integrationsschnitt nach Wirkung und Projektvertrag
  festgelegt; ein Spielstärkegewinn wird ohne Messung nicht behauptet.
- Die Umsetzung erfolgt wegen paralleler Änderungen in einem eigenen codex/-
  Branch mit Worktree. Kein Serverstart, keine Standardports und keine Nutzung
  der Hauptdatenbank aus dem Worktree. Gespeicherte Matchdaten ausschließlich
  über die read-only Maintenance-Analyse-API, keine SQLite-Direktlektüre.
- Aktuelle Verträge in corp-plan-contracts.md und turn-campaign-planner.md
  nachführen. Diagnose beschreibt HQ-Verbleib, Remoteweg, Reserven, Fenster,
  Unsicherheit und tatsächlichen Ablehnungs-/Auswahlgrund.
- Nach lokaler Integration Referenzen prüfen und abgeschlossene Activities
  sowie diesen Plan entfernen, sobald gültige Regeln und Nachweise in ihren
  führenden Quellen stehen. Git hält die Planungshistorie.

## Führende Quellen

- [KI-Änderungskompass](../architecture/ai/change-compass.md)
- [Gemeinsamer Planvertrag](../architecture/ai/planning-architecture.md)
- [Corp-Ownerverträge](../architecture/ai/corp-plan-contracts.md)
- [Zug- und Kampagnenvertrag](../architecture/ai/turn-campaign-planner.md)
- [Fachliche Spielmuster](../architecture/ai/play-strength-patterns.md)
- [Finanzierte Schutzbewertung](../../packages/ai/src/runtime/corp-funded-score-protection.ts)
- [Zentrale Agendaexposition](../../packages/ai/src/corp/defense/corp-central-defense-facts-adapter.ts)
- [Fokussierte native Fort-Fortsetzung](../../packages/ai/src/corp/score/protected-fort-score-handoff.native.test.ts)
