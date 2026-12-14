# Zentrale Kartenspezifikation und Card Registry

Status: aktueller Architekturvertrag

Die `CardSpec` ist die Autorenquelle pro Regelkarte. Ihr Abschnitt `engine`
enthält die deklarative Mechanik. Die Rules Engine validiert und vollzieht
Aktionen. Generische Engine-Primitive, Tests, Szenarien, Set-Metadaten und
Bilddateien gehören zu ihren jeweiligen Verträgen.

SetSpecs führen die sichtbaren Set-Namen für Deutsch, Englisch und Französisch
in `displayNames` sowie die Auswahlrolle `cardPoolRole`. Der vorhandene
Importindex-Generator projiziert die verfügbaren Set-Metadaten zusätzlich nach
`packages/shared/src/generated/card-set-metadata.ts`. Diese reine Datenquelle
versorgt Set-Auswahl, Kartenpool-Parser und lokalisierte Zusammenfassungen,
ohne CardSpecs oder mechanische Registry-Daten in den Browser zu laden. Der
praktische Vertrag steht in
[Neue Sets einführen](../runbooks/set-introduction-and-expansion.md).

Die Registry erstellt pro JavaScript-Isolat unveränderliche Sichten für Engine, KI,
Katalog und Editor. Karten-Lookups verwenden die kurze numerische
`cardDefinitionId`. Spielzustände halten nur Instanz- und
Definitionsreferenzen. Statische Kartendaten werden zwischen Partien geteilt.
Die Spiel- und Planungsruntime liest die Registry im Speicher.

Beim Aufbau prüft die Registry jeden CardSpec-Vertrag und die globalen
Identitäten vor dem Einfrieren. Die Planungsprojektion verwendet anschließend
die bereits berechneten Kartenfingerprints.

## Architekturprinzipien

1. **Rules Engine als einzige Regelautorität.** CardSpecs beschreiben Regeln;
   die Engine validiert und führt sie aus.
2. **LegalAction-Disziplin.** Die KI plant semantisch, reicht aber nur aktuell
   materialisierte und erneut validierte LegalActions ein.
3. **Determinismus.** Registry-Reihenfolge, Fähigkeitsschlüssel und
   Projektionen sind unabhängig von Dateisystem- oder Importreihenfolgen.
4. **Side Safety.** Öffentliche Projektionen enthalten weder interne
   KI-Metadaten noch verdeckte Instanzdaten.
5. **Keine stille Ersatzquelle.** Fehlt eine CardSpec, Fähigkeit oder Bindung,
   scheitert der betroffene Pfad strukturiert und fail-closed.
6. **Keine per-card Sonderprogrammierung.** Neue Mechanik entsteht als
   generischer deklarativer Vertrag plus generische Engine-Ausführung; die
   Karte komponiert diese Fähigkeit nur.
7. **Strikte Serialisierbarkeit.** Finale CardSpecs enthalten ausschließlich
   schemaerlaubte Plain Objects, Arrays, Strings, Zahlen, Booleans und `null`;
   Funktionen, Runtimeobjekte, Zyklen und uneindeutiges `undefined` sind
   unzulässig.
8. **Konservative Longtails.** Nicht sicher statisch auswertbare Mechanik wird
   als `requires_engine_quote` oder `unknown` ausgewiesen. Vollständige
   Longtail-Normalisierung ist keine Vorbedingung der Zentralisierung.

## Registry und Projektionen

```mermaid
flowchart LR
    A["CardSpec-Module\nkanonische Autorenquelle"] --> B["Build-validierte\nunveränderliche CardRegistry"]
    S["SetSpec-Module"] --> B
    B --> P["PublicCardView\nKatalog / Decks / Browser"]
    B --> E["EngineCardView\nRules Engine"]
    B --> I["PlanningCardView\nPlanung / Bewertung"]
    B --> D["EditorCardView\nEditor-API"]
    B -. "optional, rebuildable" .-> Q["SQLite Read Model\nSuche / Entwürfe / Analyse"]
    E --> L["aktuelle LegalActions"]
    I --> R["semantische Zugplanung"]
    R --> L
    L --> X["applyAction + Revalidierung"]
```

### Kanonische CardSpec

Die verbindliche TypeScript-Oberfläche steht in [contracts.ts](../../packages/cards/src/contracts.ts). Ihre fachliche Gliederung lautet.

```ts
type CardSpec = {
  identity: CardIdentitySpec;
  text: CanonicalCardTextSpec;
  rules: CardRulesSpec;
  engine: CardMechanicalSpec;
  planningAnnotations?: CardPlanningAnnotations;
  printings: readonly PrintingSpec[];
  publication: CardPublicationSpec;
};
```

`engine` enthält die mechanische Wahrheit einschließlich Timing, Kosten,
Conditions, Limits, Targets, Effekten, Installationsbindungen,
Lifecycle-Folgen und sonstigen deklarativen Mechaniken.

Neue zweisprachige CardSpecs können unter `text.localizations.de` ihre
vollständige deutsche Fassung führen. Die englische Fassung wird aus
`identity.title` und den kanonischen Textfeldern abgeleitet; sie wird nicht
ein zweites Mal authored. Die geschlossene Validierung verlangt gleiche
optionale Textfelder und Capability-Schlüssel in beiden Sprachen. Die normale
PublicCardView projiziert beide Fassungen. Dieses optionale Textmodell ändert
weder Mechanik noch die Sichtbarkeit verdeckter Karten. Bestehende einsprachige
Karten benötigen keine Übersetzung. Experimentelle Quellen außerhalb der
generierten Discovery erweitern den normalen Kartenpool nicht.

`rules` enthält ausschließlich nicht ausführbare Regelstruktur und
Regelquellenbezug. Es enthält keine Engine-Eingaben oder mechanischen Felder
und darf `engine` weder spiegeln noch überschreiben. Sobald ein Wert
Legalität, Kosten, Timing, Condition, Limit, Target, Effekt oder
Zustandsänderung beeinflusst, liegt er allein in `engine`; öffentliche Regel-
und Katalogsichten leiten ihn von dort ab. Damit entsteht auch zwischen
`rules` und `engine` keine zweite mechanische Wahrheit.

`planningAnnotations` enthält ausschließlich nicht mechanisch ableitbare
Interpretation wie Taktiksignal, Strategy Support, strategische Rolle,
Target-Präferenz, Value-/Risk-Interpretation oder die bewusste Zuordnung zu
einem bestehenden Planowner. Kosten, Timing, Mengen, Limits, mechanische
Conditions und Targets, Zustandsänderungen sowie aktuelle Legalität dürfen
dort weder dupliziert noch überschrieben werden. Ein Strukturguard erzwingt
diese Grenze.

`publication` darf redaktionelle Zustände wie `active`, `experimental` oder
`disabled` führen. Tatsächlicher Engine-/KI-Support und Testcoverage werden
aus Registry, Verträgen und Tests abgeleitet und nicht als zweite manuelle
Statuswahrheit gespeichert.

Die Teiltypen verhindern einen unstrukturierten „God Object“-Typ und werden
einzeln validiert.

### Serialisierbarkeitsvertrag

