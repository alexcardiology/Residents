# CATH QUEST

**Virtual Cath Lab Academy, by ACRG (Alexandria Cardiology Research Group)**

A local, playable educational simulation for cardiology residents. Level 1, *Your First Cath Lab Patient*, is complete. Levels 2 to 10 are on the map and ready to receive episodes.

> Educational simulation only. It is not a validated clinical or procedural training system. **All medical content is pending expert review by Dr. Mohamed Alaa.** No guideline is cited, and points that vary between local protocols are described as such.

## Run it

You need [Node.js](https://nodejs.org) 22 or later.

```bash
cd cath-quest
npm install
npm run dev
```

Your browser opens the app (normally http://localhost:5173). There is no server, account, database or external service, and progress stays in the browser.

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the app locally |
| `npm test` | Tests scoring, unlocking, branching and content |
| `npm run build` | Type-checks and builds to `dist/` |
| `npm run build:single` | Builds `dist-single/index.html`, one file that opens with a double-click |

Voices come from the browser and operating system, so they differ between computers. Without an English voice, the app plays timed subtitles.

## Scoring

- Points are weighted by clinical importance. The first answer counts, and a hint costs 25% of that decision.
- A critical safety error always has to be corrected before the story continues, whatever the total score.
- A level is passed when every scene is finished, no critical error is uncorrected, and the score reaches the passing score (80% by default).
- Practice mode and instructor previews never change saved results.

## Instructor panel

Open it from the welcome screen or the map. You can edit dialogue, questions, choices, scores and feedback, reorder and test scenes, change passing scores, unlock levels, approve scenes, reset progress, and export or import all content as JSON. Editing an approved scene returns it to pending.

There is no login, by design: anyone using the browser can open the panel, and the approval button is a record, not a verified signature. Edits live in one browser until you export them.

## Structure

```
src/content/      Medical content only: characters, levels, level1. No code.
src/engine/       Timeline runner, stage, camera, voice, scoring, types
src/components/   art (characters, backgrounds), tasks, simulators, ui
src/screens/      Welcome, map, episode, results, instructor
src/store/        Progress and content saved in localStorage
src/assets.ts     Swap placeholder art for finished files here
public/assets/    Folders for finished art, audio and video
```

### Add a level

Copy the shape of `src/content/level1.ts`, then attach it as `episode` to its level in `src/content/levels.ts`. A scene is a list of steps: `say`, `camera`, `background`, `actor`, `prop`, `title`, `wait`, `flag`, `choice`, `task`. A choice can carry `then`, a branch that plays before the story resumes. Any step can have `when: "flag"` or `when: "!flag"`.

### Replace placeholder art

Put the file in `public/assets/` and add one line to `src/assets.ts`. For recorded voice, add `"audio": "assets/audio/file.mp3"` to a line of dialogue. The one-file build does not bundle files from `public/assets/`.

A Rive or Three.js scene can be added by registering a component in `components/art/Backgrounds.tsx` or `Character.tsx`. Neither library is installed yet, because nothing in Level 1 needs them.
