# Interview

Ask one question per AskUserQuestion call. Each question gets 2–4 concrete options, with the recommended one first and marked "(Recommended)". Use multiSelect when the answers can combine, such as which problems to cover. Each question should stand on its own: name what it refers to. After each answer, write it into `talk-agenda.md` and move to the next branch.

When an answer opens a factual gap, send a background subagent to research it and keep interviewing. Examples: "which famous cases exist?", "what is the timeline?".

## Part 1: Story and agenda

Ask in this order. Skip any question the speaker has already answered.

1. **Goal.** What should the audience leave with? Options: "know it is possible", "know how to start", "be convinced to switch". Also ask who they are and whether they will code.
2. **Length and Q&A.** Total minutes, and whether Q&A is inside the time or after it.
3. **Opening.** Start with the problems, with a story, with a demo or with a question.
4. **Problems** (multiSelect). Which pains does the talk answer? For each one, ask whether it is a main thread or context only: one line at the opening that is never revisited.
5. **Order of big ideas.** Offer 2–3 orders, e.g. *open → small → fine-tune* or *problem → demo → how*.
6. **Each section** (multiSelect per section). Which points it must make, and which to leave out.
7. **Order inside a section.** For example: explain first then demo, or demo first then explain.
8. **Proof of capability.** When the talk argues for a kind of model or tool, ask how to prove it can do the job. Options: benchmarks against well-known names, real outputs from the web (websites, games, drawings), or our own runs. Then ask where it sits in the story. This is easy to forget, and the speaker will notice.
9. **Demo shape.** Results only, live, a recording, or step-by-step.
10. **Cases.** Others' first or ours first? Which ones, and in what order? End on the strongest one.
11. **Parts of each case.** For example: *the job → see it work → before vs after*. The same parts for every case.
12. **Where the problems get answered.** Inside the cases, or in a summary slide.
13. **Ending.** For example: *small or big? + where to start*. Then the closing slide.

Then show the full agenda as a numbered outline (section → points, about 1 line each) and get a yes before Phase 2.

## Part 2: Style

The speaker will often ask to "show me the options first". Render small samples on one page with `html_preview` and `html_render`. Keep the samples as a reference file.

1. **Look.** Show 3–4 directions rendered with real content from the talk. Example directions: Apple keynote (one idea, huge type); editorial; data-dense; dark tech. If the speaker likes one, show 3 more in that family before you lock it.
2. **Background.** Light or dark.
3. **Motion.** Plays once on arrival / builds on click / none. Default: once on arrival. Use click-steps only where a reveal needs the speaker's timing, such as a zoom.
4. **Accent colour.** Ask for a feeling ("warm, not flashy"), not a hex. If the speaker is unsure, choose one flat accent and say what you chose.
5. **Font.** Keep the speaker's font if they name one. Check that it has every script the talk needs.
6. **Speaker notes.** Yes or no.
7. **Navigation.** A thin progress line, chapter title slides, slide numbers.
8. **Logos.** Real logos or text names.
9. **Videos and demos.** Inside a laptop frame, full-bleed, or live outside the deck. Decide whether recordings come from the real app, and whether the app's UI needs polishing first.
10. **Special content.** For each unusual item (a tree, a non-Latin text, a code sample), ask how it should look, and propose an animated visual.
11. **Density.** Fewer, richer slides or many quick ones. Give a target slide count.

## The speaker's own project as a demo

If a case is the speaker's own app:

- Look at the app first, then propose UI fixes or demo data.
- Work in a separate checkout or branch, and leave the speaker's uncommitted work untouched.
- Writes to real data need the speaker's explicit yes. Make a backup first.
- Record demos with headless Chrome from the real UI.