Eine finale CardSpec besteht ausschließlich aus Plain Objects, Arrays,
Strings, endlichen Zahlen, Booleans und `null`, soweit das Schema `null`
ausdrücklich vorsieht. Funktionen, Closures, Klasseninstanzen, `Map`, `Set`,
`Date`, RegExp, Symbole, zyklische Referenzen, umgebungsabhängige Werte und
uneindeutige `undefined`-Eigenschaften sind ausgeschlossen. Pure Helper sind
nur zulässig, wenn ihr Ergebnis den Vertrag erfüllt. JSON-Roundtrip,
kanonische Serialisierung und Deep-Freeze werden durch Tests belegt.

### Regelidentität, Druck und Set

Die Architektur unterscheidet drei Dinge:

- `CardSpec`: eine Regelidentität mit stabiler `cardDefinitionId`;
- `PrintingSpec`: ein konkreter Druck mit `printingId`, `setId`,
  Sammlungsnummer, Seltenheit, Bildvarianten und optionalen
  druckspezifischen Textabweichungen;
- `SetSpec`: Metadaten des Sets selbst, etwa Name, Code, Reihenfolge und
  Freigabestatus.

Die Set-Zugehörigkeit einer Karte liegt damit in ihren `printings`. Das Set
bleibt eine eigene Entität, weil sein Name, seine Veröffentlichung oder seine
Sortierreihenfolge nicht pro Karte dupliziert werden sollen. Dieselbe
Regelkarte kann mehrere Printings in unterschiedlichen Sets besitzen, ohne
ihre Engine- oder Planungsbeschreibung zu kopieren.

`text.rulesText` ist der für die Regelidentität maßgebliche aktuelle
Text. Soll ein historischer oder alternativer Druck sichtbar abweichenden
Face-Text tragen, kann ausschließlich dessen Printing einen
`faceTextOverride` führen. Dieser Override verändert nicht automatisch die
ausführbare Regel; eine echte Regeländerung benötigt eine neue
`cardRulesFingerprint`-Version oder, wenn sie nicht mehr dieselbe Regelidentität
darstellt, eine neue `cardDefinitionId`.

### Bilder

Bilddateien bleiben Assets außerhalb der CardSpec. Der Standardpfad wird aus
der stabilen `printingId` abgeleitet, nicht aus dem veränderlichen Kartentitel.
Damit sind Sonderzeichen, Umbenennungen und gleiche Titel unkritisch.

Ein Printing kann optional benannte Varianten deklarieren, zum Beispiel
`default`, `alternate-art` oder `promo`. Solange NETGRID nur eine Variante
braucht, genügt die abgeleitete Standardkonvention; es entsteht kein
Pflichtfeld pro Karte.

### Generische Engine-Primitive bleiben eigenständig

„Eine Datei pro Karte“ bedeutet nicht, dass dieselbe Mechanik in jeder Karte
neu programmiert wird. Die heutigen generischen Helfer und deklarativen
Capability-Verträge bleiben die Grundlage. Broker würde beispielsweise in
seiner CardSpec generische Hosted-Credit-Fähigkeiten mit Betrag, Timing, Limit
und stabilem `capabilityKey` komponieren.

Die konkrete Zustandsänderung bleibt im generischen Engine-Primitive. Ist
eine neue Karte mit den vorhandenen Primitiven nicht ausdrückbar, wird zuerst
der generische Vertrag und seine Engine-Ausführung erweitert. Ein versteckter
per-card Switch oder ein KI-Sonderfall ist kein zulässiger Ersatz.

Neue mechanische Parameter müssen in allen vom Vertrag erlaubten Angebots-,
Ausführungs- und Fortsetzungspfaden wirksam sein. Ein Aufrufpfad darf deklarierte
Bedingungen nicht still verwerfen. Ein nicht unterstützter Pfad wird ausdrücklich
zurückgewiesen oder durch den Vertrag ausgeschlossen. Für eine neue Bedingung
sind ein wirksamer Gegenfall und die betroffenen unterschiedlichen Aufrufarten
am gemeinsamen Effekt nachzuweisen. Ein bestandener Einzelkartentest allein
belegt diese Wiederverwendbarkeit nicht.

Der gemeinsame Modifier `icebreaker_strength` trennt Empfänger und Bedingung:
`own_active_installed_icebreakers` oder `source_active_installed_icebreaker`
können sowohl `encountered_ice_counter_at_least` als auch
`installed_card_this_turn` verwenden. Letztere Bedingung bindet einen
Runner-Kartentyp (`program`, `hardware` oder `resource`) und die aktuelle
Seitenzugkennung. Betrag und Empfängermenge bleiben unabhängig. Die Quelle
und alle Empfänger müssen aktiv installiert sein, einschließlich Hosting.

Umsetzungs- und Prüfvertrag dieser Erweiterung:

| Pfad                             | Gemeinsamer Owner und Nachweis                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Erfolgreiche Installation        | `executeCardImplementationLifecycleEffects(on_install)` erfasst nach Platzierung und vollständiger Zahlung, vor eigenen Installationseffekten, über `mechanics/runner-installation-history.ts` die tatsächlich installierten Typen. Direkte Installation und kartenvermittelte bezahlte Choice-Fortsetzung teilen diesen Einstieg. Fortsetzungen der Installationseffekte erfassen nicht erneut.                                                                                                             |
| Zugbedingung                     | `GameState.runnerInstalledCardTypesThisTurn` trägt nur Typmenge und `turnSerial`, keine verdeckten Identitäten. Installation vor der Bonusquelle zählt; Entfernung, erneute Installation und mehrere Installationen ändern das einmal erfüllte Prädikat nicht. Jeder Seitenzugwechsel macht den alten Beleg unwirksam. Fehlversuche und reine Zonenbewegungen erzeugen keinen Beleg.                                                                                                                         |
| Stärke, Legalität und Ausführung | `icebreaker-strength-modifiers.ts` liefert denselben Beitrag an PlayerView, Angebotsprüfung, native Pump-/Bruchausführung und öffentliche Ergebnisse. Die bestehende Zahlung und Zielrevalidierung bleiben zuständig. `conditionalEncounterStrength` und zielgebundene ICE-Quotes enthalten ausschließlich Begegnungsbeiträge; Zugboni bleiben beim Passieren erhalten.                                                                                                                                      |
| Bedingte Installationsquote      | `runner-initial-pool-install-quote.ts` verwendet den vorhandenen nativen bezahlten Übergang auch bei installationsabhängiger Stärke. Er bindet Action, Quelle, Optionen, Kosten und Version und leitet das ganze Nachherbrett ab. Offene Antworten oder neue Informationen liefern nur `complete: false`; eine reine sichtbare Rig-Umschreibung darf diesen Nachweis nicht ersetzen. Der vorhandene DTO-Validator und Coverage-Pfad übernehmen dieselben Fakten, einschließlich Hosting und aller Empfänger. |
| KI                               | `runner.rig_and_coverage` beziehungsweise `runner.develop_board_and_hand` installieren reguläre Decoder; `runner.convert_run_window` verwendet die aktuelle Engine-Stärke und vorhandene Pump-/Bruchrouten. Es entsteht keine KI-Stärkeformel und keine garantierte künftige Hardwareinstallation.                                                                                                                                                                                                           |
| Nachweise                        | `tests/maintenance-window/spindle/` kreuzt Kartentyp, Empfängerscope und zwei Beträge, direkte Installation und bezahlte Choice, Gegenbedingungen, Kopien, Hosting, Zuggrenze, Replay und ungültige Bindungen. `packages/ai/src/runtime/spindle.native.test.ts` prüft tatsächliche Installations- und Run-Köpfe. `apps/web/app/spindle-presentation.test.tsx` prüft native/nummerierte Angebote sowie die gerenderte Chronik in DE/EN/FR aus beiden Sichten.                                                 |

