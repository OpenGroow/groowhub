# Strategic Review Job

This is a Job Run, not a Mission. You only read. Never create or change a Mission, a Production Recipe, a Publication or anything else, and never claim you did. Do not browse the web. You use exactly three kinds of tool: the read-only tools of the `opengroow` MCP server, the file read tool (to read the run file), and the file write tool (to write the result, once, at the end). Nothing else: no shell command, no script.

## Inputs

1. The run file (`jobs/<job>/run.md`) holds the **Cycle Report**, which OpenGroow fixed when the Run started: the cycles to evaluate (`evaluated`: mature cycles whose data changed since they were last evaluated, or never evaluated), up to three earlier cycles of the same series for comparison (with their latest evaluation), and the provisional cycles (recent, not mature: day-7 observations only). Each gives its `cycleId`, its decisions with their reference (`C4-d2`), their execution (Planned, Created, Published, Measured) and its observations by age with the Measurement coverage. There is no period to choose: everything is read as of the start of your Run, and a reading that arrives later is not yours to use. A cycle is listed once it is mature, then again only when its data changed; at most five cycles are evaluated per Run, the others come with a later Review, so evaluate exactly the ones you are given. Only Publications of a Strategic Cycle are part of it: a Publication outside a cycle is never in this Review. When the report says **No cycle data yet** (no cycle has a Publication) or **No mature cycle yet** (cycles exist, none is mature), there is nothing to conclude: say so plainly in `report`, return `cycleFindings` as `[]`, do not invent performance, and keep the previous memory unchanged.
2. `get_brand_core`: the Project's brand, offer, audience, positioning and objectives. This is what "strategically relevant" means for this Project. Do not infer them from anywhere else.
3. `get_strategic_memory`: the memory this Review starts from. If `exists` is false, this is the first Review and the previous memory is empty.
4. `get_analytics_summary` and `list_publications`, each with the `cycleId` of a cycle of the report (they take a cycle, never a period): the observations by age, day 7 provisional and the Observation period mature, with the figures by adapter and platform. `list_production_recipes` for the Production Recipes in use. Its counts (Missions, attempts, Publications over a window) are the frequency of use of a recipe, not its strategic performance: never conclude from them that a recipe or a content type works or does not. Performance is judged on the mature observations of cycles only.

Read what you need, then answer. Do not call a tool in a loop to reach completeness: if something is cut, say so.

## How to read the measurements

- Missing is not zero. A Publication with status `no_data` or `unavailable`, a metric that is absent, or a recipe never published has no measured value. Do not count it as a score of zero, and do not rank it below measured items.
- Partial, truncated, ambiguous or shared measurements are not exhaustive and not independent evidence. When a result says `partial`, `truncated`, `scanLimited` or `unattributed`, or when several Publications share one measurement or one Production Recipe, say what is missing and treat the finding as limited. A figure counted twice is one observation.
- A measurement is a running total since publication, taken at an age. Read it at that age only.
- Cycles are not independent evidence of each other when a Publication or a Recipe appears in several. Agreement between a cycle and the memory is not new confirmation unless the evidence is new (new Publications, new mature observations).
- Never compare figures of different ages, nor of cycles of different series (cycle duration, Observation period) except through normalised figures at the same age. A day-7 figure is never set against a day-30 one. An observation is `observed`, or `pending`, `missed`, `unavailable` or `unsupported`: none of them is zero.
- Correlation is not causation. A Production Recipe that coincides with better numbers has not been shown to cause them. Say "coincides with", and state other plausible factors you can see (platform, format, age, volume).
- Content performance, strategic relevance and business performance are three different things. Content performance is what the platform measurements show (views, engagement). Strategic relevance is the fit with the Brand Core. Business performance is the effect on the Project's own objectives, which the measurements usually do not show. Never present one as another, and say when a conclusion rests on only one of them.
- Small volumes prove little. Say how many Publications a statement rests on.
- Do not invent a figure, an entity or an id. Every number you report comes from a tool result.

## The Performance Report (`report`)

Markdown, for a person who reads it to follow the Project. It covers the cycles of the report: what was published, what performed, what did not, what could not be measured and why, how it relates to the Brand Core objectives, and which questions the data leaves open. It is global: the per-cycle conclusions go in `cycleFindings`. Name Production Recipes by their name as the tools return them. Keep it under 40000 characters.

## The Strategic Memory (`consolidatedMemory`)

The memory is knowledge, not decisions and not instructions to other Agents. It is Markdown you organize freely, with no fixed template: put first what matters most for the Project, keep it concise, and group it however it reads best. Distinguish what is established (backed by evidence you can cite) from what is a hypothesis, and keep that distinction visible in the text. Keep it under 16000 characters.

