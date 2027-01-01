# Präsentation an Engine- und Servergrenzen

Ziehsteuer-Auswahlen tragen ihren CardSpec-Preis als
`metadata.creditCost` an Zahlungs- und Tagoption sowie die öffentliche
`sourceCardDefinitionId`. Prompt und Zahlungsoption lesen diese Daten in
DE/EN/FR für native und nummerierte Angebote. Ein nicht bezahlbarer Preis
bleibt auf der Tagoption erhalten; Null wird als kostenlose Zahlung
angezeigt. Fehlende oder widersprüchliche Preise scheitern sichtbar.
`just-a-small-favor-chronicle.test.tsx` prüft abweichende und kostenlose
Preise bis zur tatsächlichen Zahlung und zur gerenderten Chronik beider
Seiten, einschließlich Replay und StateHash.

Die lokalisierte Detailchronik hebt einen verborgenen Zugriffseffekt nur dann
als öffentlich hervor, wenn sein vorgelagerter Eintrag die Quelle bereits
öffentlich bindet oder die Effektquelle mit der expliziten öffentlichen
Ambush-/Zugriffsquelle übereinstimmt. Die Kennzeichnung `access_effect` allein
legt keine fremde oder ungebundene Identität offen. Die native Regression
`apps/web/app/chronicle-access-source-visibility.test.ts` verfolgt echten
Fetal-AI-Zugriffsschaden durch Engine, beide Spielersichten und DE/EN/FR.
Gezielt fremde und fehlende Quellenbindungen bei Schaden, Trash und
Markereffekten bleiben redigiert; Ausführung und Replay werden unabhängig
von diesen widersprüchlichen Darstellungsgegenfällen geprüft.

Einfache aktivierte Creditfähigkeiten verwenden die gemeinsame Präsentation:
`activatedAbilityPayload` kennzeichnet einen einzelnen öffentlichen Gewinn
für den Controller bei ausschließlich Aktions-/Creditkosten mit
`cardImplementationEffectKind: gain_credits` und dem deklarierten
`gainCreditsAmount`. Der gemeinsame Capability-Formatter bildet daraus
DE/EN/FR-Menüs und Aktionslisten, auch für nummerierte Angebote. Betrag und
Kosten bleiben unabhängig; Nullgewinne werden nicht durch einen Ersatzbetrag
ersetzt. Gemischte Wirkungen, fremde Empfänger und zusätzliche Quellenkosten
beanspruchen diesen einfachen Darstellungsfall nicht.
Die bestehenden Creditgewinn- und Chronikowner veröffentlichen weiterhin
das tatsächliche Ergebnis. Parameter- und Gegenfälle liegen in
`card-implementation-runtime-activated-targets.test.ts` und
`card-capability-action-translations.test.ts`; die native Menü- und
Chronikregression aus beiden Sichten führt
`apps/web/app/night-operations-concession-presentation.test.tsx`.

Ein installierte Karten zählender Begegnungssnapshot veröffentlicht Quelle,
gezählte Menge und den einmal bestimmten Wert. Die Chronik nennt daraus
Stärkeaufschlag und einzelne Runende-Subroutinen, auch bei Null; sie zählt das
Rig nicht selbst nach. Automatisches Passieren bleibt im selben Eintrag sichtbar. Brüche verwenden die bestehenden nummerierten
Subroutinenmeldungen. Beim Abschluss eines temporären HQ-ICE bleiben die
öffentliche ICE-Definition und die tatsächliche Trash-Folge erhalten; die
Interventionsquelle ersetzt nicht das passierte ICE. Die native Regression
`apps/web/app/juniper-samurai-chronicle.test.ts` prüft Eintritt, Brüche,
Passieren und Runende in DE/EN/FR aus beiden Sichten.

Schadensprävention mit Überlastung nennt Auswahlbeginn, bekannte Quellen,
Schadensart, tatsächliche Prävention, Rest und Abschaltung. Noch offene
Prävention ersetzt die vorgezogene Schadensbehauptung eines Subroutineneintrags;
weitere unabhängige Effekte bleiben sichtbar. Quelle und lokalisierter
Kartenname stammen aus strukturierten öffentlichen Fakten beziehungsweise dem
Präsentationskatalog. Kostenfreie Überlastung zeigt keinen fiktiven Creditpreis.
Die native gerenderte Regression in DE/EN/FR und beiden Sichten führt
`apps/web/app/fragment-catcher-presentation.test.tsx`.

Angel Gibsons abgeschlossene HQ-Einsicht erscheint in DE/EN/FR als eine
Chronikmeldung mit öffentlich abgeworfener Karte, gedrucktem Preis und
wirklich gezeigter Kartenanzahl. Nur die vollständige unmittelbar aufeinander
folgende öffentliche Quittungsfolge `choose` → `shown` → `done` mit gleicher
Quelle, Zahlung, Anzahl und Zugbindung wird zusammengefasst. Die vorhandene
Aktionsangabe geht auf die Abschlussmeldung über. Offene, unvollständige
oder unterbrochene Folgen bleiben sichtbar; ein leeres HQ behält seine eigene
Nullmeldung. Die privaten HQ-Karten erscheinen weiterhin ausschließlich im
Lese-Fenster des Runners, nicht in der öffentlichen Chronik beider Seiten.
Die native Regression `apps/web/app/rip-angel-gibson-chronicle.test.tsx`
prüft Thane Kent mit Preis 5 gegen 0, 1 und 2 HQ-Karten, beide Sichten,
Auswahlfenster sowie Replay-/StateHash-Identität.

Stand: 2026-12-06. Klassifikation des verbleibenden Präsentationsvertrags,
keine pauschale Migration technischer Texte.

| Familie                                                 | Erzeuger und Consumer                                                                     | Einordnung und Entscheidung                                                                                                                                                                                                                                                                                                       |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Deckvalidierung                                         | `packages/decks/src/index.ts` → `apps/web/features/decks/DeckValidationSummary.tsx`       | Echte Nutzerpräsentation, inzwischen auf strukturierte `issues` mit Codes, Schweregrad und Parametern umgestellt. Rohe Diagnosen werden nicht gerendert.                                                                                                                                                                          |
| Deck-Matchstartprüfung                                  | `apps/web/app/page.tsx`, `validateDeckForMatch` → Fehlerzustand                           | Deckname und lokalisierte Issue-Details verwenden denselben Formatter wie die Summary; keine zweite Satz-/Regexautorität.                                                                                                                                                                                                         |
| API-Spielerfehler                                       | `ApiUserErrorCode` → `i18n/presentation.ts` → `localizedUserError` / `applyServerMessage` | Bereits lokalisierte Codes. Englische Serverdiagnose ist keine zusätzliche normale Textautorität. Kein pauschales Ersetzen oder Übersetzen von Codes.                                                                                                                                                                             |
| LegalAction-Labels                                      | z. B. `game/turn/runner-draw-actions.ts` → Action-Präsentation                            | Technische Engine-Labels neben den semantischen Action-Fakten. Normale Buttons konsumieren die lokalisierte Actiondarstellung. Keine Locale in Engine, Action-ID oder Replay einführen.                                                                                                                                           |
| Choice-Prompts                                          | `game/view/choice-view.ts` → `choicePromptPresentationLabel`                              | Lokalisierte Deskriptoren; Select-option-Erzeuger besitzen ein bestehendes Source-Gate. Raw-Return allein ist ohne erreichbaren und unklassifizierten Producer noch kein belegtes Migrationspaket.                                                                                                                                |
| Choice-Kartentitel                                      | bekannte `option.card.definitionId` → Präsentationskatalog → lokalisierter Formatter      | Aktions- und Auswahlnamen folgen der Oberflächensprache. Kartenbilder und Regeltext-Tooltips behalten ihre getrennte Sprachwahl. Unbekannte Karten lösen keine Titelauflösung aus. Für fehlende Übersetzungen gilt der vorhandene englische Karteninhalt.                                                                         |
| Choice-Beträge                                          | `generic_bid_amount` → `choiceOptionPresentationLabel`                                    | Generische Zahlenoptionen werden aus dem side-sicheren numerischen `option.value` nach Locale formatiert, auch bei `hide_…` und `guess_…` von Social Engineering. Explizite `bid_…`-Optionen behalten ihren Gebotstext. Rohe Labels werden nicht als Zahlenquelle geparst.                                                        |
| Nemesis-Abwehrzentrum nach erfolgreichem Run | `choiceOptionPresentationForEngineKey` → `optionPresentation` | Native und nummerierte Angebote unterscheiden `decline`, `credit_loss` und `trace`. Die Run-Anzeige bindet den Betrag und das sichtbare ICE über Fort und Instanz. Beim Wiederverbinden gelten dieselben Angaben. |
| Social-Engineering-Chronik                              | öffentliche `amounts`-/`targets`-Ergebnisdaten → semantischer Chronikformatter            | DE/EN/FR zeigen nach dem Korp-Guess beide Beträge, richtig/falsch und Creditverlust beziehungsweise Zielwahl/fehlendes ICE. Die anschließende Zielwahl nennt Server und ICE-Position. Die vorangehende geheime Betragswahl bleibt unterdrückt; fehlende Ergebnisdaten werden ausdrücklich benannt.                                |
| Rez-oder-Trash-Chronik                                  | öffentliches Ausspielen und unmittelbar anschließende ICE-Zielwahl → Chronikprojektion    | Forged Activation Orders erscheint nach der Zielwahl einmal mit ICE-Position, Quellenkarte und Aktionsverbrauch. Die spätere Korp-Entscheidung bleibt eigenständig. Nur direkt aufeinanderfolgende Ereignisse derselben Fähigkeit ohne zusätzliche Wahleffekte werden zusammengefasst; Engine-Log und Replay bleiben unverändert. |
| Privilegierte KI-Diagnose                               | Debug-Fehler in `page.tsx` → `features/debug`                                             | Zulässige Diagnoseprosa nach bestehender Ausnahmeregistry. Kein neuer normaler Nutzerpfad daraus ableiten.                                                                                                                                                                                                                        |
| Match-/Snapshot-IDs, Hashes, technische Capability-Keys | Engine, Decks, Server → Diagnose bzw. technische Felder                                   | Machine-Daten; unverändert und locale-neutral.                                                                                                                                                                                                                                                                                    |

Verdeckte Runner-Ressourceninstallationen nennen in DE/EN/FR ausdrücklich
den öffentlichen Kartentyp. Der gemeinsame Chronikformatter liest dafür
`hiddenRunnerResourceInstall`; Namen und Definitionen bleiben aus beiden
Spielersichten in öffentlichen Einträgen verborgen. Die eigene bekannte
Kartenansicht des Runners bleibt davon unabhängig. Die native Regression
`apps/web/app/runner-resource-card-images.test.tsx` prüft alle 18 verdeckten
Ressourcen samt Replay, beiden Sichten und gerenderten Chroniktexten.
Öffentliche Creditvorräte aus Installationsfolgen bleiben auch im einfachen
Chronikmodus als tatsächlicher Zugang sichtbar. Ihre strukturierten
`add_hosted_credits`-Ergebnisse werden bei `install_card` nicht durch die
zusätzliche Vorratsanzeige im ausführlichen Modus unterdrückt. Die native
Ressourcenregression prüft den Zugang von zwölf Credits bei Manipulierte
Anlagen sowie die Auszahlung von Kredit aus Chiba in beiden Modi.

Bei ICE-Rezzahlungen aus Kartenguthaben übermittelt die Engine nach der
Abbuchung je Quelle nur die öffentliche Kartendefinition und den bezahlten
Betrag in `corpIceRezContributionsJson`. Die Chronik nennt die Beiträge
in Zahlungsreihenfolge und den tatsächlich verwendeten Anteil aus dem
Creditpool. Das gilt für automatische Zahlungen und abgeschlossene Auswahlen.
Beim Öffnen der Auswahl bleibt das ICE verdeckt.

Rezzes mit Agendapunktkosten nennen den tatsächlich bezahlten Betrag aus
`agendaPointCostPaid`. Öffentlicher Creditgewinn, Selbsttrash und die Anzahl
weiterlaufender Zahlungsverpflichtungen gehören in den Haupteintrag und
bleiben damit im einfachen wie im vollständigen Modus sichtbar. Quelle und
Folgen stammen aus den öffentlichen Ereignisfakten; fehlende Ergebnisbindungen
scheitern mit einer konkreten Diagnose. Die native Node-Regression
`apps/web/app/corporation-node-card-images.test.tsx` prüft ACME Savings and
Loan sowie verdeckte Installationen und Sirens sofortigen öffentlichen Rez
in DE/EN/FR aus beiden Sichten; die ICE-Regression erfasst Gletscher.

Runstart-Umlenkungen auf das Fort der Quelle veröffentlichen die offene
Entscheidung, Verzicht oder tatsächliche Umlenkung. Die öffentliche
Runprojektion überträgt die bereits gebundenen Quellendefinitionen,
ursprüngliches Fort, Zielfort und wirklich bezahlte Credits. Andere
Runstartfenster ohne Umlenkungsquelle erhalten keine Umlenkungsmeldung.
Die Chronik hält diese Ergebnisse in beiden Detailmodi sichtbar und führt
die Rungruppe nach einer Umlenkung am Zielfort weiter. Verdecktes ICE und
interne Karteninstanzen gehören nicht zu diesem Ergebnisvertrag.
`apps/web/features/chronicle/siren-chronicle.test.tsx` prüft Umlenkung,
Verzicht und Sichtschutz in DE/EN/FR aus beiden Sichten und in beiden
Chronikmodi. Die bestehenden Siren-Enginefälle prüfen Runfortsetzung und Replay.

Das Öffnen einer Schadensmodifikation veröffentlicht den aktuellen Betrag
und Typ als `imminentDamageAmount` und `imminentDamageType` zusammen mit
Quelle und betroffener Seite. Diese Ankündigung ist noch kein erlittener
Schaden: `damageResolved` und die tatsächliche Schadensmenge entstehen erst
bei der Auflösung. Der gemeinsame Chronikformatter nennt in DE/EN/FR
Quelle, Ziel, Betrag und offene Auswahl. Handkartenidentitäten bleiben
privat. `field-operations-budget-presentation.test.tsx` prüft beide Sichten,
alle Spielmodi, offene, teilweise und vollständig verhinderte Pakete sowie
die native und nummerierte Aktionsdarstellung.

Bei aktivierter freiwilliger Tagentfernung zeigen Kartenmenü und Aktionsliste
die gewählte Anzahl und gegebenenfalls das Trashen der Quelle. Die Chronik
fasst die öffentliche `remove_tags`-Wirkung einschließlich der Nullwahl mit
der Aktivierung zusammen und nennt den Restbestand sowie den tatsächlichen
Verlust der Quelle. `activated-tag-removal-presentation.test.tsx` prüft
native und nummerierte Angebote und beide Chroniksichten in DE/EN/FR.

Die spätere freiwillige On-Play-Tagentfernung verwendet `on_play_remove_tags`
für Prompt und Mengenoptionen einschließlich ausdrücklichem Verzicht.
`tagRemovalStatus` bindet Auswahlbeginn und Ergebnis an die öffentliche Quelle.
Bei „Einen Schritt voraus“ zeigt der Spieleintrag in DE/EN/FR, wie viele Karten
der Runner gezogen hat, wie viele Tags er entfernt hat und wie viele bleiben.
Das gilt auch, wenn der Runner keine Tags hatte. Bei leerem Stapel belegt der
öffentliche Zieheffekt die Anzahl null. Ziehsteuer und Ziehersatz behalten
ihre eigenen Einträge. `one-step-ahead-presentation.test.tsx` prüft die
gerenderte Chronik aus beiden Sichten und die nativen sowie nummerierten
Angebote. Gemeinsame Ziehersatzmeldungen nennen
auch außerhalb einer Installations- oder Wartungsfortsetzung die tatsächliche
Ablage beziehungsweise Rücklage anstelle einer allgemeinen Auswahlmeldung.

Die normale Brechchronik veröffentlicht die tatsächliche Creditteilung
aus dem gemeinsamen Zahlungsowner: je bekannte Kartenquelle den verbrauchten
Betrag sowie Pool-, temporäre und Bad-Publicity-Anteile. Der öffentliche
Ergebnisowner prüft die vollständige Summe; offene Finanzierungen erhalten
keinen bezahlten Betrag. Verdeckte Quellidentitäten bleiben verborgen.
Die Angabe ist in einfachem und vollständigem Modus sichtbar; Nullpreis
heißt ausdrücklich kostenfrei. Die native Regression
`apps/web/app/one-hand-clapping-chronicle.test.tsx` prüft DE/EN/FR, beide
Sichten, unterschiedliche Preise und die tatsächliche Startzugauffüllung.

Bei öffentlichen Stärkeänderungen eines ICE-Brechers nennt die Chronik die
Karte einmal, wenn Quelle und Ziel dieselbe Karteninstanz sind. Maßgeblich
sind `sourceCardInstanceId` und `targetCardInstanceId` im Ereignis
`icebreaker_strength_change`. Bei verschiedenen Instanzen bleiben beide
Namen sichtbar, auch bei zwei Exemplaren derselben Karte.
Bei einem Bonus pro Installation zählt die tatsächlich gebuchte Änderung
der jeweiligen offenen Brecherinstanz. Der aktuelle Hardwarebestand lässt
keinen Rückschluss auf die Zahl der vorherigen Auslösungen zu.
`apps/web/app/spindle-presentation.test.tsx` prüft Gewinn und Verlust des
Bonus in DE/EN/FR aus beiden Spielersichten.

