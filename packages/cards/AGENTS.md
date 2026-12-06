# Cards package rules

- This package is the pure, canonical CardSpec contract boundary.
- Production code may import only neutral leaf types from `@netgrid/shared`.
- Do not import Engine, AI, Catalog, Decks, Server, Web, Node APIs, browser APIs,
  databases, filesystems, networking, clocks, randomness, or environment state.
- `engine` is the only mechanical CardSpec section. `rules` is provenance only,
  and `planningAnnotations` is a closed interpretation schema with no mechanics.
- New shared card mechanics define and maintain their common terms, costs,
  timing and lifecycle in the [card-mechanics contracts](../../docs/architecture/card-rules/README.md#gemeinsame-kartenmechaniken).
  Individual cards supply their parameters; the engine remains rule authority.
- New mechanical parameters follow the [generic-primitive contract](../../docs/architecture/central-card-specification-and-registry-target-state-2026-08-09.md#generische-engine-primitive-bleiben-eigenständig): preserve their meaning across all supported callers and prove the relevant parameter and entry-point variants.
- A printed price is a validated numeric parameter, not a repeated literal in the contract and its consumers. When zero is permitted, prove it along with non-default prices through normal Engine/Planning projections, native payment and structured presentation.
- Final CardSpecs must pass the serializability, planning-boundary, capability-
  identity, and deep-freeze guards before use.
- Numeric target ranges remain parameters through hints, owner assessment and bound choices. Variable outputs are represented as variable; neither a cost word nor a point multiplier is a fixed income amount.
- Counter group size and credit price are independent validated parameters.
  Engine and hint compiler share their positive shape validator; persistent
  pools require one unambiguous canonical rule, independent of installed copies.
  Test another group size, price and zero price when the contract permits zero.
- Registry construction, projections and fingerprints remain pure, derived and
  deterministic. Runtime execution, GameState, LegalActions and AI decisions
  stay with their owning packages.

- Conditional lifecycle income keeps its condition beside the independent numeric amount in generated Planning effects. Shared fixed-credit profile readers accept the neutral condition/effect fields used by Engine and Planning; they do not depend on presentation text or erase unsupported terms. Prove another amount, mixed independent terms and the normal preparation caller.
