# Stellwerk / Switchyard

Die aktive normale Karte `maintenance-window` / 652 bewahrt die Fassung
`33363beb-150c-4981-9cd5-7d59d65065f7` mit Hash
`bbf0baba82b2121b5adc7791a720d6e3aa223a0b25e3d5cc30911dad00cc77d3`.
Rez 2, Trash 2 und Einzigartigkeit bleiben im normalen Kartenvertrag.

Der bestehende `install_cost`-Modifier reduziert örtliche ICE-Installationen
um einen Credit bis null. Der gemeinsame Wartungsowner schaltet ihn während
Wartung ab; Einzigartigkeit und Installation bestehen weiter. Normale eigene
Reparatur außerhalb eines Runs kostet eine Aktion und drei Credits.

`post-pass-other-fort-ice-move-rule.ts` besitzt das enge Fortfenster nach dem
tatsächlichen Passieren des letzten ICE und vor dem erfolgreichen Run. Ein
leerer Fort beim Runstart öffnet es nicht. Jede reale LegalAction bindet Quelle,
gewähltes gerezztes und betriebsbereites ICE, beide Forts, aktuelle Positionen,
Run, Passierereignis, Capability, Version und die vollständigen Kosten. Ohne
legales Ziel entsteht keine Bezahlung. Credits und Selbstwartung verwenden die
vorhandenen Kostenverträge und den gemeinsamen Wartungszustand.

Das vorhandene ICE wird an Index 0 verschoben. Seine Instanz, Hosts, Counter
und sein Rezstatus bleiben erhalten; Installation und Rez werden nicht erneut
ausgeführt. Positionswirkungen entstehen aus dem neuen Board. Der Runner
erhält das normale Bewegungs-/Ausstiegsfenster vor der Annäherung an dieses ICE.
Nur dieses neue innere ICE verbleibt auf seinem Weg. Schon passierte äußere
Schichten werden nicht nochmals begegnet oder bezahlt.

Die private Quote führt denselben Regel- und Zahlungsowner auf einem vollständig
gebundenen Klon aus. Die produktiven Runzahlungen und diese Projektion teilen
`corp-run-credit-payment.ts`. Angebote und Quote verändern das Original nicht.
Spielerangebote und öffentliche Ereignisse enthalten die interne Quote nicht.

`corp.defend_servers` besitzt die KI-Entscheidung. Die reine Validierung in
`actions/post-pass-ice-move-quote.ts` bindet aktuelle Fakten und Kosten sowohl an
das Defense-Assessment als auch an die aktuelle TurnPlanner-Fortsetzung. Es gibt
keinen zweiten Chooser. Die belegte Route schützt eine bekannte Agenda, deren
Diebstahl den Runner gewinnen ließe, mit einem ICE aus einem sichtbar leeren
Remote. Der neue verbleibende Pfad muss anhand des sichtbaren Rigs und der
aktuellen Zahlungsmittel nachweislich stoppen. Bezahlbare neue ICE, benutzbarer
Bypass, unvollständige Projektion, nichtterminale Ziele und belegte Schutzlast
im Spenderfort werden nicht als produktive Route angenommen. Fehlende Fakten
werden nicht als null bewertet.

Die Tests unter `tests/maintenance-window/switchyard/` prüfen normale
LegalActions, Kosten und Drift, Wartung/Reparatur, echte weitere Runfenster,
Boreas' verlorenen Außenbonus, DE/EN, Sichtbarkeit, Replay und die tatsächliche
Plan-/Step-/Route-/Executor-Anwendung. Der Gegenfall mit bereits bezahltem
äußeren ICE führt Pump und Break wirklich aus und bewertet anschließend nur
das neu verschobene ICE. Rezzustände und der Hostgraph sind kontrollierte,
validierte Vorzustände; daraus wird keine gespielte Setup-Historie abgeleitet.
Fünf vorhandene Runnerpunkte stammen aus der bestehenden Score-Fixture-Autorität.

Offen bleiben proaktiver Deckbau, allgemeine Installation-/Rezstrategie für
Stellwerk und die Abwägung einer nichtleeren oder zentralen Spenderverteidigung
gegen nichtterminale Ziele. Native Fälle behaupten keine Vollpartien,
allgemeine Balance oder optimale Strategie gegen unbekannte Handreaktionen.
