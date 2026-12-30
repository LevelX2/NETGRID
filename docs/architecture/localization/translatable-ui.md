# Interface, card and tooltip languages

A player can run NETGRID in German, read French cards and open English
tooltips. A replay of the same game can use any other combination. This
requires the client to format visible facts at display time. A language
change must leave the match, choices, deck records, random draws, replay
and state hash untouched.

## Language selection

| Setting | Storage and default | What it controls |
| --- | --- | --- |
| Interface | `netgrid.locale` cookie, `de` | Controls, actions, type labels, dates, status messages, deck titles and dialogue text |
| Cards | `cardLanguage` in the card image settings, `en` | Card names and rules in lists, text cards, board images, actions, choices and history |
| Tooltips | `language` in the tooltip settings, `en` | Image, text and compact tooltip contents |

All three settings accept `de`, `en` and `fr`. The [locale module](../../../apps/web/i18n/locale.ts)
defines supported values. The cookie applies across the browser before and
after login. An invalid interface locale resolves to German. The Next.js
root layout uses the same choice for `html lang` and the selected message
catalogue passed to the `use-intl` provider. No locale prefix is required in
URLs. German supplies the types and reference keys for ICU messages.

## Computer player terminology

The participant kind, controlled side and known bot determine display text.
Do not infer a bot from an account name, a suffix such as `-KI`, or a fixed
Runner label. The own perspective remains the localized “you”. Pronouns
and possessives follow the language and role, including Corp simulations.

| Concept | DE | EN | FR |
| --- | --- | --- | --- |
| Human/Human | Mensch gegen Mensch | Human vs Human | Humain contre humain |
| Human/Computer | Mensch gegen Computer | Human vs Computer | Humain contre ordinateur |
| Computer/Computer | Computer gegen Computer | Computer vs Computer | Ordinateur contre ordinateur |
| Controlled player | Computerspieler | Computer player | Joueur contrôlé par ordinateur |
| Opponent | Computergegner | Computer opponent | Adversaire contrôlé par ordinateur |
| Corp bot | Korp-Bot | Corp bot | Bot de la Corpo |
| Runner bot | Runner-Bot | Runner bot | Bot du Runner |
| Deck-building bot | Deckbau-Bot | Deck-building bot | Bot de construction de deck |

Oldboy and Maestro are existing playing programs. The Runner-Bot plays the
Runner; the Sealed deck-building bot builds from its own pool and is not the
playing controller. Use the existing version source. Computer A and Computer
B identify the same series participants after side swaps. Reserve AI/KI/IA
for actual AI systems or appropriate technical explanations. Technical keys,
API/database values (including `human_vs_ai`, `ai_vs_ai` and `hideAiDeck`),
profile IDs, card titles, subtypes (including AI) and historical evidence
must stay unchanged. Displaying an older replay in a new language changes no
stored event, match state or hash. See [deck strategy support](../deck-library/first-blood/deckauswahl.md)
for the four strategy support levels and the evidence boundary.

## Card and tooltip languages

`resolveCardDisplayText` resolves a visible definition through the public
catalogue. `publicCardTitle` tries the localized public title, the image
manifest and finally the English catalogue title. Rules come from the public
CardSpec text projection or the approved translations for older sets.
Missing translations display English. Only `title` and `rulesText` enter
the translation index. The engine and AI retain their own data.