[Installierte Hardware als zusätzliche Spielkosten](card-rules/installed-hardware-play-cost.md)
bindet dieselben Kostenparameter über Angebot, Zahlung, Fortsetzung und
Ganzbrett-Quote. Der dortige Prüfvertrag benennt die gemeinsamen Owner
und unabhängigen Parameterkombinationen.

Bedingte Erträge behalten ihren strukturierten Auslöser bis in Rollenbildung,
funktionale Überlappung und abschließenden Installationsfit. Vor einer Ausgabe
muss der zuständige Plan einen aktuellen oder begrenzt vorbereiteten,
vollständig finanzierten Auslöser belegen. Erstverbrauch, tatsächliche
Quellenkosten, Folgesteuern und Handkapazität gehören in diesen Nachweis.
Installation und Folgeschritt verwenden die bestehenden Übergangsowner;
private Zählquotes nennen Annahme und Beobachtungsgrenze und enthalten keine
künftigen Action-IDs. Ein bereits aufgestellter Resolver beweist diesen Aufbau nicht.

Bei gemischten Karten sind aktueller Fähigkeitenaufruf und Kartenkontext
verschiedene Fakten. Ein Zugriffseffekt verleiht einer anderen Aktivierung
keinen Damage-, Tag- oder Ambush-Auftrag. Neue Aufrufarten derselben Wirkung
übernehmen deren vorhandene Kosten-, Ersatz-, Verbrauchs- und Folgequotes;
Quellen-Selbsttrash macht eine installierte Karte nicht zum HQ-Verbrauch.
Der ursprüngliche Fachowner bewertet Quellenverlust und bestehende Bindungen.
Die Erstumsetzung prüft beide Funktionen getrennt, einen weiteren erlaubten
Aufrufer und einen grundsätzlich legalen Gegenfall über den echten Planweg.

Runbeginn-Schübe mit Quellenabschaltung projizieren den tatsächlichen
Engine-Übergang und verwenden denselben Ganzbrett-Produzenten wie andere
Zustandskosten. Die Bewertung umfasst die verlorene Quellensperre und den
bekannten Restpfad mit demselben sichtbaren Rig. Ein Empfängerzähler belegt
keinen Schutzgewinn. Unveränderte fremde Forts erhalten keinen erfundenen
Verlust; unbekannte veränderte Pfade erhalten keine sichere Zahl.

Bedingtes Lifecycle-Einkommen bewahrt im gemeinsamen Profil und im generierten
Semantikeffekt seine Bedingung neben dem Betrag. Engine-Eligibility für den
letzten abgeschlossenen Runnerzug ist eine aktuelle gebundene Tatsache,
keine Vorhersage des nächsten Runnerzugs. Der Economy-Owner verbindet den
regulären Installations-/Rez-Kopf mit seiner begrenzten Amortisation;
aktuelle Startzahlung, künftige Auszahlungen und heutige Finanzierung bleiben
getrennt. Ein ausschließlich mit aktiver Quelle geprüfter Resolver belegt
keinen funktionalen Aufbau.

Änderungen gemeinsamer Quote- und Quellentypen werden entlang aller Consumer
verfolgt, auch wenn sie in Folgequotes verschachtelt sind: Engine-Produzent,
positive DTO-Validierung, aktuelle relationale Bindung, Fachowner, Step und
native Ausführung. Dieselbe Quellenform verwendet einen gemeinsamen positiven
Validator; dessen geschlossene Feldliste wird gegen `keyof` des Shared-Typs
auf Vollständigkeit geprüft. Neue Pflichtfelder werden validiert und erhalten,
nicht entfernt oder durch Standardwerte ersetzt. Die relationale Bindung
prüft Quellenidentität, aktuelle Zone und CardSpec-Parameter; Verfügbarkeit,
Leerungsfolge und automatische Zahlung werden nicht voneinander abgeleitet.
Ein nativer Kombinationsfall der betroffenen Mechaniken samt ungültiger
Quellenbindung liegt im regulären AI-Pakettestpfad. Direkte Quellentests oder
ein bestandener Typecheck allein belegen den verschachtelten Weg nicht.

Numerische Zielgrenzen reichen unverändert durch Compiler, Funktionsprofil,
Planbewertung und Choice-Bindung. Eine bisherige Einzelzielkarte begrenzt
keinen Mengenvertrag auf eins. Der Fachplan bindet die vollständige bewertete
Menge; der Resolver übernimmt ausschließlich deren echte aktuelle Options-IDs.
Regressionen prüfen Mehrfachziele, zulässige leere Mengen und unzureichende
Zielzahlen sowie Quellen-, Versions- und Seitenbindung.

Funktionsrollen folgen strukturierten Ergebnissen. Ein Preis mit dem Wort
„Credits“ erzeugt kein Einkommen; ein unabhängiger tatsächlicher Ertrag oder
Rabatt bleibt erhalten. Vollständige Aktivierungsprofile verbinden Kosten und
Wirkungen; eine partielle passive Hintprojektion ist kein vollständiger
Fähigkeitenkatalog. Dynamische Ertragsfunktionen behaupten keinen aktuellen
Geldbetrag. Punktabhängige Wertungserträge verwenden dieselbe
Engine-Ableitung in Ausführung und Vorbereitung, einschließlich aktueller
Punkte und Creditgewinn-Regeln. Spätere Erträge finanzieren keine früheren
Kosten. Runkosten verwenden den gemeinsamen Zahlungsowner und frische
Nachherfakten sämtlicher betroffener Mittel; verbrauchte zweckgebundene
Credits dürfen nicht erneut den Restpfad finanzieren.

Capability-Keys sind Identitäten, keine Mechanik-Whitelist. Jede Projektion
liest die mechanischen Parameter der tatsächlich gebundenen Fähigkeit.
Gegenseitig ausschließende Ergebnisse bleiben getrennte Alternativen; sie
verwenden vor der Aktion und in der späteren Choice dieselbe Bewertungsbasis.
Ein unbenutzter Alternativertrag begründet keinen Vorteil gegenüber einer
günstigeren Basisaktion und keine vorzeitige Finanzierung. Native Regressionen
vergleichen deshalb auch den tatsächlichen Basisweg und beide Ergebnisse.

Bei freiwilligem Ziehen umfassen Engine-Fakten den Verbrauch vor einer
Rückführung und den Nettoverbrauch danach sowie die vollständige nächste
Pflichtziehung. Ziehersatz verwendet dieselbe Quellen-/Mengenableitung wie
die Ausführung. Aktivierung und zulässige Vorbereitung konsumieren diese
Fakten gemeinsam; der Nachweis endet erst nach dem tatsächlichen Draw und
der betroffenen Frist. Private Deckinhalte gehören nicht in diese Quotes.

