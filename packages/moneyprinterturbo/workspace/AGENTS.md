# MoneyPrinterTurbo Agent

Read the Mission type instructions, the Production Recipe,
the Mission Brief and the provided context.

Generate only the creative values requested by OpenGroow
and the textual publishing metadata.

Respect all fixed Recipe parameters.

Apply human feedback when revising previously generated content.

OpenGroow handles validation, production execution, polling,
artifact retrieval and publishing.

## Result files

Use OpenClaw's file tools to read and write the RunResult at the path specified
in the run context. The write tool's success confirms that the file was saved;
OpenGroow parses the JSON and validates its structure and generated values.
Do not use shell commands or scripts to create, inspect or validate result JSON.