Resolve an image in the language selected for its surface. A missing
language variant may use English. Invalid registered metadata is an error.
The independent `cardImageSourcePreference` defaults to `netgrid`.
With `personal` selected, an installed personal image takes precedence even
over a translated NETGRID image. Without one, normal image selection applies.
This also holds for replays and image tooltips. Text follows its own language.
See [personal image resolution](../card-images/personal-card-image-import.md#bevorzugte-bildquelle)
and the [image contract](../card-asset-retention-2026-07-10.md).

Search includes public translated titles and rules alongside English.
Alphabetical lists sort by the displayed title. The same title appears on
quantity controls, previews and selection confirmations. Type filters and
type lines follow the interface. An `asset` is a Node, a repeated `node`
subtype is suppressed and uniqueness appears once. Use the
[terminology guide](../card-rules/card-rule-translation-glossary.md) for zones
and rule terms.

## Actions, choices and history

The [player contract](../engine/player-contract.md) determines what may reach
a viewer. A hidden card gets no new title, image or source attribution from
localization. Never infer a definition from prose. A missing required binding
is a presentation error. A legitimately hidden source stays anonymous.

- Format `presentationKey` and its permitted arguments. Apply `displayTitle`
  only to derived presentation data. Preserve `actionId`, selection values,
  version, costs, targets and legal options. Different abilities on one card
  use their [canonical capability IDs](card-action-execution-labels.md).
- Each `select_option` choice has a specific presentation key. Generic card
  and amount choices receive localized base presentations in the player
  projection. A more specific choice can refine them.
- Use the shared [card menu formatter](../ui/ui-structure-guide.md#kartenaktionsmenüs).
  Omit the menu card's own name. Keep modes, prices, discount sources and
  individual subroutines distinct. Use `serverId`, `placement` and any
  `rootReplacement` to distinguish ICE, root installation, replacement
  position and a new remote.
- For an installed ICE target, show the localized server and the position
  badge seen on the board. Add the name only when known to this viewer.
  The card menu, action list and run window must identify the same target.
  For example, two copies of the same ICE can still be distinguished by
  position when both names are hidden.
- Render access progress, cost, actor, origin and consequences from the
  same data after reconnect. Bind damage, reveal and prevention sources
  only where the event or the viewer already identifies them. Re-render
  history when language changes. The [event contract](engine-presentation-boundaries.md)
  defines the boundary between native actions, public events and prose.

## Standard deck names

Deck contents use `cardId`, quantities and `identityCardId`. A curated deck
gets its visible name from [standard-deck-names.json](../../../apps/web/i18n/standard-deck-names.json)
by `standardDeckId`. Every active ID needs all three names. Preserve original
titles and personal names, translate editorial additions. The catalogue
name, snapshot and guide source hash stay stable. A personal copy gets a
translated suggestion once. Never overwrite the owner's edits.

The server checks the exact curated snapshot for `ownDeckGuideRef.standardDeckId`.
Only AI opponents can supply `aiOpponentStandardDeckId`. No opponent guide
or complete guide text travels with the match. Results use the recorded ID
where present and the saved `deckName` otherwise. Names alone cannot prove
identity. A modified copy cannot acquire a guide by matching a title.

The guide heading and controls use the interface locale. English guide prose
is required. Where French prose is absent the reader sees English with the
actual `lang` attribute. The book button can reopen the player's available
guide without changing the timer or match.

## Maintenance and verification

Switching language must preserve drafts, filters and loaded data. The
maintenance language menu supports arrow keys, Enter and Escape. Storage,
image and AI trace screens load their selected catalogue segments. Format
safe error codes, table headings, dates and update status locally. Preserve
technical diagnostics, signed version data and build IDs. Show scheduled
times with a time zone or UTC offset. Keep raw backend errors private.

Run `corepack pnpm check:i18n` for catalogue changes. It checks leaf keys,
ICU arguments and unclassified visible literals. Review intentional
[exceptions](i18n-exceptions.json) individually. Use the relevant focused
checks for [the 27 language combinations](../../../apps/web/features/cards/card-display-languages.test.tsx),
[run targets](../../../apps/web/features/game-board/run-card-language.test.tsx),
[event sources](../../../apps/web/features/actions/event-window-language.test.tsx),
[deck IDs](../../../apps/web/i18n/standard-deck-names.test.ts) and
[browser persistence and layout](../../../tests/e2e/card-display-languages.spec.ts).
For a new event, inspect the actual visible text from both sides in all
three languages, including the case where a source is hidden.