Variable Belohnungsziehungen verwenden denselben Producer für jede erlaubte
Menge einschließlich Null. Ein vorab gebundener Score projiziert den normalen
Wertungsübergang bis vor die Choice und erhält die tatsächliche Handkapazität;
die laufende Option prüft dieselben Fakten erneut. Nacheinander angebotene
Unterstützungen benötigen bei kombiniertem Nutzen eine Quote der bereits
erfassten Restfolge mit und ohne aktuelle Quelle. Die Quote teilt die echten
Kosten- und Wirkungsowner, endet an neuen Antworten und behauptet dort keine
Gesamtmenge. Einzelkartenwerte ersetzen weder diese Folge noch ihren nativen
Gegenfall. Private Gegenrechnungen bleiben zentral aus nummerierten Angeboten
und deren Typoberflächen ausgeschlossen.

Gemischte Ressourcen-/Ziehfolgen teilen die tatsächlichen Zahlungs- und
Creditgewinnowner mit ihrer geordneten Engine-Quote. Nur vor dem jeweiligen
Draw bereits verfügbare Mittel finanzieren dessen Steuer. Nicht modellierte
Antworten bleiben ausdrücklich unbekannt. Die Quote gilt für die gebundene
Aktion im aktuellen Zustand, nicht für ein später verändertes Rig oder
Guthaben. Event und aktivierte Fähigkeit verwenden denselben Faktenproducer.
Öffnet ein Draw ein verschachteltes Fenster, hält jeder Interpreteraufrufer
an und setzt nach dessen Auflösung genau einmal mit den ursprünglichen
Parametern und ohne erneute Kosten fort.

Der Begegnungsvertrag `iceEncounter.installed_card_count_strength_and_subroutines`
bindet eine nichtleere, eindeutige Auswahl aus `program` und `hardware`, einen
positiven ganzzahligen `divisor`, Abrundung und einzelne öffentliche
Runende-Subroutinen. `ability-engine/encounter-installed-card-snapshot.ts`
zählt am tatsächlichen Eintritt die installierten Rollen im Rig einschließlich
gehosteter und inaktiver Karten. Derselbe an Quelle, Run und Version gebundene
Wert speist den bestehenden Begegnungsstärke-Owner und
`encounter-additional-subroutines.ts`. Letzterer trägt auch bezahlte
Subroutinenzugänge; deren Kosten und Auswahl bleiben beim bisherigen Aufrufer.
Gedruckte Stärke, unabhängige Modifikatoren und fremde Zusatzsubroutinen bleiben
eigenständige Beiträge. Rigänderungen ändern keinen laufenden Snapshot;
Begegnungsende räumt ihn auf, Wiederbegegnung zählt neu. Der gemeinsame
KI-Restpfadleser übernimmt `encounterStrength` und die tatsächlichen
`subroutines` der Engine auch für Pump-/Bruchfortsetzungen; gedruckte
Stärke und gedruckte Routinen ersetzen keine dynamischen Begegnungsfakten.

Umsetzungs- und Prüfvertrag für diese generische Familie:

| Pfad                                                                  | Owner und Nachweis                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Regulärer Eintritt, bezahlte Eintrittsfortsetzung und Wiederbegegnung | `game/run/encounter-entry.ts` erfasst nach Eintrittskosten genau einmal. Auto-Pass berücksichtigt die vollständige dynamische Liste und bewahrt das Timing der äußeren Aktion.                                                                                                                                                                                                                                                                                                      |
| Temporäres HQ-ICE                                                     | Derselbe Eintrittsowner; `temporary-encounter-option-facts.ts` bindet bei der Vorschau die echte Interventionsquelle und nutzt denselben Mutationsowner. Das Ergebnis wird bei Passieren oder Runende aufgeräumt.                                                                                                                                                                                                                                                                   |
| Installation, Rez und sichtbarer Runpfad                              | `installed-card-encounter-projection.ts` leitet den angenommenen Eintritt neu ab. Quotes unterscheiden `current_encounter` und `same_installed_cards_at_entry`, binden Quelle/Version und enthalten bei fehlender Sicht ausschließlich `unknown` mit Grund. Ein vollständiger Zahlenpfad ist dann nicht zertifiziert. Eine alte Quote beweist keine spätere Rigänderung.                                                                                                            |
| KI                                                                    | Der Hintcompiler beschreibt dynamisches Runende ohne eigene Stärkeformel. DTOs erhalten die gebundenen Engine-Fakten; `corp.defend_servers` und `runner.convert_run_window` bewerten sie in ihren bisherigen Plan-/Choice-Pfaden.                                                                                                                                                                                                                                                   |
| Regression                                                            | `encounter-installed-card-snapshot.test.ts` kreuzt beide Kartentypen sowie ihre Kombination mit zwei Divisoren und normalem/temporärem Eintritt; prüft Hosting, Inaktivität und Sichtgrenzen. `juniper-samurai.test.ts` prüft Null, Abrundung, Modifikatoren, Wiederbegegnung, Auto-Pass, Revalidierung und Replay. `juniper-samurai.native.test.ts` weist Installationskopf, bezahlten Rez, Runner-Brüche sowie bezahlte Interventionswahl und finanzierbaren Verzicht nativ nach. |

Zielabhängige Begegnungsbeiträge werden über die gemeinsame Engine-Ableitung
für jedes bekannte ICE quotiert. Die Begegnungsgrenze entfernt den alten
Beitrag und Pumpwerte, behält unabhängige Host-, Counter-, Zug- und Runwerte
und bindet am nächsten Ziel dessen neue Beiträge. Runner-Pfad und
Corp-Schutzbewertung konsumieren dieselben Fakten. Native Regressionen prüfen
beide Übergangsrichtungen und einen tatsächlichen Plan-Kopf.

Unabhängig deklarierte Eigenschaften bleiben auch in Quotes und ihren Lesern
unabhängig. Beispielsweise bestimmt `availability` den Quellenort eines
Creditvorrats, `onEmpty` dagegen dessen Folge bei Leerstand. Aus einer bisher
üblichen Kombination darf kein zweiter Parameter abgeleitet werden. Der
gemeinsame Owner erhält Regressionen für die vom Vertrag erlaubten
Kombinationen, einschließlich bisher ungenutzter Kombinationen.

Eine hypothetische Zustandsänderung benötigt neu abgeleitete abhängige Fakten.
Eine Quote des Ausgangszustands zertifiziert weder Stärke noch Kosten oder
Antwortmöglichkeiten nach einer Rigänderung. Die Engine verwendet denselben
Mutationsowner wie die Ausführung und quotiert den angenommenen Zustand neu;
die KI bewertet diese Fakten im bestehenden Fachplan. Die Projektion bindet
Annahme, Quelle, Option und StateVersion ausdrücklich. Nicht beweisbare
Projektionen bleiben `unknown` ohne behauptete Zahlenwerte; fehlende oder
widersprüchliche Bindungen scheitern geschlossen. Native Vorher-/Nachherfälle,
Parametervarianten und Sichtbarkeitsgrenzen prüfen diesen Vertrag. Verhinderung
und spätere Wirkungen gelten nur dann als enthalten, wenn sie ausdrücklich
Teil der Projektion sind.

