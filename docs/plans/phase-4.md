# Phase 4: Android

Goal (PRD 14): Capacitor, native voice, back button, icons, signed test build. Accept: the phone checklist (PRD 13 "Tests") passes on two real phones, one of them low-cost.

Built
1. `capacitor.config.ts` and the `android/` project (Capacitor 9, Android 8 / API 26 and later).
2. `src/voice/native.ts`: the phone's own text-to-speech and speech recogniser (capacitor-community plugins, MIT), behind the same `Voice` and `Listener` interfaces. Tested with fake plugins. If the microphone is refused, the text box takes over.
3. Back button: from any screen it goes Home; on Home it closes the app.
4. Icon: the board-and-gold icon as an Android vector adaptive icon; walnut start screen.
5. Puzzles are inside the app, so they work with no network on the phone.

Not done here (this computer has no Android SDK)
- Building the APK, signing it, and the checklist on two real phones.
- `appId` is `app.chesscoach.coach`. It can never change after the first Play upload: the owner should confirm it.

## APK kaise banayein (owner ke liye, Hinglish)

Ek baar ki tayyari:
1. Android Studio install karo (free): https://developer.android.com/studio . Install karte waqt "Android SDK" bhi aa jayega.
2. Phone par Settings → About phone → "Build number" par 7 baar tap karo. Phir Developer options → "USB debugging" on karo.

Har baar app banane ke liye (terminal mein, project folder mein):
```
cd d:\chess\chess-coach
npm install
npm run android
npm run android:open
```
Android Studio khulega. Upar hare ▶ (Run) button se phone par app chal jayega (phone USB se laga ho).
Test APK file chahiye to: Build → Build App Bundle(s) / APK(s) → Build APK(s). File yahan milegi:
`android\app\build\outputs\apk\debug\app-debug.apk`

Signed build (Play Store ya doosron ko dene ke liye):
Build → Generate Signed App Bundle / APK → naya keystore banao. Keystore file aur uska password kahin safe rakho (Google Drive ki private jagah, pen drive). Ye kabhi git mein mat daalna. Ye kho gaya to app update nahi kar paoge.

Phone par checklist (PRD 13), dono phones par:
- Hindi awaaz sunai de (agar nahi: phone Settings → Text-to-speech → Google → Hindi voice download karo)
- Dus sawal bolkar poocho (jaise "ye chaal kyon galat hai", "khatra kya hai")
- Mohre drag karke aur tap-tap karke chalao
- Internet band karke lesson, game, puzzle chalao
- Back button: har screen se Home, Home se app band
- Sasta phone (3 GB RAM): drag smooth ho, app 3 second mein khule
