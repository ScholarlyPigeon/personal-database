# V29.6 — Retroactive calendar entries

This Month now permits adding and editing past dates in the current month. Past-day edits use the existing `pi-archive-v1` day record directly, so Day Archive sees the same entries, without another active calendar copy. New dates without a record get one on first save. Existing categories retain their details and nested checklists. Archive renders category details and checklist lines. Actual creation/completion timestamps remain actual timestamps; the selected date is the calendar date. Prior-month archive views remain read-only for calendar days. Existing notes and storage keys are retained. Cache versions updated.

Validation: JavaScript syntax checks and simulated localStorage tests for adding/editing a historical day, creating a previously empty day, preserving unrelated records, and isolating current-day data. No live browser/cloud account testing.
