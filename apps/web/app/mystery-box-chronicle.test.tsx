import { projectEngineEventToPublicEvent } from "../../server/src/event-projection";
import { spectatorEvent } from "../../server/src/spectator-view";
import type { PublicGameEvent } from "@netgrid/shared";
import { accessibleCreditText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import { applyChoice } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  chooseBoxProgram,
  mysteryBoxPosition,
  mysteryBoxRevealPosition,
  preventBoxTrash,
} from "../../../packages/engine/src/test-fixtures/mystery-box";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "renders Box prevention, actual installation and source outcomes in %s from both views",
  (locale) => {
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
    });
    for (const mode of [
      "joan",
      "return",
      "umbrella",
      "pass",
      "memory",
      "none",
      "backup",
    ] as const) {
      const f = mysteryBoxPosition(
        mode === "return" || mode === "pass"
          ? "joan"
          : mode === "memory"
            ? "umbrella"
            : mode,
        mode === "memory" ? 2 : 12,
      );
      let state = chooseBoxProgram(f.state, f.target);
      const snapshots = [state];
      if (mode === "pass") {
        for (
          let step = 0;
          step < 5 &&
          state.pendingChoice?.source.startsWith("v120.event_modification");
          step++
        ) {
          state = applyChoice(state, "runner", "pass");
          snapshots.push(state);
        }
      } else if (mode !== "none") {
        state = preventBoxTrash(
          state,
          f.guard!,
          f.box,
          mode === "return" ? 1 : 0,
        );
        snapshots.push(state);
        if (mode === "memory") {
          expect(state.pendingChoice?.source).toContain("hidden_search");
          const sacrifice = state.pendingChoice!.options.find(
            (o) => o.value === f.filler,
          )!;
          state = applyChoice(state, "runner", sacrifice.id);
          snapshots.push(state);
        }
      }
      // The selected native instance, not a similarly named program, installs.
      expect(state.runner.rig.programs).toContain(f.target);
      expect(state.runner.stack).not.toContain(f.target);
      if (mode === "pass" || mode === "none") {
        expect(state.runner.heap).toContain(f.box);
      } else if (mode === "backup") {
        expect(state.specialZones?.setAside).toContain(f.box);
        expect(state.cardInstances[f.box]?.hostedOn).toBe(f.guard);
      } else {
        expect(state.runner.rig.programs).toContain(f.box);
      }
      if (mode === "return") expect(state.runner.grip).toContain(f.guard);
      if (mode === "umbrella" || mode === "memory")
        expect(state.runner.heap).toContain(f.guard);
      if (mode === "memory") expect(state.runner.heap).toContain(f.filler);
      for (const observed of snapshots)
        for (const side of ["corp", "runner"] as const) {
          const events = getPlayerView(observed, side).publicEvents.slice(
            f.start,
          );
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={events}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={presentations}
                displayMode="text-card"
                detailMode="simple"
                cardLanguage="en"
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          const text = accessibleCreditText(html);
          expect(text).toContain(presentations[255]!.title);
          expect(text).not.toMatch(
            /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
          );
          expect(text).not.toContain(f.target);
          const final = observed === state;
          if (final) {
            expect(text).not.toMatch(
              /wählt der Runner ein Programm|Runner chooses a program|Runner choisit un programme|Selbsttrash|self-trash|auto-effacement/,
            );
            expect(text).toContain(presentations[223]!.title);
            if (mode === "backup")
              expect(text).toContain(presentations[343]!.title);
            if (mode !== "none" && mode !== "pass" && mode !== "backup") {
              expect(text).toContain(
                presentations[
                  mode === "umbrella" || mode === "memory" ? 398 : 250
                ]!.title,
              );
              expect(text).toContain(
                translate("details.sourceRemains", {
                  source: presentations[255]!.title,
                }),
              );
            }
            if (mode === "return")
              expect(text).toContain(
                translate("details.preventionSourceReturned", {
                  source: presentations[250]!.title,
                }),
              );
          }
        }
    }
  },
);

// The only synthetic variant is the explicitly removed new receipt. All other
// payload fields in both renders come from the same accepted native actions.
it.each(["de","en","fr"] as const)("keeps the existing Stack reveal output byte-identical across modes and actual views (%s)", locale=>{
  const presentations=Object.fromEntries(listPublicCardViews().map(c=>[c.cardDefinitionId,{title:c.localizations?.[locale]?.title??c.title}]));
  for(const [protection,hasProgram,memoryLimit] of [["none",true,12],["none",false,12],["joan",true,12],["umbrella",true,2],["backup",true,12]] as const){
    const f=mysteryBoxRevealPosition(protection,memoryLimit,hasProgram);
    let state=applyChoice(f.state,"corp","done");
    const snapshots=[f.state,state];
    if(hasProgram){
      state=chooseBoxProgram(state,f.target); snapshots.push(state);
      if(protection!=="none"){ state=preventBoxTrash(state,f.guard!,f.box); snapshots.push(state); }
      if(state.pendingChoice?.source.startsWith("runner.program_install_memory")){
        state=applyChoice(state,"runner",state.pendingChoice.options.find(o=>o.value===f.filler)!.id); snapshots.push(state);
      }
    }
    for(const observed of snapshots) for(const side of ["runner","corp","observer"] as const){
      const events=(side==="observer"?observed.eventLog.map(e=>spectatorEvent(projectEngineEventToPublicEvent(e))):getPlayerView(observed,side).publicEvents).filter(e=>e.stateVersionAfter>=f.state.stateVersion);
      expect(events.some(e=>e.publicPayload.chronicleParts?.some(p=>p.receipt.kind==="revealedStackInstall"))).toBe(true);
      const previousRepresentation=events.map(e=>{
        const p={...e.publicPayload};
        if(p.chronicleParts){p.chronicleParts=p.chronicleParts.filter(part=>part.receipt.kind!=="revealedStackInstall");if(!p.chronicleParts.length) delete p.chronicleParts;}
        return {...e,publicPayload:p};
      });
      for(const detailMode of ["simple","medium","full"] as const){
        const render=(input:PublicGameEvent[])=>renderToStaticMarkup(<IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC"><ChroniclePanel events={input} side={side} cardDetailsById={{}} cardPresentationsById={presentations} displayMode="text-card" detailMode={detailMode} cardLanguage="en" onFocusCard={()=>{}} /></IntlProvider>);
        const actual=render(events), prior=render(previousRepresentation);
        expect(actual).toBe(prior);
        const visible=accessibleCreditText(actual);
        expect(visible).toContain(presentations[255]!.title);
        if(observed===state&&hasProgram){
          expect(visible).toContain(presentations[223]!.title);
          const last=events.at(-1)!;
          expect(last.publicPayload).toMatchObject({installedProgramDefinitionId:223,installCostPaid:0,shufflePerformed:true});
          expect(last.publicPayload.resolvedEffects).toContainEqual(expect.objectContaining({kind:"add_hosted_credits",amount:3,sourceDefinitionId:223}));
        }
      }
    }
  }
});
