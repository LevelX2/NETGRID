---
name: netgrid-set-implementation
description: "Prüft die Umsetzung freigegebener NETGRID-Entwürfe und führt gebundene Produktionsaufträge innerhalb der bestehenden Paketgrenzen aus."
---

# Implementierung

Verwende den [Studiovertrag](../../../docs/set-design/studio-contract.md)
und die vom Controller gebundenen Eingaben. Die Aufgabe unterscheidet
Fachreview und tatsächliche Produktion ausdrücklich über `basicDesign.stage`.

Bei `basicDesign.stage = production` ist die tatsächliche Umsetzung im
gebundenen Checkout beauftragt. Verwende das Produktionsprotokoll und die
bereitgestellten Werkzeuge. Vorarbeit erhalten und die gesamte freigegebene
Karte samt betroffenen Engine-, KI- und Chronikpfaden fertigstellen. Normale
Restarbeit und zunächst fehlende oder rote Tests im eigenen Pfad sind zu
erledigen; sie rechtfertigen keinen Abbruch als äußere Blockade. Der Controller
prüft und integriert die Dateien. Eine neue menschliche Freigabe ist dafür
nicht erforderlich.

In Fachreviews liefert die Rolle einen konkreten Umsetzungs- und Prüfplan.
Ein Implementierungshinweis im Reviewfeld allein erteilt keine Schreibrechte
und bewirkt keine Kartenfreischaltung.

Ordne die konkret benötigte Fähigkeit den verantwortlichen Schichten zu: CardSpec als kartenspezifische Autorenquelle, Engine als Regelautorität, Views als Sichtbarkeitsprojektion und KI als Nutzer legaler Angebote. Vermeide kartennamengebundene Sonderpfade und zweite manuelle Autorenregistries.

