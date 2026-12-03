# Booklog

Booklog is a native reading notebook for Android and iOS. Keep a short summary of each chapter in a novel, or switch to pages for a textbook and jot down questions as you read. Each book remembers where you left off.

## Install on Android

Download the signed APK from the [latest GitHub release](https://github.com/Raaandam/booklog/releases/latest). On your phone, open the downloaded file and follow Android’s installation prompts. If Android asks, allow the browser or file manager you used to install this app. Later releases install over the existing app and keep its data.

The installed Android app works offline. For iPhone, use the Expo Go instructions below.

## Start a notebook

1. Open **Library → New book**, enter a title, and optionally add the author.
2. Open **Book settings** in the book’s top bar. Choose chapters or pages and enter the count for your book.
3. Write a **Summary** for the current chapter or page. It saves as you type. Use **Add note** for separate observations, quotations, or questions.
4. Use the previous and next buttons to move one section at a time. Tap the chapter or page number to jump directly to another section.

The first launch includes *The Secret Garden* with a sample chapter summary and note. You can add, edit, and remove notes and give individual chapters or pages their own titles.

## How settings work

Open **App defaults** from the library to set the reading mode, chapter count, and page count for your collection. Open **Book settings** to override any of those three fields independently.

| Example | Result |
| --- | --- |
| The app default is 12 chapters. A book uses app defaults. | It opens with 12 chapters and follows future changes. |
| A book sets its own chapter count to 27. The app default changes to 15. | That book keeps 27 chapters. Other books that inherit the count use 15. |
| A textbook uses pages and sets its page count to 480. | Its pages run from 1 to 480, independently of other books. |

To restore inheritance, choose **App default** for the reading mode or clear the relevant count field and save. Chapter 5 and page 5 each keep their own writing. If you reduce the count, writing beyond the new limit becomes accessible again when you increase it.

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

Run `npm test` for tests of settings inheritance, chapter and page isolation, note editing, and writing preservation across count changes and reloads.

The [Android build workflow](https://github.com/Raaandam/booklog/actions/workflows/android.yml) installs the locked dependencies, runs the tests, generates the native project with Expo, and compiles an unsigned release APK with Gradle. It checks the package name, launch activity, bundled JavaScript, and ARM64 libraries. The distributed APK is signed separately and accompanied by its SHA-256 checksum on the release page.
