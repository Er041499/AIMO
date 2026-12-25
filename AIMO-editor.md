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

## Add a book

Open **Library studio → Books**, beside the Materials heading. Choose **Add book**. Drop a PDF into the form, select a file from your device or choose **Web link** and paste an HTTPS address. Check the title. The author, topic and description are optional. You can type a new topic or pick one from the list.

Choose **Add book** to save. Select the title or **Read book** to start reading in AIMO. For PDFs, turn pages with the arrow keys or swipe sideways. Select **Pages** to browse thumbnails, enter a page number to jump, or choose **Fit width** to enlarge the text. AIMO remembers your last page in this browser as a guest or in your account when signed in.

Choose **Download** to save a copy of an uploaded PDF. If another website blocks the embedded view of a linked book, use **Open original**. To use AIMO’s page controls reliably, add the PDF file directly.

Choose **Edit** to update the details or replace the file. The trash button asks before deleting a book. Books are separate from the lesson Trash. Keep your original files.

The home page shows up to three books and a link to the full shelf. Search the Books page by title or author, or filter by topic. Books do not change the lesson count or practice pool.

### Bookmarks, highlights and notes

Open a PDF with **Read book**. Choose **Bookmark** to mark the current page. A blue ribbon appears on the page and in **Pages**. Choose the same button again to remove it.

Select text and choose **Highlight** to keep a passage, or **Add note** to attach a comment. Choose a colour in the editor and use **Save note** or Ctrl/⌘ + Enter. For diagrams and scans, open **Notebook → Notes** and use **Add note on page**. On a small screen, look for the notebook and pencil icon at the top.

Use **Notebook** to search your notes and bookmarks. Click a page number to jump to the passage or click the highlighted passage to locate its note. Use the pencil to edit a note or change its colour. The trash button asks for confirmation before deleting the note and any attached highlight.

Guest notes and bookmarks stay in the current browser for this copy of the PDF. Choose **Export** inside **Notebook** to download a Markdown copy, especially before removing or replacing a book or clearing site data. The original PDF and the Books ZIP never include your annotations. These controls are available when AIMO renders a PDF. External web pages and the browser’s own PDF viewer do not expose their pages to AIMO.

### Student accounts

Choose **Create account** to enter your display name, unique username, email and password. Sign in with your email. Open **My progress → Edit profile** to change your display name or username. Existing accounts can use **Set up profile**. A new username releases your previous one for other students.

When the site owner enables Firebase, open **My progress** to sign in, create an account or request a password reset. Signed-in students can use the same account on another device to continue a proof, review completed lessons and find notes, highlighted passages and bookmarks in the same published PDF. Saving PDF notes requires an internet connection. Wait for **Synced** before leaving the site. Sign out after using a shared computer.

**Copy guest progress** adds completed and saved lessons from this browser after confirmation. Only use it for your own work. Guest notes and drafts remain in the browser. Book uploads and Library studio edits still use the local publishing workflow.

### Publish books on GitHub Pages

The browser saves PDFs and details on this device for the current site address. Clearing site data can erase local copies. Visitors cannot see local edits until the site owner publishes them.

1. In **Books**, choose **Export**. Check the titles you want visitors to see, including previously published books you want to keep. Share only files and links intended for public access.
2. Choose **Download ZIP** and extract `AIMO-books.zip`. It contains `book-list.js` and any PDFs stored locally for the selected books. Linked books stay links.
3. Upload the extracted `book-list.js` beside `index.html` in the AIMO repository. Merge the extracted `books/` folder into the existing folder of the same name. Keep previously published PDFs referenced by the list. Commit the update.
4. Open the published site in a private browser window to check the reader's view. Removing a title from the list leaves the old PDF on the server. Remove obsolete PDFs from the repository separately if needed.

The Materials export uses `edition.js`. It does not include books. Keep your published `book-list.js` and `books/` folder when updating site code.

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

