# Personal Intranet V30 · Enchanted Evergreen + Longform

- Added the exact approved spruce wallpaper, at assets/enchanted-evergreen.webp, byte-for-byte unchanged.
- Choose 🎄 Enchanted Evergreen under Light themes. The shared selector remembers it across pages. Frosted sage tables, spruce headers, dark forest text, and cranberry accents; existing personal color overrides still work.
- 📝 Longform is restored as an independent page immediately after Home in navigation. The landing page also links to it.
- Restores the familiar rich-text editor, titles, autosaving drafts, sections, Unsorted, note popouts, pinning, strikethrough, attachments, and archive/delete. Section colors are keyed by stable section IDs. Notes can move in and out through the existing cross-page move menus; incoming notes are assigned Unsorted.
- Reuses the prior pi-longform-* data keys and the current safe sync / backup facilities. Disables the former automatic Aquarium import of Longform notes; existing Aquarium copies and old Longform records are retained.
- Existing calendar logic remains unchanged.

## Update
1. Download a fresh JSON backup from Tools before updating, then close the intranet on all devices to avoid running mixed versions.
2. Extract this FULL ZIP. Replace the GitHub site files at their existing paths, including assets/enchanted-evergreen.webp; leave the assets folder intact.
3. Commit, let GitHub Pages refresh, reopen, and choose the new light theme. Verify the existing notes and try saving one disposable rich-text note in Longform.

## Verification
JavaScript syntax and all active-page local asset/navigation references checked. Cross-page destination, rich HTML, title, color, subtasks, Unsorted assignment, and rollback exercised in an isolated JS storage test. Visual browser and live Supabase sync testing could not be completed in this workspace; no real account or live data was accessed.