Ein bezahlter Icebreaker-Überlastungsbruch veröffentlicht
`breakerEnteredMaintenance` erst nach validierter Quellenzahlung. Der gemeinsame
Chronikformatter nennt Quelle, ICE und gebrochene Subroutinennummern sowie die
Abschaltung bis zur Wartung. Gruppen stammen aus `subroutineIndexes`; ein
gewöhnlicher Einzelbruch behauptet keine Überlastung. Die gerenderte Regression
`apps/web/app/crowbar-chronicle.test.tsx` deckt DE/EN/FR, beide Spielersichten,
Stärkeschub, Einzelbruch, Gesamt-/Restbruch und Wartung ab.

Die fortgesetzte Post-Pass-Derez-Familie zeigt Quelle, gerade passiertes ICE,
Derez und fortgesetzten Run aus dem nativen öffentlichen Ergebnis. Die
Credit-/Wartungsvariante nennt den tatsächlichen Preis und die Abschaltung
bis zur Wartung; Selbsttrash nennt den endlichen Quellenverlust.
`apps/web/app/post-pass-derez-chronicle.test.ts` prüft DE/EN/FR und beide
Spielersichten bis zum gerenderten Chronikeintrag. Private Nachherquotes
werden dafür weder benötigt noch veröffentlicht.

Ein optionaler Rezrabatt mit Derez und Quellenabschaltung veröffentlicht seine
gebundenen Quellen- und Zieldefinitionen nach Zahlung, Fort/ICE-Position, tatsächlichen
Preis und Rabatt. Direkte Zahlung und verzögerte Vorratswahl teilen dieselbe
öffentliche Ergebnisprojektion. Die Fortsetzung entfernt den alten Öffnungsmarker,
sodass der abgeschlossene Rez weder als offene Wahl noch ohne seine Zustandskosten
erscheint. Private Nachhermodelle sind keine Präsentationsquelle.
`apps/web/app/rez-state-cost-chronicle.test.tsx` prüft beide Zahlungswege in
DE/EN/FR, aus beiden Sichten und im einfachen wie vollständigen Chronikmodus.

Die normale HQ-ICE-Installation nach einer Wertung, das optionale Rezzen nach
Archives-Installation, die ICE-Rezzahlung aus Vorräten und der freiwillige
Tausch aller Zugriffe gegen Credits besitzen eigene Choice-Präsentationskeys.
DE/EN/FR benennen die tatsächlichen Optionen und verwenden deren strukturierte
Kartentitel, Zielserver und Kosten; gedruckte Titel der Zahlungsquellen bleiben
Kartennamen. Numerische Matchangebote erhalten die gleiche Optionssemantik
über den bestehenden Präsentationsvertrag. Engine-Source, Auswahlwerte und
Seitenbindung bleiben erhalten.

Der Korp-Pass mit `continue_run`, `game_rule` und `run.encounter_ice` heißt in
der gemeinsamen Aktionspräsentation „Weiter zum Runner“ (DE/EN/FR lokalisiert).
Er verzichtet nur jetzt auf weitere Begegnungsfähigkeiten und übergibt die
aktuelle Begegnung an den Runner; ICE und offene Subroutinen bleiben bestehen.
Das Runfenster zeigt ihn mit erklärendem Tooltip in einem getrennten
Weiter-Abschnitt vor dem ICE-Text. So bleibt er auch bei langem Regeltext
erreichbar. Die Engine bietet nach einer weiteren Runneraktion erneut
eine Reaktion an, sofern weiterhin eine zulässige Fähigkeit vorhanden ist.
Die Darstellung liest die strukturierten Aktionsdaten auch im nummerierten
Matchangebot und verändert weder die Aktion noch ihre Auflösung.

Reine aktivierte Ziehfähigkeiten projizieren `cardImplementationEffectKind: draw_cards`
und `drawCardsRequestedAmount` aus ihrem einzelnen deklarativen Effekt. Die gemeinsame
Aktionspräsentation nennt diese Ziehzahl in DE/EN/FR ohne eigene Karten-ID oder
zusätzliche Kartenübersetzung. Kleine Stapel und Ziehersatz verändern die Quote,
nicht die beschriebene Fähigkeit; zusammengesetzte Effekte erhalten kein reines
Ziehlabel. Native und nummerierte Angebote behalten denselben Vertrag.

Die freiwillige Handinstallation nach dem Ziehen verwendet
`runner_draw_install` und actor-private normale Installationsangebote.
`CardChoicePanel` zeigt jede Route mit der gemeinsamen
`boardCardActionLabel`-Darstellung und ihren tatsächlichen Kosten; nummerierte
Angebote behalten diese Fakten. Die Chronik nennt Ziehfortschritt, Auswahl,
Verzicht und Installation mit öffentlicher Quelle, Ziel und Zahlung, ohne
vorherige Handoptionen offenzulegen. DE/EN/FR und beide Sichten werden durch
`apps/web/app/look-what-turned-up.test.tsx` geprüft; den Ablauf führt
[der Mechanikvertrag](../card-rules/draw-optional-grip-install.md).
Sobald die unmittelbar folgende Entscheidung derselben Quelle bei gleicher
Ziehzahl vorliegt, ersetzt ihr Ergebnis den reinen Auswahl-/Installationsstatus
in der Chronik und übernimmt dessen Aktionsnummer. Offene Auswahlen bleiben
sichtbar; zusätzliche Kosten, Ziehsteuer, Rezzen und Ziehersatz behalten ihre
eigenen Einträge. Engine-Ereignisse und Replay werden dabei nicht verändert.

Der Wiederinstallationsnachzug ergänzt den ursprünglichen Installationseintrag
um sein Auswahlangebot; Herkunft und vollständige Kosten bleiben sichtbar.
Entscheidungen und fortgesetzte Ziehfolgen nennen Quelle, Ziel und tatsächliche
Ziehzahl. Nach Auflösung entfällt nur der überholte Prompt, während
Installation, Steuern, Rez und Ziehersatz erhalten bleiben. Die gerenderte
Regression `runner-installation-reward-presentation.test.tsx` prüft DE/EN/FR,
beide Sichten, beide Detailmodi und unabhängige Ziehmengen.

Die gemeinsame Projektion `apps/web/features/chronicle/model/chronicle-choice-progress.ts` fasst
auch kumulative Upgrade-Installationen, den abgeschlossenen Programmaustausch
und reine Subroutinen-Modusauswahlen zusammen. Überholte Auswahlhinweise für
Wertungsfolgen, Wartungsnachzug, Rücknahmen nach HQ, Begegnungsboni,
Rez-Untertypen und Fähigkeiten bei Runbeginn entfallen nach ihrer Auflösung.
Wertung samt Agendapunkten, Wartung samt Quellenzahlung und Leertrash,
Rezzen und Runstart bleiben mit ihren tatsächlichen Folgen sichtbar.
Mehrere Kartenkopien behalten ihre einzelnen Ergebnisse. Die Projektion
bindet unmittelbar folgende Ereignisse an Zustandskette, Seitenzug, Quelle
und die jeweiligen Ziel-/Ergebnisdaten; eigene Zusatzfolgen werden erhalten.
Die gerenderte Regression `apps/web/app/chronicle-choice-progress.test.tsx`
prüft native Abläufe in DE/EN/FR aus beiden Sichten im einfachen und
vollständigen Modus, offene Auswahlen, Verzicht, Kosten, MU-Fortsetzungen
und unveränderte öffentliche Ereignisse.

Bei einer ausdrücklich gewählten Entnahme von null Credits nennt die Chronik
den Verzicht („keine Entnahme“) und zeigt kein Credit-Symbol für null. Positive
Entnahmen zeigen das Symbol mit dem tatsächlichen Betrag. Die Regression
für lady@butterfield.bm prüft beide Fälle in DE/EN/FR. Nordkai Leasing
zahlt automatisch aus. Die Chronik zeigt die Entnahme und bei leerer
Reserve den Selbsttrash aus den öffentlichen Effekten für beide Seiten.

Für Stack- und Heap-Suchen, Sichtungen, Ziehen mit Abwurf oder Tagentfernung,
Entnahmen, Run-Entscheidungen, Rückholungen, Austausch und Markerplatzierung
prüft `apps/web/features/chronicle/model/resolved-choices.ts` die passenden öffentlichen
Angaben jedes Schritts. Bis zur Entscheidung bleibt die Auswahl erkennbar.
Danach übernimmt das Ergebnis die Aktionsnummer und bei Bedarf Angaben aus
den vorherigen Schritten. Diese Zusammenfassung existiert nur in der Anzeige.
`resolved-choice-detail.ts` unterscheidet beispielsweise Ausspielkosten und
Installationskosten sowie vorgezeigte und verdeckt aufgenommene Karten.
Eine zusätzliche Reaktion wie Ziehersatz, Schaden oder Kreditverteilung
bleibt erkennbar. Bei einem Ereignis mit eigener Folge entfällt nur der
erledigte Auswahlhinweis. Bereits im Ergebnis enthaltene Zahlungen und
Effekte werden nur bei übereinstimmenden öffentlichen Angaben ausgeblendet.
Bei einer normalen Entwicklung gehört die Abbuchung von einer Karte nur
dann zum ausgewiesenen Rabatt, wenn Quelle und Betrag übereinstimmen und
der Schritt keine weitere Wirkung hat.
`apps/web/app/chronicle-resolved-choices.test.tsx` prüft auch Ausschnitte mit
Zugkontext und unterbrochene oder unpassende Ereignisfolgen.

Bei einer Installation mit [Stack-Sichtung](../card-rules/top-stack-inspection.md)
führt die Chronik die Installation, die Handaufnahme oder den Verzicht und
die Restablage in einem Eintrag mit der ursprünglichen Aktionsnummer fort.
Nur unmittelbar folgende Entscheidungen derselben Quelle mit passenden
Kartenzahlen ersetzen den bisherigen Stand. Bis zur Bestätigung bleibt die
Sortierung als offen erkennbar. Sichtbar sind nur vorgezeigte Karten, positive
Aufnahmekosten und die Zahl der Restkarten. Die gerenderte Regression
`apps/web/app/stack-inspection-presentation.test.tsx` prüft beide Sichten
und Detailmodi in DE/EN/FR.

Bei der normalen Programminstallation mit vorgeschaltetem Programmtrash
ersetzt das gebundene Ergebnis den unmittelbar vorangehenden MU-Auswahlhinweis.
Der Haupteintrag nennt das installierte Programm und alle dafür getrashten
Programme mit dem Zweck, genügend MU freizumachen; dies gilt auch im einfachen
Chronikmodus. Offene Wahlen bleiben sichtbar. Ein Abbruch oder eine Installation
ohne Trash wird als tatsächliches Ergebnis benannt. Aktionsnummern bleiben
erhalten, Engine-Journal und Replay unverändert. Die native Regression
`apps/web/app/program-install-memory-chronicle.test.tsx` prüft DE/EN/FR aus
beiden Sichten, Einzel-/Mehrfachtrash, Verzicht und offene Wahlen.

Beim Austausch in einem Daemon benennt die Chronik schon bei offener
Auswahl den Zielhost. Nach der Installation nennt sie die getrashten
Programme und den tatsächlichen Host aus `hostDefinitionId`.
`apps/web/features/cards/card-action-install-menu.test.tsx` prüft den
Austausch einer Zetatech-Installationshilfe gegen einen weiteren Sukkubus
aus beiden Sichten in DE/EN/FR.

Bei einem normalen Rez mit anschließender öffentlicher ICE-Sortenwahl ersetzt
das bestätigte Ergebnis beide Schritte durch eine Meldung mit Kartenname,
Rez und gewählter Sorte. Die Projektion bindet dazu auch die Karteninstanz
und übernimmt Aktion, Zahlung und Kontext des ursprünglichen Rez. Während
eines Runs bleibt die Meldung in dessen eingerückter Gruppe; außerhalb eines
Runs gehört sie zum Seitenzug. Offene Wahlen bleiben sichtbar. Eigenständige
Zusatzfolgen und effektveranlasste Rezzes behalten ihre eigenen Einträge.
`apps/web/app/calibration-station-chronicle.test.tsx` prüft alle drei Sorten,
DE/EN/FR, beide Sichten, Kosten, Gruppierung und unveränderte Ereignisse.

Live-Chronik, Replay-Chronik und Aktionshinweise warten auf den erfolgreichen
Abruf des öffentlichen Titelkatalogs, bevor sie Ereignisse formatieren. Die
Chronik zeigt währenddessen einen lokalisierten Ladestatus und bei einem
fehlgeschlagenen Abruf einen sichtbaren Fehler. Ein noch fehlender Kartentitel
ist keine fehlende Engine-Ergebnisbindung. Die Bindungsprüfung bleibt nach
dem Laden unverändert streng. `chronicle-rez-catalog-readiness.test.tsx`
prüft den Lade-, Fehler- und Erfolgszustand mit nativen Rez-Ereignissen in
DE/EN/FR aus beiden Sichten und mit englischer Kartensprache.

Der Kartenauswahldialog zeigt die bekannte Quellenkarte sowie Aufforderung
und vorhandene Effekthinweise oberhalb der Karten. Die Auswahl nach dem
zusätzlichen Corp-Ziehen durch Strategic Planning Group erhält in der
ChoiceView den semantischen Key `corp_draw_extra_then_bottom_one`. DE/EN/FR
erklären, dass die gewählte Karte unter R&D kommt und die übrigen gezeigten
Karten in HQ gelangen. Die Bestätigung nennt die gewählte Karte und das Ziel;
das nummerierte Matchangebot erhält denselben Kontext. Die View-Projektion
verändert weder den Choice-Zustand noch die Auflösung oder den StateHash.

`corp_hand_archive_hq` projiziert die gewählten eigenen HQ-Karten als bekannte
`option.card` in die Korp-ChoiceView. Die Projektion prüft Quelle, Sequenz und
HQ-Zugehörigkeit. Das nummerierte Matchangebot behält diese Kartendaten;
der Runner erhält diese private Auswahl nicht. Pflichtanzahl, erlaubter
Verzicht und Reihenfolge stammen aus den strukturierten Choice-Vorgaben.

Die zusätzliche Nullkarten-Option besitzt eine gebundene Überlastungsquelle
und kein `option.card`. Sie wird ausdrücklich angeboten; eine leere Auswahl
bleibt der kostenfreie Verzicht. Die öffentliche HQ-Chronik benennt Beginn,
Verzicht, bezahlte Nullnutzung und den Tausch von einer oder zwei Karten in
DE/EN/FR aus beiden Sichten. Ein unterbrochener Draw bleibt als noch offen
benannt. Die Engine liefert dafür Nutzung, tatsächliche Bewegungszahl und
Fortsetzungsstatus; Kartennamen aus HQ werden dabei nicht veröffentlicht.

Gewöhnliche Choice-Kartenziele erhalten ihre `option.card` aus der bereits
erzeugten eigenen Spieleransicht. Die Projektion bindet eindeutige
`targetCardInstanceId`-/`sourceCardInstanceId`-Referenzen oder einzelne
Kartenwerte an dort als bekannt sichtbare Karten. Sie liest dafür keine
zusätzlichen Identitäten aus verdeckten Zonen. Besondere private Ansichten
behalten ihre bestehenden Quellen- und Zonenprüfungen. Auch nummerierte
Matchangebote behalten diese Kartendaten, etwa beim Abwerfen aus HQ, beim
Unterlegen aus dem Archiv, bei Rezzielen und bei Zahlungsquellen.

Die Zugriffsrücknahme nach HQ übernimmt den aktuellen Preis aus strukturierter
Choice-Metadatenbindung. Der gemeinsame Optionstyp `recover` erhält die gleiche
Präsentation im nativen und nummerierten Matchangebot. Beginn, bezahlte
Rückholung und Verzicht nennen öffentliche Quelle, getrashtes Ziel, Preis und
tatsächlichen Überlastungszustand. Die abgeschlossene Rückholung fasst
Trash und Entscheidung mit den jeweiligen Kosten zusammen. Bei der offenen
Archiv-Rückführung ersetzt das Ergebnis die Auswahl. Die normale Wartung
bleibt separat sichtbar. Nur die bereits
offene gewählte Archivkarte wird dabei benannt; andere HQ- oder F&E-Identitäten
werden nicht veröffentlicht. `apps/web/app/cold-storage-chronicle.test.tsx`
prüft DE/EN/FR aus beiden Sichten bis zur gerenderten Chronik.

Verteilte Entwicklungsmarker führen je Ziel eine `definitionId`; das
Verschieben führt `sourceDefinitionId` und `targetDefinitionId`. So können
auch zusammengesetzte Auswahltexte Namen übersetzen, ohne gedruckte Titel
oder codierte Auswahlwerte auszuwerten. Fehlende Identitätsbindungen werden
als Präsentationsfehler sichtbar. Fehlende Übersetzungen verwenden weiterhin
den originalen Kartentitel. Die Verteilungsoptionen führen außerdem Fort und
Rootposition, sodass auch gleichnamige Kopien unterscheidbar bleiben.
Öffentliche `counter_change`-Effekte binden Entwicklungsmarker über
`PublicCounterMutation` an die tatsächliche Menge, den Vorher-/Nachherstand
und die öffentliche Fort-/Rootposition. `targetCardDefinitionId` nennt nur
öffentlich bekannte Ziele. Verteilung und bezahlter Fort-Bonus verwenden
denselben Formatter; Angebots- und Zahlungsstatus bleiben separat gebunden.
Auswahlbeginn und vollständige Verteilung werden in DE/EN/FR gerendert;
die native und nummerierte Regression liegt in
`apps/web/app/parallel-sign-off-presentation.test.tsx`.

Für die Typzeile einer Karte benötigt auch der Untertyp RIP einen Eintrag in
`Cards.classification.subtype` aller drei Sprachen. Die Bezeichnung der
Marker in der Chronik und die gerenderten Vollkarten sind davon unabhängig.
`apps/web/features/cards/card-text-lines.test.ts` prüft alle Katalogeinträge.

