# Runtime Port Architecture

Status: current  
Stand: 2026-12-30

## Zweck

Die interne Engine-Runtime wird über statisch typisierte Domain-Ports komponiert. Es gibt keinen dynamischen String-Lookup, keinen generischen Delegate-Store und keine untypisierte Wrappergrenze als produktiven Dispatchpfad.

## Komposition

`packages/engine/src/game/engine-runtime-internal/runtime-composition.ts` erzeugt die fachlichen Portgruppen in expliziter Abhängigkeitsreihenfolge.

Beim Laden von [runtime-bootstrap.ts](../../../packages/engine/src/game/engine-runtime-internal/runtime-bootstrap.ts)
ruft die Engine `initializeRuntimeComposition(runtimeDomainDeps)` einmal
pro Modulinstanz auf. Die Funktion baut zuerst `turnCorpRuntime` auf und
stellt diese Gruppe am gemeinsamen Objekt bereit. Die weiteren Factories
erhalten dieselbe Objektreferenz. Erst nach dem Aufbau aller Gruppen
ergänzt die Komposition die Abhängigkeiten gemeinsam und ruft
[installRuntimePortBindings](../../../packages/engine/src/game/engine-runtime-internal/runtime-port-bindings.ts) auf.

Die einmalige Initialisierung ergibt sich aus dem Startpfad. Die
[Tests der RuntimePortRegistry](../../../packages/engine/src/game/engine-runtime-internal/runtime-port-contracts.test.ts)
prüfen fehlende Gruppen und Mehrfachinstallation an einer separaten Registry.
Die produktive Zuweisung der exportierten Funktionen läuft direkt.
Die [Fassadentests](../../../packages/engine/src/game/engine-runtime.test.ts)
vergleichen die öffentlichen Einstiege und deren Ergebnisse. Öffentliche
Engine-Aufrufe erfolgen erst nach Abschluss der Initialisierung.

## Typvertrag

`runtime-port-contracts.ts` beschreibt die Gesamtgruppen. Fachlich benannte Portmodule beschreiben die engeren Domain-Grenzen für State, Economy, Turn, Action, Corp, Card Lifecycle, Run, Access, Choice, Hidden Zone, Damage, Trace und weitere Engine-Domänen.

Diese Portverträge sind deklarativ:

- kein `any`;
- keine ausführbaren Statements in den reinen Portmodulen;
- keine Bootstrap-Rückimporte;
- konkrete Factories müssen ihren typisierten Port vollständig erfüllen.

## Ein Eigentümer je Kartenabhängigkeit

[card-implementation-runtime-deps.ts](../../../packages/engine/src/game/card-implementation/card-implementation-runtime-deps.ts)
setzt die Abhängigkeiten der Karteneffekte aus mehreren Fachmodulen zusammen.
Jede Abhängigkeit hat genau einen Eigentümer. Die Typprüfung meldet einen
Fehler, wenn diese Datei einen Eintrag eines Fachmoduls noch einmal definiert
oder zwei Fachmodule denselben Eintrag liefern. Ohne diese Grenze ersetzt beim
Zusammenführen die spätere Definition die frühere ohne Meldung.

## Stabiles Dependency-Objekt

Ein Runtime-Modul darf das gemeinsame `deps`-Objekt nicht bei der Factory-Erzeugung destrukturieren und damit eine unvollständige Momentaufnahme festhalten. Zugriffe erfolgen über `deps.member`, sodass später ergänzte Bindungen für die bereits erzeugten Closures sichtbar sind.

Diese Regel wird durch den Engine-Strukturguard ausführbar geschützt.

## Schichtgrenze

`game/engine-runtime.ts` ist die einzige zulässige äußere Fassade zur privaten Kompositionsschicht. Andere Engine-Bereiche dürfen `game/engine-runtime-internal/` nicht direkt konsumieren.

Die Portarchitektur verändert keine Spielregel. Hidden Info, LegalAction-Revalidierung, Replay, StateHash und seedbasierter Zufall bleiben separate verbindliche Engine-Verträge.
