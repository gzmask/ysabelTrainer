# Reasoning Quest

A three-question warm-up with a visual pattern, a number series and a word group.
Pick an answer to see the explanation, then choose **Next question** when ready.
You can change your answer or move on after a miss. **Finish quest** ends the round;
**Play again** restarts it. Reloading starts over. There is no backend, analytics,
remote content or saved answer history.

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
`npm test` runs `npm run build` (type-check and bundle) and tests the resulting `dist/`
in Chromium at both the site root and a project subpath. To build without a browser,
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

Keep personal notes and future progress exports outside the checkout or in the
ignored `private/` directory. Never place them in `public/`: Vite copies that directory
to the deployed site.
