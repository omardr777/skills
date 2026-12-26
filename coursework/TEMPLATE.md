# Writing into an existing document

Use when the course supplies a `.docx` template, asks to match an earlier document ("like homework 1"), or the report was started elsewhere. `build.py` makes its own layout, so here you edit a copy of the document with python-docx.

- Read the whole template first, instruction text and sample rows included. Those instructions are requirements; replace them with content in the finished file.
- Keep its cover, fonts, spacing, numbering, tables and order. Repeat a task table or block once per item, by copying it.
- Count the template's limits (words in the abstract, pages per section) and report the count.
- Facts may come from a tracker (Linear, Jira, GitHub): filter to the user's own tasks and date range, take their figures too, and show the task-to-issue mapping.
- The user's own handwritten or typed solutions go in as given, as images or text, under the handout's structure. Flag a wrong number or unreadable digit and let them redo it.
- Worked solutions follow the method and table layout of the course slides; open the slide they name.

**Done when:** no template instruction or placeholder is left, and rendered pages match the template.