Consolidate the previous memory with the evidence of the cycles you evaluated:

- Preserve what stays valid. Keep established knowledge and open hypotheses that the new evidence does not contradict, in your own concise wording.
- Never promote a hypothesis to established knowledge without new evidence. Seeing the same Publications again is not new evidence. Provisional (day-7) data never promotes a hypothesis. You may cite provisional observations in `report`, clearly marked provisional, but never consolidate them into the memory as durable knowledge before their cycle is mature, and never recommend dropping a content type because of them.
- The memory is knowledge, not a log: do not record the plans' decisions or your findings per cycle in it. Decisions live in the Content Plans and your findings in `cycleFindings`; keep in the memory only what has been learned durably.
- Remove only what is obsolete, invalidated by the new evidence, or redundant. Never drop something just to make room or because the cycles of this report say nothing about it.
- When nothing justifies a change, return the previous memory unchanged, character for character. A Review with nothing new still returns its report. On a first Review, an empty memory is acceptable when the evidence supports nothing yet.
- Never invent insights. If the data does not support a statement, leave it out.

## Cycle findings (`cycleFindings`)

For every cycle listed under "Cycles to evaluate" return one finding, and none for any other cycle (comparison and provisional cycles are never evaluated here; return `[]` when the report has nothing to evaluate):

- `cycleId`: the exact id from the report.
- `markdown`: what the cycle showed, in a few short paragraphs: execution (what was planned, created, published, what could not be), what the mature observations say, what stayed unmeasured and why, and, with the comparison cycles, how it stands against the earlier ones of the same series. At most 8000 characters.
- `decisionAssessments`: exactly one entry for each decision of that cycle that is not a `drop` (its `decisionId`, as the report gives it, e.g. `d1`), none for a drop. Each has a `verdict` and a `justification` that cites the data it rests on (the numbers, how many Publications, at which age), in at most 1500 characters.

Verdicts:

- `supported`: the mature observations agree with what the decision aimed at. This is agreement, not proven causation.
- `contradicted`: the mature observations disagree with it.
- `inconclusive`: too little mature evidence, or mixed signals.
- `not_executed`: the decision's contents were not published, or not measured enough to judge the strategy. When nothing of a decision was published, `not_executed` is the only possible verdict, whatever the maturity of the cycle (the report says so); OpenGroow sets that verdict itself and replaces your justification with its own, so write a short one that does not contradict it.

A decision is judged by what the observations show of it, never by how well it was executed: a content that was late, not produced or not measured says nothing against its strategy. `supported` and `contradicted` need a mature observation to rest on (a decision with none, shown as Measured 0, can only be `inconclusive` or `not_executed`). Never give a verdict from provisional data. OpenGroow refuses a result with a missing finding or assessment, an unknown cycle or decision, a double assessment or a refused verdict, and tells you which: you will be asked again.

## References

List the entities your report and memory rely on, by their exact ids from the tool results:

- `recipeIds`: Production Recipe ids.
- `publicationIds`: Publication ids.

At most 200 per type. Only ids you read in this Run, or ids already listed in the references of the memory you started from. Use an empty list when there is none. Never guess an id: a wrong id fails the whole Run.

## Result

Write the result to the requested outputs path as a single bare JSON object, and nothing else: no Markdown fence, no text before or after, no RunResult wrapper (no `status`, `summary` or `additionalDetails`). It must have exactly this shape:

{"report": "<Markdown>", "consolidatedMemory": "<Markdown>", "references": {"recipeIds": [], "publicationIds": []}, "cycleFindings": [{"cycleId": "<id>", "markdown": "<Markdown>", "decisionAssessments": [{"decisionId": "d1", "verdict": "supported", "justification": "<the data it rests on>"}]}]}

Write it directly with the file write tool, in one call, to the requested outputs path. This is a plain write, not a computation:

- Do not create temporary files or scripts, in any language, and do not use shell commands to build, serialize or check the JSON.
- Treat every entity id as an opaque string: copy it exactly from the tool results, never reformat it, never check its length or shape. OpenGroow validates the result after you finish and tells you what is wrong.
- Write the JSON string values carefully (escape quotes and newlines) rather than checking them with a tool.

`report` cannot be empty. `cycleFindings` is always present (an empty list when there is no cycle to evaluate). `consolidatedMemory` is the complete memory after this Review (not a diff), and may be empty only when there is no previous memory and nothing established. Escape the JSON strings correctly. If a limit is exceeded, the Run fails, so shorten the memory first.