Beim Setzen und Entfernen von RIP-Markern verwenden Kurztext und
Detailansicht die gemeinsame Bezeichnung für `rip` aus `counter-detail.ts`.
Die Detailansicht setzt den sichtbaren Eintrag aus `PublicCounterMutation`
zusammen. Ein isolierter Test von `formatSemanticChronicleEffect` erfasst
diese Ausgabe nur teilweise. `apps/web/app/rip-observed-doorway-chronicle.test.tsx`
prüft deshalb auch das gerenderte `ChroniclePanel` mit Ziel, Änderung und
Restbestand in allen drei Detailstufen und Sprachen aus beiden Sichten.

Leere Auswahlen werden nur bei `minSelections = 0` als Verzicht beschrieben.
Eine ausdrücklich angebotene Pass-/Ablehnungsoption bleibt auch dann gültig,
wenn genau eine Entscheidung gefordert ist. Die ICE-Rezzahlung nennt
Vorratsbeiträge nur freiwillig, wenn der normale Creditpool zusammen mit dem
automatischen Beitrag bereits ausreicht. Andernfalls nennt sie den noch
benötigten Mindestbeitrag aus der gemeinsamen Zahlungsquote.

Regressionsprüfungen umfassen alle deklarierten Choice-Präsentationskeys,
native und nummerierte Kartenoptionen, getrennte Oberflächen-/Kartensprache
sowie bekannte und verdeckte Referenzen. Der unbedingte Optional-Hinweis der
zusätzlichen HQ-ICE-Installation ist an einen Erzeuger mit Mindestanzahl 0
gebunden.

Die gebundene Classic-Runner-Tracewahl ohne gewählte Base-Link-Karte und mit einzigem Betrag 0 erhält in der Engine-Projektion die Kennung `classic_runner_bid_without_base_link`. DE/EN/FR erklären direkt bei der Wahl, warum vorhandene Credits allein keine Linkausgabe ermöglichen. Modern, Corp-Gebote, andere Betragswahlen und gewählte Base-Link-Karten erhalten diesen Hinweis nicht. Die Projektion verändert weder Choices noch GameState oder Replay.

Freiwillige Traces verwenden `optional_trace` als Promptkey und die
strukturierten Optionspräsentationen `trace` und `decline`. Der Tracewert
bleibt als öffentliche Metadaten auch im nummerierten Matchangebot erhalten.
Der Dialog erklärt in DE/EN/FR, dass erst nach Zustimmung Gebote folgen.
Die Chronik zeigt Angebot samt bereits erfolgter Auszahlung, ausdrückliche
Ablehnung, tatsächlichen Tracestart und reguläres Ergebnis. Der gemeinsame
Filter darf die Entscheidung nicht als allgemeines Auswahlereignis ausblenden.
Die native Renderprüfung aus beiden Sichten liegt in
`apps/web/app/incident-log-presentation.test.tsx`.

Die HQ-Agenda-Auswahl von Corporate Downsizing verwendet den Deskriptor
`scored_agenda_hq_shuffle_credits`. Die Engine projiziert den Creditfaktor aus
der gebundenen Fortsetzung als `hqAgendaShuffleCreditsPresentation` in die
eigene ChoiceView. Diese Anzeigefakten bleiben im nummerierten Matchangebot
erhalten, während die interne Fortsetzung dort entfernt wird. DE/EN/FR erklären
das freiwillige Vorzeigen an den Runner, die Credits je Agendapunkt und das
anschließende Zurückmischen nach R&D. Die UI liest dafür weder rohe Prompts
noch technische Source-Strings als Regelfakten.

Die freiwillige Handmischung nach einem erfolgreichen Run bindet ihre
öffentliche Quellenkarte über `sourceCardInstanceId` und
`sourceCardDefinitionId` an die ChoiceView. Der lokalisierte Dialog nennt
diese Karte. Indiscriminate Response Teams abgeschlossene Wahl veröffentlicht
`interventionDecision`; ihre Chronik bleibt sichtbar und nennt die tatsächlich
eingemischte und nachgezogene Kartenanzahl oder den ausdrücklichen Verzicht.
Verdeckte Runner-Kartenidentitäten werden dabei nicht veröffentlicht.

Die optionale Ziehfolge nach dem ersten erlittenen Schaden verwendet
`first_damage_draw` für Prompt und Optionen. `firstDamageDraw*` bindet
öffentliche Quelle, Auswahlbeginn, tatsächliche Ziehzahl und Verzicht.
Die Chronik ergänzt diese Ergebnisse zum auslösenden Schaden und zu
unterbrechenden Ziehsteuern oder Ziehersatz; deren Folgen bleiben sichtbar.
`first-damage-draw-presentation.test.tsx` prüft native Abläufe und nummerierte
Choices in DE/EN/FR sowie das gerenderte Panel aus beiden Spielersichten.

Die optionale Ziehfolge nach normaler Wartung verwendet
`normal_maintenance_draw` für Prompt und beide Optionen. Native und nummerierte
Angebote lesen denselben gebundenen Betrag. Öffentliche Ereignisse führen
Wartungsziel, auslösende Quelle, angebotene Anzahl, tatsächliche Ziehzahl und
Status (offen, abgeschlossen oder verzichtet). Mehrere Kopien bleiben
einzelne Entscheidungen; die Chronik kann Abschluss und nächste Auswahl im
selben Ereignis benennen. Unterbrechende Ziehsteuern und Ziehersatz behalten
Rez-/Creditkosten, Tags und die tatsächliche Ablagefolge in der Chronik.
`chronicle-choice-progress.test.tsx` prüft die generische Ziehfolge mit einer
im Test ergänzten Belohnung. `back-online-chronicle.test.ts` prüft in DE/EN/FR
aus beiden Spielersichten den Verschleiß durch Fremdwartung und den
anschließenden Bonus-Run von Wieder am Netz.
Ziehsteuer-Ergebnisse beziehen den Quellnamen aus der öffentlichen
Definitionsbindung und dem Präsentationskatalog; die Übersetzungsnachricht
enthält keinen festen Kartennamen. `just-a-small-favor-chronicle.test.tsx`
prüft Creditgewinn, tatsächlichen Nachzug und beide Steuerentscheidungen im
gerenderten Panel in DE/EN/FR aus beiden Sichten.

Die Wertungswahl zwischen Kartenziehen und einer Nicht-Agenda-Installation
verwendet `corp_score_draw_or_install`. Native und nummerierte Optionen
unterscheiden Ziehzahl, eigene HQ-Karte, Fort, Preis und Node-Ersatzposition.
Öffentliche `scoreBuild*`-Ergebnisfelder nennen die gewertete Quelle,
Auswahlbeginn, tatsächliche Ziehzahl beziehungsweise Installation mit Fort und
Preis. Verdeckte Kartenidentitäten bleiben privat. Die Chronik zeigt auch
die aufgelöste Choice ausdrücklich an; DE/EN/FR und beide Sichten werden mit
dem gerenderten Panel geprüft.

Normale Runner-Wartung veröffentlicht `normalMaintenancePayment` mit
freien Credits und getrennten Quellenbeiträgen, Restbeständen und Selbsttrash.
Die gemeinsame Aktionsdarstellung unterscheidet jede freiwillige Aufteilung,
auch gleichnamige Kopien, in nativen und nummerierten Angeboten. Die normale
Chronik nennt Ziel, Quellenzahlung und Trashfolge bereits im einfachen Modus
in DE/EN/FR. Auch wenn eine anschließende Ziehwahl den Eintrag konkretisiert,
bleiben Zahlung, Restbestand und Selbsttrash im sichtbaren Titel erhalten.
Die gerenderte Regression liegt in
`apps/web/app/for-the-next-breakdown-presentation.test.tsx`.

Optionale bezahlte Zugriffseffekte veröffentlichen im gemeinsamen Accesspfad
die Zahlungsfähigkeit und den geforderten Betrag. Die Chronik nennt die
bekannte Quelle, die noch offene Korpentscheidung oder die nicht mögliche
Zahlung. Zahlung, Verzicht und tatsächlicher Schaden behalten ihre bisherigen
Ergebnisowner. Ein Selbsttrash als Aktivierungskosten erscheint auch im
einfachen Chronikmodus als Ergebnis neben dem tatsächlichen Nachzug.

Reine aktivierte Zieheffekte führen `cardImplementationEffectKind: draw_cards`
und ihre Ziehzahl im LegalAction-Angebot. Zusammengesetzte Effekte erhalten
diese Kennung nicht. Die gemeinsame Aktionspräsentation verwendet daraus
einen DE-/EN-/FR-Ziehtext und nennt gegebenenfalls den Selbsttrash;
native und nummerierte Angebote verwenden denselben Pfad. Die gerenderte
Regression `apps/web/app/sealed-shipment-presentation.test.tsx` prüft diese
Darstellung und die Zugriffsergebnisse aus beiden Spielersichten.

## Untertyp bei verzögerter Installation

The Shell Traders verbindet bei `choose_icebreaker_subtype_on_install` jedes
legale Installationsziel mit jeder zulässigen Erstwahl. Die öffentliche
Zieloption trägt `delayedInstallSubtype` und `targetDefinitionId`. Der
Runner wählt beides zusammen. Auch eine anschließende Speicherwahl erhält
die Bindung. Abgerechnet wird genau ein letzter Counter mit der tatsächlichen
Installation. Die spätere kostenpflichtige Änderung ist eine eigene Aktion.

Die Chronik unterscheidet `delayedInstallChoiceOpened` und den installierten
Typ `delayedInstallSubtype`. Quelle und Ziel sind bereits öffentlich.
`apps/web/app/shell-traders-subtype-presentation.test.ts` prüft die nativen
und nummerierten Optionen sowie beide Sichten in DE, EN und FR.

## Linkzahlungen und wiederkehrende Vorräte

`trace_link_payment` zeigt die aktuelle bekannte Zahlungsquelle und ihre
angebotenen Beträge in DE/EN/FR. Die Chronik unterscheidet Auswahlbeginn,
vorläufige Quellenanteile und den vollständigen Zahlungsbeleg
`traceLinkCreditPayments`. Erst die erfolgreiche Zahlung nennt verbrauchte
Credits und Restbestand je Kopie; ein leer bezahlter Vorrat bleibt sichtbar.
Blind-Anteile erscheinen erst nach dem Reveal. Die normalen Installations-
und Zugbeginnereignisse nennen Erstbefüllung beziehungsweise tatsächlich
ergänzte Credits auch im einfachen Chronikmodus. Das gilt auch bei Installationen
aus Zieheffekten (`drawInstallStatus: installed`): Der gemeinsame
`chronicleEventSupplement`-Owner behält den zusammengeführten
`add_hosted_credits`-Beleg trotz `hostedCreditsAdded` im Installationsergebnis.
Der native Nachweis aus beiden Spielersichten steht in
`apps/web/app/return-channel-chronicle.test.tsx`.

## Bezahlter Mehrfachbruch

Die Chronik liest Einzel- und Mehrfachbruch aus den öffentlichen
`subroutineIndexes`, der bekannten Breaker- und ICE-Definition und dem
aufgelösten Gesamtpreis. DE/EN/FR nennen Quelle, Ziel und die tatsächlich
gebrochenen Subroutinen. Fehlende oder ungültige Mehrfachbruchbindungen
scheitern ausdrücklich. Kartenmenü und Aktionsliste verwenden die gemeinsame
ICE-Zielpräsentation und unterscheiden die gebundenen Indexkombinationen.
`apps/web/app/tuning-fork-presentation.test.tsx` prüft native und nummerierte
Menüs sowie gerenderte Stärke-, Einzel- und Doppelbrüche aus beiden Sichten.

## Gates und begrenzte Nacharbeit

`apps/web/features/chronicle/chronicle-card-references.test.tsx` enthält vier
veraltete Erwartungen an „Keeper“ bei deutscher Kartensprache; die aktuelle
Präsentation heißt „Hüter“. Diese vier Erwartungen scheitern auch ohne die
Zusammenfassung mehrstufiger Kartenaktionen und bleiben als unabhängige
Testnacharbeit offen.

Die sichtbare Maintenance-Navigation und ihre Übersetzungsbindung liegen in
`apps/web/app/maintenance/maintenance-shell.tsx`. Das I18N-Quellgate und der
Oberflächeninventartest prüfen diese Client-Komponente. Der umgebende
`layout.tsx` bindet sie ein und liefert die serverseitigen Metadaten.

`check:i18n` prüft gleiche Message-Keys in drei Sprachen und die im Gate
inventarisierten Oberflächen: JSX-Literale, ausgewählte sichtbare Attribute,
unmittelbare `setNotice`-Literale sowie die gemeinsame Issue-Darstellung
in Decksummary und lokalem Matchstart. Eine vollständige dynamische
Datenflussanalyse ist das nicht. Neue Nutzerflächen benötigen weiterhin
einen geprüften Producer-/Consumer-Vertrag.

Die bestehende `i18n-exceptions.json` erlaubt privilegierte Debug-/Katalog-
Diagnosen und gedruckten Karteninhalt. Die normale Deckvalidierung ist keine
Ausnahme und wird auch nicht nachträglich als solche eingetragen.

Der konkrete Umsetzungsschnitt ist abgeschlossen: strukturierte Codes mit
side-sicheren Parametern im bestehenden Deck-Owner, ein gemeinsamer Formatter
für DE/EN/FR und die beiden normalen Consumer. Das fokussierte Gate verhindert
nun rohe Validierungsarrays an diesen Consumers. Der genaue Vertrag steht in
[Deckformat-Validierung](../deck-library/format-validation.md).
Ein generelles Verbot englischer Engine-Strings würde dagegen
technische Diagnose und Karteninhalt falsch behandeln und wird nicht eingeführt.

Regeln, LegalActions, Sichtbarkeit, RNG, Match-StateHash und Replay bleiben
unberührt. Snapshot-Validierungsmetadaten sind keine zweite Regelautorität;
aktuelle V0-Fixtures dürfen bei einer Vertragsumstellung neu erzeugt werden.

## Freiwillige Tags gegen Credits nach Runerfolg

`successful_run_tags_for_credits` präsentiert die beiden unabhängigen
Engine-Beträge und den Verzicht im nativen sowie im nummerierten Angebot.
Die öffentliche Runprojektion überträgt ausschließlich Quellenidentität,
Angebotsbeträge, Auflösungsstatus und tatsächlich erhaltene Tags und Credits.
Auswahlbeginn, Annahme mit offenem Vermeidungsfenster, Verzicht, Vermeidung
und Auszahlung bleiben in der Chronik sichtbar. Eine folgende Kopie darf im
selben Ereignis ihr neues Angebot nennen. Karten aus den noch ausstehenden
Zugriffen bleiben verdeckt. Die gerenderte Regression
`apps/web/app/an-open-tab-presentation.test.tsx` prüft DE/EN/FR aus beiden
Spielersichten; die Karte selbst besitzt nur ihre gebundenen DE-/EN-Texte.

## Örtliche Rücknahme nach Runerfolg

`corp_root_to_hq` zeigt der Korp ihre legalen eigenen Kartenziele und den
vollständigen Überlastungs-/Creditpreis; eine leere Auswahl ist kostenfreier
Verzicht. Für die offene Rücknahme veröffentlicht die Engine mit
`corpRootToHqOpenedServerId` das Fort des Angebots. Die Antwort trägt
ihr eigenes `corpRootToHqServerId`. Nur bei gleicher Quelle und gleichem
Fort entfällt die Frage. Beim Verzicht bleibt das Fort sichtbar, sofern es
nicht schon die Rungruppe bezeichnet. Die Chronik nennt bei Rücknahme
Quelle, Fort, Root-Position, tatsächlich bezahlte Credits und die
fortgesetzten Zugriffe. Unbekannte Zielnamen, Typen und interne
Instanz-IDs werden nicht veröffentlicht. Mehrere Entscheidungen im selben
Übergang behalten getrennte Quellenbindungen. Die gerenderte Regression in
`apps/web/app/back-exit-chronicle.test.ts` deckt DE/EN/FR und beide Sichten ab.

## Unterbrochene Creditgewinne

`PublicEventPayload.creditGainReplacement` führt eine neu geöffnete
Investment-Firm-Auswahl getrennt vom tatsächlich abgeschlossenen Gewinn.
Eine Auflösung kann gleichzeitig den nächsten Gewinn öffnen. Die Engine
bindet jeweils Choice, angeforderten Betrag und öffentlich bekannte Quelle;
das Ergebnis nennt liquide, umgeleitete, gehostete und zur Schuldentilgung
einbehaltene Credits sowie das bekannte Anlageziel. Verdeckte Quellidentitäten
und die ICE-Bedingung von Sicherheit zahlt sich aus werden nicht veröffentlicht.

Bei gewerteten Agenden verwenden Vorschau und Ausführung dieselbe
Quellbindung. Eine offene Verteilung hat noch keinen Wert für
`gainedCredits` oder `onScoreGainCredits` und keinen abgeschlossenen
Gewinneffekt. Der endgültige Poolzugang kann auch null betragen.
Bei einer Aufdeckaktion bleibt die Zahl der aufgedeckten ICE zusammen
mit der öffentlichen Agenda sichtbar, auch wenn die Chronik die
Verteilungsfrage nach der Abrechnung ausblendet. Die native Prüfung
[Agenda-Gutschriften](../../../apps/web/features/chronicle/model/scored-agenda-credit-gain.native.test.ts)
verfolgt diese Fälle in beiden Spielersichten und allen drei Sprachen.

