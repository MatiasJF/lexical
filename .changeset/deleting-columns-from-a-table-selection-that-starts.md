---
'@lexical/table': patch
---

[fix] Deleting columns from a table selection that starts or ends on a merged cell no longer throws "selection has been lost"

`$deleteTableColumnAtSelection` moved the selection to the cell after the deleted columns using only one of the anchor and focus cells. When the other one was a wider merged cell, the chosen cell was one of the deleted ones and the update was discarded. The selection now moves to the first cell after every deleted column, or to the last cell before them when they were the last columns.
