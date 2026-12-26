---
name: coursework
description: University coursework, traced to the rubric, in the user's house style (Word reports, paper reviews, group slides). Use when writing a report, term paper or course document (.docx), revising or grading one against its rubric, preparing it for submission, or making the slides and speaker script that go with it.
---

# Coursework

A report is **traceable**: every section answers a template heading, rubric item, guidance rule or feedback point. What traces to nothing is cut.

Script paths are relative to this skill's folder.

Pick the branch; writing a new report is the five steps below.

- **Revising, applying feedback, exporting a PDF, submitting:** [REVISE.md](REVISE.md)
- **"Check it", "am I ready?", grading against the rubric:** [REVIEW.md](REVIEW.md), after step 4's checks
- **A supplied template, an earlier document's style, or a report started elsewhere:** [TEMPLATE.md](TEMPLATE.md) replaces the build in step 3
- **A review or summary of a paper:** also read [PAPER.md](PAPER.md) before planning
- **Slides, speaker script, splitting work in a group:** [GROUP.md](GROUP.md)

## 1. Intake

Search the working folder, then ask for what is missing, in one message:

| Needed | Decides |
|---|---|
| Rubric or marking forms | What earns marks |
| Report template | Sections and order |
| Guidance or handout | Rules, deadline, format, AI and submission rules |
| Submission page text (Blackboard or portal) | File types, names and attachments the handout may omit |
| Previous report and feedback, or a sample of the user's or group's own writing | What to fix or keep, and whose voice |
| Project source: code, data, results | Facts |

In the same message ask: parts in scope, deadline, language level, team and title page details, file names. With no rubric or template, ask who reads it and what they judge, and agree a section list.

Compare the deadline with today and say so if it is close or passed. If the topic or source paper has entry rules (year, journal rank, approved list), check them now. Proof the submission needs (screenshots, forms) is collected now or listed for the user, not left to the end.

**Done when:** each row is supplied or the user says it does not exist, the questions are answered, and every supplied file has been read in full, screenshots and emails included.

## 2. Plan

Send a table: section | source | what it traces to | marks | work needed. Above it: contradictions between sources, missing facts, risky claims.

**Done when:** every rubric item and feedback point has a row, and the user has approved. Stop here until then.

## 3. Write

Read [STYLE.md](STYLE.md) (what goes in, how it reads, how information is shown) and [MARKUP.md](MARKUP.md) (project files and build markup).

1. Create the project folder next to the sources, laid out as in MARKUP.md.
2. Write `FACTS.md`: every number, name and date with its source, the scope decisions, and a list of what is planned or unbuilt. Report only what it holds. An estimate needs the user's agreement and is labelled with how it was made. An unknown team fact is left out or given one clear placeholder, and can wait.
3. One `content/` file per chapter. Each new user decision goes into `FACTS.md` and overrides older text.
4. Diagrams in `diagrams/`, rendered with `python3 scripts/render.py <project>`. Look at each PNG.
5. Build: `python3 scripts/build.py <project> <out>/Name_v1.docx` (needs python-docx). Use `_v2`, `_v3` for later builds; copy the last one to the required file name when done.

Writer agents only when the user asks for them; each gets `FACTS.md` and one file.

**Done when:** every approved row is written, the build prints 0 warnings, and no diagram overlaps.

## 4. Check

Reread the whole report against each line:

- Every section traceable; every rubric item placed
- Chapters agree on scope, objective status, numbers, names, terms
- Planned work reads as planned
- Sums, percentages, effort and budget recomputed
- Each introduction matches what its section delivers
- Each citation is a real source you opened or the user supplied

- Page and word limits hold in a real Word export (`scripts/export.sh` on the build), with the rendered pages looked at
- The AI-use statement and figure captions name the same tools and the same help

**Done when:** every line passes.

## 5. Review

Run [REVIEW.md](REVIEW.md).

**Done when:** REVIEW.md's criterion is met, and the report to the user has the file path, the scores, the fixes and what they must confirm.

## Talking to the user

Short bullets or a small table, answer first. Ask only what changes the work. "Is it required?" gets yes or no, then the source line that says so.