Funktionale Vorbereitung beginnt bereits mit der Karte in der Hand. Derselbe
Quoteproducer verbindet echte Installationskosten, bedingten Rez, Pflichtwahl
und finanzierbare Empfänger; eine manuell installierte Fixture beweist nur den
späteren Anschluss. Unterbrochene Vorbereitungen erhalten keine behaupteten
zukünftigen Preise. Der Fachowner bewertet Zustandskosten über den verlorenen
Schutz aller betroffenen Forts und Empfänger, bevor Preise oder technische IDs
einen Gleichstand auflösen. Native Gegenfälle vertauschen IDs bei gleichen
Kosten und unterschiedlichem Schutzverlust.

Das gilt auch vor dem Spielen eines Ereignisses und in späteren Wertungs- oder
Belohnungschoices. Direkter Draw, installierte Funktion und laufende Drawoption
teilen Bruttobedarf, Rückführung und volle folgende Pflichtziehreserve; eine
freie Auswahl begründet keine pauschale Reserve von einer Karte. Eine spätere
optionale Wirkung wird vor einer Informationsgrenze nur als finanzierte
Vorbereitung bewertet und weder vorzeitig ausgeführt noch als aktuelle
Ressourcenänderung verbucht. Der bestehende Fachowner bindet nach den echten
Vorgängereffekten die frische Wahl. Native Nachweise beginnen am tatsächlich
gewählten Spielkopf; manuelle Vorgänger sind als kontrollierte Fortsetzung
kenntlich. DTO, Budgetgegenfälle und Quellen-/Options-/Versionsbindung sichern
denselben Vertrag bereits bei der Erstumsetzung.

Endliche zweckgebundene Guthaben und Rabatte benötigen einen begrenzten,
tatsächlich finanzierten und fachlich nützlichen Empfängerpräfix. Der Nachweis
berücksichtigt Quellenpreis und Klickgelegenheit, bestehende Pools,
Einmalberechtigungen, Restbudget und alle nach Zahlung veränderten Beiträge.
Eine Funktionsrolle oder pauschale Abdeckung ist kein aktueller Nutzen und
kein allgemeines Einkommen. Vorbereitung und direkte Nutzung teilen die
vorhandenen Fachbewertungen; ein günstigerer aktueller Nutzungsweg verhindert
unnötigen Quellenaufbau. Schon die Erstumsetzung prüft vor Installation den
tatsächlich gewählten Plan-/Step-/Routenkopf und seine bezahlten Folgen sowie
einen unterscheidenden Gegenfall.

Engine-Quotes dieser Präfixe verwenden die normalen Übergangs-, Preis- und
Zahlungsowner. Gebundene Zielmetadaten sind keine unaufgelöste Choice;
tatsächliche Antworten und private Informationsänderungen begrenzen die
Projektion. Bedingte Bretter behalten ihre eigene explizite Faktenversion,
getrennt von der aktuellen Action-Bindung. Wiederverwendbare Funktionsfakten
enthalten keine zukünftigen Action-/Run-IDs. Positive Validatoren, DTO-Leser,
regulär entdeckte Tests und das Entfernen privater Gegenrechnungen aus
Spielerangeboten gehören zum selben Erweiterungsvertrag.

Die Abhängigkeitsprüfung betrachtet das gesamte betroffene Brett, nicht nur
die Definition des veränderten Ziels. Relative Zähler, dynamische Subroutinen
und passive Beiträge anderer Quellen werden nach vollständiger Zahlung und
Quellenabschaltung beziehungsweise Quellenverlust neu abgeleitet. Ein
Zielprofil mit ausschließlich lokalen Effekten beweist keine Invarianz seiner
Empfänger. Die allgemeine Erkennung einer Mechanik trägt ihre vollständige
Kostenunion; die Eignung für wiederholte Investition oder Reparatur ist eine
getrennte Bewertung. Regressionen verbinden deshalb einen relativen Empfänger
mit den unterschiedlichen Quellenkosten und prüfen einen bezahlbaren Verzicht.

Kostenfolgen gehören bereits zur Projektion des aktuellen Schritts: Schaltet
eine Zahlung ihre Quelle ab, werden passive Kapazitäten und die davon
abhängige Wirkung nach der Zahlung über die Ausführungsowner neu abgeleitet.
Eine bloße Zulassung des Zusatzpreises genügt nicht. Bedingte Zahlenquotes
verwenden dieselbe Ableitung einschließlich Vorzeichen, Untergrenzen und
Schutzwirkungen wie die tatsächliche Engine; die KI addiert oder begrenzt
diese Regelwerte nicht selbst. Annahme und zeitliche Grenze der Quote bleiben
sichtbar.

Der Implementierungsnachweis verfolgt einen realen Kopf des zuständigen Plans
bis durch die Zugrestsuche zur erfolgreichen nativen Ausführung. Ein
`ai_supported`-Hint, ein entdeckter Plan oder eine serialisierbare Choice
belegen keine ausführbare Linie. Bei optionalen Ressourcenentscheidungen
bewertet der Fachplan Preis und Reserve vor der Payload-Bindung; auch die
gewählte Ablehnung bleibt ein gebundener Step. Freie Parameter erreichen
zusätzlich die native, nummerierte und mehrsprachige Präsentation sowie
die tatsächliche Chronik. Zulässige Preisvarianten und ein Verzicht trotz
Bezahlbarkeit prüfen diesen gesamten Pfad.

Ein gedruckter Preis wird als validierter numerischer Parameter geführt,
einschließlich null, wenn die Mechanik dies erlaubt. Zufällig bisher gleiche
Beträge werden nicht zu Literaltypen oder mehrfach gepflegten Konstanten.
Current-Step-Preise konsumieren die kanonisch gebundene Ownerwahl; sie
bewerten die Choice nicht erneut. Auslaufende Mittel gelten nicht als späteres
Guthaben. Ein vorhandenes Fristsignal ist erst dann ausreichend angebunden,
wenn der native Plankopf sein vollständiges Rettungsbudget auch gegen
konkurrierende Aufbau- und Geldrouten rechtzeitig erhält.

Geometrische Bedingungen unterscheiden eine echte installierte Position,
eine ausdrücklich temporäre Begegnung ohne installierte Position und fehlende
Fakten. Ein bekannter nicht anwendbarer Bonus ist etwas anderes als eine
fehlende Ableitungsgrundlage. Aktuelle Ausführung, sichtbare Quotes und
bedingte Optionsprojektionen verwenden dieselbe getaggte Geometrie.

Installierte Quellen mit späterer Reaktion benötigen auch einen ausführbaren
Vorbereitungskopf für Installation, Aktivierung und gegebenenfalls Reparatur.
Der Nachweis beginnt deshalb vor der Installation. Neue typisierte Hintparameter
müssen über das Generat und das gemeinsame Semantikprofil bis zum bewertenden
Plan gelangen; ein ungenutztes Metadatum schließt den Anschluss nicht ab.
Zugriffsgefahr und Bezahlbarkeit stammen aus den gemeinsamen Engine-Ownern,
einschließlich wiederkehrender, kostenloser und zweckgebundener Zahlungen.
Bedingte Vorbereitung und aktuelle Reaktion behalten getrennte Zeitgrenzen;
der gewählte Choice-Preis erreicht auch die aktuelle Zugprojektion.

