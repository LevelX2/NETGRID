# Gerezztes Upgrade durch einen F&E-Ersatz austauschen

Der generische CorpUtility-Vertrag `exchange_rezzed_upgrade_from_rd`
verbindet eine bezahlte Operation mit genau einer optionalen Ersatzinstallation.
Die CardSpec führt Preis, Texte und Freigabe. Der Austausch erfindet keine
zweite Installations- oder Rezregel.

## Regeln und Grenzen

Vor dem Spielen wird ein eigenes installiertes, gerezztes Upgrade mit
mindestens einem Subtyp an ein konkretes Fort gebunden. Ein Überlastungsmarker
ändert seinen gerezzten Zustand nicht. Nach Zahlung der Operation durchsucht
die Korp F&E. Zulässig sind eigene Upgrades mit anderem kanonischen Namen und
mindestens einem gemeinsamen Subtyp. Sprache und Printing ändern den Namenstest
nicht. Die Suche verspricht vor ihrer privaten Informationsgrenze keinen Fund.

Die Angebotsprüfung entfernt den Vorgänger auf einem isolierten Zustand über
denselben Trashowner wie die Ausführung. Erst danach gelten Installationslegalität
und normale Pflicht-Rezkosten. Verlorene Modifikatoren und gehostete Karten
dürfen nicht weiterwirken. Eine unaufgelöste Leave-Reaktion erlaubt keine
behauptete Bezahlbarkeit und scheitert mit einer konkreten Bindungsdiagnose.

Die Auswahl ist 0..1. Auch eine leere Trefferliste öffnet diese abschließbare
Auswahl. Verzicht behält den Vorgänger, erstattet die Operation nicht und
mischt F&E. Ein gewählter Ersatz wird vorgezeigt, der Vorgänger normal getrasht
und der Ersatz im selben Fort installiert. Das kostet keine weitere Aktion.
Gewöhnliche Upgrades bleiben ungerezzt; Region- und sonstige Pflicht-Rezregeln,
Lebenszyklen, Einzigartigkeit und ältere örtliche Regionen bleiben beim
normalen Installationsowner. Während des tatsächlichen Austauschs hält
`corpUpgradeExchange.stage === "install"` ausschließlich dessen Fort am Leben.
Normales Aufräumen leerer Remotes bleibt wirksam. F&E wird deterministisch
über einen eigenen RandomPurpose gemischt.

## Gemeinsame Owner und Aufrufpfade

- `game/play/corp-operation-resolution.ts` bietet die konkrete Vorgängerbindung
  an und bezahlt die Operation über den normalen Spielpfad.
- `game/install/corp-upgrade-exchange.ts` besitzt Auswahl, Revalidierung,
  sequenzgebundene Fortlebensdauer, Offenlegung und Shuffle. Der vorhandene
  Trashowner und `installCorpRootCardFromEffect` führen die Zustandsänderungen aus.
- `game/legal-actions.ts` projiziert eingebettete Installationsoptionen mit
  genau dieser Austauschmutation. `visible-root-rez-preparation-quote.ts`
  erzeugt daraus die gemeinsamen bedingten Vorbereitungsfakten. Quelle,
  aktuelle Aktion, Choice, Option, Version, Fort und bezahlter Installationspreis
  bleiben gebunden; der entfernte Vorgänger ist kein Schutzempfänger.
- `choice-view.ts` und der positive KI-DTO-Leser zeigen nur der Korp die
  tatsächlichen F&E-Angebote. Nummerierte Matchangebote entfernen private
  Vorbereitungsquotes. Öffentlich sind Suchbeginn, Vorgänger, Fort und das
  tatsächliche Ergebnis. Nur der gewählte, vorgezeigte Ersatz wird bekannt.
  Der gemeinsame Owner für installierte Offenlegungen erhält diese Kenntnis,
  ohne physisch aufzudecken oder zu rezzen.
- `corp.hand_and_agenda_management` besitzt den begrenzten Suchansatz und
  die versionierte Auswahlbindung. Er sucht nach Ersatz für eine bereits
  abgeschaltete Investition, ohne F&E-Inhalte vorherzusehen. Die vorhandene
  defensive Upgradebewertung beurteilt die angebotene Ersatzfunktion anhand
  der Engine-Fakten und Reserven. Ohne nachgewiesenen Nutzen beziehungsweise
  Verlustvergleich bleibt die alte Investition erhalten. Der Payloadresolver
  übernimmt die gebundene Wahl; die Zugprojektion verwendet deren aktuellen
  Enginepreis. Vorbereitung und spätere Reaktion bleiben getrennt.

## Umsetzungs- und Prüfzuordnung

`index-tests/mechanics/upgrade-exchange.test.ts` prüft echte Zahlung und
Installation, letzte Rootkarte, normale Remotebereinigung, Überlastung,
Subtyp-/Namensgrenzen, leere Suche, Verzicht, Pflicht-Rezpreis, Verlust eines
örtlichen Modifikators, illegale und veraltete Auswahlen sowie Replay.

`corp/hand-management/upgrade-exchange.native.test.ts` beginnt beim nativen
KI-Spielkopf mit konkurrierenden Aktionen, setzt die echte Auswahl um und
führt den anschließenden Rez über den vorhandenen Defenseowner aus.
Ein nützlicher Empfänger und sein fehlender Gegenfall unterscheiden die
fachliche Wahl; eine aktive Vorgängerinvestition bleibt trotz Guthaben erhalten.

`app/upgrade-exchange-presentation.test.tsx` prüft native und nummerierte
Angebote samt Ausführung sowie die tatsächlich gerenderte Chronik für Suche,
Verzicht, kostenlose Installation und Pflicht-Rez in DE/EN/FR aus beiden Sichten.
Register, Hintgenerierung und betroffene Typoberflächen werden mit den
bestehenden Generierungs- und Prüfskripten geprüft.
