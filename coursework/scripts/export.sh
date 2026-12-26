#!/bin/zsh
# Refresh TOC and lists in Microsoft Word, then write a PDF next to the .docx (macOS).
# Usage: export.sh <report.docx>
# Works on a uniquely named copy inside Word's sandbox folder: this avoids the file-access
# dialog that hangs AppleScript, and stops Word reusing an older open copy.
# The input .docx is NOT modified; the refreshed copy is written as <name>_toc.docx.
set -e
[[ -f $1 ]] || { echo "usage: export.sh <report.docx>" >&2; exit 2; }
SRC=${1:A}
BASE=${SRC:r}
for f in "${BASE}.pdf" "${BASE}_toc.docx"; do
  [[ -e $f ]] && { echo "$f exists; build a new version instead" >&2; exit 1; }
done
W="$HOME/Library/Containers/com.microsoft.Word/Data/Documents/report-export"
mkdir -p "$W"
ID="r$(date +%s)$$"
IN="$W/$ID.docx"
OUT_DOCX="$W/${ID}_out.docx"
OUT_PDF="$W/${ID}_out.pdf"
cp "$SRC" "$IN"
trap 'rm -f "${IN:?}" "${OUT_DOCX:?}" "${OUT_PDF:?}"' EXIT
# perl alarm: stop waiting after 5 minutes if Word sits on a dialog
perl -e 'alarm shift; exec @ARGV' 300 osascript - "$IN" "$OUT_DOCX" "$OUT_PDF" <<'OSA'
on run argv
  with timeout of 900 seconds
    tell application "Microsoft Word"
      set wanted to do shell script "basename " & quoted form of (item 1 of argv)
      open POSIX file (item 1 of argv)
      -- open returns before the document is ready
      repeat 60 times
        if (count of documents) > 0 then
          if name of active document is wanted then exit repeat
        end if
        delay 1
      end repeat
      if name of active document is not wanted then error "Word did not open " & wanted
      set d to active document
      repeat with i from 1 to (count of tables of figures of d)
        update table of figures i of d
      end repeat
      if (count of tables of contents of d) > 0 then update table of contents 1 of d
      save as d file name (item 2 of argv) file format format document
      set d to active document
      save as d file name (item 3 of argv) file format format PDF
      close d saving no
    end tell
  end timeout
end run
OSA
cp "$OUT_DOCX" "${BASE}_toc.docx"
cp "$OUT_PDF" "${BASE}.pdf"
echo "wrote ${BASE}.pdf and ${BASE}_toc.docx"
