# Fresh review

Fresh sub-agents grade the work against the rubric, the way the marker will. **Fresh** means a new agent (never a fork) that receives files only: your conversation, your opinion of the draft and your expected score stay with you. Invoking this skill is the user's request for these agents, so launch them.

## Set up

Put what they need in reach, as absolute paths: the rubric (quote the criteria in the brief), template, guidance, submission page text, feedback received, `FACTS.md`, project source, and the built document plus its PDF or text. Reviewers read only; the files stay as they are and the build and export scripts are yours to run.

## Reviewers

Launch in parallel. A large report gets all that apply; a few-page one can merge template into grader.

| Reviewer | Brief | Returns |
|---|---|---|
| Grader, one per marking form or assessor | Strict instructor using only the rubric wording | Per item: level, mark, evidence, 1 to 3 changes to reach the top level. Each feedback point: satisfied, partly, not. Top changes ranked by marks per effort |
| Compliance | Template, handout and guidance, item by item | Which items are fully covered. Per finding: location, problem, rule broken, fix |
| Fact check | Every claim and number against `FACTS.md`, the code or the source paper; recompute formulas and totals | Errors, overclaims, contradictions, unreal or wrong citations |
| Reader | A classmate at the stated language level | Worst sentences with rewrites, AI-sounding phrases, excess detail, unexplained terms |
| Slides, when in scope | Presentation rubric and time limit | Mark per criterion, overloaded slides, timing per speaker |

End each brief with: "Be honest and specific, no praise. Read only. Under 1000 words."

## After

1. Open the source behind each serious finding and drop the ones that are wrong.
2. Keep a fix only if the rubric, template, guidance or feedback asks for it. A reviewer's extra idea is listed as optional.
3. Report: estimated mark per part and why marks are lost, then a table: fix | marks at stake | needs from the user.
4. Wait for approval. Then record the decisions in `FACTS.md` and apply them as a new version. A long report can give one reviser agent per chapter, each owning one `content/` file.

**Done when:** every reviewer has returned, serious findings are verified, and the user has the scores and the fix table. After fixes, a re-check uses new reviewers.
