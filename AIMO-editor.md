# AIMO Library studio

Choose **Library studio** beside **Study guide** in the top navigation or open the menu on a phone. You can also use the footer or **My progress**. On topic pages, the header and footer links open the current material. Existing bookmarks to `admin.html` still work.

## Work with the library

| Action | How to do it |
| --- | --- |
| List | Search the full text, pick a topic, or use **Filters** for type, level and local changes. Switch **Topic order** to **A to Z** to sort by title. |
| Read | Select a title to see its content, try a diagram or check, or expand a hint and solution. **Open in library** opens the student view in a new tab. |
| Create | Choose **New material** or use the copy icon to duplicate a material. Give it a unique title within its topic. Choose **Create material** when ready. |
| Update | Select **Edit**, make changes, then choose **Preview** to try the result. Use **Write** to keep editing or **Save changes** to update the local library. |
| Delete | Choose the trash icon and confirm **Move to trash**. Use **Undo** immediately, or open **Trash**, select a material and choose **Restore**. |

On phones, tap a material to open it and use the left arrow to return to the list. On a keyboard, press `/` to search, use the arrow keys to move between titles and Enter to open one. Save with Ctrl+S or Command+S.

## Write math

- **Problem** has a statement, an optional hint and an optional worked solution. Problems also appear in Practice. Renaming or moving a saved material keeps its ID and the student's progress.
- **Theory** and **Technique** support paragraphs, headings, equations, lists, one interactive diagram and a quick check. Choose a section type, then **Add section**. The arrows move sections. In a list, use a new line for each item.
- Put the cursor in a field and select a symbol from the math bar. Use `x^{12}` for an exponent and `a_{n}` for a subscript. In lesson paragraphs, surround a formula with tildes, for example `~a + b~`. Equation sections use math formatting automatically.
- **Quick check** accepts two to six distinct answers. Mark the correct one and optionally write an explanation and a clue. Try the question in Preview.
- **Load original** brings a built-in material back into the writing view, including any original diagram and quick check. Review the result before saving. Converting a structured lesson to a problem flattens the sections and removes its diagram and quick check after confirmation.

## Drafts and publishing

Edits are automatically kept under **Drafts** in this browser. Select a draft to continue. Only **Create material** or **Save changes** updates the local library. **Discard draft** leaves the saved material alone. The studio stores its drafts separately from students' proof drafts.

AIMO is a static site. Use the same browser and site address to keep working. A local web server or hosted site gives the most reliable sharing between pages. Some browsers isolate files opened directly from disk. If storage is blocked or full, keep the tab open and copy out any unsaved work.

1. Finish the drafts you want to include. Review **Filters → Local changes only** and **Trash**.
2. Back up your existing site folder. Choose **Export → Download edition.js**. Exports include saved material changes and removal records. They omit draft contents, student progress, proofs and the contents of deleted custom materials.
3. Replace `edition.js` beside `index.html` in the new site folder. Keep the other files, including `data.js` and `lessons.js`. Check the result before publishing the whole folder.
4. Each exported edition gets a fresh browser storage key. Its Drafts and Trash start empty. Keep your previous edition if you may need to return to earlier work.

Anyone can make local changes. Only someone with access to the site's files can publish them for other visitors.