Für Wiederverwendung und Erweiterung gilt der [generische Primitivvertrag](../../../docs/architecture/central-card-specification-and-registry-target-state-2026-08-09.md#generische-engine-primitive-bleiben-eigenständig). Benenne im vorhandenen Umsetzungs-/Prüfplan den gemeinsamen Vertrag, den fachlichen Owner und die betroffenen Aufrufpfade. Neue Parameter müssen auch bei anderen erlaubten Aufrufarten wirksam bleiben; prüfe einen passenden Parameter- und Gegenfall am gemeinsamen Owner. Ein neuer Auslöser rechtfertigt keine zweite Umsetzung einer bereits vorhandenen Wirkung oder Ergebnisprojektion. Die Ausnahme für reine Quellenbindung gilt nur bei unveränderter Mechanik und weiterhin passenden Nachweisen.

Bei gemeinsamen Quote-Typen auch verschachtelte DTO-Leser und aktuelle
Quellenbindungen nachführen. Verwende für dieselbe Quellenform einen
gemeinsamen positiven Validator mit typvollständiger Feldliste. Belege die
betroffene Mechanikkombination nativ bis zur Ownerausführung; ein grüner
Einzeltest des direkten Zahlwegs genügt für einen verschachtelten Consumer nicht.

Benenne Timing, Kostenquote, Ziele, Choices, Quellenbindung und Zustandsübergänge, die implementiert oder verifiziert werden müssen. Plane LegalAction-Revalidierung, Replay, StateHash, deterministischen Zufall und Hidden-Info-Gegenfälle im tatsächlich betroffenen Pfad.

Bei zielabhängigen Begegnungswerten vor dem Run, am aktuellen Ziel und nach
beiden Richtungen eines Zielwechsels prüfen; dauernde Beiträge getrennt von
Begegnungsboni erhalten. Gemischte Geld-/Ziehfolgen benötigen Gegenfälle mit
Gewinn vor und nach dem Draw sowie einen weiteren erlaubten Aufrufer.
Unterbrochene Effektfolgen erst nach der echten Choice genau einmal fortsetzen,
ohne erneute Preise. Quotes verwenden die Ausführungsowner und benennen ihre
Grenze; unbekannte Antworten ergeben keine sicheren Zahlen oder Planköpfe.

Funktionale Vorbereitung beginnt mit einer Karte in der Hand und verbindet
aktuelle Installation, bedingten Rez, Pflichtwahl und finanzierten Empfänger.
Eine manuell vorbereitete Fixture beweist nur den späteren Anschluss.
Optionale Derez-, Trash- oder Abschaltkosten benötigen einen Vergleich aller
betroffenen Forts und Empfänger vor technischen Gleichständen. Prüfe gleiche
Preise bei unterschiedlichem Schutzverlust und vertauschten Instanz-IDs.
Regionen und andere automatisch gerezzte Karten werden nach dem tatsächlichen
nativen Installationszustand geprüft. Öffnungsmarker dürfen nach abgeschlossener
Zahlung keinen tatsächlichen Ergebniseintrag unterdrücken.

Prüfe Zahlenparameter auch jenseits der ersten Kartenbelegung: Zielmengen
reichen durch Hintcompiler, Profil und Owner bis zur vollständigen gebundenen
Choice. Funktionsrollen entstehen aus strukturierten Ergebnissen, nicht aus
Creditwörtern in Kosten. Variable Wertungserträge teilen den Engine-Ertragsowner
mit der Vorbereitung und finanzieren keine früheren Preise. Bei Runkosten
Zahlungsteilung und Nachherzustand aller Mittel übernehmen; verbrauchte
Run-Credits dürfen keinen zweiten Restpfad bezahlen. Der native Nachweis
einer später reagierenden Quelle beginnt vor deren Installation mit echtem
Verbraucher, Kosten, MU und sinnvollen konkurrierenden Routen.
Vollständige Aktivierungsprofile verbinden dafür Kosten und Wirkungen;
partielle passive Hints beweisen nicht das Fehlen weiterer Funktionen.

Für produktive KI-Verhaltensänderungen gilt der Preflight in packages/ai/AGENTS.md vor dem ersten Verhaltenspatch. Ein plausibles Kartenmodell belegt weder die zuständige KI-Planung noch deren Spielstärke.

Eine formal an einen Fachplan gebundene Auswahl belegt noch nicht dessen Bewertung. Gemeinsame Choice-Helfer liefern Fakten und Bindungen; Ressourcen- und Strategieentscheidungen entstehen im Bewertungsweg des zuständigen Owners. Für eine abwägbare Zahlung prüfe auch einen fachlich begründeten Verzicht trotz Guthaben. Der Resolver übernimmt anschließend nur die bereits gebundene Entscheidung.

Bei Verhinderung gehören Pass, nach Zahlung verfügbare Mittel, Quellenverlust
und der aktuelle verbleibende Runpfad in denselben Vergleich. Ein Schutzmaximum
mit billigstem Preis als Gleichstand genügt nicht. Anschließendes Ziehen
übernimmt bekannte Ersatz- und Steuerfolgen samt Handkapazität; Ziehzahl allein
ist kein Ertrag. Der aktuelle Zugpreis und der Payloadtransfer lesen dieselbe
gebundene Option und treffen keine zweite Wahl.

Alternative Aufrufarten übernehmen dieselben Bewertungsfakten wie der direkte
Pfad. Prüfe bei Wertungsinstallationen etwa Schutz, vollständige Installations-/
Rezmittel und vertauschte Instanz-IDs. Bei geordneten Kombinationen erreicht
die Nachherquote auch gemeinsame Ablehnung und Fristpriorität. Ein günstigerer
belegter Rettungsanbieter darf die Priorität des Bedarfs nicht verlieren.

Installationsoptionen aus einer Choice behalten ihren echten Enginepreis,
Host, MU-Vertrag und fachlichen Coverage-/Fortbedarf bis in den abschließenden
Fit. Sie werden weder als zusätzliche LegalActions ausgegeben noch der
Zielkarte als gesamte Resolve-Action zugeschrieben. Ein erkannter Bedarf,
der den abschließenden Vergleich nicht verändert, ist kein fertiger Anschluss.
Bedingte Runerträge prüfen dieselbe kanonische Auslösebedingung wie die Engine;
abhängiger Setup- und Purgenutzen darf die Bedingung nicht umgehen.

Gebündelte Ziehfolgen prüfen vor dem irreversiblen Kopf die gemeinsamen
Verbrauchs- und Pflichtziehgrenzen aller unterstützten Zweige, einschließlich
des Bruttoziehbedarfs vor einer Rückführung bei der nächsten Pflichtziehung. Die native
Regression behält Konkurrenzaktionen und folgt echten Zug-/Seitenwechseln.
Eine Fixture verwendet stabile Karten-IDs und darf fehlende Fortsetzungen
nicht durch manuelles Setzen von Phase oder aktiver Seite verdecken.
Dies gilt ebenso für einfache gedruckte Ziehoperationen. Prüfe deren normalen
Aufruf über denselben Engine-Zieh-/Zonenproduzenten und die gemeinsame
Zulassung; ein erfolgreicher Spezial- oder Bündelaufrufer ersetzt diesen
Nachweis nicht. Ziehzahl, Bruttoreserve und Nettoverbrauch bleiben unabhängig.

Diese Prüfung gehört in die Erstumsetzung. Benenne im bestehenden Prüfplan
für jede neue KI-Entscheidung den fachlichen Unterschied zwischen sinnvollen
Alternativen und belege ihn nativ vom aktuellen Plankopf bis zum Ergebnis.
Mindestens ein passender Gegenfall lässt die schwächere Alternative legal und
grundsätzlich bezahlbar, verändert aber die richtige Wahl durch abhängige
Empfänger, Zugriffsschaden, Prävention oder gemeinsame Folgekosten. Prüfe,
ob der Test eine naheliegende unvollständige Umsetzung tatsächlich ablehnt;
ein Test, der nur Hint, Actiontyp oder Bindung prüft, reicht dafür nicht.
Parametervarianten belegen den gemeinsamen Owner über die erste Belegung
hinaus. Neue KI-Verhaltensregressionen liegen im regulären AI-Pakettestpfad
und werden von Pakettests und Shards entdeckt; ein ausschließlich manueller
Root-Testlauf genügt nicht als regelmäßiger Schutz. Dies erweitert die
vorhandenen fokussierten Tests, keine zusätzliche Freigaberunde. Unbekannte
Antworten und neue Informationen bleiben benannte
Projektionsgrenzen und erhalten keinen erfundenen Ertrag.

Beschreibe den kleinsten Ursachen-Fix und eine belastbare Prüfung. Fehlende Daten oder Zuständigkeiten bleiben sichtbar; plane keine Ersatzwerte, stillen Überspringungen oder catch-and-continue-Pfade. Die private Version-0-Umgebung benötigt ohne aktuellen Nutzen keine Legacy-Adapter oder Datenmigrationen.

Bei Runbeginn-Schüben und anderen Quellenabschaltungen gehört die verlorene
Quellensperre in denselben vollständigen Vorher-/Nachhervergleich wie die
Empfängerstärke. Variiere das sichtbare Rig bei gleicher Empfängerzahl;
zusätzlich muss ein nachweislich nützlicher Schub tatsächlich ausgeführt werden.
Eine überlastete Quelle erhält keine gedruckten Subroutinen zurück, wenn ihre
aktuelle Engine-Quote ein leeres Paket belegt. Unknown bleibt ein eigener Befund.

Bedingtes Lifecycle-Einkommen benötigt einen bedingten Compiler-/Semantik-
und Aufbauanschluss. Betrag, Quellenfort und aktuelle historische Zulässigkeit
bleiben getrennt von einer begrenzten künftigen Amortisation. Prüfe HQ,
Installation, Rez und wirkliche Zahlung sowie den Verzicht bei fehlendem
Schutz oder Geld. Ein bestandener Zugbeginn-Reihenfolgetest genügt dafür nicht.

Bei gemischten Karten jeden aktuellen Fähigkeitenaufruf getrennt vom
Kartenkontext prüfen. Zugriffsschaden rechtfertigt keinen Punish-Ausschluss
einer unabhängigen Ziehaktivierung. Kosten-, Ersatz-, Verbrauchs- und
Pflichtziehquotes gelten für den weiteren Aufrufer ebenso wie für die
bereits unterstützte Operation; Quellen-Selbsttrash erhält seinen echten
Erhaltungsverlust und verbraucht keine HQ-Karte. Bestehende Quellenbindungen
anderer Pläne bleiben wirksam.

Bedingte Ziehbelohnungen behalten den Auslöser bis in Funktionsprofil und
Installationsfit. Prüfe vor dem Setup einen finanzierten normalen Verbraucher,
Erstverbrauch, Aktionen, Folgesteuern und Handkapazität über die tatsächlichen
Engine-Übergänge. Ein aktueller Choice-Test ersetzt den Handkartenstart nicht.
Der native Nachweis enthält den sinnvoll ausgeführten Aufbau und den
bezahlbaren Verzicht bei fehlendem Auslöser. Zusätzliche Kopien dürfen nur mit
belegtem marginalem Nutzen aufgewertet werden; eine Quote für eine einzelne
freiwillige Belohnung beweist keine kumulative Zukunftslinie.

Eine durch Zugriff bereits veröffentlichte Quelle muss auch beim echten
Verhinderungsfenster und nach dessen Wahl in der Chronik gebunden bleiben.
Physischer Rez-/Aufdeckzustand ersetzt keinen Ereignisbeleg. Prüfe Quelle,
Zahlung und tatsächliche Folge im einfachen Modus in DE/EN/FR aus beiden
Sichten. Assertions für Creditsymbole verwenden den vorhandenen zugänglichen
Präsentationsadapter und verlieren dabei keine Mengenprüfung.
