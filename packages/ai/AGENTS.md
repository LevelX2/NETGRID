# AI-Regeln

## Pflichtquellen vor Änderungen

Vor dem ersten Patch an produktivem KI-Verhalten den Änderungskompass vollständig und die übrigen Quellen nach betroffenem Owner lesen. Bereits gelesene unveränderte Inhalte wiederverwenden; reine Format- oder Dokumentationskorrekturen benötigen keinen vollständigen Preflight:

1. `docs/architecture/ai/change-compass.md`
2. `docs/architecture/ai/README.md`
3. die einschlägigen Abschnitte in
   `docs/architecture/ai/planning-architecture.md`
4. den betroffenen [Runner-Owner](../../docs/architecture/ai/runner-plan-contracts.md)
   beziehungsweise [Corp-Owner](../../docs/architecture/ai/corp-plan-contracts.md),
   mit Codezuordnung in der AI-README;
5. bei Plan-first-, Choice- oder Ownership-Arbeit zusätzlich
   `docs/architecture/ai/turn-campaign-planner.md`

Der Änderungskompass verdichtet das allgemeine KI-Zielbild und das
Planebenen-Konzept zu Haltung, Autoritätskette, Schichtzuordnung und
Pflichtnachweisen. Bei Unklarheit oder Änderungen am gemeinsamen Rahmen sind
die dort verlinkten Gesamtdokumente selbst zu lesen. Die führenden
Architekturverträge gehen lokalen Reparaturideen, der ersten auffindbaren
Hilfsfunktion und einem kurzfristig grünen Einzeltest vor.

## Entscheidungsautorität und Ownership

- Die produktive KI ist Plan-first. Eine Action besitzt außerhalb der
  gewählten Planinstanz, ihres Steps und ihrer Route keine eigene
  Handlungsautorität.
- Vor jeder Verhaltensänderung den fachlichen Owner benennen und im Codepfad
  nachweisen. Bestehende Owner werden erweitert; daneben entsteht kein zweiter
  Chooser, Override, Fallback, Sensor mit Empfehlung oder paralleler Plan.
- `corp.defend_servers` ist alleiniger Owner für globale ICE-Allokation,
  ICE-Installation, Schutzbewertung und Rez-Entscheidung. Score-, Remote-,
  Economy-, Handmanagement- und Kartenresolver dürfen nur typisierte Bedarfe
  oder Engine-Facts liefern.
- Choice-Payload-Auflösung erfolgt erst nach Plan-, Step-, Routen- und
  Actionwahl. Ein Resolver darf nur die exakt gebundenen Optionswerte dieser
  Action vervollständigen; er darf weder die Planwahl neu öffnen noch eigene
  Domainlogik anstelle des zuständigen Plans einführen.
- Benötigt eine Engine-Choice eine neue Ziel-, Karten-, Server-, Ressourcen-
  oder Strategiebewertung, wird diese im zuständigen Planmodul modelliert und
  über Continuation beziehungsweise `PlanExecutionOrigin` an die Choice
  gebunden. Ohne diese Bindung gilt fail-closed.
- Die Zuordnung einer Choice zu einem Planowner ersetzt dessen fachliche
  Bewertung nicht. Ein gemeinsam genutzter Choice-Faktenerzeuger legt keine
  Ressourcen- oder Strategiewahl vor der Bewertung im zuständigen Fachplan
  fest. Fachliche Bewertungshelfer gehören zum nachgewiesenen Bewertungsweg
  dieses Owners; der Dateipfad allein entscheidet darüber nicht. Für fachlich
  abwägbare optionale Zahlungen umfasst der Nachweis einen relevanten
  Bezahlfall und einen Verzicht trotz grundsätzlich ausreichenden Guthabens.
  Verhinderung bewertet Verzicht, verbleibenden Runpfad und bekannte
  unmittelbare Folgen desselben Angebots gemeinsam. Maximale Schutzmenge
  mit Preis oder Ziehzahl nur als Gleichstand ist kein solcher Vergleich.
  Preisableitung und Payload übernehmen die gebundene Invocation ohne
  erneute Fachentscheidung.

