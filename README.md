# Gym tracker

An iPhone and Android app to log workouts like a to-do list. Each set shows what you did last time, the app suggests the next weight, and the end of a workout tells you, exercise by exercise, whether you improved. Everything stays on the phone.

Built with React Native, Expo (SDK 58) and SQLite.

## Open it on your phone

You need [Node.js](https://nodejs.org) 22.13 or newer, and the free Expo Go app on the phone, with a free Expo account.

```bash
git clone https://github.com/Som401/gym-tracker.git
cd gym-tracker
npm install
npx expo login
npx expo start
```

Sign in to Expo Go with the same account, then scan the code with the camera. The phone and the computer must be on the same Wi-Fi. If they can't find each other, use `npx expo start --tunnel`.

Expo Go only runs the app while the computer is serving it. Installing it for good needs a build of the app.

## Where things are

| Folder | What it holds |
| --- | --- |
| `src/app` | The screens. Each file is one |
| `src/ui` | The shared parts: dial, barbell, buttons, tab bar |
| `src/data/logic.ts` | The training rules: next weight, improved or not, supersets |
| `src/data/workouts.ts`, `routines.ts` | Everything read from or written to the database |
| `src/data/schema.ts`, `migrate.ts` | The database, and how it changes between versions |
| `src/data/library.ts`, `templates.ts` | The 657 exercises and the ready-made routines |

## Checks

```bash
npm test
npm run typecheck
```

## Credits

The exercise list comes from [free-exercise-db](https://github.com/yuhonas/free-exercise-db), which is in the public domain.
