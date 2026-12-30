# Projekt Enemy – Den gegnerischen Spielplan erkennen

Ein Runner ohne sichtbaren Eisbrecher könnte auf einen Run verzichten,
weil er über Bad Publicity gewinnen will. Er könnte aber auch auf Geld
warten oder das ICE umgehen. Für die Korp macht das einen Unterschied,
wenn sie jetzt eine Agenda hinter einem einzigen ICE auslegen kann.

Enemy soll für beide Seiten prüfen, ob die bisher sichtbaren Karten und
Handlungen die **nächste Reaktion der Gegenseite** besser vorhersagen
als die aktuelle Stellung und eine einfache Zählung früherer Gelegenheiten.
Dazu werden mögliche Siegwege, Fortschritt und Zeitdruck eingeschätzt.
Über den eigenen Zug entscheiden weiterhin die zuständigen Planer.

## Arbeitsstand und offene Fragen

**Stand 30.12.2026 · Planung nach dem Konzeptreview.** EN-01 ist noch
offen. Es gibt keine implementierte Enemy-Prognose und keine Messung
ihres Nutzens im Spiel. Die Bots verwenden bereits Kartenwissen und
Ereignisse.

**Geprüfte Grundlage.** Die [Kartenbeispiele](#signalkarten-und-gegenbeispiele)
und die erste Prüfung der Informationswege stammen vom Stand
`e40ab77c8f8`. Der Abgleich mit `71c378f11a` bestätigt die Unterscheidung
zwischen Ereignisanteil und Fortangriff sowie die bereits vorhandene
[Runner-Verteidigung](#was-die-bots-bereits-wissen). Ob diese Informationen
in einer bestimmten historischen Entscheidung vorlagen und wie der Bot
sie nutzte, ist anhand des damaligen Verlaufs zu prüfen.

**Als Nächstes** in [EN-01](#drei-rekonstruktionen-für-en-01) an vorhandenen
Verläufen den ersten Hinweis und die letzte offene Wahl rekonstruieren.
Mit der Korp beginnen. Noch ungeklärt sind die Verfügbarkeit der
Originalpartien und die Zahl unabhängiger Gelegenheiten. Davon hängen
die [Vergleichsfälle und Mindestanforderungen](#en-02--reichen-die-vergleichsfälle-aus)
ab. Eine neue Spielserie oder eine Änderung des Spielverhaltens ist
damit nicht verbunden.

**Wann ist die Untersuchung abgeschlossen?** Für Fortangriff und
Tag-Schaden jeweils ein [eigenes Urteil](#abschluss-je-seite-und-frage)
festhalten. Reichen die Fälle nicht aus oder genügt die einfache Zählung,
endet die Untersuchung für diese Frage mit dem begründeten Befund.
Bei einem belastbaren Vorteil und einer echten Wahl endet sie mit der
Übergabe an die Planung. Eine bessere Prognose allein belegt noch
keinen besseren Spielzug.

[Zuständigkeiten](#zuständigkeiten) ·
[Informationsgrenzen und Übergabe](#informationsgrenzen-und-übergabe) ·
[Arbeitspakete](#arbeitspakete-und-entscheidungspunkte) ·
[Abschluss je Frage](#abschluss-je-seite-und-frage)

## Die beiden Vorhersagen

| Beobachtende Seite | Erste Vorhersage | Was Enemy zusätzlich erklären müsste |
| --- | --- | --- |
| Korp | Beginnt der Runner im nächsten vollständigen Zug einen Run auf das bezeichnete Außenfort, wenn die Korp den erwogenen Schutz anbietet? | Die Zielwahl über sichtbare Fähigkeiten und die bisherige Angriffshäufigkeit bei vergleichbaren Gelegenheiten hinaus. |
| Runner | Wenn der Runner seinen Tag behält, nutzt die Korp diesen Tag in ihrem nächsten Zug für Schaden? | Die Verwertung des Tags über die heutige Gefahrenprüfung hinaus. Eine kurzfristige Agenda-Wertung wird parallel erfasst. |

**Korp.** Der Runner hat N.E.T.O. ausgelegt, keinen sichtbaren Eisbrecher
und bereits eine vergleichbare Wertung zugelassen. Kann die Korp eine
weitere Agenda hinter einem günstigen ICE riskieren? Enemy soll die
Angriffsneigung einschätzen. Ob ein Durchbruch möglich ist und ob sich
ein zweites ICE lohnt, prüfen die zuständigen Planmodule.

**Runner.** Der Runner hat bei einem Zugriff Scorched Earth gesehen.
Die Korp erhält Geld und entwickelt ein Außenfort. Welche Hinweise auf
Tag-Schaden oder schnelle Wertung gelten noch? Beide Gefahren können
zugleich bestehen. Die Runner-Planung wägt Schutz, Reserve und Run ab.

## Zuständigkeiten

| Frage | Zuständig | Übergabe und Grenze |
| --- | --- | --- |
| Was kann eine Karte leisten, welche Partner gehören zu einem Siegweg? | Kartenregeln, vorhandene Kartenrollen und [First Blood](../deck-library/first-blood/first-blood.md) | Gemeinsame Begriffe und belegte Zusammenhänge wiederverwenden. First Blood analysiert die **eigene** vollständige Liste. Dessen Deckanalyse, Listenbindung und KI-Hinweise bleiben dort. Aus beobachteten Karten keine gegnerische Liste ergänzen. |
| Was hat diese Seite wann erfahren und was weiß sie noch? | [KI-Eingabe](controller-contract.md#ai-input), [Ereignisverlauf](../../../packages/ai/src/decision-event-history.ts) und [bestehendes Wissensmodell](../../../packages/ai/src/belief-state.ts) | Sichtbarkeit, Erinnerung, bekannte Positionen und deren Verfall bleiben bei den bisherigen Modulen. Enemy verwendet ihre Ergebnisse. |
| Wie gut erklären mögliche gegnerische Pläne diese Beobachtungen? | **Enemy** | Liefert konkurrierende Vermutungen, Hinweise dafür und dagegen, Unsicherheit, beobachteten Fortschritt und begrenzte Vorhersagen. Keine Kartenidentifikation aus Decknamen, keine Aktionsgewichte. |
| Ist ein Zugriff, eine Verteidigung oder Wertung möglich und bezahlbar? | Engine und [zuständige Planmodule](planning-architecture.md) | Legale Aktionen, Kosten, erreichbare Ziele, konkrete Durchbrüche und gesicherte Abschlüsse bleiben dort. Die [Agenda-Risikoprojektion](corp-agenda-risk-projection.md) bestimmt keine gegnerische Zielwahl. |
| Lohnt sich das Risiko für die Korp? | [Korp-Planung](corp-plan-contracts.md) und [Meister](projekt-meister.md#ziel-und-grenzen) | Angebot, Vergleich, Finanzierung, Prognose des Stellungsvorteils und Wahl zwischen Schutz und Wertung verbleiben dort. Oldboy und Maestro H getrennt prüfen. |
| Soll der Runner angreifen, sich schützen oder weiter aufbauen? | [Runner-Planung](runner-plan-contracts.md) | Sie entscheidet über Runziel, Tagabbau, Reserve und Tempo. Meister ist ein Korp-Projekt. |

**Abgrenzung im Fehlerfall.** Fehlt im eigenen Deckprofil eine Kartenrolle,
geht der Befund an First Blood. Fehlt trotz sichtbaren Ereignisses die
Information in der zulässigen Eingabe, zuerst die Projektion klären.
Ist die Information vorhanden, aber die Vermutung falsch, prüft Enemy
die Ableitung. Erkennt der Bot den Zeitdruck und fehlt trotzdem ein
finanzierbares Angebot oder dessen Vergleich, untersuchen die jeweiligen
Planmodule den Fall.

**Beispiel für die Übergabe an Meister.** Der Vergleich zwischen HQ und
Außenfort gehört zum [Prüfauftrag von Meister](projekt-meister.md#strategisches-stellungswissen).
Dort sind die Kosten eines Durchbruchs, die verbleibenden Mittel und der
mögliche Punkteverlust zu klären. Ob ein attraktives HQ den Runner vom Außenfort
ablenkt, ist eine Vermutung zur Zielwahl. Enemy könnte dafür einen Hinweis
liefern. Ein ausgelassener Angriff belegt weder die Wirkung des Köders
noch die Sicherheit eines schwächer geschützten Forts.

## Was die Bots bereits wissen

- **Korp.** Das [Wissensmodell](../../../packages/ai/src/belief-state.ts)
  zählt `start_run` und `access_card` gemeinsam. Die
  [Stellungsprognose](../../../packages/ai/src/simulation/corp-position-features.ts)
  erfasst Runstarts auch separat als `runnerRunStarts`. Ohne Runstarts
  und Zugriffe liefert das Wissensmodell `remoteContestProbability = 0`.
  Die Prognose weist den Anteil der Außenforte (`remoteEventShare`) dann
  als unbekannt (`null`) aus. Die Null im Wissensmodell gibt keinen Grund,
  eine Agenda schwächer zu schützen.

  Ein Außenfort-Run mit einem Zugriff und ein HQ-Run ohne Zugriff
  ergeben einen Außenfortanteil von 2/3. Griff der Runner das Fort bei
  vier vergleichbaren Angeboten einmal an, beträgt die Angriffshäufigkeit
  dagegen 1/4.
- **Korp-Planung.** [Frühes Werten](corp-plan-contracts.md#frühe-wertung-und-wechsel-zum-wettlauf),
  [begrenztes Eröffnungsrisiko](../../../packages/ai/src/runtime/corp-opening-rush.ts)
  und [unbehelligte Köder](corp-plan-contracts.md#deckstrategie-für-finanzierte-wertungsforts-und-markentransfer)
  sind eigene Mechanismen. Ein ignorierter ungeschützter Köder und eine
  später gewertete, knapp geschützte Agenda sind verschiedene Beobachtungen.
- **Runner.** Die [Verteidigung](runner-plan-contracts.md) nutzt das
  HQ-Gedächtnis, eine weiterhin bekannte oberste Karte von F&E für das
  Pflichtziehen, mögliche Auslöser, Budget und verfügbare Aktionen.
  Die [Gefahrenprüfung](../../../packages/ai/src/runner/defense-recovery/next-corp-turn-punish.ts)
  berücksichtigt auch eine früher beobachtete Schadensoperation ohne
  gesicherten Platz in HQ. Unter bestimmten Bedingungen sucht die
  [Verteidigung eine kostenlose Ziehaktion](../../../packages/ai/src/runner/defense-recovery/defense-signals.ts).
  Bei einem vorhandenen Tag prüft sie außerdem, ob der Abbau direkt
  möglich ist. Fehlen Credits und bleibt mehr als ein Klick, kann sie
  einen Finanzierungsweg für diesen Zug suchen. Der
  [Verteidigungsplan](../../../packages/ai/src/runner/defense-recovery/defense-plan-module.ts)
  verarbeitet den Bedarf. EN-01 unterscheidet den erkannten Schaden,
  das tatsächlich verfügbare Schutzangebot und die gewählte Aktion.
- Der [Kampagnenplaner](turn-campaign-planner.md#45-gegnerische-reaktion)
  sieht mehrere mögliche gegnerische Reaktionen vor. Dort liegt ein
  möglicher späterer Übergabepunkt. Zuerst klären, welche vorhandenen
  Schätzungen die einzelnen Planmodule tatsächlich verwenden. Dass ein
  Feld existiert, belegt noch keine Wirkung auf eine Entscheidung.

## Welche Hinweise zählen?

### Signalkarten und Gegenbeispiele

Arbeitsgrundlage sind die aktiven [Standardlisten](../../../data/decks/standard-deck-catalog-1.0.0.json)
und ihre [abgeleiteten Siegwege](../../../apps/web/features/decks/standard-deck-plans.generated.ts)
am Prüfstand `e40ab77c8f8`. Beim Vergleich wurden Listenkennung, Version
und Seite abgeglichen. Jede Liste zählt einmal. Ein Exemplar genügt,
unabhängig von der Spielhäufigkeit. Gleichrangige Siegwege zählen mit. Die Untertypen
der Karten in den fünf N.E.T.O.-Listen wurden anhand der CardSpecs mit
der Eisbrechererkennung im [Wissensmodell](../../../packages/ai/src/belief-state.ts)
abgeglichen.

| Beobachtete Karte | Befund im Katalog | Was offen bleibt |
| --- | --- | --- |
| N.E.T.O. (381) | 5 von 65 Runner-Listen. Vier verfolgen direkte Publicity, eine nutzt Connections. Keine der fünf enthält einen Eisbrecher. Insgesamt führen 10 Listen einen Publicity-Weg, davon 6 einen direkten. | Ohne die vier verwandten TRQ-14-Listen bleibt nur eine N.E.T.O.-Liste aus TRQ 17 mit Connections. Zwei TRQ-13-Listen verfolgen direkte Publicity ohne N.E.T.O. Eigene Listen können N.E.T.O. und Eisbrecher verbinden. |
| Scorched Earth (514) | 9 von 74 Korp-Listen. Alle neun führen den Weg über Tags und Schaden, fünf zugleich einen Agendaweg. | Drei der zwölf Listen mit Tag und Schaden kommen ohne diese Karte aus, darunter Classic Tag ’n’ Bag. Express Shutdown hat beide Siegwege. Eine gesehene Kopie kann bereits verbraucht sein. |

Diese Zählungen beschreiben Listen. Ob eine Karte in einer Partie früh
sichtbar wird, hängt auch von Zahl der Kopien, Suchmöglichkeiten und
Spielweise ab. Die Klassifikation von First Blood verwendet zum Teil
dieselben Karten. Übereinstimmung mit ihr ist daher kein unabhängiger
Wirksamkeitsnachweis. Aus fünf Treffern folgt keine Sicherheit für die
laufende Partie. Für unbekannte Decks und Mischformen muss Platz bleiben.

### Aus einer Beobachtung wird eine überprüfbare Vermutung

1. **Sichtbares Ereignis festhalten.** Karte, Aktion, Ziel, Zeitpunkt und
   Herkunft zuordnen. Eine über N.E.T.O. gezeigte und danach ausgespielte
   Karte belegt ohne weiteren Nachweis keine zweite Kopie. Wiederholte
   Aktivierungen zeigen Aktivität, aber keine unabhängigen Deckfamilien.
2. **Alternativen offenhalten.** Suchwerkzeuge, Geld und zusätzliche
   Aktionen können zu mehreren Plänen passen. Prüfen, ob ein Hinweis
   zwischen diesen Wegen unterscheidet. Eine Korp kann mit Agenden punkten
   und zugleich Tags verwerten. Ein Runner kann parallel Agenden stehlen.
3. **Gelegenheit und Verhalten trennen.** Ein mögliches Angriffsziel aus
   der damaligen Sicht des Gegners beschreiben. Bei einem verdeckten
   Einbau kennt der Runner die Agenda gewöhnlich nicht. Ein sichtbarer
   Fortschrittsmarker erhöht die Auffälligkeit, beweist den Inhalt aber
   nicht. Unbekannte Handkarten und verdeckte ICE-Werte bleiben unbekannt.
4. **Fortschritt und Frist getrennt schätzen.** Öffentliche Punkte, Mittel,
   installierte Karten und beobachtete Folgen zählen. Ein schneller
   Abschluss kann plausibel sein, auch wenn bisher kein Punkt gefallen
   ist. Nur sichtbare Voraussetzungen dürfen als erfüllt gelten.
5. **Nach jeder relevanten Änderung neu einschätzen.** Ein passender
   Eisbrecher, ein erfolgreicher Durchbruch oder ein anderer Angriffsweg
   kann die frühere Risikoeinschätzung sofort entkräften. Der Publicity-Plan
   kann trotzdem weiter bestehen. Verbrauchte Karten, verlorene Quellen
   und überholte Beobachtungen dürfen keine aktuelle Verfügbarkeit vortäuschen.

## Drei Rekonstruktionen für EN-01

Für jeden Fall den **ersten erkennbaren Hinweis** und die **letzte noch
offene Wahl** markieren. Fallen sie zusammen, genügt ein Zeitpunkt.
Die zulässige Sicht unmittelbar vor der Wahl festhalten. Je Hinweis
Quelle, damalige Gültigkeit, zuständiges Modul und tatsächliche Verwendung
angeben. Die finanzierbaren Alternativen, den bisherigen Befund und die
offene Frage festhalten, bevor der weitere Verlauf ausgewertet wird.
Fehlt ein Originalverlauf, bleibt die Lücke sichtbar. Bei gleicher zulässiger
Sicht muss der Befund auch mit ausgetauschten Geheimnissen gleich bleiben.
Die drei Fälle zeigen, ob die Rekonstruktion gelingt. Eine Trefferquote
lässt sich daraus noch nicht ableiten.

### 1 · Korp vor dem ersten Faked Hit

In der [Fixer-Partie](../deck-library/first-blood/kartenrollen.md#was-die-fixer-partie-gezeigt-hat)
spielte der menschliche Runner nach sechs Aufbauzügen drei Faked Hits im
siebten und vier im achten Zug. Er gewann ohne Run. Vor dem ersten Treffer
nahm er über acht N.E.T.O.-Aktivierungen 16 Karten auf, darunter keinen
Faked Hit. Wann deuteten die gezeigten Karten, Finanzierung und zusätzliche
Aktionen erstmals auf einen Wettlauf hin? Hatte die Korp da noch eine
Wahl? Aus dieser Partie folgt keine allgemeine Acht-Züge-Frist.

Die [Regel von N.E.T.O.](../../../packages/cards/src/specs/originalset-v1/onr_v1_169_n-e-t-o.card-spec.ts)
erlaubt nur die Aufnahme von Preps und Ressourcen. **Dass dabei kein
Eisbrecher gezeigt wird, verrät nichts über Eisbrecher im Stack.** Ob ein
Eisbrecher installiert ist, lässt sich separat beobachten. Nur angesehene
oder zurückgemischte Karten bleiben der Korp unbekannt.

Die [Auswahl der Engine](../../../packages/engine/src/game/hidden-zone/topn-move-intents.ts)
bis zur [KI-Eingabe](../../../packages/ai/src/input-dto/public-event.ts)
verfolgen. `publicRevealDefinitionIds` und `revealedCardDefinitionIds`
beschreiben bei dieser Auswahl dieselben Karten. Pro Ereignis die
Auswahl einmal zählen und darin tatsächlich gezeigte Mehrfachkopien
erhalten. Für die historische Partie belegen, was bei der Korp ankam.

### 2 · Korp vor einer knapp geschützten Agenda

- **Gelegenheit.** Je Außenfort und nächstem vollständigen Runner-Zug
  höchstens ein Angebot zählen. Vor der Antwort müssen ein aus damaliger
  Sicht erkennbares Ziel, Zeit zum Reagieren und ein plausibler Run
  vorliegen. Nur für die Korp nachvollziehbare Hinweise darauf verwenden,
  was der Runner sehen konnte. Die spätere Wertung darf keine
  Aufnahmebedingung sein. Köder und gestohlene Agenden nach denselben
  sichtbaren Kriterien behandeln. Gleichzeitig angebotene Forts bleiben
  derselben Partie zugeordnet.
- **Antwort.** Über [runStartServerIdFromEvent](../../../packages/ai/src/public-event-history.ts)
  das angegriffene Fort bestimmen. Die [Engine](../../../packages/engine/src/game/events/build-event.ts)
  meldet auch per Karte ausgelöste Runs und unterscheidet Angriffsziel
  und Zugriffsziel. Ein abgebrochener oder gestoppter Run zählt als
  Versuch. Mehrere Starts auf dasselbe Fort und zusätzliche Zugriffe
  zählen zusammen als eine positive Antwort. Ohne belegte Gelegenheit, eindeutige Zielbindung
  oder hinreichende Historie bleibt die Antwort offen.
- **Erster Versuch, Wiederholung, Korrektur.** Vor dem ersten Angebot
  nur sichtbare Fähigkeiten und Hinweise ansetzen. Nach einer unbehelligten
  Wertung eine einzelne Beobachtung vermerken. Nach einer weiteren
  vergleichbaren Gelegenheit prüfen, ob eine geringere Angriffsneigung
  den nächsten Versuch besser vorhersagt. Auch wiederholter Verzicht
  beweist keine eisbrecherfreie Liste. Fehlendes Geld, ein lohnenderes
  Ziel oder die Sorge vor einem Köder können dasselbe Verhalten erklären.
  Einen später installierten passenden Eisbrecher oder eine Umgehung als
  Gegenprobe einspielen.
- **Vergleich.** Vor der Wahl Fort und betrachteten Schutz festhalten.
  Als erstes Beispiel dient ein günstiges, bezahlbares ICE, das einen
  Run stoppen kann. Wirkungslose und unbezahlbare ICE gesondert prüfen.
  Auswertbar ist nur der tatsächlich angebotene Schutz. Blieb das Fort
  hinter zwei ICE unbehelligt, bleibt der Verlauf hinter einem ICE offen.
  Abbruch, Stopp, Zugriff, Diebstahl und spätere Wertung getrennt erfassen.
  Zusätzlich beschreiben, ob der Runner in den nächsten zwei eigenen Zügen
  Punkte für Schlechte Publicity erzielt oder auf diesem Weg gewinnt.

### 3 · Runner vor der Wahl zwischen Schutz und Angriff

**Entscheidung vor dem nächsten Run.** Der Runner sieht bei einem
Zugriff eine Schadensoperation. Später wird er markiert, während die
Korp zugleich eine verdeckte Karte entwickelt. Welche Gefahr ist jetzt
dringlich? Als Entwicklungsfälle dienen [Express Shutdown und Classic
Tag ’n’ Bag](../deck-library/first-blood/first-blood.md#tag-und-schaden).

- Gesehene Schadensquelle, öffentlich gewordene Tagquelle, Geld und
  tatsächliche Verwendung verbinden. Eine früher in HQ gesehene Karte
  verliert nach unbekannten Abgängen gegebenenfalls ihren sicheren Ort.
  Eine abgeworfene oder gespielte Kopie bleibt ein Hinweis auf den
  Siegweg. Sie belegt keine weitere Kopie in HQ.
- Eine schnelle Wertung als konkurrierenden Weg prüfen. Beobachtete
  kurze Folgen aus Installation, Fortschritt und Wertung sowie öffentlich
  eingesetzte Zusatzaktionen sind Hinweise. Ein entwickeltes, verdecktes
  Ziel kann auch ein Köder sein. Wiederholt ausgebliebenen Schaden nach
  einem Tag nur bei nachvollziehbarer Gelegenheit berücksichtigen.
- **Gegenproben.** Tag ohne Schadensquelle, Schaden ohne Tag, fehlendes
  Geld, andere Verwendung des Tags, kurze Wertung trotz Schadensplan,
  Mischdeck und bewusst verzögerte Wertung. Ein sichtbarer zwingender
  Schadensfall behält Vorrang vor jeder Häufigkeitsschätzung.

**Wie ist ausgebliebener Schaden zu werten?** [Scorched Earth](../../../packages/cards/src/specs/originalset-v1/onr_v1_302_scorched-earth.card-spec.ts)
setzt einen Tag voraus und kostet drei Credits. Entfernt der Runner seinen
einzigen Tag und erhält keinen neuen, kann gerade die richtige Warnung
den Schaden verhindert haben. Die spätere Handlung dient ausschließlich
der Zuordnung in der Auswertung.

| Beobachteter Verlauf | Bewertung der ursprünglichen Frage |
| --- | --- |
| Der Tag bleibt bestehen, die Korp nutzt ihn im nächsten Zug für Schaden. | Ja. Nutzung, tatsächlich erlittenen Schaden und Flatline getrennt erfassen, auch bei Prävention. |
| Der Tag bleibt bestehen, das vollständige Fenster verstreicht ohne Nutzung. | Nein für die Nutzung. Nur bei belegbarer Gelegenheit als Hinweis auf einen ausgelassenen Angriff werten. |
| Der Runner baut den Tag ab. | Die Gefahr beim Stehenlassen bleibt unbeobachtet. Ein neuer Tag nach dem Abbau beginnt einen anderen Verlauf. |
| Die Handlung, der Zeitpunkt oder die Folge lässt sich nicht rekonstruieren. | Offen mit Grund. |

Eine Agenda-Wertung bis zum Ende des nächsten Korp-Zugs separat erfassen.
Beide Ereignisse können eintreten. Gerade bei großer Gefahr wird ein
Runner den Tag möglicherweise häufiger entfernen. Die verbleibenden
Fälle beschreiben dann eine Auswahl. Ob Tagabbau, Reserve oder Angriff
besser gewesen wäre, kann erst ein eigener Vergleich der Spielweisen
beantworten.

## Informationsgrenzen und Übergabe

Für Enemy gilt die [Spielersicht der Engine](../engine/player-contract.md)
zum jeweiligen Entscheidungszeitpunkt. Dazu zählen eigene Beobachtungen
wie ein HQ-Zugriff des Runners. Was dabei allein der Runner gesehen hat,
bleibt der Korp verborgen. Die vollständige gegnerische Liste, Deckwahl,
Listenkennung, verborgene Karten, gegnerische Pläne, private Choices,
Seed und zukünftige Ereignisse sind als Eingaben ausgeschlossen.
Auch eine vermeintlich eindeutige Kombination gestattet keinen Abruf
einer passenden Gegnerliste. Erkenntnisse bleiben an Partie und Seite
gebunden. Keine Spielerprofile über Partien hinweg. Auch wenn die
[Deckanzeige](../deck-library/local-file-deck-library-2026-05-07.md#decksymbole)
das Deck eines gegnerischen Bots zeigt, bleibt es für Enemy ausgeschlossen.

Die [technische Analyse](../../../AGENTS.md#vollständige-spielprotokolle-für-technische-analysen)
darf den vollständigen Verlauf beider Seiten zur Kontrolle auswerten.
Bei der Rekonstruktion einer Entscheidung bleiben der spätere Ausgang
und die private Sicht der Gegenseite ausgeschlossen. Das gilt auch für
die Auswahl der damals erkennbaren Angriffsziele.

Für den privaten Versuch sind folgende Angaben je Entscheidung vorgesehen.

| Bestandteil | Inhalt |
| --- | --- |
| Bezug | Seite, Zeitpunkt, beobachtete Stellung, erwogene eigene Handlung, gegebenenfalls Fort und Schutz |
| Hypothesen | Mögliche Siegwege, Alternativen, stützende und widersprechende Ereignisse, Wissenslücken |
| Fortschritt | Sichtbar erfüllte Voraussetzungen, offene Voraussetzungen, frühestes plausibles Zeitfenster unter benannten Annahmen |
| Vorhersage | Konkret bezeichnetes Ereignis mit Frist, Vergleich zur bisherigen Schätzung und Unsicherheit. Wahrscheinlichkeiten zunächst nur zur privaten Auswertung. |
| Neubewertung | Was die Einschätzung verändert hat und wann sie nicht mehr gilt |

Ein Planer darf denselben Befund aus Stellung und Enemy nur einmal
berücksichtigen. Insbesondere die Chance eines **Versuchs** von der
Chance eines **erfolgreichen Zugriffs bei diesem Versuch** unterscheiden.
Keine pauschale Multiplikation getrennter Schätzungen. Ein ausbleibender
Run sagt wenig darüber aus, ob ein möglicher Durchbruch funktioniert
hätte. Offene Einschätzungen liefern keinen Abschlag auf den Schutzbedarf.

## Wo die Ergebnisse festgehalten werden

Diese Seite führt den Plan und die Entscheidungen für beide Seiten.
Je Frage den Softwarestand, die damals sichtbaren Hinweise, den Vergleich,
seine Grenzen und die Entscheidung hier festhalten. Fehlt ein Beleg,
die betroffene Frage und die fehlende Beobachtung benennen.

Für private Auswertungen unter `docs/Berichte/` gelten die
[Vorgaben für Berichte](../../../AGENTS.md#paarungsberichte-und-ablage).
Den Fundort hier vermerken. Die für EN-05 zurückgehaltenen Verläufe
und Ergebnisse erst zur unabhängigen Schlussprüfung öffnen.

## Arbeitspakete und Entscheidungspunkte

Die folgenden Schritte sind geplant. Über die Fortsetzung wird pro
Vorhersage getrennt entschieden. Eine belastbare Antwort für eine Seite
kann auch dann genutzt werden, wenn für die andere Vergleichsfälle fehlen.

| Paket | Ergebnis | Wann geht es weiter? |
| --- | --- | --- |
| EN-01 · Bestand und Sicht | Die drei Rekonstruktionen mit Zeitpunkten, Quellen, heutiger Verwendung, Vergleichswert oder Lücke und späterem Ausgang. | Je Frage muss ein rechtzeitig erkennbarer zusätzlicher Hinweis oder eine bisher fehlende Auswertung plausibel sein. Fehlende Projektion und fehlende Planangebote an die zuständigen Module geben. |
| EN-02 · Vergleichsfälle | Hauptfrage, eigene Handlung, Gelegenheit, Frist, Vergleich, Fallgruppen, Mindestbelegung und Abbruchregeln vorab festlegen. | Nur bei ausreichender unabhängiger Grundlage für die jeweilige Frage zu EN-03 und EN-04. Sonst mit dokumentierter Lücke abschließen. |
| EN-03 · Signalkarten | Sichtbare Kartenrollen, Kombinationen und Gegenbelege je Siegweg beschreiben. Parallele Wege und unbekannte Listen zulassen. | Nach EN-02. Gegen häufige Mehrzweckkarten, eigene Listen und Fälle ohne auffällige Signalkarte prüfen. Keine Sonderregel für N.E.T.O. oder Scorched Earth. |
| EN-04 · Gelegenheiten und Tempo | Für beide Seiten Vorbereitung, Gelegenheit, tatsächliche Antwort und Fortschritt zeitlich verbinden. | Nach EN-02 parallel zu EN-03 möglich. Einfache Zählung, Wiederholung, fehlende Gelegenheit, verspätete Antwort und Strategiewechsel unterscheiden. |
| EN-05 · Vorhersage ohne Spieleingriff | Nach EN-03 und EN-04 die zusätzlichen Informationen an identischen Zeitpunkten vergleichen und die gewählte Variante einmal unabhängig prüfen. | Nur bei belastbarem Zusatznutzen und bestandenen technischen Prüfungen für diese Frage zu EN-06. |
| EN-06 · Nutzen für die Planung | Je erfolgreicher Frage eine Entscheidungsvorlage mit Empfänger, zwei ausführbaren Alternativen, zusätzlichem Hinweis und möglichen Fehlentscheidungen. | Übergabe an Meister oder Runner-Planung. Freie Vergleichspartien mit veränderter Wahl und eine Aktivierung benötigen einen eigenen Auftrag. |

### EN-02 · Reichen die Vergleichsfälle aus?

1. **Vor der Auswertung trennen.** Entwicklungsfälle einschließlich Fixer,
   Gegenproben, Fälle für die Auswahl der Variante und unabhängige
   Schlussfälle kennzeichnen. Eng verwandte Listen beider Seiten nach
   Familie zusammenhalten. Kopien, Verzweigungen und Ausschnitte derselben
   Partie bleiben in einer Gruppe. Neue Partien bekannter Paarungen
   getrennt von bisher ungesehenen Familien und eigenen Listen betrachten.
   Für die Schlussgruppe vorab nur die zur Zuordnung nötigen Angaben
   verwenden. Den Verlauf und die Ergebnisse erst nach der Auswahl öffnen.
2. **Bestand erheben.** In den Entwicklungsdaten je Frage Partien,
   Familien, Gelegenheiten, positive und negative Antworten zählen.
   Verhinderte Verläufe, fehlende Gelegenheiten, Lücken und vorzeitig
   beendete Zeitfenster mit Grund ausweisen. Ein bereits eingetretenes
   Ereignis bleibt beobachtet. Ein vor dem Partieende ausgebliebenes
   Ereignis bei unvollständiger Frist bleibt offen. Menschliche und
   automatisierte Spielweisen sowie frühe und späte Entscheidungen
   getrennt ausweisen.
3. **Maßstäbe vorab festschreiben.** Aus der beobachteten Häufigkeit und
   den Folgen eines Fehlers je Frage begründen, wie viele unabhängige
   Partien, Familien und Fälle beider Ausgänge mindestens nötig sind.
   Mindestabdeckung, praktisch relevanten Vorteil, zulässige Zahl
   schwerer Fehler und Abbruchgrenze festlegen. Besonders schwer wiegen
   übersehene Angriffe auf spielentscheidende Agenden und übersehene
   tödliche Folgen. Auch unnötige Warnungen erfassen. Ein vermeintlich
   verpasster Gewinnrun bleibt ohne belegte Alternative eine Vermutung.

Fehlt eine Ergebnisart oder lässt sich keine unabhängige Prüfung abteilen,
bleibt die Frage offen. Weitere Züge derselben Partie ersetzen keine
unabhängigen Fälle. Die [Stellungsprognose von Meister](projekt-meister.md#phase-e--lernen)
untersuchte den Spielausgang. Ihre Ergebnisse begründen den Vergleich
mit einer einfachen Schätzung. Die Schwellen für Fortangriff und
Tag-Schaden sind je Frage in EN-02 festzulegen.

### EN-05 · Was bringt die Deutung des Spielplans zusätzlich?

Vor jeder Wahl den Verlauf abschneiden. Nur die zu diesem Zeitpunkt
zulässigen Informationen und die ausdrücklich betrachtete eigene
Handlung verwenden. Erst nach der Vorhersage die gespielte Handlung und
die tatsächliche Folge öffnen. Die Varianten mit derselben einfachen
Schätzmethode auf denselben Gelegenheiten vergleichen.

| Vergleich | Verwendete Information |
| --- | --- |
| Heutiges Wissen | Sichtbare Stellung und bereits verfügbare Schätzungen einschließlich der konkreten Runner-Verteidigung. Wo eine Schätzung fehlt, aus den Entwicklungsdaten die Häufigkeit vergleichbarer Fälle bestimmen. |
| Einfache Zählung | Heutiges Wissen plus bisherige Antworten bei vergleichbaren Gelegenheiten dieser Partie. Ohne bisherige Gelegenheit ist diese Angabe unbekannt. |
| Karten | Zusätzlich zur einfachen Zählung die beobachteten Rollen und Kombinationen aus EN-03. |
| Verlauf | Zusätzlich zur einfachen Zählung die zeitliche Folge, Wiederholung und Änderung der Gelegenheiten aus EN-04. |
| Kombination | Einfache Zählung mit beiden Ergänzungen. |

Vor der Schlussprüfung die stärkere einfache Referenz und eine zu
prüfende Erweiterung anhand der dafür abgetrennten Fälle auswählen.
Alle Entscheidungen zur Methode vor der Schlussprüfung festhalten.
In die einfache Zählung dürfen nur frühere, bereits abgeschlossene
Gelegenheiten eingehen. Häufigkeiten über mehrere Partien und alle
Parameter der Schätzung ausschließlich aus den Entwicklungsdaten ableiten.
Eine Gefahrenwarnung oder ein Ereignisanteil ist zunächst ein Hinweis.
Als direkte Vergleichsprognose kommt nur eine begründete Wahrscheinlichkeit
für dasselbe Ereignis mit derselben Frist infrage.

**Erfolgskriterien je Frage.** Für Wahrscheinlichkeiten den mittleren
quadratischen Vorhersagefehler (Brier-Score) je Partie berechnen. Den
Fehler der Erweiterung vom Fehler der Referenz abziehen. Ein positiver
Wert bedeutet eine Verbesserung. Die Differenzen über Partien gleich
gewichten. Die Abdeckung jeder Variante, die Fehler auf gemeinsamen
Fällen, Fehlalarme, seltene Abschlüsse und die tatsächlich beobachteten
Häufigkeiten je Vorhersagebereich berichten. Früh verfügbare Hinweise
gesondert auswerten. Das Auslassen schwieriger Fälle darf keinen Vorteil
vortäuschen.

Für eine positive Empfehlung müssen alle drei Bedingungen erfüllt sein.

1. Die unabhängige Prüfung erreicht die in EN-02 festgelegte
   Mindestbelegung, Mindestabdeckung und Mindestverbesserung und hält
   die Grenzen für schwere Fehler ein.
2. Die Untergrenze des gepaarten 95-%-Intervalls für den Vorteil liegt
   über null. Dafür ganze Partien für beide Varianten gemeinsam mit
   Zurücklegen ziehen. Das Intervall beschreibt die untersuchten
   Paarungen. Beim getrennten Weglassen jeder einzelnen
   Korp- und Runner-Familie muss die Richtung positiv bleiben. Fehlen
   dafür Familien, bleibt die Übertragbarkeit offen.
3. Die technischen Prüfungen sind bestanden. Schon in EN-01 die Sicht
   anhand der Quellen nachvollziehen. Am Beobachter bei gleicher
   zulässiger Sicht verdeckte gegnerische Karten, Hand und Stapel tauschen.
   Die Ausgabe muss gleich bleiben, ebenso nach Wiederaufnahme und
   doppelter Zustellung desselben Ereignisses. Mit und ohne Beobachter
   müssen Befehle, Zufallsziehungen, Replays und StateHashes übereinstimmen.
   Zeit je Entscheidung und Speicherbedarf erfassen. Keine zusätzlichen
   Angaben in normalen Protokollen, Spieleransichten oder öffentlichen Replays.

### Abschluss je Seite und Frage

| Ergebnis | Konsequenz |
| --- | --- |
| Die einfache Zählung erklärt den Vorteil vollständig. | Den Befund an das Wissensmodell geben und die aufwendigere Deutung für diese Frage beenden. |
| Ausreichend geprüfter Zusatznutzen bleibt unter dem Mindestmaß oder die schweren Fehler überschreiten die Grenze. | Negativ abschließen und die bisherige Planung beibehalten. |
| Die Fälle reichen nicht, die Richtung ist instabil oder das Intervall lässt keine klare Aussage zu. | Offen abschließen. Festhalten, welche zusätzlichen Fälle die Frage entscheiden könnten. |
| Die Prognose ist besser, aber eine echte Wahl fehlt. | Prognosebefund sichern. Fehlende oder unbewertete Angebote an die zuständige Planung geben. |
| Die Prognose ist besser und eine reale Wahl ist belegt. | In EN-06 zeigen, welcher Planer den Hinweis wann und genau einmal verwenden könnte. |

Für eine Übergabe in EN-06 mindestens eine damalige freie Wahl mit zwei
ausführbaren Alternativen nachweisen. Den zusätzlichen Hinweis, seine
Gültigkeitsdauer und die Folgen einer Fehleinschätzung für beide Wege
benennen. Bei unklarer Einschätzung bleibt der Schutzbedarf unverändert.

Ob daraus bessere Spielzüge entstehen, bleibt eine eigene Untersuchung.
Für die Korp Oldboy und Maestro H jeweils mit sich selbst vergleichen.
Neben Siegen auch frühere Wertungen, gestohlene Punkte, vermeidbare
Schadensfälle und verpasste eigene Chancen erfassen. Pflichten und
Regelprüfungen bleiben bei jeder Spielweise bindend.