- Bei gemischten Karten die aktuelle kanonische Fähigkeit und ihren Auslöser
  bewerten. Kartenweite Damage-/Tag-/Ambush-Rollen sind kein Auftrag für eine
  unabhängige Aktivierung. Installationskontext bleibt vom ausführbaren
  Fähigkeitenkopf getrennt.
- Bedingte Erträge benötigen vor einer Setup-Ausgabe einen gebundenen,
  finanzierten Auslöser bis zum abschließenden Installationsfit. Erstverbrauch,
  Quellenverlust, Handkapazität, Ersatz und Folgesteuern nicht erst im späteren
  Choice-Resolver prüfen. Neue Aufrufer teilen die vorhandenen Enginequotes
  und Fachowner; native Regressionen beginnen in der Hand und erhalten legale
  Konkurrenzaktionen. Ein Quote-Unknown wird nicht durch nominelle Draw-Zahlen
  oder eine allgemeine Ziehrolle ersetzt.

- Reaktionen auf den ersten tatsächlichen Empfang sind bedingte Payoffs,
  keine unbedingten Schadensquellen. Empfangsreceipt, Quelle im Punktebereich,
  vermiedene Tags und normale Schadensprävention getrennt halten. Quote und
  Runvorbereitung verwenden dieselben Engine-Pakete und denselben Verbrauch;
  der native Nachweis beginnt vor dem gewählten Tag-/Run-/Selbsttag-Kopf.
- Optionale Zahlungen vergleichen tatsächlichen dauerhaften Verbrauch mit
  der Alternative, einschließlich gehosteter, wiederkehrender und verfallender
  Mittel. Eine angebotene Zahloption allein belegt keinen bezahlten Split.
  Während einer verschachtelten Zahlung bleibt die ursprüngliche Choice
  sichtbar, die aktuellen Funding-Actions haben aber Vorrang. Root, Executor
  und gewählte Option bis zur echten Wiederaufnahme erhalten und nativ prüfen,
  einschließlich mehrerer Finanzierungsquellen und anschließender weiterer
  Verpflichtungen. Eine noch unbezahlbare Originalaktion darf fehlen; ihren
  Bedarf belegt der aktuelle Engine-Credittarget. Alle gleichzeitig angebotenen
  Finanzierungs- und Rückkehr-Actions brauchen die gemeinsame Phasenzulassung.
- Kartenregressionen liegen in den regulär entdeckten Paketpfaden; bloße
  manuelle Root-Testaufrufe sichern keine Workspace-Regression. Tests prüfen
  fachliche Owner, Wirkung und Zeitpunkt statt zufälliger exakter Aktionsfolgen.
  Eine eingeschränkte Startaktion oder manuell ausgelöste Wirkung ist als
  kontrollierte Fortsetzung zu kennzeichnen und belegt keine freie Planwahl.

- Optionale Programm-Schutz-Zahlungen verwenden das gemeinsame vollständige
  Begegnungskostenmodell. Der Run-Owner vergleicht Zahlung und Verzicht nach
  nativer gegnerischer Zielwahl mit neu quotiertem Rig, Restpfad und Zugriff.
  Ein pauschaler Schutzbonus darf einen bezahlbaren bekannten Zielerfolg nicht
  verdrängen. Native Gegenfälle prüfen Verzicht trotz zahlbarem Schutz und
  Zahlung bei gleichzeitig erhaltenem Zielerfolg.