Der semantische Chronikformatter und das gerenderte ChroniclePanel zeigen
Beginn, Verzicht, Teil- und Vollumleitung in DE/EN/FR aus beiden Sichten.
Eine offene Verteilung ist keine Gutschrift. Nach dem Lieferabgleich
prüft `chronicleSequencePresentation` das sichtbare Fenster vor der
Verdichtung. Nur eine durchgehend belegte Auflösung entfernt die zugehörige
Frage. Die auslösende Handlung und die Abrechnung bleiben sichtbar, auch
wenn dieselbe Aktion eine neue Frage eröffnet. Beim Verzicht bleibt das
Anlageziel erkennbar. Beim Ausspielen einer Operation erscheinen zuerst
die Handlung und die abgeschlossenen Effekte, dann die Verteilungsfrage.
Die Frage wiederholt die bereits genannte Quelle nicht. Der Tresor nennt
Herkunft und Aktionskosten auch bei einer Operation mit eigener
Kostenaufteilung. Die Zahlung erscheint einmal.
`chrysalid-matrix-vault-operations.test.tsx` prüft Kartenzug, Verteilung,
beide Auszahlungen und den Erzwungenen Rückruf.
Für Gewinn und Entnahme gilt dieselbe
[Reihenfolge der Belege](chronik-rework/Ablaufvertrag.md#umsetzung-im-sichtbaren-fenster).
Die gemeinsame Verarbeitung umfasst diese beiden Entscheidungen. Für
weitere Zahlungen und Folgeentscheidungen gelten die jeweiligen
fachlichen Leser. Die Gegenproben stehen in
`apps/web/features/chronicle/chronicle-credit-gain-window.test.tsx` und
`apps/web/features/chronicle/chronicle-withdrawal-window.test.tsx`.
Die native Regression liegt in
`apps/web/app/maintenance-window-security-pays-chronicle.test.ts`.

## Bestätigung aufgedeckter ICE

Die Bestätigungsansicht für Ice and Data’s Guide to the Net zeigt die
öffentlichen ICE-Definitionen in der Reihenfolge der aufgedeckten Server.
Jede Position behält ihre eigene Karte, auch bei gleicher Definition. Auf dem
Spielbrett werden die öffentlichen Positionen nur während der offenen Ansicht
und in der zum Ereignis gehörenden Zustandsversion aufgedeckt. „Gesehen“
bestätigt die Ansicht lokal.

## Lieferungen der Spielchronik

Für eine Partie und eine Sicht gilt der angenommene Vollstand mit seinen
angeschlossenen Deltas oder der aktuelle Replay-Ausschnitt. Nach Undo ersetzt
dieser Verlauf den bisherigen. `chronicleDeliveries` prüft ihn vor der ersten
Zusammenfassung. Ein gesondertes Anzeigefenster darf aus dem übergebenen
Zugkontext auswählen. Beide Eingaben gehören zur selben Sicht.

- Die erste Lieferung bestimmt die Reihenfolge. Die öffentliche Identität
  aus `historyRevision` und `eventId` erlaubt identische Wiederholungen auch
  später im Fenster. Verschiedene IDs behalten eigene Belege. Ein älterer
  Anfang mit neuerem Ende bleibt gültig. Eine zusammengefasste Darstellung
  behält die Identität des Anfangs.
- Nur bei wiederholter Identität die öffentlichen Fakten einschließlich der
  geordneten Folgen vergleichen. Die Feldreihenfolge eines JSON-Objekts
  ist unerheblich. Bei sonst gleicher Lieferung kann das von
  `visibleEventTail` ergänzte Paar `chronicleTurnNumber` und
  `chronicleTurnSide` erhalten bleiben. Der Zugkontext entsteht vor der
  Verdichtung. Ein nachgelieferter Beleg gilt auch rückwärts innerhalb
  desselben lückenlosen Zuges. Ohne Zugnummer kann `nextTurnSide` die
  Seite für nachfolgende Handlungen belegen. Das Journal bleibt unverändert.
- Abweichende Fakten (`conflicting_delivery`), gemischte Historien
  (`ambiguous_history`) oder eine Auswahl außerhalb des angenommenen
  Verlaufs (`outside_history`) sperren die Projektion des widersprüchlichen
  Fensters. Die Diagnose enthält Code und öffentliche Identität. Die
  Oberfläche zeigt eine übersetzte Fehlermeldung ohne Ereignisinhalt.
  Lücken allein sind zulässig.

### Aktionshinweise und Schaden

`actionCueWindow` verwendet dieselben angenommenen Lieferungen für die
Aktionshinweise, ihre Geräusche und Schadensanzeigen. Beim Einstieg ist
die letzte Identität die Ausgangsposition. Ein angeschlossener Verlauf
liefert nur jüngere Ereignisse. Fehlt der bisherige Endpunkt, erhält die
Anzeige ausschließlich Ereignisse aus neueren Revisionen. So bleibt der
gültige Anfang als Kontext für eine spätere Auflösung verfügbar. Eine
Rücknahme allein spielt keine früheren Aktionen erneut ab.

Chronik und Aktionshinweise verwenden dieselben öffentlichen Folgen.
Ob eine Wahl einen sichtbaren Eintrag hat, ergibt sich aus dem aufbereiteten
Ergebnis. Eine leere Antwort auf eine geschützte Folge erzeugt keinen
zusätzlichen Hinweis oder Wahlton. Hat allein der Zugriffsschaden einen
eigenen Beleg, bleibt sein Hinweis erhalten. Die Schadensanzeige steuert
den Ton. Eine Zugriffsquelle oder ein Marker allein belegt keine Zahlung.
Für die Zahlung oder den Verzicht ist die öffentliche Entscheidung maßgeblich.
Bei `remove_all_source_advancement` enthält `accessAdvancementCost` die Zahl
der angebotenen Entwicklungsmarker vor der Entscheidung und beim Auflösen.
Der Kreditpreis bleibt null. Die Quittung verbindet die gebundene öffentliche
Entfernung aller Marker mit dem unmittelbar folgenden tatsächlichen
Kreditverlust des Runners. Andere Effekte bleiben eigenständig.
Bei gebrochenem ICE ergänzt die Markerwahl oder der Markerbestand den
abgeschlossenen Zugriff einschließlich der gewonnenen Agendapunkte.

`formatChronicleEffectItems` kennzeichnet Taggewinne mit ihrer Menge
und Zugriffsschaden mit seiner Art. Begegnungskosten tragen ihren
Zahlungsstatus. Damit kann `deriveOpponentActionCues` Symbol, Zahl
und Ton unabhängig von der Sprache auswählen. Bei „Offene Rechnung“
trägt die bestätigte Wahl den Taggewinn, wenn sie die Folge bereits
beschreibt. Öffnet die Antwort zugleich eine weitere Frage wie bei
„Bitte ausweisen“, bleibt die Antwort die Quelle von Symbol und Ton.
`beforeAccessDetail` zeigt im selben Eintrag auch eine folgende Frage,
die Rücknahme nach HQ und die Zugriffsgrenze, soweit öffentlich belegt.
Nur die zugehörige Antwort entfernt die offene Frage. Ein passender
Runkopf übernimmt das Fort. Das prüft
`app/identification-please-chronicle.test.tsx` für Annahme und Verzicht.
Eigenständige Taggewinne behalten jeweils ihre eigene Menge. Am
Zugwechsel bleiben bestätigte Tag- und Präventionsbelege unabhängig vom
reinen Übergang. Der gemeinsame Receipt-Reader bindet die öffentliche
Effektidentität, bekannte Quelle und die handelnde bzw. betroffene Seite
vor der Hinweisfilterung; die primäre Aktion besitzt weder diese zusätzliche
Marke noch erneut deren Ton. Öffnung, tatsächlicher Tag, automatisch
verhinderter Tag und Einmalverbrauch bleiben getrennt. Bei ausgeschalteten
Hinweisen bestätigt derselbe Ergebnisowner die tatsächlichen Tagzugänge
über den direkten Audiopfad, nicht nochmals über das flache Ereignisfeld.
Eine tatsächliche eigene Kontobewegung behält im schwebenden Modus den
bestehenden Kontohinweis; dessen Primärcue erhält keinen zweiten Tagbadge
oder Tagton. Die unabhängige Tagquittung bleibt dafür allein zuständig.
Die Ziehgebühr erscheint bei einer Installation oder Wartung
ebenfalls nur einmal. Das prüfen `app/action-cues.test.ts` und
`app/an-open-tab-presentation.test.tsx` im Webpaket.

Bei Basisaktion und Pflichtziehen zählen die nachgewiesenen Karten
(`corpRdDrawnToHqCount` oder `drawnCount`) für das Ziehgeräusch.
Die gewünschte Anzahl oder eine offene Korp-Auswahl genügt dafür nicht.
`confirmedCorpDrawReplacement` liefert bei der Antwort dieselbe Ziehzahl
für Text und Ton einschließlich der danach zurückgelegten Karte.
Ein bereits gebundener `draw_cards`-Effekt trägt den Ton selbst.
Weitere Ziehungen bleiben erhalten. Pro Ereignis erklingen höchstens
fünf Ziehgeräusche. Ein zusätzlicher Creditgewinn bleibt hörbar.

Nach einer Schadensverhinderung nennt die Schadensanzeige die
veröffentlichte Ursache aus `eventModificationCauseDefinitionId`.
Die benutzte Schutzkarte führt die Abwehr aus. Bei Zugriffsschaden
mit geschützter Quelle genügt der Zugriffsgrund allein nicht, um
den Kartennamen anzuzeigen. Ohne öffentliche Zuordnung bleiben
zulässige Schadensangaben sichtbar und die Quelle anonym. Die
Gegenproben stehen in `app/sealed-shipment-presentation.test.tsx`
und `app/chronicle-access-source-visibility.test.ts`.

Die Revision gehört zum Hinweisschlüssel. Eine eigenständige Folge
verwendet zusätzlich die ID ihres Chronikeintrags. Eine Schadensbestätigung
und ihre Zuordnung zu einem Zugriff gelten nur bei gleicher öffentlicher
Ereignisidentität. Eine widersprüchliche Lieferung bewegt die letzte
gültige Position nicht. Solange der Katalog noch lädt, bleiben bereits
abgespielte Quittungen an der bestätigten öffentlichen Identität gebunden.
Nach einer Rücknahme behalten unbestätigte Zugriffe und Schäden des
gültigen Anfangs ihren Platz. Aus dem Fenster gerückte ältere Ereignisse
bleiben bis zur Bestätigung erhalten.

## Zuggrenze in der Spielchronik

`completeDiscardPhase` veröffentlicht `nextTurnSide` erst beim tatsächlichen
Wechsel. Eine Zahlung für zwei Runs, eine offene Reaktion und ein noch
ausstehender Abwurf gehören zum bisherigen Zug. Das gilt auch für den
abschließenden Eintrag selbst. Die Engine kennzeichnet nur die während des
neuen Zugbeginns angefügten Wirkungen mit `atTurnStart`. Die beginnende
Seite kann vom Empfänger der Wirkung abweichen.

Serverpräfix, Live-Ausschnitt und Web-Replay verwenden den gemeinsamen
Cursor in `packages/shared/src/chronicle-turn-context.ts`. Die Korp beginnt
mit Zug 1. Der Cursor rückt nach dem markierten Ereignis einmal weiter.
Im Ereignis selbst gehören die markierten Wirkungen und die geöffnete
Zugbeginnwahl bereits zum nächsten Zug, auch innerhalb eines Runabschlusses.
Das gilt auch für eine einzelne Entnahme ohne vorgelagerte Reihenfolgewahl.
`turnStartSide` ordnet diese Frage und die Frage nach der Reihenfolge dem
neuen Zug zu. Der Abwurf oder das Zugende bleibt bei der bisherigen Seite.
`chrysalid-matrix-aubrey-run-pair.test.tsx` prüft beide Archiv-Runs im
Runner-Zug 2 einschließlich Wiedereinstieg ab dem ersten Run und Pflichtzug
der Korp. Die Tests für Zugbeginnreihenfolge und Einkommen prüfen den
unmittelbaren und den durch Abwurf verzögerten Wechsel.

## Fortangaben und Begegnungskosten in der Chronik

Im Panel bezeichnet `runGroupServerId` das Fort der sichtbaren
Run-Überschrift. Stimmen die öffentlichen Fortkennungen überein, genügt
dieser Ort bei Runbeginn, Fortsetzung, Begegnungsgebühr, Rückkehr zum
äußersten ICE und Abbruch. Fehlt bei der Fortsetzung oder beim Abbruch
eine eigene Ortsangabe, bezieht sich die Aktion auf den angezeigten Run.
Eine bloße Ortsbezeichnung ohne Kennung bleibt erhalten. Wurf, Position,
Abbruchpreis, offene Finanzierung und tatsächliche Zahlung bleiben lesbar.
Ein Einzelereignis, ein Ausschnitt ohne Runbeginn und ein Aktionshinweis
brauchen ihren eigenen Ort. Ein Rez in einem anderen Fort nennt die
Position der aktivierten Karte. Den Zahlungsvorgang bindet allein
`encounterTaxServerId` an das angegriffene Fort. Eine Umleitung eröffnet
eine neue Gruppe. Kartennamen und andere Ortsangaben bleiben erhalten.

Bei einem aktivierten oder vorausbezahlten Start bindet die Chronik
Start und Wurf an dieselbe Run-ID. Die Überschrift nennt das tatsächliche
Ziel. Eine abweichende Ansage bleibt in der Meldung. Das gilt auch beim
Wiedereinstieg ab dem Einzug. Das Angebot vor einer noch ausstehenden
Finanzierung hat seinen eigenen Ort. Ein abgeschlossener Einzug verknüpft
die Kartenaktivierung nur im lückenlosen Verlauf mit dem Run-Kopf.

Bei einem Ereignis, einer ICE-Wahl oder einem Pflicht-Run nach Installation
steht das angegriffene Fort ebenfalls im Run-Kopf. Bei einer Umleitung
gehört die Position des gewählten ICE zum angesagten Fort. Bei Wechsel
oder sofortigem Abbruch entfällt der Ausblick auf Rez und automatisches
Passieren. Nur der zugehörige Start und Wurf gehen im Haupttext auf.
Der Wurf wiederholt auch im Einzelhinweis kein bereits genanntes Ziel.
Ein Schadenspreis beim Ausspielen steht vor dem Wurf. Eine anschließende
Zahlungsforderung ergänzt den Start nach dem Wurf. Nur das Ende des
gerade erzeugten Runs darf dessen Gruppe schließen und das zugehörige
Tonsignal auslösen.
Weitere Starts bleiben einzeln erkennbar. Ein gleichzeitiger geschützter
Archivzugriff erlaubt im Titel nur die öffentliche Quelle der Pflichtaktion,
keine Kartendetails aus dem Zugriff. Auch das Tonsignal unterscheidet
bei der Pflichtaktion Beginn, Sofortabbruch und sofortigen Erfolg.

Bei einer reservierten Aktion beschreibt der Titel aus
`reserved-run-start.ts` die ausgegebene Aktion, ihre Quelle und ihre
Einschränkungen. Bei unmittelbarer Zahlung mit einem Stärkemarker
steht der Verlust eines Breakers durch negative Stärke vor dem Wurf.
Die zugehörige Folge `negative_installed_breaker_trashed` ist damit
vollständig dargestellt. Wenn die Auswahlzeile zugunsten der Ergebnisse
entfällt, zeigt die Chronik den Verlust als eigene Folge nach dem Marker.
Beide Darstellungen verwenden denselben öffentlichen Beleg.
Beim Creditverlust zu Run-Beginn gilt die
Reihenfolge der öffentlichen Belege für Verlust und Wurf, auch wenn
der Run sofort endet. Das gilt ebenso für aktivierte Runs.
Die Ansage bestimmt, für welches Fort die Aktion ausgegeben wurde. Der Run-Kopf
benennt das tatsächlich angegriffene Fort. Bei einem Zielwechsel bleiben
beide sichtbar. Beim Programm für verschiedene Forts gelten Nummer und
Restzahl für die Ansage. Ein alleinstehender Hinweis oder ein anderer
Run-Kopf lässt die vollständige Ortsangabe im Text stehen.

Die reine Run-Aktion wird erst nach Abschluss einer etwaigen
Finanzierung als genutzt gemeldet. Die öffentliche Fähigkeit
`gain_run_only_action` belegt zusammen mit `mandatoryRunOnlyAction`
und `mandatoryRunSourceDefinitionId` die Pflichtaktion. Für die
freiwillige Zusatzaktion gelten `sourceDefinitionId` und das
gemeinsame Limit `runSpendingCap` für Icebreaker und Link-Erhöhungen.
Die Reihenfolge ist Aufpreis, Nutzung der Zusatzaktion, gegebenenfalls
Wurf. Ein Kartenname im Aktionslabel belegt
keine Zusatzaktion.

Beim Start eines optionalen Bonus-Runs bezeichnet
`optionalBonusRunSourceDefinitionId` die Quelle des Runs im Text und
im Kartenverweis. Der Beleg steht nach einer möglichen Startgebühr
und vor dem Wurf. Die Meldung nennt den Start ohne Aktionsverbrauch
auch bei sofortigem Ende. Bei einem gleichzeitig geschützten Zugriff
bleibt der Eintrag als `redacted` gekennzeichnet. Nur der unabhängig
belegte Kartentitel der Bonusquelle wird über `publicTitleSource` im
Titel und im Aktionshinweis verlinkt. Aus dem Zugriff oder dem übrigen
Kartenkontext stammen weder ein Link noch sichtbare Kartendetails.

Erst bei offener Entscheidung erscheint das Angebot. Der Text lässt
offen, ob der Runner die Voraussetzungen für einen Start erfüllt.
Ein neues Angebot nach Run-Ende hat einen eigenen öffentlichen Eintrag
und Hinweis. Beides bleibt auch neben einem geschützten Zugriff und bei
einem sofort beendeten Bonus-Run mit einer anderen Quelle sichtbar.
Der Hinweis `bonus_run_offer` überlässt den Aktionston dem
auslösenden Ereignis. Ein Wartungsangebot steht bei der Wartung.
Bei Verzicht nennt die Chronik die belegte Quelle. Nur ein Verzicht
mit `bonusRunDecline.afterRun` setzt die abgeschlossene Run-Gruppe fort.
Auch bei einem Aufschub bis zum Verfall eines Pflicht-Runs oder einer
Sequenz gehören Angebot und Verzicht zum letzten sichtbaren Run dieses
zusammenhängenden Zugabschnitts. Bei einem Ausschnitt ohne Run-Kopf
bleibt die Entscheidung im Zug.

Beim Run-Paar am Zugende erhält jeder Start einen eigenen Kopf, auch
wenn beide Runs dasselbe Fort angreifen. Die Ordnungszahl bleibt beim
Start und beim getrennten Ergebnis sichtbar. Bei einem sofortigen Ende
folgt der Ausgang nach Wurf und Zahlungen. Erst der Abschluss des Paars
benennt die Aktionsschuld. Ein isoliertes Ergebnis nennt sein Fort.
Bei einer Umleitung bleiben Ansage und tatsächliches Ziel unterscheidbar.
Fällt das Ergebnis mit einer Auswahl zusammen, stehen die Entscheidung
und ihre tatsächlichen Kosten vor dem Ausgang und der Aktionsschuld.
Eine angebotene Umleitung und der Verzicht darauf verwenden das Fort
im passenden Run-Kopf. Nach einem Wechsel nennt die Entscheidung den
Ausgangsort und der neue Kopf das Ziel. Der Einzelhinweis nennt beides.
Ein gemeinsamer Eintrag für Zugriff und Diebstahl oder Trash lässt die
Ortsangabe nur bei übereinstimmender Fortkennung im Kopf weg. Position,
Karte und Ergebnis bleiben sichtbar.

Bei `deflect_run` benennt die Chronik die Wahl der Korp, ihren Preis
und die spätere Entscheidung getrennt. Auch ein obligatorisches Ziel
ohne Zahlung, ein automatischer Wechsel und eine ausgebliebene Umleitung
sind unterscheidbar. Panel und Aktionshinweis verwenden dafür
`model/deflection.ts`. Die Gruppenüberschrift trägt das gewählte Fort.
Ein einzelner Hinweis nennt das Ziel im Text und markiert dieses Fort.
Während der offenen Entscheidung, nach Verzicht oder bei einer Blockade
steht das bisherige Fort im Einzeltitel. Der Hinweis auf die ausstehende
Wahl nennt die Korp. Die KI-Angaben der auslösenden Runner-Aktion gehören
nicht zur Entscheidung der Korp.
Die aktuelle Karte auf dem Brett ist kein Nachweis für das auslösende
Exemplar. Der [öffentliche Beleg](../engine/public-event-payload-architecture.md#bezahlte-run-kosten)
enthält den Grund, wenn die Umleitung nicht möglich war.

Die Zahlung für eine Begegnung ist eine Wirkung des Runners, auch wenn
sie aus einer Aktion der Korp folgt. Der Eintrag nennt Quelle, ICE und
die tatsächlichen Anteile des Einzugs. Die Position der unmittelbaren
Run-Fortsetzung gehört dann zur Begegnung. Andere Ergebnisse wie der Rez
der Korp bleiben gesondert sichtbar. Eine offene Bankfinanzierung weicht
erst bei passender Fensterkennung, Gebühr, Quelle, ICE und Fort im
lückenlosen Ausschnitt der Zahlung. Ein unbezahlbarer Eintritt beendet
den Run. Der Preis ist kein Beleg für die Höhe des Fehlbetrags.
Bei sofortiger Passage bezeichnet die Zielposition der Weiterbewegung
das nächste ICE. Die Zahlung betrifft die gerade passierte Position.
Die Definition der Gebührenquelle erlaubt keinen Rückschluss auf ein
bestimmtes Exemplar im heutigen Spielfeld. Der schwebende Hinweis
übernimmt die öffentlichen Kontostände, wenn er die bloße Fortsetzung
ersetzt. Bei gleichzeitig sichtbarem Rez erscheinen sie nur einmal.

## Zugbeginnreihenfolge

Runner- und Korp-Zugbeginnwahlen liefern `presentationKey: turn_start_order`.
Aktionsfläche und nummerierte Angebote zeigen in DE/EN/FR den konkreten
Auftrag zur Effektreihenfolge; die allgemeine Feldkartenauswahl ist dafür
keine passende Beschriftung. Die lokalen Reihenfolgepräferenzen verändern
nur die Einreichung derselben angebotenen Choice-Aktion.

Die öffentliche Choice-Projektion kennzeichnet eine offene
`runner_start.order` mit `runnerStartOrderOpened`, bekannten
`runnerStartOrderSourceDefinitionIds` und der Zahl verdeckter Quellen.
Nur offenliegende Quellen veröffentlichen ihre Definition; insbesondere
private verzögerte Agenden behalten ihre verdeckte Identität. Fehlende
Quellen- oder StateVersion-Bindungen scheitern sichtbar.

Der gemeinsame Chronikformatter erzeugt für beide Seiten einen eigenen
öffentlichen Auswahleintrag mit der wählenden Seite und den bekannten Quellen.
Dieser gehört am Zugwechsel bereits zum beginnenden Zug, auch wenn die Wahl
im vorherigen Zugende oder Abwurfereignis entsteht. Die eigentliche Zugende-
beziehungsweise Abwurfmeldung bleibt beim abgeschlossenen Zug. Die native
Regression `turn-start-order-chronicle.test.tsx` prüft DE/EN/FR aus beiden
Sichten, offene und aufgelöste Wahlen sowie einen begrenzten Ereignisausschnitt
mit gespeichertem Zugkontext. Die öffentliche Öffnung bindet
`turnStartOrderOpened` an Seite und StateVersion; `turnStartOrderResolved`
bestätigt genau diese Auswahl. Die Chronikprojektion entfernt danach deren
Frage, auch wenn dasselbe Ereignis bereits eine neue Reihenfolgefrage trägt.
Andere Ergebnisse desselben Ereignisses bleiben sichtbar. Die normalen
Credit-Effekte nennen jede auszahlende Quelle und ihren tatsächlichen Ertrag.
`lena-pays-on-time-chronicle.test.tsx` prüft Öffnung,
Auflösung und ausbleibende Zahlung im gerenderten Panel aus beiden Sichten,
einschließlich beider getrennt benannten Auszahlungen automatisch aufgelöster
Lena-Kopien ohne zusätzliche Auswahlmeldung.

Benachbarte, vollständig öffentliche Zugbeginn-Gewinne verschiedener Kopien
derselben Definition erscheinen als eine Summenzeile mit aufklappbaren
Einzelereignissen. Die Zusammenfassung liest Beträge und Fortbindungen aus
`resolvedEffects`, nie aus dem aktuellen Kartenbestand. Direkte Gewinne
(`gain_credits`) und Entnahmen von einer Karte (`take_hosted_credits`)
bleiben getrennt. Bei Entnahmen zeigen die Einzelheiten auch den
veröffentlichten Restbestand. Die Zusammenfassung überschreitet
weder Zahlungen und andere Wirkungen noch Zug- oder Ereignislücken. Zwischen
zwei Ereignissen ist zusätzlich die aktuelle gebundene Reihenfolgeauflösung
erforderlich. Die normale Pflichtziehung bleibt ein eigener Eintrag.

`scoredAgendaStartDrawOpened` bindet die Frage einer gewerteten Agenda
an die öffentliche Quelle. Sie betrifft entweder zusätzliche Karten
oder den Einsatz eines Franchisemarkers für das Auslassen der Pflichtkarte.
Die unmittelbar folgende passende Entscheidung ersetzt nur diese Frage.
Weitere Angebote und Auszahlungen im selben Ereignis bleiben sichtbar.
Eine gewählte Zusatzkarte gilt erst bei der tatsächlichen Ziehung als gezogen.

Bei `mandatory_draw` bezeichnet `corpMandatoryCardCount` den Grundanteil
der Ziehung. Ohne Pflichtkarte tragen die Zusatzwirkungen das Ergebnis.
Wenn F&E nicht ausreicht, belegt nur `corpRdDrawnToHqCount` die tatsächlich
angekommene Menge. Der Gesamtauftrag hat dann keine auf einzelne Quellen
verteilbaren Ziehergebnisse. Eine noch offene Rücklage unter F&E veröffentlicht
die Ersatzquelle und die Auswahlgröße. Die gezogenen Karten und die Auswahl
bleiben privat.

## Semantische Chronikdetails und Regressionen

Der öffentliche Modelleinstieg liegt in `apps/web/features/chronicle/chronicle.ts`.
Die Module in `apps/web/features/chronicle/model/` teilen die Darstellung nach
Aufgaben und Ereignisfamilien auf. `apps/web/app/chronicle.ts` reicht App-Aufrufe
an diesen Owner weiter.

- `projection.ts` ordnet zusammengehörige Ereignisse zu und entscheidet, welche
  Einträge entfallen. `grouping.ts` liefert die Zug- und Rungruppen.
- `event.ts` wählt bei vorhandenem Übersetzer `localized-event.ts`. Dieser Weg
  nutzt die übersetzten Detailtexte aus `event-detail.ts`; dessen Ereignisfamilien
  stehen in `event-details/`. Ohne Übersetzer bereitet `event-facts.ts`
  die Angaben für einen Eintrag vor. `actions.ts` wählt die Darstellung nach
  Aktion und prüft bei `resolve_choice` die Auswahlarten in fester Reihenfolge.
  Nur die erste passende Beschreibung wird angewandt.
- `card-titles.ts` bindet Kartennamen an den übergebenen Katalog. Beide Wege
  verwenden `card-details.ts` für die sichtbaren Kartenfelder. Bei verdeckten
  Einträgen entfallen Kennung, Titel, Text und Detailzeilen der Karte. Nach
  Ergänzung der übersetzten Details wird die Sichtbarkeit erneut geprüft.
- CHR-05a.2 nutzt nach Lieferabgleich die bestehende
  `projectChronicleSequences`-Herkunft für öffentliche Einzel-Expose- und
  freie Wartungsfortsetzungen. `sequence-presentation.ts`/`result-list.ts`
  beziehen tatsächlich reservierte Ereignis-/Effektplätze, nicht Karten-
  oder Textgleichheit. Der Renderer zeigt `ChronicleItem.resultLines` in
  allen Modi. Nur beanspruchte Belege wechseln aus der Anzeigekopie in
  die Liste, und unabhängige Präventionszahlungen/Rez-Reaktionen bleiben
  eigenständig. Die Details des geschlossenen Vertrags und native Proben
  führt [Ablaufvertrag](chronik-rework/Ablaufvertrag.md).
- `effects.ts` verarbeitet die Folgeeffekte. Die Texte stehen in `effect.ts`
  und `localized-effect.ts`. Die Sichtbarkeit einzelner Effekte prüft
  `chronicleEffectVisibility` in `effect-outcomes.ts`.

Die thematische Prüfung läuft mit `corepack pnpm --filter @netgrid/web test chronicle`.
Sie umfasst die direkte Formatierung, den Sprachkorpus und die gerenderte Chronik.

Zufallsbasierte Brechversuche verwenden ausschließlich den aktuellen
`randomBreakOutcomeKind`-/`randomBreakOutcomeRoll`-/
`randomBreakOutcomeSuccess`-/`randomBreakOutcomeDamageAmount`-Vertrag.
Der gemeinsame Chronikleser validiert das Ergebnis für beide Formatter;
fehlende Ergebnisdaten werden nicht als erfolgreicher Bruch ausgegeben.
Die Chronik nennt die lokalisierte Quelle, Zielsubroutine und Würfelzahl.
Bei einem Fehlschlag steht der tatsächlich aufgelöste Netzwerkschaden aus
`damageAmount` bereits im Titel; `cardsTrashed` liefert die ergänzende
Anzahl verschobener Karten. Der einfache Chronikmodus behält damit die
Schadensfolge. `blink-chronicle.test.tsx` prüft alle sechs nativen Würfe,
die jeweils tatsächlich auslösende Bastion-Subroutine, Replay und die
gerenderte DE-/EN-/FR-Chronik aus beiden Spielersichten.

`set_hosted_credit_reservation` veröffentlicht die bekannte Quellenkarte,
`hostedCreditsReserved` und `hostedCreditsAfter` aus dem ausgeführten Zustand.
Die Chronik nennt in DE/EN/FR aus beiden Sichten Quelle, Betrag und die
tatsächliche Sperre beziehungsweise Freigabe der automatischen Zahlung.
Die Kartenmenüzeile ist eine lokalisierte Checkbox mit konstantem Text;
Aktionslisten unterscheiden Aufbewahren und Freigeben. Der Status liegt im
Spielzustand und ist auch nach Reconnect oder im Replay verfügbar.

`formatChronicleEvent` ist der öffentliche Primäreinstieg für direkte
Aufrufer, Panel und Cues. Er normalisiert den optionalen Translator einmal
auf den echten deutschen Katalogtranslator `germanChronicleTranslate`.
Mit oder ohne expliziten Translator gelten dieselben Diagnosegrenzen und
spezifischen Access-/Trace-/Rig-Owner sowie danach
`formatSemanticChronicleEvent`. Die strukturierte Ereignis- und
Effektpräsentation bindet öffentliche Quellen, Ziel, tatsächlich bezahlte
Beträge und Folgen; fehlende Daten rechtfertigen keinen Ersatzfort oder
mutmaßlichen Kartentitel. Die alte Inline-Routingliste und der zweite
deutsche Ausführungspfad sind stillgelegt. Die verbleibenden Legacy-
Deklarationen und Typaufrufer bleiben bis zur gesonderten Freigabe erhalten.

Verdeckte Korp-Installationen bleiben in der öffentlichen Chronik und im
Cue verdeckt, auch bei bekanntem Fort ohne belegte Platzierung. Ein
erfolgreicher Run mit Credit-Verlust statt Karten-Access zeigt den
tatsächlichen Betrag, den Access-Ersatz und tatsächlich zusätzlich
gutgeschriebene Credits; Tags werden durch den unabhängigen Effektowner
ausgegeben. Fehlt die gebundene Quelle, der Fort oder der tatsächliche
Preis, bleibt der Eintrag neutral (`access-replacement-invalid`) ohne
Kartenbezug oder Erfolgston.
Der Fort wird an eine kanonische öffentliche Fort-ID gebunden; ein
Anzeigelabel ersetzt sie nicht. Bereits vorhandene zusätzliche Gewinn- oder
Ziehmengen müssen nichtnegative sichere Ganzzahlen sein, einschließlich0.
Bis zum Ende einer tatsächlichen Unterbrechung dürfen diese Zusatzbelege
fehlen; ungültige vorhandene Werte ergeben dieselbe neutrale Diagnose. Diese Vereinheitlichung ändert keine
Spielregeln oder übrigen Mechanikfamilien.

Bei Schlaghund gehören Wurf, Tags und das aktuelle Ergebnis in den
sichtbaren Titel. Eine offene Schadensentscheidung meldet noch keine
endgültige Schadenshöhe. Ein späteres Trashing erhält seinen eigenen
Beleg. Der [Rendertest](../../../apps/web/app/chronicle-schlaghund-render.test.tsx)
prüft Kurzansicht und Regelansicht für beide Seiten in DE, EN und FR anhand
der Live-Ereignisse und der öffentlichen Replay-Projektion.

Die Spielchronik setzt `omitTurnActorPrefix`: Der Formatter lässt das führende
Akteurspräfix nur weg, wenn die handelnde Seite mit der gespeicherten Zugseite
übereinstimmt. Aktionen der anderen Seite bleiben auch innerhalb einer
Run-Gruppe ausdrücklich benannt. Ohne Zugkontext sowie bei der Spielvorbereitung
bleibt die Zuordnung sichtbar. `chronicle-narration.ts` wendet dieselbe Regel
auf automatische und ergänzende Einträge an. Öffentliche Zugbeginneffekte,
einschließlich wiederkehrender Credit-Auszahlungen, gehören bereits zum neuen
Zug, auch wenn sie im vorherigen Zugende oder Abwurfereignis stehen.
Fremde Empfänger und Ziele bleiben ausdrücklich benannt. Aktionshinweise
verwenden weiterhin vollständige Texte. Nach Wegfall eines Präfixes beginnt
der Text groß; originale Kartennamen behalten ihre Schreibweise.

Zusammengefasste Ergebnisse derselben öffentlich gebundenen Quellenkarte
werden in der Chronik direkt an die Aktion angeschlossen, etwa
„Accounts Receivable gespielt · 9 Credits erhalten.“ Die gemeinsame
Definitions-ID bindet Quelle und Ergebnis; Kartenname und handelnde Seite
werden darin nicht erneut genannt. Betrifft ein Ergebnis die andere Seite,
bleibt diese ausdrücklich benannt. Fremde Quellen und eigenständige Effekte
behalten ihren Quellenbezug. Die Kürzung entsteht aus den strukturierten
Effektdaten vor der Übersetzung, nicht durch Ersetzen von Kartennamen im Text.

Bei einer Kartenfähigkeit mit mehreren gebundenen Ergebnissen steht die
Quelle einmal vor der Ergebnisfolge. Markertexte wiederholen die betroffene
Seite nicht als Ziel, wenn das Ereignis kein eigenes Kartenziel benennt.
Eigenständige Quellen, unterschiedliche Ziele und Markertypen bleiben
unterscheidbar. Eine direkt nach der MU-Bereinigung installierte Karte wird
nicht zusätzlich als ihre eigene Installationsquelle ausgegeben.

Entwicklungseinträge nennen den öffentlichen Ort bereits im Haupttext:
verdeckte Root-Karten etwa als „Eine verdeckte Karte im Root von Remote 5
entwickelt.“ Ort und Bereich stammen aus `serverId`/`serverLabel` und
`installPlacement` des Ereignisses. Verdeckte Identitäten bleiben verdeckt;
der aktuelle Brettzustand ist keine Quelle für historische Orte.

Die Formatierung in DE/EN/FR umfasst insbesondere:

- Würfel und Wahlfolgen (Social Engineering, Playful AI, Blink, Startzugwürfe),
  erfolgreiche und fehlgeschlagene Breaks sowie Run-Ende ohne ICE-Passieren;
- Umleitungen, Rücksetzen, Begegnungskosten, Run-Sperren und zusätzliche
  Begegnungen sowie Trace-Gebote und ihre Folgen;
- Aufdecken, Zugriffsaustausch, Gypsy-Agenda nach HQ, Such- und
  Installationsschritte, MU-Bereinigung, temporäre Installationen und Rückgaben;
- Agenda-Aktionen, Counter-Ziele, Purge/Aktionsschuld, installierte und
  wiederkehrende Credits, Kosten und öffentliche Karteneffekte;
- ursprünglichen, verhinderten und verbleibenden Subroutinenschaden sowie
  öffentliche Folgen von Zugriffseffekten.

Aktivierte Kartenfähigkeiten melden ihre Nutzung und das tatsächlich
ausgeführte Ergebnis, niemals pauschal „Fähigkeit aufgelöst“. Liegen bereits
zusammengefasste öffentliche Ergebnisse vor, bilden diese den Haupttext aus
Sicht des Betrachters. Ein allgemeiner Nutzungssatz und eine zweite Nennung
der handelnden Seite werden nicht vorangestellt. Ohne abgeschlossenes
Ergebnis bezeichnet der Text die Nutzung beziehungsweise die begonnene
Auswahl; geplante Mengen gelten weiterhin nicht als ausgeführt.

Wartungsfenster verwendet diesen Vertrag auch für Einzelaktionen. Helix R-4,
Vorschuss und Die Stadt schläft nie nennen Credit- beziehungsweise Ziehergebnisse.
Wartungsoperationen veröffentlichen ihre tatsächlich wiederhergestellten
Ziele mit historischem Fort, Bereich und Position in
`maintenanceRepairTargets`. Definitionen stehen darin nur bei öffentlich
bekannten Zielen; die gezogenen Karten bleiben privat. Die Chronik nennt
Quelle, alle Ziele, Zahlung und tatsächliche Ziehmenge beziehungsweise eine
noch offene Ziehauswahl. `while-were-at-it-chronicle.test.tsx` prüft native
Einzel-/Paarereignisse im gerenderten ChroniclePanel in DE/EN/FR aus beiden
Sichten. Die Handmenüregression prüft dieselben gebundenen Ziele im nativen
und nummerierten Angebot.

Boxenteams `repairedCardCount` und `paidRepairCredits` stammen aus der
ausgeführten Reparatur und werden durch `public-card-ability-context.ts`
veröffentlicht. ICE-Stärkeänderungen veröffentlichen dort ihren tatsächlichen
Wert, `encounter_end` und das bekannte Begegnungsziel; gewöhnliche private
Aktionsziele werden dadurch nicht öffentlich. Nachbild und Tessa Ried, Disposition
unterscheiden Vorbereitung und Ergebnis. Die bestätigten Auswahlfolgen von
Aktentresor und Kaltarchiv sowie Phantomsenders vorzeitiges Trace-Ende besitzen
eigene Texte.

`maintenance-window-chronicle.test.ts` entdeckt alle direkt aktivierten
Fähigkeiten des Sets aus der Registry und prüft ihre Basistexte in DE/EN/FR.
Native Engine-Aktionen prüfen zusätzlich Einnahmen, Ziehen, Reparaturmengen,
ICE-Stärkereduktion, Trace-Abbruch und öffentliche Auswahlfolgen. Die
zugehörige Eventprojektion prüft fehlende Ergebnisbindungen und unveröffentlichte
private Zieldefinitionen separat.

Kanonische Counterergebnisse lesen Typ, Operation, tatsächliche Menge und
Restbestand aus `counterMutation`. Quelle und bekannte Zielkarte stammen aus
den Definitionsbindungen des ausgeführten Effekts; Fort und Position stammen
aus dessen öffentlichem Scope. Ein Ergebnis derselben aktivierten Quelle wird
in den Haupttext übernommen und erhält keinen zweiten allgemeinen Nutzungseintrag.
Lastreglers Reparatur heißt beispielsweise „Lastregler: 3 Verschleißmarker von
Boreas (HQ, ICE 2) entfernt; 0 übrig.“ Ungerezztes ICE wird mit seinem Fort und
seiner historischen Position bezeichnet, ohne seine verdeckte Identität zu
veröffentlichen. Die aktuelle Brettansicht ist dafür keine Datenquelle.
`chronicle-load-regulator.test.tsx` prüft native Schub- und Reparaturaktionen,
einzelne und mehrere Marker, ungerezzte Ziele, beide Spieleransichten, DE/EN/FR,
Kartenverknüpfungen, einen sichtbaren Eintrag und deterministisches Replay.

Für das Umgehen von ICE mit Virusmarkern unterscheidet die Engine zwei
Auswahlen. `run_counter_bypass_allocate` bindet die Ausgabe der Marker am
Runbeginn, `run_counter_bypass_approach` die Entscheidung am erreichten ICE.
Beide Schlüssel gelten auch für nummerierte Angebote. Bei verdecktem ICE
kennt der Runner das Fort und die Position, aber keine Kartenidentität.

Bricht Prometheus alle Subroutinen selbst, zeigt die Chronik am Ende der
Begegnung zwei öffentliche Markeränderungen. Bei beiden ist Prometheus die
Quelle. Das erste Ziel ist das ICE, das zweite das eingesetzte Programm.
Jeder Eintrag nennt den Zugang und den neuen Bestand des jeweiligen Ziels.
Das Rig zeigt den Verschleiß des Programms und dessen wirksame Stärke aus
der Spieleransicht. `chronicle-mw-counter-bypass.test.ts` prüft die gerenderte
einfache und ausführliche Chronik sowie die Kartenanzeige in DE/EN/FR aus
beiden Spielersichten.

Zustandsaktionen sind unabhängig von aktivierten Fähigkeiten zu erfassen.
`maintenance-window-state-chronicle.test.ts` entdeckt alle wartbaren Karten
und alle modalen ICE des Sets aus der Registry. Native `repair_card`-Aktionen
prüfen den entfernten Überlastungsmarker, Kartenbindung, Aktionsverbrauch,
beide Spielersichten, DE/EN/FR und Replay. Bei öffentlich bekannter Quelle
lautet der Eintrag etwa „Wartung an Argus durchgeführt · Überlastungsmarker
entfernt.“ Verdeckte Quellen werden mit ihrem öffentlichen Fort und Bereich
benannt; `build-event.ts` veröffentlicht ihre Identität nicht. Die Wartung
rezzt die Quelle nicht.

Argus und Iris unterscheiden den Beginn der Korp-Variantenwahl, die gewählte
normale Variante oder Überlastung und die folgende Runner-Zahlung beziehungsweise
den Trace. `public-run-context.ts` projiziert die gebundenen Modusfakten;
der Kreditverlust der normalen Variante stammt aus dem ausgeführten Effekt,
auch bei null verbliebenen Credits. Bestätigte Modus- und Zahlungsereignisse
bleiben in der Chronik sichtbar. Bereits im Haupttext erklärte Subroutinen
erzeugen keinen zusätzlichen allgemeinen Auflösungseintrag.

Bedingte Mehrzugriffe veröffentlichen den tatsächlich gewährten Bonus aus
dem Runowner. Die Chronik nennt Quelle, Fort und die Erhöhung des
Zugriffslimits beziehungsweise die nicht erfüllte Bedingung; sie behauptet
keine bereits gelesenen Karten. Der Runowner bindet den Fort im Ergebnis,
bevor eine leere Breach-Queue den Run abschließt; die Ereignisprojektion
benötigt deshalb keinen weiterhin aktiven Run. Optionale ICE-Aufklärung bei Runbeginn meldet
Auswahlbeginn, bezahlte Überlastung oder Verzicht mit eigener Quellenbindung.
`until-it-smokes-chronicle.test.ts` prüft native Ereignisse nach der
Chronikfilterung in DE/EN/FR und aus beiden Sichten.

Aktivierte Abschaltungs-/Run-Verbünde veröffentlichen ihre ausgeführte
Enginequote mit Quelle, Fort, `prepaidRunActivationPaid` und
`prepaidRunPaymentPending`. Die Chronik unterscheidet bezahlte Überlastung
mit noch ausstehender Bankzahlung, unmittelbaren Runbeginn und die spätere
bezahlte Runfortsetzung. Sie behauptet vor Ende des Zahlungsfensters keinen
Runbeginn und bei Fortsetzung keine zweite Überlastung. Das tatsächliche
gespeicherte Zugriffslimit stammt aus dem öffentlichen Breach-Ergebnis,
ohne verdeckte Kartenidentitäten. `all-at-once-chronicle.test.ts` prüft
diese Folgen und Wartung nativ in DE/EN/FR aus beiden Sichten.

Neue und geänderte Karten erhalten diese Nachrichtenprüfung während ihrer
Umsetzung. Die kleinste native Szenariomenge muss Auswahlbeginn, alle Varianten,
Abbruch beziehungsweise Ablehnung und tatsächliche Ergebnisse abdecken.
Prüfgegenstand sind die nach der Chronikfilterung sichtbaren Titel und nötigen
Effektzeilen aus öffentlichen Ereignissen, nicht nur vorhandene Übersetzungsschlüssel
oder synthetische Fähigkeitsnamen. Öffentliche und verdeckte Quellen sowie beide
Spielersichten werden in DE/EN/FR berücksichtigt; geplante Mengen und private
Karteninformationen dürfen nicht als Ergebnisse erscheinen.

Beim privaten Blick anstelle aller Zugriffe zeigt die Chronik in beiden
Modi nur die abgeschlossene Entscheidung. Angebot und Beginn der Einsicht
erzeugen keine eigene Zeile. Nach Bestätigung nennt der Eintrag Quelle,
Zone, Kartenanzahl und Zugriffsverzicht. Eine leere Zone beendet den Vorgang
sofort. Bei Ablehnung nennt der Eintrag die Wahl regulärer Zugriffe.
Die Aktionsnummer des Runstarts bleibt bei unmittelbar zusammengehörigen
Schritten erhalten. Ein bereits bei Beginn der Einsicht öffentlich
ausgezahlter Betrag derselben Quelle erscheint einmal beim bestätigten
Ergebnis. Bei leerer Zone steht er direkt beim Abschluss. Die eingesehenen
Karten bleiben privat. Eigenständige Effekte bleiben sichtbar. Die Regression
`apps/web/app/the-walls-have-ears-panel.test.tsx` prüft beide Sichten in
DE/EN/FR.

Karteneffekte, die mit einem Spieleintrag zusammengefasst werden, stehen mit
ihrem tatsächlichen Ergebnis im Titel und bleiben damit auch im einfachen
Chronikmodus sichtbar. Unterstützende Informationen (etwa Zahlungsquellen,
MU danach oder Listen aufgedeckter Karten) stehen in der Beschreibung.
Beim Brechen von Subroutinen nennt eine reine Zahlung aus dem normalen
Creditpool nur den bezahlten Betrag. Besondere oder gemischte Zahlungsquellen
behalten ihre Aufschlüsselung. Der vollständige öffentliche Zahlungsbeleg und seine
Summenprüfung bleiben dabei unverändert maßgeblich.
Rungebundene Mehrkosten verwenden den nach tatsächlicher Zahlung gebundenen
`breakCostReceipt` und die bestehende Finanzierungsquittung. Die tatsächliche
Gesamtsumme, der Ziel-/Fortbezug und jede öffentliche Ursache mit eigener
Reichweite werden in der gemeinsamen Ergebnisliste auch im einfachen Modus
angezeigt. Gleichnamige Quellen bleiben als einzelne Ergebniszeilen mit
passender Kartenreferenz erhalten. Preisangebot, fehlende Herkunft oder
widersprüchliche Zahlungsbindung werden nicht als Ergebnis behauptet. Eine
neutrale sichtbare Diagnose ersetzt nur das beschädigte Ereignis; dessen
Kartenreferenzen und Aktionston bleiben aus, benachbarte echte Einträge
bleiben sichtbar. Die Regression `apps/web/app/chronicle-run-break-surcharge-facts.test.tsx` verfolgt
den echten Mehrfachbruch samt bezahlter Unterbrechung und Fortsetzung in
DE/EN/FR, beiden Spielersichten, Beobachter und Replay. Kein Wechsel des globalen
deutschen Primäreinstiegs.
Bei Priority Wreck beschreibt der Spieleintrag den Runstart einmal. Der
darauffolgende Auflösungseintrag nennt die tatsächlich gezahlten und
verlorenen Credits aus den beiden öffentlichen Ergebnisfeldern.
Geplante Mengen sind kein Ergebnis: Bei unterbrochenem Kartenziehen zählt
`resolvedEffects[].amount`, nicht die ursprünglich geplante `drawCardsAmount`.
Diese Bindung gilt für den lokalisierten und den deutschen Standardformatter.
Die Regression erhält bei fünf geplanten Karten die tatsächlich ausgeführten
Einzelschritte mit einer oder drei Karten; spätere Ziehschritte werden durch
ihre eigenen öffentlichen Ereignisse beschrieben.
Eine gespielte Karte mit Stack-Suche nennt beim Suchbeginn die öffentliche
Quellenkarte und das Ausspielen. Erst die anschließende `resolve_choice`
meldet die tatsächlich gewählte Kartenanzahl und das erfolgte Mischen.
Private Suchergebnisse bleiben verdeckt; ein öffentlich vorgezeigtes Programm
wird erst im Auflösungseintrag benannt. Dieser ersetzt bei passender Folge
den Suchbeginn und wird um die anschließende Installationsentscheidung
ergänzt. `chronicle-stack-search.test.ts`
prüft diesen Ablauf für Mantis und Temple Microcode Outlet in DE/EN/FR.
Werten und Stehlen nennen die tatsächlich erhaltenen Agendapunkte bereits
im einfachen Modus: `agendaPoints` plus `agendaPointBonus`, ohne den gesamten
Punktestand als Zugang auszugeben. Verzögertes Agenda-Stehlen und die
Programminstallation als Zugriffsersatz melden noch keinen Punktgewinn.
Die erfolgreiche Programminstallation veröffentlicht `installedAsRunnerProgram`
und `installedRunnerProgramMemoryCost`; die spätere Wertung verwendet
`scoredSourceAsAgenda` und `scoredAgendaPointValue`.
Eine ausdrücklich öffentlich vorgezeigte Zugriffskarte bindet ihren Namen
über `publicRevealDefinitionId`. Ein öffentlich gebundener Zugriffstag wird
auch bei verborgenem Zugriffskontext als tatsächliches Ergebnis angezeigt.
Private Zugriffe erhalten dadurch keine öffentliche Kartenidentität.
`corporation-agenda-card-images.test.tsx` prüft die nativen Schritte aller
47 alten Agenden samt Replay, beiden Sichten und gerenderten DE-/EN-/FR-Zeilen.
Die deutsche Oberfläche nennt die Runner-Aktion „Run abbrechen“. Für die
ICE-Anweisung gilt „Beende den Run“. Die Auswahl bei Möbius und Sprachbox
liest die Optionsbedeutung über `optionPresentation`. So bleiben Rücksprung,
Umleitung und die angebotenen Abbruchkosten auch in nummerierten
Matchangeboten erkennbar. Beim Abbruch zeigt die Chronik im Titel den
öffentlichen Server und die nächste ICE-Position oder den Zeitpunkt vor dem Zugriff. Sie
führt den Würfelwurf von Rio de Janeiro City Grid zusammen mit der passierten
ICE-Position und dem Run-Ergebnis als eigenen Eintrag neben den Subroutinen.
Auf dem Spielbrett zeigt eine Stärkeplakette bei ICE mit gedrucktem Zahlenwert
die effektive Änderung gegenüber dem Aufdruck. Der ICE-Marker bleibt in den
Kartendetails sichtbar.

Die Chronik blendet die Zugriffsbestätigung `decline_trash` aus und zeigt
öffentliche Effekte desselben Ereignisses weiterhin als eigene Einträge.
Der gemeinsame Formatter beschreibt die Aktion als Zugriffsabschluss, da sie
auch bei Zugriffen ohne legale Trash-Option verwendet wird.

Kartenname und Tooltip verwenden die tatsächlich betroffene oder auslösende
Karte aus den sichtbaren Ereignisfeldern. Ein mit dem Spieleintrag
zusammengefasster Karteneffekt darf dessen Namen über dieselbe Definitions-ID
beisteuern. Beim Rezzen, Werten oder Trashen durch einen Folgeeffekt zählt
die Karte des Effektergebnisses. Der Runstart von Social Engineering steht
in der öffentlich aufgelösten Zielwahl, sofern sie denselben Server nennt.

Die Chronik verknüpft in Titel und Beschreibung jede benannte Karte mit ihrer
eigenen Vorschau, einschließlich Zielkarten neben der auslösenden Karte.
Die Bindung stammt aus den öffentlichen Definitions-IDs des Ereignisses und
seiner Effekte. Live-Spiel und Replay laden dafür dieselben öffentlichen
Katalogdetails. Tooltip und Kartenöffnung verwenden die Daten der jeweiligen
Referenz; die Zielkarte übernimmt keine Details der Quelle. Wiederholte
Nennungen bleiben verknüpft, längere vollständige Namen haben Vorrang vor
enthaltenen kürzeren Namen. Ohne eindeutige öffentliche Identität entsteht
keine Kartenverknüpfung; redigierte Einträge erhalten keine Referenzen.

Öffentlich identifizierte Kartenbadges bleiben während des Katalogabrufs
bedienbar. Ihr Tooltip zeigt den Ladezustand oder einen ausdrücklichen
Ladefehler in DE/EN/FR. Erneuter Zeigerkontakt, Tastaturfokus oder Anklicken
fordert fehlgeschlagene Details erneut beim gemeinsamen Katalogkoordinator
an; laufende und bereits erfolgreiche Abrufe werden nicht dupliziert.
Der Koordinator lädt nur weiterhin benötigte Definitions-IDs und behält
die Grenze von zwei gleichzeitigen Abrufen. Nach erfolgreichem Nachladen
zeigt derselbe Tooltip die Kartenvorschau. Live-Spiel und Replay verwenden
diesen Pfad; eine fehlgeschlagene Anfrage deaktiviert kein Badge dauerhaft.
`chronicle-rd-agenda-tooltip.test.tsx` prüft den nummerierten R&D-Zugriff
mit Agendadiebstahl, Ladezustände und Redaktionsgrenzen;
`catalog-detail-loader.test.ts` prüft den erneuten Abruf ohne Doppelanfragen.

Nur öffentliche oder für die Betrachtungsseite freigegebene Ereignisfelder
sind Datenquellen. Texte aus `label`, Regeltexten oder KI-Begründungen werden
nicht als Mechanikergebnisse geparst. Verdeckte Bewegungen behalten ihre
Redaktion, einschließlich entfernter Kartenmetadaten. Öffentliche
Zugriffsschäden, getrashte installierte Programme und Zugriffscounter werden
anhand ihres strukturierten Zugriffskontexts beschrieben; die Ausnahme wird
nicht auf beliebige private Effekte erweitert.

`chronicle-detail-localization.test.ts` prüft 419 Ereignis- und Effektfälle
mit echten Übersetzern in allen drei Sprachen. Die Fixture entstand aus dem
Abgleich der bestehenden Chroniktests; historische Playful-AI-Feldaliasse und
rein labelbasierte Ableitungen gehören nicht zum aktuellen V0-Vertrag.
Zusätzliche Ergebnisprüfungen sichern Würfelfolgen, Blink/Dropp, Gypsy,
Schadensverhinderung, Umleitungen, tatsächliche Ziehmengen, MU, Kosten,
Trace-Sperren und Counter-Ziele ab. Social Engineering und weitere gemeinsame
Pfade bleiben außerdem durch `chronicle-localization.test.ts` abgesichert.
Tests ohne Translator allein belegen den produktiven Informationsgehalt nicht.

Private F&E-Neuordnung mit anschließendem Draw veröffentlicht ausschließlich
Quelle und Mengen: offener Sortierbeginn, nach der Sortierung noch laufender
Ziehersatz und tatsächlich nach HQ gezogene Karten bleiben unterscheidbar.
Der Abschluss übernimmt die Ergebniszahl des gemeinsamen Draw-Owners.
Die Erfolgsalternative zwischen sämtlichen Zugriffen und Credits nennt beim
Angebot Quelle, Fort und Betrag, danach die tatsächlich gewählte Alternative
und den wirklichen Creditgewinn. Diese Ergebnisfelder passieren ausdrücklich
die öffentliche Kontextprojektion und die Chronik-Unterdrückung;
`draw-run-alternatives-chronicle.test.ts` prüft die nativen Schritte in
DE/EN/FR aus beiden Sichten einschließlich Ziehersatz und beider Alternativen.
Private Kartenidentitäten und Sortierreihenfolgen bleiben verborgen.

Das I18N-Gate liest ICU-Parameter aus dem Parser-AST, einschließlich
verschachtelter Auswahl- und Pluralzweige. Einfache Wörter in Zweigtexten
(z. B. `1 {Credit}`) sind keine Parameter. Der Parser wird bereits von der
Übersetzungslaufzeit verwendet und ist für das Gate explizit deklariert;
`node --test scripts/lib/icu-parameters.test.mjs` prüft diesen Vertrag.

Ziehersatz und anschließend fortgesetzte Installations-/Wartungsfolgen führen
die öffentliche `drawReplacementSourceDefinitionId` getrennt von der Quelle
der äußeren Folge. Der normale Chronikformatter löst darüber den lokalisierten
Kartentitel auf. Ein englischer Quelltitel ist kein Ersatz für diese Bindung.
Die native Regression für Das lag hier noch prüft die Darstellung in
DE/EN/FR aus beiden Sichten auch nach der Ersatzwahl.

Beim Zurücklegen einer gezogenen Karte unter F&E enthält das Ergebnis
die Grundmenge, Zusatzmenge, Gesamtmenge und den Zugang im HQ.
`corpDrawResultEffectId` bindet eine bereits enthaltene öffentliche
Ziehwirkung an ihre lokale Nummer vor dem Sichtfilter. Die Quelle und
Menge stammen aus diesem Beleg. Weitere gleich große Ziehungen derselben
Quelle bleiben eigenständig. Das gilt auch für die Neuordnung vor dem
Ziehen, die anschließende Auswahl und unabhängige Wirkungen.

Vor einer verdeckten HQ-Auswahl zum Mischen oder Sortieren hält
`public_draw_result` bei einer Ersatzwahl auch die Fortsetzung
`afterDraw` fest. Nach der Rücklage öffnet die Engine die zugehörige
Auswahl und veröffentlicht den Ziehbeleg mit der Quelle der Operation.
Die Ersatzauswahl bleibt über `drawReplacementSourceDefinitionId`
gebunden. Erschöpft sich F&E beim Ziehen, enthält `corp_draw_rd_exhausted`
die tatsächliche Menge einschließlich null. Scheitert erst die zusätzliche
Ziehung, nennt die Chronik auch die Ersatzquelle. Es folgt keine HQ-Auswahl.
Ein ausbleibender Abwurf bindet keinen Zieheffekt. Die Handkarten und ihre
Reihenfolge bleiben privat. Die Anzeige entfernt die HQ-Aufforderung
erst bei unmittelbar passender Antwort derselben Seite auf dieselbe
Quelle, Bewegung und Menge. Die Ersatzwahl behält ihren Ziehbeleg.
Ohne Ersatz zeigt die Operation die Ziehung als regulären Effekt.

Zugriffsfallen mit installiertem Runner-Trash veröffentlichen tatsächliche
Zieldefinitionen, Anzahl und Kartentyp sowohl bei automatischer Auflösung
als auch nach einer Korp-Auswahl. `chronicle-access-trash.ts` zeigt Quelle,
veröffentlichte Entwicklungsmarker und sämtliche getrashten Kartennamen im
Haupteintrag. Offene Wahlen und Auflösungen ohne Ziel bleiben unterscheidbar.
Das spätere Trashen der Zugriffsquelle darf diesen Effekt weder unterdrücken
noch doppelt darstellen. `access-program-trash-chronicle.test.tsx` prüft die
native Experimentelle-KI-Kette mit einem, mehreren und keinen Zielen, beide
Sichten, DE/EN/FR, einfachen und vollständigen Modus sowie Replay/StateHash.

Schadens- und Tagverhinderung veröffentlichen die bekannte öffentliche Ursache
getrennt von einer bezahlten Präventionsquelle. Verzicht nennt die tatsächlich
aufgelöste Folge. Ein ursprüngliches Subroutinenfenster kündigt Schaden an,
bevor die Verhinderungsentscheidung dessen tatsächliche Menge festlegt;
es ist kein zweiter Schadenseintritt. Bezahlte Verhinderung nennt Preis,
Quellenabschaltung bis zur Wartung und tatsächlichen Selbsttrash bereits im
einfachen Chronikmodus. Die Publisher übernehmen nur die tatsächlich
bezahlten Ergebnisfelder, keine privaten Optionsquotes.

Auch im nummerierten Matchangebot bleibt die öffentliche Trace-Darstellung
von internen Planungsquotes getrennt. `OfferedPlayerView.trace` schließt
`currentRunLockBidQuote`, `startBoostQuote` und `startReactionQuote` aus;
`buildMatchPlayerOffer` entfernt sie am gemeinsamen Producer. Varianten,
Quellen, Beträge und tatsächlich bezahlte Überlastungen kommen weiter aus
den normalen Präsentationsmetadaten und öffentlichen Ereignissen. Die
native Engine-Regression `trace-boost-sequence-quote.test.ts` und
`apps/web/app/direction-finding-hub-presentation.test.tsx` sichern diese
Grenze sowie die sichtbaren DE-/EN-/FR-Ergebnisse.

Variable Ziehoptionen verwenden im selben `extra_draw`-Pfad ihren numerischen
Wert, `metadata.amount` und den gemeinsamen lokalisierten Kartenzähler.
Das funktioniert auch mit nummerierten Options-IDs. Öffentliche Ziehergebnisse
verwenden den allgemeinen `draw_cards`-Record, einschließlich Null.
Öffnet der Ziehersatz eine Auswahl, enthält `corpDrawChoiceOpened` die
öffentliche Ersatzquelle, die Grundmenge und die Zahl der angebotenen
Karten. Bei `public_draw_result` ist auch die ursprüngliche Quelle
gebunden. Kartenidentitäten und Reihenfolge bleiben privat.
Ein mit `awaitingCorpDrawChoice` markierter Zieheffekt der auslösenden
Aktion ist noch kein Endergebnis. Weitere Folgen wie ein Creditgewinn
bleiben sichtbar. Die gebundene Antwort löst die Frage im direkten
Verlauf ab. Erst dann zeigt die Chronik die tatsächliche Ziehung mit
Rücklage. Bei unterbrochenem Verlauf bleibt der Zwischenstand erhalten.
`optional-score-draw-presentation.test.tsx` prüft alle Mengen 0 bis 3 mit und
ohne Ziehersatz, beide Sichten, DE/EN/FR, native und nummerierte Menüs sowie
die tatsächlich gerenderte Chronik in beiden Detailmodi.

Bei der Basisaktion trägt `amount` die tatsächlich in der Hand
angekommene Menge. Wartet der Runner vor der ersten Karte auf eine
Reaktion, zeigt `runnerDrawPending` den Beginn ohne Ziehgeräusch.
Die Engine merkt sich bei der Basisaktion und bei gewöhnlichen
öffentlichen Karteneffekten die Quelle in `RunnerDrawSequence.publicDrawSource`.
`publishDrawRemainder` veröffentlicht je Fortsetzung nur neue Zugänge
als `draw_cards`, auch wenn die Korp die Fortsetzung ausgelöst hat.
Die Zahl der Gebührenquellen belegt noch keine Zahlung oder Tagvergabe.
Für die Entscheidung gelten die separat veröffentlichten Beträge.
Die Ziehgebühr verwendet die gemeinsame Darstellung auch beim deutschen
Direktaufruf. Eine noch offene Tagvermeidung zählt weiterhin als offene
Reaktion. Die Antwort nennt ihre tatsächliche Zahlung oder Tagfolge.
Der Schutz hat eine eigene Quelle und darf diese Ursache nicht ersetzen.
Spezialisierte Ziehfolgen mit eigener Ergebnisbindung behalten ihre
Zuständigkeit. Diese Abgrenzung prüft `chronicle-detail-localization.test.ts`.

Der interne `RunnerDrawSummary` bindet eine eröffnete Ersatzwahl an
ihre Quelle und die tatsächlich gezogene Zusatzkarte. Bleibt der Stapel
vor dieser Karte leer, ist `drawReplacementExtraDrawn` null. Im direkten
und im unterbrochenen Ziehpfad bleibt die private Kartenauswahl unverändert.
Die Kartenliste bleibt bei der Ziehfolge und der privaten Wahl, während
öffentliche Ergebnisse ausschließlich Mengen veröffentlichen.
Die Zahl der nach Zwischenabwürfen noch auswählbaren Karten bleibt privat.
Sie darf weder als Ergebnis noch als öffentliche Ablaufbindung erscheinen.

Löst die Korp nach einem erfolgreichen Run das erneute Ziehen des Runners
aus, trägt ihre Aktion den Ziehbeleg. Öffnet sich dabei sofort eine
Ersatzwahl, bindet die Engine sie an diese Aktion und die bestätigte
Ersatzquelle. Der Runner entscheidet. Der Zugriff wartet auf den Abschluss.

Die bestätigte Ablage beim Ziehersatz nutzt in allen Aufrufen dieselbe
Darstellung. Trash und Rücklage behalten ihre eigene Meldung, ohne
die zuvor gezogenen Karten erneut als Ziehung zu zählen.
Das offene Angebot folgt den tatsächlichen Ergebnissen. Nur seine
nachgewiesen abgeschlossene Frage entfällt in der Anzeigenprojektion.
Lücken und widersprüchliche Bindungen bleiben erkennbar. Installation
und Wartung besitzen dafür keinen eigenen Ersatztext mehr.
Beim Trash verwendet der Erzeuger den vorhandenen Handtrash-Owner und
dessen kanonischen Heap-Zustand. Das tatsächliche Ziel steht ausschließlich
im generischen `trash_card`-Ergebnisrecord. Der öffentliche Ereignisverweis
`drawReplacementTrashEffectId` bindet genau diesen Record an den Abschluss.
Der vorhandene Effektformatter nennt Quelle und Ziel. Nur der gebundene
Effekt wird als bereits gemeldet behandelt, weitere gleiche Folgen bleiben
sichtbar. Die private Rücklage enthält weder diesen Verweis noch eine
Kartenidentität. Fehlende oder widersprüchliche Abschlussdaten scheitern
sichtbar.

Rezzen in einer Wahl veröffentlicht den vorhandenen Effekt `rez_card`
mit öffentlicher Kartenquelle und tatsächlich bezahlten Kosten.
Der Leser unterscheidet diese bewusste Auswahl von automatischem Rezzen.
Ein Verzicht liefert keinen Rezbeleg und gibt keine verdeckte Quelle preis.

Ein öffentlich benannter Abwurf verwendet den vorhandenen
`discard_cards`-Record mit einer tatsächlich abgelegten Karte,
`cardDefinitionId`, öffentlicher Quelle und handelnder Seite. Der gemeinsame
Effektformatter zeigt Quelle und Ziel in DE/EN/FR. Fehlende Pflichtdaten
oder eine widersprüchliche Menge scheitern sichtbar. Ressourcenkontrolle
verwendet diesen Ergebnisweg und behält für ihren Würfel ausschließlich
den Würfelbeleg. Auswahloptionen und nicht offengelegte Handkarten bleiben
privat. Fortgesetzte Ziehungen behalten ihre tatsächlichen Teilmengen.
Ein Würfelbeleg zur Creditverteilung beschreibt das Auslösen des Gewinns.
Sein Text behauptet keinen aktuellen Offen-Status. Diesen führt der
gemeinsame Gutschriftablauf und entfernt das Angebot erst bei belegtem
Abschluss. Der Würfel und die tatsächlich bestätigten Beträge bleiben
eigenständig erkennbar.

Ein anschließender Tagvermeidungsdraw erhält den an die tatsächliche
Ziehsequenz gebundenen Fortschritt, auch bei Steuern, Ziehersatz und
verschachtelten Reaktionen. Nach Abschluss erzeugt er den gemeinsamen
öffentlichen `draw_cards`-Ergebnisrecord mit der tatsächlich gezogenen Menge;
Deck- und Handidentitäten werden dafür nicht ausgewertet oder veröffentlicht.
`apps/web/app/prevention-draw-outcomes-chronicle.test.tsx` prüft native Zahlung,
Verzicht, unterbrochenen Nachschub und normale Nachschuboperationen in DE/EN/FR
aus beiden Spielersichten. Die AI-Paketregression prüft außerdem unveränderte
Vorgängerzustände, die Fortschrittsinvariante und Replay/StateHash.

### Tatsächlich verzögerte Korp-Abgänge am Runner-Zugende

Die aufgelöste Run-Subroutine `end_the_run_and_trash_source_at_end_of_turn`
und der installierte Lifecycle-Marker kündigen den späteren Abgang an. Der
Zugende-Owner wertet die bereits gebundenen physischen Quellen aus. Nur ein
wirklich noch installiertes Ziel, das über den bestehenden Lifecycle-Owner
ins Archiv gegangen ist, erhält einen `trash_card`-Effekt mit Grund
`delayed_corp_installed_trash_at_turn_end`, Seite Korp und Betrag eins. Die
Definition stammt aus dem tatsächlich offenen Archivabgang, nicht aus
verdeckter Installation oder späterem Brett. Physische interne Kennungen
gehören nicht in diese Quittung. Zwei Exemplare erhalten getrennte Effekt-IDs.
Nach der synchronen Lifecycle-Mutation liefert der gemeinsame Instanzleser
den aktuellen Kartenwert für die Quittung.

Der gemeinsame Effektleser validiert den aktuellen Beleg vor dem Filter,
verwendet dessen ursprüngliche Effekt-ID und die vorhandene Zugende-Trash-
Lokalisierung in der Effekt-Reihenfolge. Der äußere Aktionstyp ist nicht
entscheidend: eine vorausgehende Schadens-/Rewardwahl kann den Abgang in einer
späteren Aktion ausführen, weitere Fenster können nach dem Abgang folgen.
Die frühere flache CSV ersetzt fehlende oder beschädigte Belege nicht.
Unabhängige Auszahlungen, Schaden, Archivdienst und andere Folgen behalten
ihre bestehenden Owner. Künftige Karten mit dieser Subroutine verwenden
denselben Mutations- und Ergebnisowner, keine neue Karten-ID-Ausnahme.

### Tatsächlich öffentliche HQ-Abwürfe

Der bestehende `discardHandCard`-Owner veröffentlicht über
`recordPublicCorpHqDiscard` nur die tatsächlich offen ins Archiv
abgeworfenen HQ-Karten. `faceupCorpHqDiscards` ist eine terminale,
geordnete Liste aus Quellen- und Zieldefinition, ohne physische private
Kennung. Die vorherige private Auswahl, nicht abgeworfene Handkarten,
private Ziehkarten und Abwürfe unter der Aufdeckungsschwelle liefern keine
öffentliche Abwurfidentität. Ein späterer Schwellenverlust ändert nicht
rückwirkend die damalige Sicht. Ein echter Trash und der Archivdienst
bleiben unabhängige Vorgänge.

Der vorhandene `chronicleFaceupCorpHqDiscards`-Leser wird an der gemeinsamen
Ereignispräsentation einmal ausgewertet. Er verlangt gültige kanonische
Quellen- und Zieltitel und erhält Reihenfolge sowie gleiche Definitionen
als getrennte Ergebnisse. Für die atomaren HQ-Aufbewahrungs- und
Abwurf/Gewinn/Zieh-Auflösungen ist die vorhandene tatsächliche Abwurfanzahl
die Vollständigkeitsgrenze: eine vorhandene Liste muss diese Anzahl
erfüllen, nicht nur einen Ausschnitt. Ein fehlendes Feld erzeugt kein
positives Ergebnis. Eine beschädigte vorhandene Liste erzeugt statt
Teil-Erfolgen eine neutrale Ergebniszeile mit öffentlicher Ereignisnummer
(`faceup-hq-discard-invalid`) ohne Kartenbezug; unabhängige Zahlung,
Gutschrift, Ziehen und weitere Belege bleiben sichtbar. Die betroffenen
Primärtexte behaupten bei einem vollständig belegten öffentlichen
Abwurf nicht nochmals einen generischen verdeckten Abwurf. Beim
getrennten Creditverteilungsfenster bleiben offene und aufgelöste
Gutschrift sowie die tatsächliche spätere Ziehfolge beim bisherigen
Owner. Der Cam-Counter-/Schwellenleser bleibt unverändert angeschlossen.

`chrysalid-matrix-dumpster-cam.test.tsx` verfolgt tatsächliche
LegalActions und Ergebnisse einschließlich mehrerer physischer
HQ-Abwürfe, gleicher Definitionen, privater Auswahl, wirklicher Zahlung,
unterbrochener Gutschrift, Wartung und getrenntem Archivdienst aus beiden
Spielersichten und Beobachter, JSON/Replay und den drei Detailmodi in
DE/EN/FR. Kontrolliert beschädigte öffentliche Eingaben sind ausdrücklich
keine nativen Regelfehler. Es gibt keinen neuen Ablaufcursor oder
Regel-/Karten-ID-Sonderweg.

### Tagvermeidung bei Ziehen und Zugende

Bei einer Tagfolge durch eine gerezzte Installation bindet
`tagContinuationCause` die aktuelle Quelle der Zieh- oder Zugendfolge an das
ausstehende Tagereignis. Das Fenster veröffentlicht sie als
`eventModificationCauseDefinitionId`. Das gilt auch beim Wechsel von der
Korp-Zahlung zur Runner-Vermeidung. Die Wahl veröffentlicht erst bei Nutzung
die eingesetzte Schutzkarte in `sourceDefinitionId`. Ihre Kosten und ein
eventueller Trash bleiben von der Ziehfolge getrennt. Das Öffnen einer Wahl
belegt weder eine Zahlung noch eine Tagvergabe. Folgt auf die Korp-Zahlung
ein Schadensfenster, gehört dessen Ursache zum Schaden. Die vorherige
Ziehquittung benennt weiterhin die Karte, die beim Ziehen den Tag ausgelöst hat, in
`sourceDefinitionId`.

Am Zugende kann `sourceDefinitionId` beim Öffnen noch die gleichzeitige
Einnahme bezeichnen. Der Verzicht meldet die Entscheidung. Der passende
öffentliche `add_tags`-Beleg nennt einmal den tatsächlichen Gewinn und
seine Ursache. `chronicle-navigation.test.tsx` prüft die unterbrochene
Ziehfolge und den Übergang zwischen Spielseiten.
`chronicle-detail-localization.test.ts` prüft die gleichzeitige Auszahlung
und Tagfolge einschließlich der Beobachtersicht.

Jede Tagquelle am Zugende meldet ihr Angebot oder die automatische Vermeidung
als eigenen öffentlichen `tag_prevention`-Beleg nach den bisherigen Effekten.
Das gilt auch für das erste Angebot nach einer Auszahlung. Die Angaben zum
geöffneten Fenster lösen keine zweite Anzeige aus. Bei einer weiteren Quelle
bleibt die erste Entscheidung mit ihren Kosten erhalten. Jeder Beleg bindet
seine Ursache und die eingehende Anzahl an die Frage des Runners, das
Korp-Angebot mit öffentlichem Preis und `shieldDefinitionId` oder die
automatische Vermeidung. Die Frage des Runners nennt keine Kandidaten.
Der Wechsel von der Korp zum Runner beim selben Tag bleibt ein einziges
Fensterpaar mit gemeinsamer Ursache. `tagsAdded` enthält am Zugende die
Summe der tatsächlichen Neuzugänge dieser Aktion. Die Engine sammelt intern
über mehrere Aktionen in `endTurnTagIfRunnerReceivedTagAdded`. Die Chronik
verwendet nur die öffentlichen Einzelbelege und die Zahl der aktuellen Aktion.

Die automatische Einmalvermeidung unterscheidet im selben
`tag_prevention`-Ergebnisvertrag die Gewährung (`one_shot_granted`)
vom wirklichen Verbrauch (`one_shot_consumed`). Beide tragen einen
öffentlichen, nicht aus physischen oder verdeckten IDs abgeleiteten
Grantbezug und den wirklichen Rest. Beim Verbrauch benennt
`shieldDefinitionId` die ursprünglich gewährende Karte, die
`sourceDefinitionId` ausschließlich die belegte öffentliche Tagursache,
falls vorhanden. Ein offenes Angebot und ein bereits vom anderen Schild
vermiedener Tag sind keine Einmalvermeidung. Die vorhandene Effektliste
zeigt die tatsächlichen Schritte und getrennte Zahlungen einmal, ohne
Rekonstruktion aus Brett, Karten-ID oder Gesamttagzahl. Neue Karten mit
diesem Mechanikvertrag benötigen dieselbe öffentliche Quellen-/Restbindung
und vorhandenen Übersetzungen, keine zusätzliche Darstellung.

### Optionale Tagwürfe am Zugbeginn

Die optionale Quelle bindet ihren tatsächlichen Angebotsursprung
`createdAtStateVersion` vor der Unterbrechung im vorhandenen
`ChronicleFlowCursor`; die zwei nativen Fortsetzungen behalten den
rein präsentationsbezogenen Cursor. Nur dessen neues Feld wird in diesen
beiden Varianten aus der mechanischen StateHash-Kanonisierung entfernt;
auch wenn der native First-Damage-Reward dieselbe konkrete `corp_start_turn`-
Fortsetzung als `tagReturn.continuation` unter `returnTo:tag_damage` und
`callerKind:corp_start_turn` parkt, wird nur dieses neue Cursorfeld entfernt.
Quelle, Root-Cursor, RNG, Serie, empfangene Tagmenge und alle übrigen
Fortsetzungs- und Rewardfelder bleiben mechanisch gebunden. Ein alter bereits suspendierter Zustand ohne Herkunft wird nicht
durch eine erfundene Herkunft ergänzt. Die mechanische Quellen-/Serienprüfung
erfolgt vor der ersten Antwort und jedem Add-Tag-Verhinderungsschritt, noch
vor Zufallsziehung, Choiceverbrauch oder Zahlung.

`chronicleParts` verweist auf Angebot, Verzicht, offene Serie und tatsächlichen
Abschluss; letzterer beansprucht die konkrete öffentliche Effekt-ID, nicht
eine zweite Tagmenge. Keine private Wahl- oder Instanzkennung im Bezug.
`projectChronicleSequences` prüft die ganze Gruppe vor ihrer Freigabe zur
Verdichtung. Regulär abgeschnittene Herkunft, fehlender Pflichtbeleg im
gelieferten Fenster, Lücke und Widerspruch bleiben unterscheidbar.
Ein unabhängiger gültiger Endbeleg bleibt am Ausschnitt sichtbar. Bei
widersprüchlichen Terminalansprüchen derselben Gruppe bleiben Frage und
Zwischenschritt sichtbar. Der fachliche Würfeladapter interpretiert die
allgemeinen verworfenen Gruppen und ihre geprüften Schritte, einschließlich
Ergebnis gegen Verzicht. Kein positiver Tagbadge oder Tagton aus den
widersprüchlichen Ansprüchen; der gemeinsame Sammler kennt keine Rollphasen.
Agendaantworten, Auszahlung und Schutz bleiben eigenständig. Hat der Runner
Tags bereits tatsächlich erhalten und hält eine unabhängige Schadens- oder
First-Damage-Reward-Folge den nativen Caller offen, belegt
`turnStartTagRollReceived` ausschließlich diesen tatsächlichen Empfang auf
dem betreffenden öffentlichen Ereignis; kein zweiter Choice, Ablauf-Schritt,
mechanischer Zustand oder Terminalbeleg. Der tatsächliche Empfang wird nicht
als drohende Markierung formuliert. Für die spätere Präventionsantwort ohne
ursprüngliche Corp-Entscheidung im selben Ereignis gilt der kartenspezifische
Beleg nur bei sichtbar geprüfter, lückenlos gebundener offener Serie; ein
isolierter späterer Empfang behält echte generische Tag- und Schadensfakten
statt erfundener Quellenbindung. Nur ein genau gebundener einmaliger Empfang
wird durch den terminalen Effekt ersetzt, auch beim echten Ausschnitt mit
sichtbarer lückenloser Serie und Abschluss. Der positive Cue/Ton bestätigt
beim terminalen Ereignis bereits erhaltene Tags, nicht einen neuen Empfang
aus dem Schadensabschluss. Die tatsächliche unabhängige Schadensfolge bleibt
sichtbar; kein rückwirkender Ton. Ungültige Belege können die tatsächliche
generische Tagfolge nicht verdecken.
Keine zweite Zufallsziehung, kein neuer Ablauftracker und keine neue
Regel- oder Mengenautorität. Null Tags ergeben keinen positiven Cue/Ton.


### Quellenbindung bei Zugriffsschaden und Verhinderung

Ein regelkonform veröffentlichter Zugriffseffekt bindet seine tatsächliche
Quelle bereits beim Erzeugen des Schadensereignisses. Der gemeinsame Binder
prüft die aktuelle Zugriffsinstanz, Definition und Phase gegen den öffentlichen
Zugriffskontext. Er hält die Ursache im ImminentEvent fest, ohne die physische
Karte zu rezzen oder dauerhaft aufzudecken. Nicht veröffentlichte verdeckte
Quellen erhalten dadurch keine öffentliche Definition. Fehlende oder
abweichende Zugriffsbindungen scheitern sichtbar.

Das Verhinderungsfenster projiziert die gebundene bekannte Ursache als
`eventModificationCauseDefinitionId`. Sie bleibt über Verzicht und tatsächliche
Verhinderung erhalten, unabhängig von der Quelle der Prävention. Der gemeinsame
Chronikleser verwendet diese Ursache schon im Öffnungseintrag. Eine bereits
bezahlte Zugriffszahlung bleibt auch im einfachen Chronikmodus sichtbar;
eine angekündigte Schadensmenge wird nicht als erlittener Schaden dargestellt.

Die native Engine-Regressionsprüfung von Versiegelte Lieferung hält die
ungerezzte Quelle, Zahlung und Fortsetzung samt Replay/StateHash fest.
`game/damage/card-effect-event-source.test.ts` prüft verdeckte und falsch
gebundene Quellen. `sealed-shipment-presentation.test.tsx` rendert Öffnung,
Zahlung, Verzicht, Präventionsfenster und tatsächliches Ergebnis in DE/EN/FR
aus beiden Sichten. Diese und die Kestrel-/Programmaustauschregression
normalisieren Creditsymbole über den bestehenden zugänglichen
`test-utils/credit-markup.ts`-Helfer; Mengen- und Quellenassertionen bleiben erhalten.

## Enthüllte Stack-Installation

Die Mystery-Box-Fortsetzung projiziert `revealedStackInstallStatus` mit
gebundener Quellen- und Programmdefinition sowie getrennten Schutzreceipts.
Die Chronik nennt Auswahlbeginn, tatsächlichen Schutz samt Verbrauch oder
Rückgabe der Schutzquelle und bezahlten Credits, MU-Unterbrechung und erfolgte
Installation. Trash, Erhalt oder Speicherung der Box auf Backup Drive werden
unterschieden. Diese Folgen bleiben auch im einfachen Chronikmodus sichtbar.
`apps/web/app/mystery-box-chronicle.test.tsx` rendert die nativen öffentlichen
Ereignisse in DE/EN/FR aus beiden Spielersichten.

Ein endgültig erfolgloser Trace vor beiden Zahlungen veröffentlicht die
bekannte Tracequelle als `traceReactionTargetDefinitionId` gemeinsam mit
`traceResolvedBeforePayments` und dem tatsächlich bezahlten Selbsttrash.
Der gemeinsame Formatter nennt Quelle, Traceziel und Folge in DE/EN/FR.
Diese strukturierte Ergebnisfamilie bleibt im Chronikfilter ausdrücklich
sichtbar; die generische Choice-Unterdrückung darf sie auch ohne geladenen
Kartenkatalog nicht anhand eines Ersatztexts entfernen. Ein korrekter isolierter
Formattertest genügt deshalb nicht. Die native gerenderte Regression
`apps/web/app/maintenance-audit-native-chronicle.test.tsx` prüft beide Sichten
und den einfachen wie vollständigen Modus. Fehlende Ergebnisbindungen
scheitern mit einer konkreten Diagnose statt mit erfundenem Ziel.

Öffentliche, an die ausgespielte Karte gebundene Folgen eines Run-Preps
gehören wie bei anderen Preps in den gemeinsamen Haupteintrag. Der Runstart
wird um die tatsächlich aufgelösten Effekte ergänzt; eine zweite Meldung
mit derselben Quelle entfällt. Fremde Quellen und spätere eigenständige
Ereignisse behalten ihre Einträge. `through-the-sparks-chronicle.test.ts`
prüft Durch die Funken mit HQ/R&D, tatsächlichem Netzwerkschaden und Flatline
sowie in DE/EN/FR aus beiden Sichten und im einfachen und vollständigen
Chronikmodus. Replay und StateHash bleiben geprüft.

## Trace-Kontext im Auswahlfenster

Die seitensichere Choice-Projektion bindet Trace-Gebote und die nachfolgende
Korp-Zahlungsaufteilung über die aktuelle Trace-ID an deren Karteninstanz und
Definition. Dadurch nutzen auch diese Entscheidungen den gemeinsamen
Kartenlink samt Tooltip. Widersprüchliche Quellenbindungen scheitern sichtbar.
Die UI verwendet die sichtbaren Trace-Fakten für Grundstärke beziehungsweise
Gebotslimit, Modell und bereits bekannte Stärken. Die Hidden-Bid-Projektion
bleibt maßgeblich; der Runner erhält vor dem Reveal keine Korp-Gebotshöhe.
Native Gegenproben in `choice-view.test.ts` und `decision-source.test.tsx`
prüfen alle drei Profile und beide Bieterseiten; die Firefox-Prüfung prüft
zusätzlich das Drei-Spalten-Raster und die unveränderten Optionsbindungen.


### Würfelgebundene Run-Rückversetzung

Chronik, effektbezogene Projektion und Cue verwenden dieselbe Leselogik des
öffentlichen `rezzedIceRewind`-Belegs. Die Öffnung bleibt eine offene Wahl;
erst der Abschluss benennt die tatsächliche Entscheidung, ohne nochmals einen
Wurf darzustellen. Die Primärzeile besitzt diese Folge; nur der dazugehörige
Subroutine-Effekt wird nicht erneut ausgegeben. Ein fehlender oder
widersprüchlicher Beleg ist eine lokale neutrale Diagnose, kein Ersatzurteil.
Kartenidentität und Fort werden nur aus dem gebundenen öffentlichen Beleg
gelesen; verdeckte Positionen bleiben namenlos.
Die konkrete Subroutine bindet Quelle und Wurf bei Öffnung/Nichtwirkung;
die Choice-Antwort bindet ihre Quelle beim Abschluss. Eine unabhängige
äußere Aktionsquelle im selben Ereignis wird nicht als Subroutinenquelle
behandelt. Vorhandene Fortangaben müssen dem Beleg entsprechen. Für jede öffentlich
mitgelieferte Zieldefinition ist ihr Katalogtitel ebenso erforderlich wie
für die Quelle; eine fehlende Präsentation ergibt dieselbe neutrale
Diagnose und keinen Ersatznamen. Verdeckte Ziele ohne Definition bleiben
zulässig namenlos.
