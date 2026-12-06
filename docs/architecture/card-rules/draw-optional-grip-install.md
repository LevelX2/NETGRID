# Ziehen, danach freiwillig aus der Hand installieren

Die generische Runner-Eventfähigkeit `draw_then_optional_grip_install`
zieht ihre parametrierte Kartenzahl vollständig und erlaubt danach höchstens
eine normale Installation der angegebenen Handkartentypen. Erste Karte:
**Das lag hier noch / Look What Turned Up**, Definition 719, MW-R49.
Ihre CardSpec führt 2 Karten, Programm oder Hardware, 0 Spielcredits und
die exakte Studioquellenreferenz.

Die normale Spielaktion wird bezahlt. Die Installation verbraucht keine weitere
Aktion und bleibt nach der letzten Aktion möglich. Sie gewährt weder Credits
noch einen Rabatt. Kostenmodifikatoren, MU, Hosts, Installationsziele,
Einzigartigkeit, zusätzliche Kosten und Zahlungsquellen kommen aus den
gewöhnlichen Installationsangeboten und dem normalen Installationsowner.

Die Engine beendet zuerst Ziehsteuer, deren Rez-/Tag-Reaktionen und
Ziehersatz einschließlich der anschließenden Kartenabgabe. Erst dann erzeugt
sie die privaten Installationsoptionen aus der tatsächlich vorhandenen Hand;
bereits gehaltene und neu gezogene Karten sind gleichberechtigt. Ein kurzer
oder leerer Stack verhindert die anschließende Installation nicht.
Ohne zulässige Option endet der Effekt; ansonsten ist eine leere Auswahl
der ausdrückliche Verzicht. Aufgedeckte, zurückgelegte oder getrashte Karten
werden nicht aus früheren Optionen rekonstruiert.

`pendingRunnerDrawInstall` bindet gespielte Quelle im Heap, Seitenzug,
Ursprungsaktion, Ziehfortsetzung und die Stufen drawing/choosing/installing.
MU- und Zahlungsfortsetzungen behalten die ausgewählte normale Route.
Wiederaufnahme prüft Quelle, Ziel und aktuelle Installationsangebote erneut.
Snapshot, Replay und Hash führen den Zustand; die Gegneransicht erhält
weder die Auswahl noch nicht installierte Handkarten oder deren Identitäten.

`runner.develop_board_and_hand` bewertet die tatsächlich beobachtete Hand
erst im neuen Enginefenster. Positiver Installationsnutzen und ein akzeptables
MU-Opfer binden die konkrete Option an Plan, Step, Aktion und StateVersion.
Der Payloadresolver übernimmt ausschließlich diese Bindung. Ablehnen ist eine
begründete Entwicklungsentscheidung, kein Ersatz für fehlende Daten.
Die normale Installationsbewertung konsumiert pro Option den tatsächlichen
Preis und Host sowie den bestehenden Coverage- und MU-Opferbedarf. Die
eingebettete Quote erzeugt keine neue LegalAction; die Zielkarte erhält nicht
die gesamte Resolve-Action als eigene Aktion. Ein konkreter Breakerbedarf
verändert auch den abschließenden Rig-Fit gegenüber allgemeinem Aufbau.

Der Choice-Key `runner_draw_install` zeigt normale Installationsvarianten
über die gemeinsame Aktionsdarstellung. Die öffentliche Chronik nennt Quelle,
tatsächlich gezogene Anzahl, Auswahlbeginn, Unterbrechung, Verzicht oder
installierte Karte und tatsächliche Zahlung. Ziehsteuer und Ziehersatz bleiben
sichtbar. Verdeckte Optionen werden dabei nicht veröffentlicht.

Nachweise:

- `tests/maintenance-window/look-what-turned-up/`: Wirkung, Grenzen,
  normale Hosts/Kosten, MU, Zahlung, Ziehsteuer/-ersatz, Snapshot und Replay.
- `packages/ai/src/runner/hand-development/optional-grip-install.native.test.ts`:
  echte native Auswahl und MU-Fortsetzung mit erfolgreicher Engineanwendung.
- `apps/web/app/look-what-turned-up.test.tsx`: gerenderte normale und nummerierte
  Angebote sowie DE-/EN-/FR-Chronik aus beiden Spielersichten.
