# Corrections, written as rules

Each rule comes from a speaker correcting a real deck. Follow these from the first draft.

## Process

- **Agree the story before any slide.** When the speaker says "organise the flow", work only on the agenda, until they approve it.
- **Interview one question at a time.** Build the agenda step by step with the speaker, instead of presenting a finished plan.
- **Show style options rendered, then ask.** Abstract style questions ("minimal or bold?") get poor answers; rendered samples get real ones.
- **Start fresh when told to.** "Ignore what we built" means a new structure and new wording, with no reuse of old slides.
- **Search when told to search.** Download, train or measure only when the speaker asks for a run. When they say "estimate", scale the existing numbers with arithmetic, with no extra runs.
- **HTML with animation is the default output.** Use a slides tool or PowerPoint only on request.
- **Ask before writing to real data.** Back it up first, and keep the speaker's uncommitted work untouched.

## Content

- **Tell a story with energy.** Problem → what changed → what is possible → proof → how to start. A list of topics is a lecture, not a story.
- **Pitch at the audience's level.** For a tech team that will not code: show what is possible and the results. Skip internals, code walkthroughs and step-by-step tutorials.
- **Show ideas through cases.** A concrete case does the explaining, so a slide that states the idea outright can go.
- **Keep text to a minimum.** One title, one visual, at most one short line. Cut lines that only narrate ("our demo…", "all free…", "later in this talk…").
- **Few numbers, big ones.** One headline number per idea; put the rest in the source line or drop it.
- **Show what the models can do before teaching how to adapt them.** The speaker had to ask for this. Before any fine-tuning section, show benchmarks of the model class the talk is about (e.g. open models up to 30–40B against famous closed ones), and real outputs people have built with them: websites, games, drawings.
- **Compare against a real LLM.** Every claim about the small model sits next to a real LLM run on the same data: accuracy, time, cost.
- **Keep a quote only if it lands without explanation.** If it needs explaining, cut it.
- **Use the field's own names.** Examples: "Open-source models", "Small Language Models (SLMs)", "Fine-tuning", "LLM APIs".
- **Keep titles impersonal.** "Fine-tuning SLMs", not "We did it".
- **Title slide = topic only.** No presenter name, no tagline sentence.
- **Keep every slide's purpose obvious.** If the speaker asks "what is this slide?", rebuild it around one labelled example (e.g. the actual message and its labels).
- **Keep related slides adjacent.** A job slide is followed directly by its results. Put reference slides, such as the tools, where they do not separate those two.
- **Prefer a big real visual over a video.** For example, the actual tree the system built. Put the video on the next slide.

## Visuals

- **Use drawn shapes and real logos.** Square face avatars and cartoon icons look cheap.
- **Keep "to scale" true.** Check the arithmetic (for areas, radius ∝ √value). Put a small caption at the bottom saying what is to scale.
- **Zoom on click, sharp, onto the subject.** Animate the viewBox. Keep the target in view the whole time, and end with it at a readable size, not filling the screen.
- **Make results glanceable, then size them.** A table with one accent headline per row. About 30px, not hero-sized.
- **Align tables.** Use a grid with stretched rows. Never place columns of text by hand.
- **Keep a chart on its own slide** when the chart and a benchmark compete. Split them into two slides.
- **Remove trivia lines** such as "68 times wider".
- **Keep every element inside the stage.** Shorten long names (keep a short-name map) instead of shrinking the type.
- **Wrap right-to-left text in `<bdi>`.** Guillemets or bare RTL inside English text break bidi order.
