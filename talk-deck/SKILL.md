---
name: talk-deck
description: Plans and builds a live-talk slide deck as one offline HTML file. Interviews the speaker one question at a time, first for the story and agenda, then for the style. Builds Apple-style slides (one idea each, large type, real visuals, short animations that play once) from real data, real runs and real logos. Checks every slide in headless Chrome. Use when the user wants to plan, build, restructure or polish a presentation, talk or slide deck for an audience, especially one built on their own projects, demos or benchmarks. For decks centred on data plots, use interactive-slides. For narrated explainer videos, use visual-explainer.
---

# Talk deck

A talk deck is made in four phases, in order. Each phase ends on its own criterion. Finish one before you open the next. The speaker cares most about the **story**. The slides serve the story.

## Phase 1: Story and agenda (no slides yet)

Interview the speaker one question at a time. Use AskUserQuestion with 2–4 options and put the recommended one first. Follow the question bank in [INTERVIEW.md](INTERVIEW.md), part 1.

- Talk only about ideas, their order and what each section must land. Keep slide ideas out of this phase. If the speaker says "forget the slides for now", do exactly that.
- When a fact is needed (a timeline, a benchmark, a case study), send a background subagent to search for it while the interview goes on. Search first; measure only when asked.
- Save the agreed agenda to `talk-agenda.md` beside the deck. Include: audience, length, goal, sections in order, the cases and their order, and the ending.

**Done when** the speaker has agreed the agenda line by line and it is saved.

## Phase 2: Style (show, then ask)

Ask the style questions in [INTERVIEW.md](INTERVIEW.md), part 2. For anything visual, **render options first** and ask second: put 3–4 small rendered samples on one page with `html_preview` and `html_render`, then ask which one. If the speaker is unsure about something like colour, choose for them and say what you chose.

Add the agreed style to `talk-agenda.md`. Save lasting preferences to memory.

**Done when** look, background, motion, accent, font, navigation, notes, logos and video framing are all decided.

## Phase 3: Build

1. Copy `template/` (from this skill) into `<deck>/src/`. Put fonts in `fonts/` and declare them in `style.css`. Put logos in `logos/` and videos in `media/`. Any `*.json` file becomes `window.<NAME>`.
2. Write `slides.js` using the patterns and rules in [DESIGN.md](DESIGN.md). Before writing, read [MISTAKES.md](MISTAKES.md): every line in it is a correction a speaker once had to make.
3. Get real evidence (see DESIGN.md, *Evidence*):
   - Run real comparisons when the speaker asks, with keys taken from the secrets manager.
   - Use estimates from existing measurements when the speaker says "estimate".
4. Build and check: `node build.mjs ../<name>.html && DECK=../<name>.html node check.mjs`.
   - To recheck a few slides: `node check.mjs 4,9`. For full-size shots: `FULL=1`.
5. View every contact sheet in `build/`. Fix anything clipped, overlapping or misaligned, or any animation frozen half-way, then rebuild.

**Done when** `check.mjs` reports no off-stage elements and you have looked at every sheet, including the `step` shots for click slides.

## Phase 4: Revise with the speaker

- Ship the built file. Give its absolute path, and publish or update the artifact if one exists.
- Apply each round of feedback. Rebuild, recheck the changed slides and show them.
- When the speaker asks for consistency, do one full pass:
  - naming: the same name for the same thing on every slide;
  - colour meaning;
  - units and number formats;
  - title case and spelling;
  - source lines;
  - table columns;
  - the order of related slides.
- Record each new correction as a rule: in this skill's MISTAKES.md, and in memory if it is about this speaker.

**Done when** the speaker says the deck is done, the consistency pass is clean and the final `check.mjs` run is clean.

## Files

- [INTERVIEW.md](INTERVIEW.md): question banks for story and style, in order.
- [DESIGN.md](DESIGN.md): visual language, animation rules, slide patterns, evidence rules.
- [MISTAKES.md](MISTAKES.md): past corrections, each written as the rule to follow.
- `template/`: the engine (`deck.js`, `style.css`), an example `slides.js`, `build.mjs` (inlines everything into one file), and `check.mjs` with `chrome.mjs` (headless Chrome contact sheets; needs Node 22+ and Chrome).