- Eigen-Schaden vor Einkommen benötigt vor der Quellenwahl einen aktuellen
  Engine-Nachweis aller unterstützten Präventionsfolgen und Zufallsäste.
  Funding prüft jede eigene Variante gegen den vollständigen Elternpfad und
  bindet die gewählte Folge an Quelle, Version, Root und Executor. Spätere
  Resolver übertragen ausschließlich deren aktuelle angebotene Optionen.
  Der gemeinsame Zugplan übernimmt den materialisierten Kandidaten dieses
  Owners; ein erneuter Rohkandidaten-Lookup darf dessen Bindungen und exakte
  Ressourcenprojektion nicht ersetzen. Der Dispatch prüft denselben zeitlichen
  Kontext wie die Quellenquote; ein alter Finanzierungsnachweis beansprucht
  keine spätere Run-Prävention. Eine fehlende Ergebnisbindung scheitert
  sichtbar statt lokal eine andere Variante auszuwählen.
  Tatsächlicher Preis, Quellenverbrauch, Handverlust, Kapazität und Gewinn
  ersetzen nominelle Werte; späteres Geld bezahlt keine frühere Prävention.
- Ein bekannter Remote-Ertrag darf vor Finanzierung zur Suche zugelassen
  werden, wenn ausschließlich Liquidität fehlt. Erst ein vollständig
  finanzierter, erneut quotierter Pfad darf den Parent und Finanzierungskopf
  begründen. Unbekannte ICE, Handidentitäten oder unvollständige Einkommen
  werden dadurch nicht zu sicheren Fakten.

## Daten- und Engine-Grenzen

- Ein entdeckter Plan oder `ai_supported`-Hint belegt keine ausführbare Linie. Neue Zusatzpreise müssen den tatsächlichen Plan-Kopf durch Kostenprüfung und Zugrestsuche bis zur nativen Ausführung tragen. Quellenabschaltung und daraus folgende Kapazitätsverluste werden dabei aus aktuellen Engine-Fakten übernommen. Bedingte Engine-Stärken werden weder lokal addiert noch begrenzt. Optionale Ressourcenentscheidungen einschließlich Verzicht sind bewertete Steps des Fachowners; Ausführungsbinder reichen deren unveränderte Auswahl und tatsächliche Kosten weiter.
- Die KI konsumiert nur side-sichere `PlayerView`, side-gefilterte
  `PublicEvents`, vorhandene `LegalActions` und ausdrücklich erlaubte
  Metadaten.
- Die KI erhält niemals den vollständigen `GameState` und leitet nichts aus
  verdeckter gegnerischer Hand oder verdecktem gegnerischem Stack ab.
- Die Engine bleibt alleinige Regelautorität. Die KI erzeugt keine
  `LegalActions`, verändert keine Legalität und führt keine Ersatzaction
  außerhalb der gewählten Action-ID aus.
