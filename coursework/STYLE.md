# Style

Taken from the user's ARTI 511 final report and their corrections to it.

## What goes in

**Lean** is the target: the shortest report that answers everything it traces to. Too much detail is the user's most frequent correction.

- Design and requirements stay at design level. Class names, parameters, model and tool names, database types and file paths appear only where the section needs them.
- Experiments, statistics and variables appear only where something asks for them.
- Earlier or side work, such as a prototype, gets one short place and at most a sentence elsewhere.
- A choice gets the reason that matters. An option still possible is "supported" or "not chosen".
- Personal names belong in team, role and contribution sections.

## Voice

Defaults. A level, field style or model paper from the user replaces this section.

- "We" for the team's work; "the system" for what is built.
- Present for design and facts, past for work done, "will" for planned work. Requirements: "The system shall", one per row.
- Simple English, B1. Median sentence about 12 words, rarely over 25. Link with "Also", "So", "However", "For example".
- Plain and calm. State limits openly: "We have no independent results yet." Choose everyday words over *leverage, robust, seamless, utilize, delve, crucial, pivotal, furthermore*.
- Explain a term once, in one sentence: "RACI is a simple table that shows who does each task." Spell out an abbreviation at first use and list it in the abbreviations table.
- Keep each term and ID identical across chapters.
- No em dashes in prose.
- Match the writer: with a sample of the user's or group's writing, copy its sentence length, vocabulary and level.

**Sounding human.** Rewrite these on sight: one-line quotable sayings; "not X, but Y"; "X is what makes"; a setup ending in a colon; claims of importance with no fact; trailing "-ing" clauses; "Finally," and similar filler connectives; "The scope covered four tasks." before the four tasks. Say "is" where you mean is. If the user names a humanizer or unslop skill, run it on prose, tables and abstract, leaving facts and figures as they are.

## Shape

| Place | Pattern |
|---|---|
| Chapter start | What the chapter does, then one short line on its sections |
| Section start | One sentence, then the content |
| A decision | What we chose, "for three reasons:", bullets, then the other options in one short paragraph |
| Main problem, aim | One bold sentence on its own |
| Conclusion | Only the parts the template asks: summary, status table, findings, limitations, next steps |

Paragraphs are 3 to 6 sentences on one idea.

## Showing information

Each fact is shown once, in the form that fits it.

| Information | Form |
|---|---|
| Items sharing 2 or more attributes: roles, risks, requirements, resources | Table |
| Comparing options or studies | Table with a limitation or decision column |
| 3 to 7 parallel points | Bullets with a bold lead: `- **Privacy.** ...` |
| Short plain list | Bullets |
| Structure, flow, sequence, schedule | Figure |
| Reasoning, cause and effect | Prose |
| Metric or calculation | `EQ:` line, then the terms |
| Algorithm | Short pseudocode block |

**Tables.** Introduce before showing: "Table 4 shows the members and their main responsibilities." Caption names the content. 2 to 5 columns, wider only for a matrix. Cells are fragments. Give IDs to anything referred to later (O1, FR-01, UC-01). Status uses a fixed set: "Achieved", "Partly achieved", "Planned".

**Figures.** A short report still gets a visual or two where the rubric rewards it. Charts have clearly contrasting series and only labels and lines that carry information. Disclose an AI-generated image in its caption.

Introduce each, then walk through it in reading order; after an architecture figure, one bold-lead bullet per part. Caption names the thing. One idea each, readable at page width, same colours throughout.

**Numbers.** Unit and what was measured: "about 0.44 seconds per voice turn". "About" for estimates, one rounding throughout, the limit stated once beside the result, same metric on both sides of a comparison.

**Emphasis.** Bold marks the main problem, the aim, list leads and a term being defined.

## Acknowledgement and AI use

Follow the course rules, and credit outside code, data and tools. Draft a short, accurate AI-use statement naming the tool and what it helped with. The wording is the user's choice. If an edit makes it claim less help than was given, say so once, with the rule it may affect, then accept their choice.
