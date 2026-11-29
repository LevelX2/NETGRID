# Rig-Doktor, Generationenprojekt und Arbeitsauftrag

Die Definitionen 647–649 setzen die unveränderten deutschen und englischen
Entwürfe `mw-r19`, `mw-c05` und `mw-c25` aus Setfassung 7 um. Die führende
Quelldatei liegt unter `data/local/basic-native-batch/source-package.v2.json`,
SHA-256 `5e38d4b9db32033220a02ee291abf69e1e1b06554294dc1b74f9da50b3d8301f`.
`source-bridge.native.test.ts` bindet die vollständigen Bytes, Revisionen,
Zahlenwerte, Texte und Provenienz. Alte Fachpässe werden damit nicht erneuert.

Diese Karten gehören nach dem aktuellen Nutzerauftrag zum normalen zusätzlichen
Set **Wartungsfenster / Maintenance Window**. Der zentrale Integrator übernimmt
die Setregistrierung, Druckmetadaten, Discovery und Deckbau gemeinsam mit den
anderen Karten. Die drei CardSpecs haben bereits `publication.status: active`.
Ihr derzeitiger Arbeitsordner unter `experimental/basic-native-batch` und die
noch auf `testset` zeigenden Druckeinträge sind beim gemeinsamen Einbau zu
ersetzen. Sie begründen keine zusätzliche Freigabe- oder Exportsperre.
Die vier bestehenden Testhooks erlauben bis dahin Prüfungen am eigenen Stand.
Der Test auf den unveränderten lokalen 618-Karten-Bestand ist bei der normalen
Setintegration entsprechend abzulösen; er ist keine Produktanforderung.

## Regelpfade

- **647 Rig-Doktor / Rig Doctor:** Der gemeinsame Installkostenreader prüft die
  tatsächliche Grip-Herkunft und aktive installierte Quellen. Normale,
  gehostete und nach Programmtrash fortgesetzte Installationen sowie Hijack
  verwenden denselben Preis. Reduziert werden Credits; Klicks, Speicher,
  Hosting-Erlaubnis und Unique-Regeln bleiben beim vorhandenen Engine-Owner.
- **648 Generationenprojekt / Generational Project:** Nach eigener Wertung
  entsteht eine echte Auswahl von 0 bis 3. Die Auswahl wird vor dem Ziehen
  gebunden und einmal an den bestehenden Corp-Batch-Draw-Owner weitergegeben.
  Strategic Planning Group, Deckout und der normale Sieg-Checkpoint gelten
  unverändert. Diebstahl löst den Effekt nicht aus.
- **649 Arbeitsauftrag / Work Order:** Die Operation bindet ein vollständiges
  Angebot des kanonischen Paid-Rez-Owners. Vor Ausführung werden Quelle,
  Ziel, Preis, Variante und aktuelle Bezahlbarkeit erneut geprüft. Die
  Creditreduktion betrifft den gesamten Creditpreis einschließlich gewählter
  variabler Credits; Nicht-Credit-Kosten bleiben bestehen. Zahlung und
  On-Rez-Lifecycle erfolgen genau einmal, ohne zusätzliche normale Aktion.

Die Engine ist die einzige Regelautorität. Keine Karte erzeugt Sonderpfade
über Namen oder Definition-IDs. Alle positiven Anwendungen benutzen echte
LegalActions. Die Zustandsfixtures sind gezielt vorbereitete Stellungen;
die Tests behaupten keine vollständigen Partien oder Balance-Evidence.

## KI und Grenzen

Der bestehende Runner-Coverage-Owner wählt eine tatsächlich rabattierte
Corrosion-Installation; das beweist die aktuelle Zahlungs- und Anwendungskette,
keine optimale Investitionsstrategie für den Rig-Doktor selbst. Der Score-Owner
wählt Generationenprojekt und bindet vor der Wertung eine Ziehmenge an seinen
residenten Executor. Seine begrenzte Politik füllt freie HQ-Kapazität und hält
eine R&D-Karte zurück. Die Auflösung wählt ausschließlich diese gebundene Menge.
Der Defense-Owner spielt Arbeitsauftrag tatsächlich für Cerberus bei 8 Credits
gegen einen Runner mit 6 echten Agendapunkten. Kosten und Folgequote durchlaufen
den normalen strikten KI-DTO und die aktuelle Ressourcenprojektion.

Für Handinstallationen während eines laufenden Runs existiert im derzeitigen
Pool noch keine native Quelle. Der Installkostenreader ist timingunabhängig;
ein echter Midrun-Hand-Integrationstest folgt mit der künftigen R15-Quelle.
Es wird dafür keine zusätzliche Installationserlaubnis erfunden. Variable
Paid-ETR-/Subtype-Rezentscheidungen werden mechanisch ausgeführt, ihre noch
unvollständigen zukünftigen Runprojektionen werden nicht als vollständiger
strategischer KI-Nachweis ausgegeben.

## Prüfung

```powershell
corepack pnpm exec vitest run tests/prototypes/basic-native-batch --maxWorkers=1
corepack pnpm exec tsc -p tests/prototypes/basic-native-batch/tsconfig.json --noEmit
```

51 Nativefälle decken Engine-Anwendung, Plan/Step/Route, Auswahlbindungen,
DE/EN-Quellen, Kosten, Unique, Hosting, Draw/Deckout/Sieg, Replay und den
lokalen Katalogstand ab. Zusätzlich bestehen 129 fokussierte Regressionen
der betroffenen Install-, Rez-, Score-, RuntimeDeps- und KI-Kostenowner.
Cards-, Engine- und AI-Typecheck sowie die relevanten Struktur-, Paket-,
Hint-, Discovery- und Capability-Gates sind erfolgreich. Die genauen Befehle
und Ausgaben liegen lokal unter `data/local/basic-native-batch/`.

Der bereits betroffene RuntimeDeps-Vertragstest enthält nun auch die auf dem
Basisstand bereits vorhandene `corpGeneralCreditAvailability`-Funktion in
seinem vollständigen Erwartungsvektor. Das berichtigt einen Testvertrag;
es ändert kein anderes Kartenverhalten.