- Hypothetische Zustandsänderungen benötigen neu abgeleitete Engine-Fakten;
  Quotes des Ausgangszustands werden nicht als Nachherbeweis wiederverwendet.
  Annahme, Quelle, Option und StateVersion bleiben gebunden, `unknown` bleibt
  ohne behauptete Zahlenwerte. Unabhängige CardSpec-Parameter werden weder
  auseinander abgeleitet noch auf bisher vorkommende Kombinationen begrenzt.
  Dafür gilt der [gemeinsame Erweiterungsvertrag](../../docs/architecture/central-card-specification-and-registry-target-state-2026-08-09.md#generische-engine-primitive-bleiben-eigenständig).
- Änderungen gemeinsamer Quote-Typen bis in verschachtelte DTO-Leser,
  aktuelle relationale Bindung und native Ownerausführung verfolgen.
  Dieselbe Quellenform verwendet einen gemeinsamen positiven Validator mit
  typvollständiger Feldliste. Pflichtfelder bleiben erhalten; Verfügbarkeit,
  Zone, Leerungsfolge und automatische Zahlung sind unabhängige Bindungen.
  Eine native Kombination der betroffenen Mechaniken gehört in den regulären
  AI-Paketlauf; Einzeltests des direkten Zahlwegs ersetzen sie nicht.
- Bei Brettänderungen alle betroffenen Empfänger nach vollständigen Kosten
  neu quotieren: Ein lokales Zielprofil beweist keine Invarianz relativer ICE,
  dynamischer Subroutinen oder passiver Rigbeiträge. Die Mechanikerkennung
  umfasst die ganze Kostenunion; Wiederverwendung und Reparierbarkeit werden
  getrennt bewertet. Aktuelle Aktion und bedingte Vorbereitung teilen den
  Engine-Übergang, behalten aber getrennte Zeit- und Angebotsbindungen.
- Timeout- oder ungültige Entscheidungen müssen sicher und sichtbar
  fail-closed behandelt werden; ein generischer Verhaltensfallback darf keine
  fehlende Plan- oder Domainlogik kaschieren.
- Zielabhängige Stärke stammt pro bekanntem ICE aus gebundenen Engine-Fakten.
  Begegnungsboni werden an der Grenze entfernt und am nächsten Ziel neu
  übernommen; unabhängige dauernde Beiträge bleiben erhalten. Runner-Pfad und
  Corp-Schutzbewertung verwenden dieselben Fakten. Native Gegenfälle prüfen
  beide Übergangsrichtungen und den tatsächlichen Run-Window-Kopf.
- Gemischte Geld-/Ziehaktionen übernehmen die geordnete Engine-Ressourcenquote
  nach echten Kosten. Späterer Gewinn finanziert keine frühere Ziehsteuer.
  Coverage und Survival teilen diese Fakten; explizit unbekannte Folgen
  begründen keinen sicheren Kopf. Eine aktuelle Quote gilt nicht für ein
  hypothetisch verändertes Guthaben oder Rig.
- Funktionale Vorbereitung wird bereits vor der Installation aus HQ durch
  den zuständigen Owner geprüft. Aktuelle Installationskosten, bedingter Rez,
  echte Optionen und finanzierbare Empfänger gehören in denselben Nachweis;
  eine nach manueller Installation funktionierende Karte genügt nicht.
- Endliche zweckgebundene Guthaben und Installationsrabatte benötigen bereits
  vor Installation einen nützlichen, tatsächlich finanzierten Empfänger oder
  begrenzten Empfängerpräfix. Quellenpreis, Klickgelegenheit, bestehende Pools,
  Einmalberechtigungen, Restbudget und das vollständig bezahlte Nachherbrett
  gehören zum Nachweis. Sie sind kein allgemeines Einkommen und kein akuter
  Liquiditätsbedarf; unabhängige echte Einkommensfunktionen bleiben erhalten.
  Vorbereitung und direkte Nutzung teilen die bestehenden Fachbewertungen
  für Ziehen, Coverage und andere betroffene Funktionen. Ein billigerer
  aktueller Nutzungsweg verdrängt unnötigen zusätzlichen Quellenaufbau.
  Positive und negative native Regressionen beginnen vor der Installation
  und prüfen den wirklich gewählten Kopf samt erforderlicher Folgewirkung.
  Gebundene Zielmetadaten eines aktuellen Angebots sind keine offene Choice.
- Bedingte Bretter behalten ihren expliziten isolierten Faktenframe samt
  Quote-Versionen. Die äußere aktuelle Action-Bindung autorisiert keine
  zukünftigen Aktionen. Gemeinsame Funktionsfakten, Validator und DTO-Leser
  erhalten dieselben Felder; künftige Action-/Run-IDs und private Gegenrechnungen
  gelangen nicht in öffentliche Spielerangebote. Gespeicherte Testinputs
  erhalten aktuelle Quotes und ausdrücklich deklarierte Modellannahmen.
- Optionale Zustandskosten erhalten eine Engine-Projektion aller betroffenen
  Forts und Rigempfänger. Defense bewertet den verlorenen Schutz vor Preis-
  und technischen Gleichständen. Unknown ist kein kostenloser Spenderverlust;
  native Gegenfälle vertauschen IDs bei ansonsten identischen Alternativen.

- Bei installierten Quellen mit späterer Reaktion den nativen Vorbereitungskopf
  vor Installation sowie Rezzen und gegebenenfalls Reparatur prüfen. Typisierte
  Hints bis durch Generat und gemeinsames Semantikprofil zum bestehenden Owner
  verfolgen. Zugriffskosten, alternative Zahlungswege und zweckgebundene Mittel
  aus Engine-Fakten lesen; Choice-Preis und Verzicht auch in der Zugprojektion
  binden. Eine bedingte spätere Wirkung wird nicht vor ihrem Timing beansprucht.
- Funktionsrollen folgen strukturierten Ergebnissen: Creditpreise erzeugen
  kein Einkommen, unabhängige echte Erträge und Rabatte bleiben erhalten.
  Vollständige Aktivierungsprofile tragen diese Unterscheidung; partielle
  passive Hints beweisen nicht das Fehlen anderer Funktionen. Dynamische
  Ertragsfunktionen sind keine garantierten aktuellen Geldbeträge.
  Punktabhängige Wertungserträge kommen aus aktuellen Engine-Fakten statt
  lokaler Punkteformeln. Runkosten konsumieren die tatsächliche Zahlungsteilung
  und den frischen Nachherzustand aller verbleibenden Mittel.
- Zweckgebundene Vorräte behalten ihre Einschränkung auch im Lifecycle-Ladehint.
  Alle betroffenen Leser konsumieren dieselbe Kennzeichnung. Anfangsfüllung
  und Auffüllkapazität bleiben unabhängig; Mengengleichheit bindet keine Quellen.
  Gemischte Funktionen bleiben bis zur aktuellen Ownerzulassung erhalten;
  eine primäre Speicherrolle darf einen belegten defensiven Zweck nicht
  verdecken. Gegenfälle erhalten unabhängiges Einkommen und akuten MU-Bedarf.
  Gebotsobergrenzen sind keine Quellenmessung: Zahlungsbewertung verwendet
  die aktuellen Engine-Pools auch unter Ausgabengrenzen und Supportangeboten.
  Native Regressionen prüfen den wirklichen Kopf und bezahlten Verbrauch;
  eine isolierte spätere Zahlungswahl genügt nicht.
- Numerische Zielgrenzen reichen durch Hintcompiler, Funktionsprofil und
  Ownerbewertung bis zur vollständigen gebundenen Zielmenge. Ein Resolver
  kopiert nur deren aktuelle Options-IDs; er verkleinert weder die deklarierte
  Mindestzahl noch wählt er Ersatz für fehlende Ziele.

- Bei einer Quellenabschaltung vergleicht der zuständige Owner den ganzen
  betroffenen Pfad vor und nach den Engine-Kosten mit demselben sichtbaren Rig.
  Empfängerzahl oder Bonusmenge allein belegen keinen Nutzen. Ein gültiges
  leeres Engine-Subroutinenpaket einer überlasteten Quelle wird nicht durch
  gedruckte Katalogrollen ergänzt; unbekannte Folgepfade bleiben ausdrücklich
  unbekannt. Prüfe den verlorenen eigenen Stopp und einen tatsächlich nützlichen
  Schub mit verschiedenen Rigs und Parametern.
- Bedingtes Lifecycle-Einkommen behält Betrag, Bedingung und Quellenfort durch
  Compiler, Semantik und Economy-Aufbau. Historische Engine-Eligibility ist
  keine Zusage künftiger Zahlungen. Aktueller Start und begrenzte künftige
  Amortisation verwenden getrennte Mengen; weder finanziert eine spätere
  Zahlung den heutigen Rez noch ersetzt ein fertiger Reihenfolge-Resolver
  den nativen Installations-/Rez-Nachweis.

- Bei optionalen ICE-Änderungen genügt weder ein öffentliches Ziel noch die
  Zahl aktiver Schichten als Nutzenbeweis. Sofortige Zustandskosten und
  verzögerte Schulden getrennt aus dem tatsächlichen Engine-Übergang übernehmen.
  Der bestehende Defense-Owner vergleicht vorher/nachher dieselben sichtbaren
  finanzierten Brech- und Schutzpfade einschließlich Spendern und Positionsfolgen.
  Native Gegenfälle prüfen eine Änderung, die dem Runner den Zugriff erst
  ermöglicht, und behalten Choice-, Quellen-, Run-, Options- und Versionsbindung.
  Derselbe fachliche Vergleich beginnt vor der HQ-Installation und dem Rez
  sowie bei eingebetteten Installationsoptionen. Ein funktionierendes späteres
  Runfenster ersetzt diesen Nachweis nicht. Aktuelle Niederlagenabwehr und
  mögliche spätere Spendergefahr werden nach ihrem tatsächlichen Zeitpunkt bewertet.

- Empfangsabhängige Erträge erhalten bereits vor Setup und Runstart dieselben
  Engine-Fakten wie die tatsächliche Choice: Quellkosten, Erstempfangsstatus,
  Tagvermeidung, vorgezogener Schaden und erst danach mögliche Auszahlung.
  Nomineller Ertrag oder eine allgemeine Schadensrolle ersetzen diesen Pfad
  nicht. Ein bereits verbrauchter Erst-Erfolg und zusätzliche Kopien bleiben
  eigenständige Bedingungen; eine Zahlung pro eigenem Zug wird nicht pro Run
  multipliziert. Neue Antworten bleiben ausdrücklich unbekannt.
- Optionale Trace-Quellenkosten verwenden vollständige native Übergänge und
  Checkpoints. Gemeinsam benötigte Quellen, verlorene Funktionen, verbleibende
  Subroutinen und die Gebotsreserve gehören in denselben Runvergleich.
  Unmittelbares Überleben hat Vorrang vor Zugriff. Unsichtbare Engine-Indizes
  werden nicht im KI-Input vorausgesetzt; der Engine-Producer liefert das
  noch offene Begegnungspaket.
- Geordnete Geld-/Trace-Präfixe führen reale Bruttoausgaben und nötiges
  Anfangsgeld getrennt. Spätere Einnahmen zahlen keine früheren Quellkosten.
  Eine funktionierende optionale Trace-Choice ersetzt weder die vorherige
  Routenbewertung noch den nativen Finanzierungs- und Schadensnachweis.

## Pflichtnachweis für KI-Fixes

- Dieselben fachlichen Nachweise gelten bereits bei der Erstumsetzung einer
  Karte. Legalität, ein Hint, ein gewählter Plankopf oder eine formale
  Choice-Bindung allein belegen keine richtige Bewertung. Verfolge den
  nativen Kopf über Kosten, abhängige Empfänger und notwendige Folgeaktionen
  bis zum behaupteten Ergebnis. Ergänze einen unterscheidenden Gegenfall:
  Die konkurrierende Aktion bleibt legal und grundsätzlich bezahlbar,
  ihre tatsächlichen Folgen ändern aber die sinnvolle Ownerentscheidung.
  Der Test muss eine plausible unvollständige Bewertung erkennen können.
  Bei Brettänderungen variiert ein abhängiger Empfänger; bei bekannten
  Zugriffen variieren Gefahr, Prävention, Preise und gemeinsam verbrauchte
  Mittel. Reine Ausführungstests und mehr Metadaten ersetzen dies nicht.
  Neue KI-Verhaltensregressionen liegen im regulär entdeckten AI-Paketpfad,
  damit Pakettests und AI-Shards sie ausführen. Eine nur manuell gestartete
  Root-Testdatei belegt die regelmäßige Absicherung nicht.
- Ein erkannter fristgebundener Bedarf ist erst durch den tatsächlichen Plan-
  und Zuglinienkopf belegt. Native Gegenfälle schließen konkurrierende Aufbau-
  und Geldrouten sowie alle nötigen Folgeaktionen ein. Pflichtziehfehler und
  andere irreversible Fristen erhalten ihren bestehenden Survival-Claim;
  ein optionaler Puffer behält seine niedrigere Dringlichkeit.
- Current-Step-Preise optionaler Choices konsumieren die kanonisch gebundene
  Ownerwahl und den aktuellen Enginepreis. Sie treffen keine erneute Wahl.
  Auslaufende Mittel sind kein künftiges Guthaben; Quellenwartung, Reparatur,
  Kapazität und bekannte Pflichten gehören zum gemeinsamen Budgetnachweis.

- Freiwilliges Ziehen und seine Vorbereitung verwenden Engine-quotierten
  Ziehverbrauch und die vollständige bekannte Pflichtziehreserve. Ziehersatz
  muss sowohl den Verbrauch vor einer Rückführung als auch den verbleibenden
  Vorrat abbilden, einschließlich des eigenen Ziehersatzes der folgenden
  Pflichtziehung. Eine pauschal reservierte Karte oder ein nur lokaler
  Aktivierungstest genügt nicht; der native Nachweis reicht bis zur Frist.
  Der Anschluss gilt ausdrücklich auch für einfache gedruckte
  `on_play`-Ziehoperationen. Eine vollständige Spezial- oder Bündelquote
  belegt deren normalen Aufrufpfad nicht. Basis, Bruttobedarf vor Rückführung
  und Nettoverbrauch bleiben getrennte Fakten bis zur gemeinsamen Zulassung.
- Derselbe Drawnachweis gilt in Wertungs- und Belohnungschoices. Die laufende
  Option bindet Quelle, mechanischen Hook und Version; Menge, Rückführung und
  vollständige folgende Pflichtziehung kommen aus dem gemeinsamen Producer.
  Ein lokaler Vergleich mit gedruckter Ziehzahl oder einer einzelnen
  zurückgehaltenen Karte genügt auch bei einer kostenlosen Choice nicht.
- Bei variablen Wertungsziehungen alle angebotenen Mengen einschließlich
  Null aus dem nativen Nachherzustand quotieren. Der Score-Owner bindet die
  Menge vor der Wertung und prüft an der echten Choice dieselben Fakten
  erneut. Null ist ein expliziter Verzicht, keine behauptete sichere
  Pflichtziehreserve. Handkapazität, Ziehersatz und zusätzliche Pflichtzüge
  bis zur echten nächsten Ziehung prüfen.
- Nacheinander angebotene Unterstützungen gemeinsam bewerten, wenn erst
  ihre Kombination den Nutzen herstellt. Die aktuelle Quelle und die bereits
  erfasste Restfolge stammen aus einer gebundenen Engine-Projektion über
  dieselben Kostenowner. Nach jeder echten Zahlung frisch binden; an neuen
  Reaktionen endet die Projektion. Native Gegenfälle sichern einen nur
  gemeinsamen Erfolg, eine entbehrliche Quelle und unzureichende Gesamtmittel.
- Eine optionale Wirkung nach einem Draw ist vor dem Spielen nur Vorbereitung.
  Bewerte den bezahlten geordneten Präfix beim bestehenden Fachowner, ohne die
  spätere Wirkung bereits in Semantik oder Ressourcenänderung zu verbuchen.
  Nach der Informationsgrenze wird die tatsächliche Wahl frisch gebunden.
  Native Regressionen beginnen vor dem Spielkopf; ein manuell gespieltes
  Ereignis belegt nur seine kontrollierte Fortsetzung. Sichere und unsichere
  Budget-/Bedarfsfälle sowie DTO und Mengen-/Versionsdrift gehören dazu.
- Andere Aufrufarten einer bestehenden Mechanik teilen auch ihre fachliche
  Bewertung. Eine Wertungs-Choice für ICE verwendet dieselben gebundenen
  Ganzfort-/Rez-Fakten und Schutzprüfungen wie eine normale Installation.
  Kosten und Instanz-IDs entscheiden erst nach dem nachgewiesenen Nutzen;
  expliziter Aufbau bleibt von aktuell finanziertem Schutz getrennt.
- Geordnete Kombinationen quotieren abhängige Pflichten nach den bereits
  ausgeführten Teileffekten. Fachbewertung, Fristpriorität und gemeinsame
  Ablehnung konsumieren dieselben Nachherfakten. Die Priorität gehört zum
  belegten Rettungsbedarf; ein teurer Provider erhält dadurch keinen Vorrang
  vor einer günstigeren aktuellen Rettungsroute.
- Capability-Keys identifizieren Fähigkeiten, keine erlaubten Mechaniken.
  Ersatzwirkungen und Beträge stammen aus genau der gebundenen Fähigkeit.
  Gegenseitig ausschließende Ergebnisse verwenden bei Runstart und Choice
  dieselbe Bewertungsbasis und werden nie addiert. Ein nicht gewählter
  Alternativertrag begründet keinen Zusatznutzen gegenüber einer Basisaktion;
  spätere Einnahmen bezahlen keine früheren Kosten.
- Eingebettete Installationsquotes sind aktuelle Choice-Optionen, keine
  zusätzlichen LegalActions. Bewerte jede Route mit ihrem Enginepreis,
  Coverage-Bedarf, Host und gebundenem MU-Opfer. Die Zielkarte darf nicht die
  ganze Resolve-Action als eigene `legalActionId` beanspruchen. Der fachliche
  Bedarf muss im abschließenden Fit wirksam bleiben; ein korrektes Bedarfsfeld
  neben einem unverändert pauschalen Installationswert genügt nicht.
- Bedingte Runerträge verwenden die kanonische Auslöseprüfung und passende
  aktuelle beziehungsweise projizierte Passagefakten. Abhängige Setup-,
  Economy- und Purgekomponenten teilen dieselbe Zulässigkeit. Prüfe den
  unerfüllten Gegenfall bis zum tatsächlichen Engineergebnis.
- Gebündelte Ziehfolgen mit vorgelagerten Choices benötigen bereits vor
  Aktivierung belastbare gemeinsame Verbrauchs- und Pflichtziehgrenzen.
  Unvollständige Zweige bleiben ausdrücklich unbekannt. Tests behalten
  konkurrierende legale Aktionen und führen native Zug-/Seitenwechsel aus;
  direkte Phasenumschaltungen dürfen fehlende Fortsetzungen nicht verdecken.

- Test mit realistischem `PlayerView` und echten beziehungsweise exakt
  nachgebildeten `LegalActions`.
- Nachweis des zuständigen Plans, Steps und der Route.
- Bei Choices: unveränderte `actionId`, Planinstanz und Executor sowie exakte
  StateVersion-/Optionsbindung.
- Neue Engine-Fakten auch in betroffenen gespeicherten Testinputs nachführen.
  Aktuelle Testmodelle deklarieren ihre Annahmen und Zustandsrecords; fehlende
  Quotes rechtfertigen weder produktive Altformatleser noch lokale Regelkopien.
- Keine zweite Entscheidungsautorität, keine illegalen Actions und kein
  Hidden-Info-Leak.
- Während Diagnose und iterativer Umsetzung läuft zunächst nur der kleinste
  fokussierte Test, der den realen Fehlpfad und die unveränderte Ownership
  belegt.
- AI-Typecheck sowie aktive Struktur-/Hint-Gates laufen, wenn die Änderung
  Typoberflächen, Paketgrenzen, gemeinsame Verträge, Hints oder die geprüfte
  Struktur berührt, ansonsten gesammelt am nächsten bewussten
  Integrationscheckpoint.
- Die vollständigen AI-Shards laufen bei breiter Wirkung, am vereinbarten
  Phasen-/Release-/`Endfinale`-Checkpoint oder auf ausdrücklichen Nutzerwunsch,
  nicht automatisch nach jedem lokalen KI-Fix.
