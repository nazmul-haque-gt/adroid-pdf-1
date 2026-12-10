# PDF Editor - Android app

The desktop PDF Editor (v103, `www/index.html`) packaged as an Android app with Capacitor. Same editor, same features
(highlight, draw, erase, comments with pictures, text boxes, attachments, Scan text/OCR, translate, Lock...), plus phone behaviour.

## Build the APK on GitHub (nothing to install on your PC)
1. Create a GitHub repo and upload everything in this folder (keep the hidden `.github` folder).
2. Actions tab -> **Build Android APK** -> Run workflow (it also runs on every push to `main`).
3. Download the artifact `pdf-editor-debug-apk`, unzip, install `app-debug.apk` on the phone.

## Make it your default PDF app
Tap any PDF in Files / WhatsApp / Gmail -> choose **PDF Editor** -> **Always**. The PDF opens straight in the editor
(also while the app is closed, and when the app is already open). "Share -> PDF Editor" works too.
Save PDF opens the Android share sheet (Save to Files / Drive / send).

## Phone behaviour
* **Reading mode:** single tap or scroll on the PDF hides the tabs, toolbar, comment heading, comment formatting row and
  Save/Cancel/Delete. Double-tap the PDF or the comment box shows them again (and makes the comment editable).
* **Comments never pop the keyboard by themselves**: opening or adding a comment no longer selects text or focuses the box.
  The keyboard only opens when you tap into the (editable) comment text. In reading mode the comment is read-only.
* **Comment box size is free:** drag the handle on its edge (top edge in portrait, left edge in landscape) to any size.
  The button next to the heading, or a double-tap on the handle, makes it full screen. Size is remembered.
* **Toolbar** is one row that scrolls sideways. **Pinch** with two fingers to zoom.
* **Lock** (padlock in the toolbar): nothing can be changed until you unlock.
* **Back button:** leaves full screen / closes the comment / shows the bars, then minimises the app.

## Test (optional)
`npm install` then `npm test` (needs `npm i -D playwright`): phone-size browser test of the behaviour above.
