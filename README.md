# Gym tracker

An iPhone and Android app to log workouts like a to-do list. Each set shows what you did last time, the app suggests the next weight, and the end of a workout tells you, exercise by exercise, whether you improved. It draws the progress of every lift, keeps a calendar with your streak, sums up each month, ranks your main lifts for your bodyweight, and exports everything to a file. A routine can be sent to a friend as a file, and added from one. Everything else stays on the phone.

The friends part has its screens and its rules, but no server yet: it shows made-up friends, says so, and sends nothing.

Built with React Native, Expo (SDK 58) and SQLite.

## Install it on an iPhone

This puts the app itself on the phone. It then works anywhere, without the computer, and needs no Expo account.

You need a Mac with macOS 26 (Tahoe) or newer, [Xcode](https://apps.apple.com/app/xcode/id497799835) 26.4 or newer, [Node.js](https://nodejs.org) 22.13 or newer, [CocoaPods](https://cocoapods.org), and a free Apple Account.

1. Open Xcode once and let it finish installing its parts, with iOS ticked. In its settings, under Accounts, add your Apple Account. Then choose Manage Certificates and add an Apple Development certificate.
2. Connect the iPhone with a cable and tap Trust on it. Turn on Settings > Privacy & Security > Developer Mode, and let the phone restart.
3. Run:

```bash
git clone https://github.com/Som401/gym-tracker.git
cd gym-tracker
npm install
npm run iphone
```

4. The first time, allow the app on the iPhone in Settings > General > VPN & Device Management.

If signing says the bundle identifier is not available, change `bundleIdentifier` in `app.json` to one of your own, delete the `ios` folder and run it again.

With a free Apple Account the app stops opening after 7 days. Run `npm run iphone` again to renew it, with the same Apple Account and the same bundle identifier. **Do not delete the app from the phone first: deleting it also deletes the workouts.** A paid Apple Developer membership makes this once a year.

## Try it in the browser

No account and no phone needed:

```bash
npm install
npm run web
```

The first start takes a minute. Leave that window open, and open <http://localhost:8081/phone.html>, which shows the app at phone size. Workouts are saved in that browser. Vibration and notifications only work on a phone.

To try every screen without training for weeks first, open Profile, then Sample data. It fills a separate database with twelve weeks of invented workouts and hides your own until you go back.

## Try it while working on the code

With the free Expo Go app on the phone, signed in to the same Expo account as the computer, on the same Wi-Fi:

```bash
npx expo login
npx expo start
```

## Where things are

| Folder | What it holds |
| --- | --- |
| `src/app` | The screens. Each file is one |
| `src/ui` | The shared parts: dial, barbell, chart, calendar, muscle figure, buttons, tab bar |
| `src/data/logic.ts` | The training rules: next weight, improved or not, supersets |
| `src/data/workouts.ts`, `routines.ts` | Everything read from or written to the database |
| `src/data/stats.ts` | Progress, streak and monthly recap, worked out from the workouts |
| `src/data/body.ts` | The person's details and the strength ranks |
| `src/data/board.ts` | The friends board: what may be shared, who is ahead, comparing two people |
| `src/data/compete.ts` | The competition in squat, deadlift, bench, shoulder press and row, by kilos or pound for pound |
| `src/data/friends.ts` | The one place where a server gets connected. `friendsExample.ts` stands in for it |
| `src/data/export.ts` | Spreadsheet, backup and bringing a backup back |
| `src/data/routineFile.ts` | Sending one routine as a file, and adding one from a file |
| `src/data/schema.ts`, `migrate.ts` | The database, and how it changes between versions |
| `src/data/library.ts`, `templates.ts` | The 657 exercises and the ready-made routines |

## Checks

```bash
npm test
npm run typecheck
```

## Credits

The exercise list comes from [free-exercise-db](https://github.com/yuhonas/free-exercise-db), which is in the public domain. The muscle figure comes from [react-native-body-highlighter](https://github.com/HichamELBSI/react-native-body-highlighter), under the MIT license.

The strength ranks are this app's own rough guide, as multiples of bodyweight. They are not an official table.
