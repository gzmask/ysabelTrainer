# Reasoning Quest

An independent, mobile-friendly reasoning game. No accounts, external services, ads,
analytics or timed drills. This is original practice, not an official assessment or a
prediction of admission.

## Playing

- **Today's Quest** starts with five mixed puzzles. It suggests seven on the third
  active day and ten from the eighth. The first two sets introduce all nine formats.
- A lab opens five puzzles in that domain. **Free practice** lets you pick one skill.
  **Play another** chooses fresh examples, not a reset to a fixed list.
- Use up to two hints. Picking an answer immediately shows the rule. You may correct a
  miss or advance with **Next question**. **Unfold one step** shows reflected holes.
- **Pause** returns home. The most recent unfinished set resumes on reload. Starting a
  different set asks before retiring an unfinished one and keeps previous answers.
- **Review** offers new examples of missed skills and a later-day follow-up. When
  nothing is due, it shows past answers and explanations, newest first. Looking
  back does not change your progress or interrupt a paused set.
- Each skill starts at band 2 of 5. After five unassisted first tries at that band, recent
  accuracy of at least 80% moves up one band; below 50% moves down one. Correcting an
  answer does not erase a miss. XP is cosmetic; speed never affects difficulty.

The English bank has 100 word analogies (20 relationship families), 100 sentence
completions and 100 word groups, split evenly across five bands. Six seeded generators
cover number analogies, missing numbers, series, visual matrices, axis-aligned paper
folding and figure groups. The scheduler excludes the last 15 prompts in each skill
and prefers unseen items. A band is finite; it can cycle after its pool is exhausted.

## Local saves and diagnosis

Use **Parent view → Export progress** to keep a private JSON copy before clearing site
data or changing devices. There is no server backup. Only use a trusted browser and
origin: other sites under the same Pages host share its storage. The preview release
had no saved answers to migrate.

- The `reasoning-quest:progress` localStorage entry and export share `schemaVersion: 1`.
  `sessions` contains the mode, version, plan, seed, timestamps, status and `attempts`.
  Each attempt saves the actual prompt, clues, shuffled choices, rule, generator
  version, optional fold data, hints requested, answers and any `reviewOf` reference.
- Compare `answers[0].choice` with `question.correct` (both zero-based indices).
  Later answers are corrections. `hints` contains request timestamps. Times are
  milliseconds; `activeMs` tracks visible time to first answer, `feedbackMs` the
  subsequent reading time. An empty answers array is an unfinished puzzle.
- Import a trusted JSON file (up to 8 MB), check the counts, then confirm replacement.
  This replaces, not merges, history. Import and reset keep one previous local save,
  available as **Download previous save**. Browser quotas may be smaller. If saving
  fails, export before closing the tab. Unknown schema versions are rejected rather
  than silently discarded. Add explicit migrations before changing this format.

## Local development

Use Node.js 24 LTS and npm. From the repository root:

```sh
npm ci
npm run dev
```

For production checks:

```sh
npx playwright install --only-shell chromium
npm run lint
npm test
npm run preview
```

On a fresh Linux host use `npx playwright install --with-deps --only-shell chromium`.
`npm test` runs Vitest (`npm run test:unit`), `npm run build` (type-check and bundle)
and Playwright against `dist/` in Chromium at the site root and a project subpath.
Unit tests cover 1,000 seeds per generated skill per band and all 300 English items.
Structural checks do not substitute for human review of vocabulary and ambiguity. To build without a browser,
run `npm run build` directly.

## GitHub Pages

1. In the repository, select **Settings → Pages → Build and deployment → Source → GitHub Actions**.
2. Push to `main` or run **Actions → GitHub Pages → Run workflow** on `main`.
   If Pages was enabled after the first push, rerun the workflow.
3. Open the deployment URL shown in the workflow summary. For a project site it is
   normally `https://<owner>.github.io/<repository>/`. No base-path edit is needed.

[The workflow](.github/workflows/pages.yml) checks pull requests without deploying.
Only the tested `dist/` is published, not the checkout. No custom token is required.
See [GitHub's Pages workflow guide](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

## Refreshing the app

Append `upgrade` to the site URL, e.g. `https://<owner>.github.io/<repository>/upgrade`.
The standalone [upgrade page](public/upgrade/index.html) requests the home page with
a fresh query string. Vite fingerprints changed assets. There is no service worker.
This refresh does not erase browser storage, check a release manifest, or back up data.

Keep personal notes and progress exports outside the checkout or in the
ignored `private/` directory. Never place them in `public/`: Vite copies that directory
to the deployed site.
