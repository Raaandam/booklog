# Booklog

Booklog is a native reading notebook for Android and iOS. Keep a short summary of each chapter in a novel, or switch to pages for a textbook and jot down questions as you read. Each book remembers where you left off.

## Install on Android

Download the signed APK from the [latest GitHub release](https://github.com/Raaandam/booklog/releases/latest). On your phone, open the downloaded file and follow Android’s installation prompts. If Android asks, allow the browser or file manager you used to install this app. Later releases install over the existing app and keep its data.

The installed Android app works offline. For iPhone, use the Expo Go instructions below.

## Start a notebook

1. Open **Library → New book**, enter a title, and optionally add the author.
2. Open **Book settings** in the book’s top bar. Choose chapters or pages and enter the count for your book.
3. Tap **Read** on the cassette to write a chapter or page summary. It saves as you type. Use **Add note** for observations, quotations, or questions.
4. Use the previous and next buttons to move one section at a time. Tap the chapter or page number to jump directly to another section.

The shelf opens when you start Booklog. Tap a spine to open a book or **Continue** to return to your last book. Each percentage shows the current chapter or page divided by the total. The first launch includes *The Secret Garden* with sample summaries and a note.

### Manage books on the shelf

Hold a book spine or tap its three dots to edit the title and author, change book settings, or delete the book. Confirming deletion permanently removes its summaries, notes and characters. Journal entries keep the book title and reading position.

### Use Mixtape

The cassette shows your current chapter or page. Use **Prev** and **Next** to move one step, or tap **List** to jump to a number. Tap **Write** to start a journal entry at your current position. **Cast** opens the character list.

### Review a book

Open **Summary** to write a summary of the whole book. Below it, Booklog lists your chapter and page summaries in order. Each group of pages appears once. Open **Notes** to see notes across the book. You can edit or delete a note on its original chapter or page.

### Keep a journal

Open **Journal** on the shelf to see all entries or write a personal entry. Open **Journal** inside a book to write about your reading. Booklog records the book and current chapter or page when you save the entry. Editing the entry preserves its original date and reading position.

### Write one summary for several pages

In page mode, choose **Combine pages** under the summary and enter the first and last pages. For example, combining pages 10–14 gives all five pages the same editable summary. Existing summaries are brought into the shared text in page order. Each page keeps its own title and notes.

Choose **Separate pages** to return to the original individual summaries. You can still read the shared text under **Saved range summaries** on any page that belonged to the range.

New summaries show their added date in small text below the editor. Editing the text records the edited date. Version 1.0.0 did not record dates, so older summaries start showing an edited date the next time you change their text.

### Track characters across the book

Open a book and tap **Cast**. The **Standard** template includes role in the story, motivations, personality and traits, relationships, background, and character arc. Character profiles belong to the whole book, so you can revisit them from any chapter or page.

Open **Character templates** in **App defaults** to create or edit a template for the library. Open the same option in **Book settings** to create a book-only template or customize an inherited one. Each scope can also set the default template for new characters. You can change an existing character’s template and still read answers from fields outside its current template.

## How settings work

Open **App defaults** from the library to set the reading mode, chapter count, and page count for your collection. Open **Book settings** to override any of those three fields independently.

| Example | Result |
| --- | --- |
| The app default is 12 chapters. A book uses app defaults. | It opens with 12 chapters and follows future changes. |
| A book sets its own chapter count to 27. The app default changes to 15. | That book keeps 27 chapters. Other books that inherit the count use 15. |
| A textbook uses pages and sets its page count to 480. | Its pages run from 1 to 480, independently of other books. |

To restore inheritance, choose **App default** for the reading mode or clear the relevant count field and save. Chapter 5 and page 5 each keep their own writing. If you reduce the count, writing beyond the new limit becomes accessible again when you increase it.

Backgrounds follow the same hierarchy. Pick a background in **App defaults**, or choose one in **Book settings** for a particular notebook. Set that book’s background back to **App default** to follow the library again.

## Storage

Books, settings, summaries, and notes are stored in the app’s local storage on the device. There is no account or cloud synchronization. Clearing app storage or uninstalling the app can erase your notebooks. An Expo Go preview and the installed APK have separate storage.

## Run from source on Android or iOS

Use Node.js 24 LTS (24.3 or newer within 24.x) and npm.

```sh
git clone https://github.com/Raaandam/booklog.git
cd booklog
npm ci
npm start
```

Install [Expo Go](https://expo.dev/go) on the phone and connect it to the same Wi-Fi network as the computer. Scan the terminal QR code with Expo Go on Android or Camera on iOS. Keep the terminal running during the preview. Windows users with several Node installations can start the same preview with `.\Start-Booklog.ps1`.

## Test and build

Run `npm test` for tests of settings inheritance, page ranges, summary dates, character templates, and preservation of writing across edits and reloads.

The [Android build workflow](https://github.com/Raaandam/booklog/actions/workflows/android.yml) installs the locked dependencies, runs the tests, generates the native project with Expo, and compiles an unsigned release APK with Gradle. It checks the package name, launch activity, bundled JavaScript, and ARM64 libraries. The distributed APK is signed separately and accompanied by its SHA-256 checksum on the release page.
