---
title: AIMO content editor
tags:
  - aimo
  - publishing
---

# AIMO content editor

Open **My Progress → Manage materials** or choose **Content editor** in any page footer. The editor starts with the 72 existing materials across five topics.

> [!important] Where changes live
> AIMO runs as a static site. Each browser keeps its own edits. Anyone can try the editor locally. Only someone with access to the site files can publish changes for others. Use the same browser and site address for editing and previewing.

## Manage materials

- **List** — Search titles and text. Filter by topic, type and difficulty, or move between pages with the arrows.
- **Read** — Select a title to inspect the text, hint and solution. Choose **Open in library** to see the student view.
- **Create** — Select **New material** and enter a title and text. Choose Theory, Technique or Problem. Problems also appear in Practice.
- **Update** — Select **Edit** and save. Each item keeps its ID when the title or topic changes. For built-in items, **Load original** fills in the initial fields. Review them before saving.
- **Delete** — Select **Delete** and confirm **Move to trash**. Open **Trash** to restore an entry before publishing.

Use plain text and mathematical symbols such as ∣, ≡ and ². Across all five topics, built-in lessons keep their interactive layout and quick check when you change the title, level or topic. Changing the type, text, hint or solution switches to the plain reader. Use **Load original** to recover the interactive version.

## Publish an edition

1. Review the changes. Restore any entries you want to keep. Save a backup of the existing site folder.
2. Select **Export → Download edition.js**. The download contains library changes and removal records. It excludes proof drafts, progress, and the private contents of removed custom items.
3. Replace the existing **edition.js** beside **index.html** in your site folder. Keep the original **data.js** in place.
4. Open the site and check the library. If the site is hosted, deploy the updated folder to your usual host. A new edition starts with an empty local Trash.

> [!tip] Before switching browser or clearing site data
> Export your library first. For reliable previews across pages, use the same hosted address or a local web server. Some browsers isolate storage for individual files opened directly from disk.