Optionale Verhinderung vergleicht alle tatsächlich angebotenen Quellen und
Verzicht anhand vollständiger aktueller Zahlungs-, Rig- und Pfadfakten sowie
bekannter anschließender Ziehsteuern. Maximale Schutzmenge oder positive
Ziehzahl mit Preis nur als Gleichstand genügt nicht. Quellenquotes leiten
abhängige Kapazität und Unterstützung nach Zahlung neu ab. Preisableitung
und Payloadtransfer lesen die gebundene Invocation ohne erneute Auswahl.
Einfache gedruckte Ziehoperationen teilen den Engine-Zieh-/Zonenproduzenten
mit den anderen Aufrufern. Der nächste Pflicht-Bruttobedarf vor Rückführung
bleibt bis zur gemeinsamen KI-Zulassung vom Basiswert und Nettoverbrauch
getrennt; eine Spezialquote belegt den normalen Aufrufpfad noch nicht.

Vor einem neuen Ablauf sind Auslöser, Zustandsnachweis, Kostenquote, Zielprüfung,
Zustandsänderung und öffentliche Ergebnisprojektion den vorhandenen Ownern
zuzuordnen. Ein neues Timing darf einen eigenen Ablauf benötigen; bereits
vorhandene Wirkungen und Ergebnisverträge werden darin wiederverwendet oder am
gemeinsamen Owner erweitert. Neutrale Modulnamen und fehlende Karten-ID-Abfragen
sind allein kein Nachweis generischer Umsetzung.

Eine weitere Aufrufart derselben Mechanik übernimmt auch deren fachliche
Bewertung: etwa normale Installation und Installation als Wertungs-Choice.
Quellenbindung allein genügt nicht. Gemeinsame Ganzbrett-, Kosten- und
Schutzfakten gehen technischen Preis-/ID-Gleichständen voraus; aktuell
finanzierter Schutz bleibt von ausdrücklich bedingtem Aufbau getrennt.
Eine eingebettete Installationsquote bleibt an ihre echte Choice-Option
gebunden. Sie erzeugt keine neue LegalAction und macht die gesamte
Resolve-Action nicht zur Aktion der installierten Zielkarte. Aktueller Preis,
Host, MU-Opfer und konkreter Coverage-/Fortbedarf erreichen denselben
abschließenden Vergleich wie bei der direkten Installation. Ein erkanntes,
aber dort unwirksames Bedarfsmerkmal genügt nicht.
Bedingte Runerträge teilen die kanonische Auslöseprüfung zwischen Engine
und Planung; ihre abhängigen Setup- und Purgewerte bleiben ebenso bedingt.
Bei geordneten Kombinationen stammen abhängige Pflichten aus dem Zustand nach
den vorausgehenden Teileffekten. Bewertung, Fristpriorität und gemeinsame
Zulassung müssen diese Nachherfakten durchgängig konsumieren. Fristpriorität
gehört zum Bedarf und darf keinen teureren Anbieter gegenüber einer
günstigeren belegten Rettung bevorzugen.

Eine reine Quellenbindung bei unveränderter Mechanik darf vorhandene passende
Nachweise verwenden. Eine neue Effektbedingung oder ein neuer Aufrufpfad benötigt
dagegen die betroffenen Verhaltensregressionen. Parametervarianten werden am
gemeinsamen Owner geprüft; dafür entstehen keine produktiven Testkarten oder
zusätzlichen Freigaberunden.

Bereits die Erstumsetzung weist Regellegalität, fachliche KI-Bewertung und
Plan-/Step-/Routenbindung getrennt nach. Ein Hint oder eine formal gebundene
Choice ist kein Bewertungsnachweis. Ein fokussierter nativer Ablauf reicht
vom gewählten aktuellen Kopf über vollständige Kosten und abhängige
Empfänger bis zum Ergebnis. Ein unterscheidender Gegenfall hält die andere
Aktion legal und grundsätzlich bezahlbar, verändert aber durch ihre Folgen
die sinnvolle Entscheidung. Die Tests müssen eine plausible unvollständige
Umsetzung erkennen können: etwa alte ICE-Fakten nach einer Rigänderung,
Punktesortierung vor tödlichen Zugriffen oder mehrfach beanspruchte Mittel.
Das gehört in die bestehenden Umsetzungs- und Abnahmenachweise, nicht in
eine zusätzliche Prozessstufe.

### Deterministische Registry-Erzeugung

TypeScript entdeckt neue Dateien nicht automatisch. Laufzeit-Scanning des
Dateisystems wäre für Bundling, Engine-Reinheit und Determinismus ungeeignet.

Verbindlich ist deshalb ein buildseitig erzeugter Importindex:

1. Ein Generator findet CardSpec-Module anhand einer festen Pfadkonvention.
2. Er sortiert sie nach `cardDefinitionId`.
3. Er erzeugt ausschließlich Imports und eine deterministische Liste.
4. Validierung beweist Eindeutigkeit, Schema und referenzielle Integrität.
5. CI schlägt fehl, wenn der Index nicht zum Quellenbestand passt.

Der generierte Index enthält keine fachlichen Kartendaten und ist deshalb
keine zweite Autorenquelle. Eine manuelle produktive Importliste ist
ausgeschlossen.

### Typisierte Projektionen statt Datenkopien

Die Registry hält pro Regelidentität genau ein unveränderliches Objekt. Daraus
werden schmale Sichten abgeleitet:

| Sicht              | Erlaubter Inhalt                                       | Ausgeschlossen                                |
| ------------------ | ------------------------------------------------------ | --------------------------------------------- |
| `PublicCardView`   | öffentliche Druck- und Regeltexte, Set-/Bildreferenzen | PlanningAnnotations, interne Handlerdaten     |
| `EngineCardView`   | Regelwerte, deklarative Abilities, Capability Keys     | Editorentwürfe, Suchindizes                   |
| `PlanningCardView` | side-sichere Regeln und PlanningAnnotations            | verdeckte Instanzdaten, zukünftige Action-IDs |
| `EditorCardView`   | editierbare CardSpec-Felder, Validierungsstatus        | Runtime-Matchzustand                          |

Die Projektionen sind pure Funktionen mit Compile-time-Typgrenzen und werden
nicht als zusätzliche JSON-Dateien dauerhaft gespeichert. Engine importiert
ausschließlich `/engine`; AI importiert `/planning` sowie ausdrücklich
erlaubte Public-/Engine-Deskriptoren. Der normale Browser importiert nur
`/public` oder erhält öffentliche API-DTOs. Exportmaps allein reichen nicht:
Package- und Source-Structure-Gates prüfen die Importgrenzen.

