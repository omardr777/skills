# Revise, export, submit

Read [STYLE.md](STYLE.md) before changing any text.

## Versions

Each round of changes is a new file (`_v2`, `_v3`, ...). The newest copy anyone has touched is the base.

1. If someone edited the Word file, find their changes first: `python3 scripts/docx_diff.py <mine.docx> <theirs.docx>`. It compares text, comments and highlights, not images or layout.
2. Text changes: copy theirs into `content/`, then make yours and build. Layout or image changes by hand: edit a copy of their file directly, since a rebuild drops them.
3. No project folder (the report was written elsewhere): edit a copy of the document directly.

A request to "show" or a read-only request gets an answer in chat and leaves the files alone. A file the user has open in Word or PowerPoint gets a new name, or wait until they close it, since their next save overwrites yours.

"Paraphrase this" means rebuild the sentences and keep every fact; change only the passage named. "Shorter" or "easier" means cut and use everyday words. After any edit, recheck page count and layout; where it adds no page, start each major part on a fresh page.

**Done when:** the new version holds their changes and yours, and you have listed what changed.

## Grade the revision

Before calling a revision round finished, or when asked to judge it, run [REVIEW.md](REVIEW.md) on the new version. A one-line edit needs only the checks in SKILL.md step 4.

## Feedback from others

Check each point against the report and the rubric. Reply with a table: point | correct? | what was done. Disagree where you have a reason. Apply what needs no new facts; ask for the rest.

Feedback from a teammate is checked the same way: verify against the sources and give the user a reply they can send.

**Done when:** every point has a row.

## Export

When the user says the work is finished: `scripts/export.sh <report.docx>` (macOS with Word).

If it hangs or times out, Word is showing a dialog: ask the user to look, and leave quitting Word to them.

Office on a work or university account can stamp a sensitivity label such as "Public" on every page. Tell the user if it does.

**Done when:** the PDF text shows the latest edits and you have looked at the pages.

## Submission

A clean folder holding only what the handout and submission page require, named as they say. Zip it when asked.

- A requirements table: requirement | marks | file or page | done. "Am I ready?" is answered yes or no from this table.
- Required proof (journal rank, screenshots, test evidence) goes in an appendix with a caption saying what it proves; a journal page is labelled as the journal, not the paper.
- A list of attached files names files that exist.
- Final copies for the instructor have speaker notes removed (unless required) and author, title and tool metadata cleared. The AI-use statement stays.
- Code or files going public are scrubbed of IDs, names, keys and private data first.

**Done when:** each requirement is matched to a file or listed as still open, and you have opened the exact files to upload.
