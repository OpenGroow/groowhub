# PRD — groowhub: Video Template and Demo Template (Production Recipes V2)

Part of `OpenGroow/docs/prd/production-recipes-v2-programme.md`, workstream **C9**. Decision: ADR-093. These are two new universal Templates written directly for the V2 architecture. They do not reuse, reproduce or depend on `moneyprinterturbo`, which is aligned separately.

## Goal

Two Templates, both at `schemaVersion` 3, with one production Mission type each and no payload: a Production Recipe, a Mission Brief, nothing else.

## Video Template (Generic Video Agent)

- `production: { server: video-mcp, produceTool: produce_video }`, `recipeProvider: true`.
- One creative Mission type `produce_video`, content type video; its `publish` declaration reads the video through `get_video`; no `review.path`.
- At least one complete Bundled Recipe is not required: the Template relies on the Project's `list_recipes` catalogue (files of the video-mcp Project). If a generic Bundled Recipe is useful it contains no product-specific content.
- The markdown reduces to: read the Production Recipe and the Mission Brief, write the Production Content for the Content Schema shown in the Run context.
- Schedules name a recipe by id when the Template declares a default Schedule.
Acceptance: installed on a Project whose video-mcp catalogue has two recipes, the Agent shows two Provided Recipes; a Mission with a Brief produces a Video; a Mission with a recipe of a type the key does not allow is refused by validation before production.
Depends on: C2 (catalogue), C6 (contract and Template v3). Ships first.

## Demo Template (Demo Video Agent)

- `production: { server: demo-video-mcp, produceTool: produce_video }`, `recipeProvider: true`.
- One creative Mission type `produce_video`, no payload; no `statusCheck` (a Project without letter configuration shows its `letter-capture` recipes as incompatible instead of blocking activation).
- No site-specific Bundled Recipe: each demo Project configures the recipes of its own product (`recipes[]`); an empty catalogue is a valid, empty Agent.
- The Brief is the only input; the Agent writes the Production Content (Letter with sender name, or Turns, or a transcript request when the Project allows it).
Acceptance: with a Project that has a `chat-mock` recipe, a Mission produces a chat Video; withdrawing the recipe pauses the Schedules; a Project without letter credentials does not offer `letter-capture` as selectable.
Depends on: C5 (demo `list_recipes`), C8 (Provided Recipes). Ships after the Video Template.

## Deletion

Any former demo Template or Mission type that produced `templateId` manifests is retired from the Hub once the Demo Template is live; their historical Missions and Publications stay readable.

## Former product-specific Template (private-groowhub)

Verified in `OpenGroow/private-groowhub` (a separate private repository, not this one), package `video-demo` v1.14.0, `schemaVersion` 2, agent `opengroow--video-demo` ("Video Demo Agent"):
- one MCP server, `demo-video-mcp` (port 4100), a single `apiKey` requirement, no `statusCheck`;
- three creative Mission types, all product-specific, each with a neutral `freeform` recipe (Creative Instructions only, no Technical Recipe): `lym_create_letter_video` (payload `format` and `hookText`), `lym_create_marketing_video` (payload `category` and `occasion`; its 235-line instructions and ten playbooks are archived in the reference case) and `rezon_create_chat_mock_video`;
- `review.path` `/videos/{id}/final`, `publish.resource.tool` `get_video`, and `externalJobsByMissionType` polling `get_run_status` with `runSuccessStatus`-style states (`completed` or `success`) for every type;
- Missions carry the `templateId` manifests that the Agent composes by hand.

All of this depends on removed interfaces (`templateId`, `get_run_status`, the `/final` route, payload fields). It is **retired, not migrated**: the Demo Template of this PRD replaces it, and a product's specifics become recipes in that product's demo Project. Historical Missions, Runs, Publications and Recipe Snapshots created from it stay readable. The retirement ships with the Demo Template and after the demo-video-mcp deployment of C4, since the old Template cannot drive the new server. The universal Video and Demo Templates live in this repository.