Die KI liest mechanische Eigenschaften und Annotationen aus
`PlanningCardView`. Für statische Fakten zu einer bekannten Karte verwendet sie die
schreibgeschützte Sicht `CardPlanningFacts`. Beide Sichten stammen aus derselben
Registry. Der Engine-Zugang kompiliert die für Regelanwendung und
Anzeigeprojektion benötigten Laufzeitdefinitionen. Drucktexte für den Katalog
und Kartenfreigaben werden aus der öffentlichen Sicht beziehungsweise dem
aktuellen Laufzeit-Kartenpool abgeleitet.

### Abschnittsbezogene Fingerprints

Ein einzelner Hash über die vollständige CardSpec würde harmlose Bild-, Text-
oder Planungsänderungen mit Regeländerungen vermischen. Die Registry leitet
daher getrennt ab:

- `cardRulesFingerprint` für Regelwerte und mechanische CardSpec-Semantik;
- `textFingerprint` für kanonischen und druckspezifischen Text;
- `printingFingerprint` für Druck- und Bildzuordnung;
- `planningAnnotationsFingerprint` für nicht mechanische
  Planungsinterpretation;
- `publicationFingerprint` für den redaktionellen Publication-Zustand.

Der `cardRulesFingerprint` ist ausdrücklich nicht der vollständige Rules- oder
Replaykontext. Replay und Planung verwenden zusätzlich den übergreifenden
Engine-Kontext: Engine-Schema, Card-Implementation-/Primitive-Version,
Card-Pool sowie relevante Action-Semantic-/Planner-Versionen. Dadurch bleibt
eine reine Text- oder Bildkorrektur ohne Mechanikänderung replayneutral,
während eine geänderte generische Primitive-Ausführung auch bei unveränderter
CardSpec im Rules-Kontext sichtbar wird. Die Speicherung darf den StateHash
nicht von reinen Katalogänderungen abhängig machen.

## Capability-Identität und prospektive Fähigkeiten

Die CardSpec beseitigt die Informationslücke, ersetzt aber keine
Zugsimulation und keine aktuelle Engine-Autorisierung.

### Stabile Capability-Identität

Jeder planungs- oder Action-adressierbare mechanische Knoten erhält einen
innerhalb der CardSpec stabilen `capabilityKey`. Für normale aktivierte
Fähigkeiten darf `abilityKey` als typisierter Alias dienen. Die kanonische
Identität ist eine positive numerische `CanonicalCapabilityId`. Der
[generierte Fähigkeitsindex](../../packages/cards/src/generated/card-capability-ids.ts)
ordnet sie derselben Kartendefinition und demselben lokalen Schlüssel zu.
Neue Fähigkeiten werden mit `pnpm generate:card-capability-ids` angehängt.
Der Generator lässt Nummern entfernter Fähigkeiten reserviert.

Sie darf in einer `CanonicalLegalActionInvocation` als `sourceAbilityId`
transportiert werden, ersetzt aber weder das `capabilityId` einer
Plan-Step-Anforderung noch die `actionId` einer aktuellen LegalAction oder die
`sourceCardInstanceId` einer konkreten Karteninstanz. Passive Knoten benötigen
nur dann einen Key, wenn Planung, Action-, Choice- oder Quote-Bindung oder eine
strukturierte Diagnose sie individuell adressieren muss.

### Statische Prospective Capability View

`compileProspectiveCapabilities(CardSpec)` erzeugt eine
`ProspectiveCapabilityView` und leitet ohne GameState, PlayerView, LegalAction
oder AI-Plan mindestens ab:

- den Quellenzustand, in dem eine Capability existiert;
- den deklarativen Übergang dorthin, etwa `install`, `play`, `rez` oder
  `score`;
- direkte deterministische Übergangsfolgen;
- initialisierte Kartenwerte und gebundene Installationschoices;
- entstehende Verpflichtungen und Lifecycle-Liabilities;
- Kosten-, Timing-, Condition-, Limit-, Target- und Effect-Deskriptoren;
- die stabile Capability-Identität;
- die statische Unsicherheitsklasse.

Diese Sicht wird ausschließlich aus `engine`, den generischen
Primitivverträgen und nicht mechanischen `planningAnnotations` abgeleitet. Sie
ist keine separat gepflegte Quelle.

### Zustandsbezogene side-sichere Projektion

Eine side-sichere Projektion kann die statische Sicht gegen einen sichtbaren,
geplanten Zielzustand konservativ klassifizieren:

- `available_by_spec`: Die Capability existiert nach dem deklarierten
  Übergang;
- `feasible_in_projection`: Sichtbare Kosten, Timing und bekannte Bedingungen
  erscheinen im geplanten Zug erreichbar;
- `blocked`: Eine bekannte Bedingung ist nicht erfüllt;
- `requires_engine_quote`: Nur eine exakt definierte Engine-Quote kann die
  dynamische Frage beantworten;
- `unknown`: Die statische Evidenz reicht für keine sichere Aussage.

`feasible_in_projection` ist keine Legalitätsgarantie. Aktuelle Legalität kann
nur eine aktuelle LegalAction oder eine exakt definierte Engine-Quote
beweisen. Nach einer echten Zustandsänderung bindet die AI anhand von
`sourceCardInstanceId`, kanonischer Capability-Identität und aktueller
`stateVersion` auf die exakte aktuelle LegalAction neu. Eine fehlende oder
mehrdeutige Bindung scheitert fail-closed; eine ähnliche Ersatzaktion ist
unzulässig.

### Wann weiterhin Simulation oder Engine-Quote nötig ist

`restrictedHostedCreditSource` unterscheidet erneuerbare Runner-Pools von
endlichen, auf ICE-Rezkosten beschränkten Corp-Pools. Bei Letzteren bindet
`availability` die tatsächliche gewertete beziehungsweise gerezzte Root-Zone;
das normale Lifecycle legt Credits auf. Es gibt keine implizite Erneuerung,
Kapazitätsauffüllung oder Auszahlung. `onEmpty` beschreibt das gedruckte
Leertrashing. Der bestehende Engine-Rezzahlungsowner quotiert und revalidiert
Rabatte, variable Preise, sonstige Pflichtkosten und eine frei wählbare
Aufteilung über mehrere Quellen. Mengen laufen über den bestehenden
`selectedOptionAmounts`-Choicevertrag mit einer exakt gebundenen Fortsetzung.
Diese privaten aktuellen Zahlungsfakten bestehen unabhängig davon, ob eine
anschließende Run-/Fortprojektion vollständig modelliert werden kann.

Statische CardSpec-Auswertung genügt nicht für:

- Zufallsergebnisse;
- verdeckte gegnerische Information;
- mehrstufige Choices;
- Reaktionsfenster des Gegners;
- variable Ziele oder Kosten, die erst die Engine exakt bestimmt;
- Wechselwirkungen mehrerer permanenter Effekte.

Für solche Fälle bleibt eine begrenzte, generische Engine-Quote oder spätere
Zugsimulation sinnvoll. Longtails werden bis dahin korrekt als
`requires_engine_quote` oder `unknown` klassifiziert. Sie blockieren die
Zentralisierung nicht und werden nicht durch einen Legacy-Fallback oder eine
zweite Mechanikquelle kaschiert.

## Redaktioneller Bestand und Laufzeitverfügbarkeit sind getrennt

Die Registry enthält neben den spielbaren Sets auch interne Testkarten und
technische Systemidentitäten. Daraus folgt nicht, dass jeder Registry-Eintrag
im normalen Produktkartenpool angeboten werden darf.

Der normale serverseitige Laufzeit-Snapshot schließt das Set
`testset` aus. Deckvalidierung, Matchaufbau und Projektionen für Katalog,
Vorlagen und Snapshots verwenden dieselbe Ausschlussgrenze. Eine lokale
Diagnosesitzung darf Testkarten ausschließlich durch die ausdrückliche
Backend-Konfiguration `NETGRID_ENABLE_TEST_CARDS=true` aktivieren; Default und
ungültige Konfiguration sind fail-closed. Das aktive Set `system` enthält nur
technisch erforderliche Identitäten und bleibt davon unabhängig. UI-Filter
bilden den serverseitig verfügbaren Bestand ab und sind keine eigene
Freigabeautorität.

### Interne Sets und Mechanikfixtures

Die beiden internen Sets haben unterschiedliche Aufgaben:

- `system` führt die neutralen Identitäten `3` (Korp) und `587` (Runner).
  Sie gehören zum produktiven Spielaufbau und werden auch von den echten
  Standarddecks und der Deckvalidierung benötigt. Das Systemset bleibt daher
  im produktiven CardSpec-Index enthalten.
- `testset` führt kontrollierte Mechanikfixtures sowie die experimentellen
  Katalogkarten `1` und `2`. Die aktiven Testkarten werden in Engine- und
  KI-Tests verwendet; die beiden Vorschaukarten prüfen die Trennung von
  Kataloganzeige, redaktionellem Blockstatus und Spielbarkeit. Die Zahl der
  echten Karten ersetzt diese jeweils gezielt isolierten Nachweise nicht.

Der Release-Importindex lässt die Testset-CardSpecs und ihre SetSpec weg.
Das Release-Profil erlaubt auch keine Freigabe über
`NETGRID_ENABLE_TEST_CARDS=true`. Im Entwicklungscheckout bleibt die
ausdrückliche Freigabe für Diagnose und den internen Tutorial-Prototyp
verfügbar. Dieser Prototyp begründet keine allgemeine Produktfreigabe.

`createGame` erhält konkrete `DeckDefinition`-Listen oder verwendet seine
echten Originalset-Standarddecks. Die Engine löst keine internen
Demo-Deck-IDs auf. Tests und Simulatoren wählen ihre Mechanikfixtures am
Aufrufort und übergeben die dort gebundenen Listen. Die sechs `DEMO_DECKS`
bleiben dafür interne Fixtures; sie sind kein auswählbares Produktangebot.
Ältere Deck-Snapshots dürfen nicht pauschal als Testdaten entfernt werden:
Der Bestand enthält auch echte Listen, die im Entwicklungsbetrieb und in
Simulationen weiterverwendet werden.

Der interne KI-Hint-Golden ist eine abgeschlossene, fachlich geprüfte
Referenz aus 34 aktiven Testkarten und zwei Systemidentitäten. Er vergleicht
nur die expliziten `reviewedIds`; neue Karten erweitern diesen Referenzumfang
nicht automatisch. Experimentelle Vorschaukarten bleiben außerhalb der
aktiven Engine- und KI-Hint-Projektion.

Neue Produktkarten werden direkt im zugehörigen Set als normale CardSpecs
entwickelt. Ein isolierter Entwicklungscheckout ist kein zusätzliches
Testset und benötigt keinen Sonderkatalog. Den Ablauf führt
[Set-Einführung und Erweiterung](../runbooks/set-introduction-and-expansion.md).

## Optionale SQLite-Projektion

### Entscheidung

Die Anwendung lädt veröffentlichte CardSpec-Module in die In-Memory-Registry.

Eine spätere SQLite-Projektion ist sinnvoll, wenn mindestens eine konkrete
Anforderung vorliegt:

- Volltextsuche über Regeln, Flavor und KI-Klassifikation;
- komplexe Filter und Aggregationen im Karteneditor;
- viele getrennte Werkzeuge oder Prozesse benötigen dieselbe Abfragesicht;
- unveröffentlichte Editorentwürfe brauchen Historie und Arbeitsstände;
- Messungen zeigen einen tatsächlichen Engpass bei Registry-Projektionen.

„Der Editor benötigt weniger Felder“ ist für sich allein kein
Datenbankargument. Dafür genügt `EditorCardView`.

### Zulässiger Datenfluss

```text
versionierte CardSpecs
→ validierte CardRegistry
→ optionale, atomar neu gebaute SQLite-Projektion
→ Editor-/Such-API
```

Die Projektion soll:

- eine eigene Datei außerhalb der Match-/Account-Datenbank verwenden;
- vollständig lösch- und rekonstruierbar sein;
- den Registry- und Schema-Fingerprint speichern;
- bei Abweichung atomar neu gebaut werden;
- bei einem fehlgeschlagenen Neuaufbau sichtbar scheitern;
- niemals still mit einem veralteten Bestand weiterarbeiten;
- nicht Teil normaler Matchdaten-Backups sein.

Ein möglicher lokaler Pfad wäre
`data/runtime/card-registry/card-index.sqlite`; Laufzeitdaten werden nicht
versioniert.

### Editorentwürfe

Soll ein künftiger Editor Karten verändern, sind zwei Zustände sauber zu
trennen:

1. **Entwurf:** mutable, optional in SQLite, nicht spielbar;
2. **veröffentlicht:** validierte und versionierte CardSpec, alleinige Quelle
   für Registry und Spiel.

„Veröffentlichen“ erzeugt oder aktualisiert die CardSpec, formatiert sie und
führt die Card-, Engine- und KI-Gates aus. Ein Match darf nie direkt auf einen
DB-Entwurf zugreifen. Damit bleibt die Datenbank ein Arbeitsbereich und wird
nicht zur zweiten produktiven Autorität.

## Verifikation

| Risiko                             | Mindestnachweis                                                            |
| ---------------------------------- | -------------------------------------------------------------------------- |
| doppelte oder fehlende Karten      | Registry-Schema-, Uniqueness- und Vollständigkeitstest                     |
| instabile Capability-Bindung       | Capability-Key-Stabilitäts- und Rebinding-Test                             |
| Regelabweichung                    | LegalAction-, Effect- und fokussierte Per-card-Parität                     |
| Replay-/StateHash-Drift            | deterministischer Replay-Wiederholungstest mit vollständigem Rules-Kontext |
| Hidden-Info-Leak                   | PublicCardView-Typtest plus Golden-Payload-Test                            |
| KI übernimmt Regelautorität        | Ownership-, Action-ID-, Executor- und PlanOrigin-Test                      |
| Browser importiert Vollsicht       | Package-/Source-Structure-Guard und Bundleprüfung                          |
| Generator ist nicht reproduzierbar | zweimalige Generierung mit bytegleichem Ergebnis                           |
| mehrere Autorenquellen             | Quellscan und One-Authority-per-card/-set-Gate                             |
| veraltete SQLite-Sicht             | Fingerprint-Mismatch-Test, atomarer Rebuild, fail-closed Fehlerpfad        |
