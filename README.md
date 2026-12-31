# Bet Tracker

Personal PWA for tracking friend-group bets. Spec: see bet-tracker-spec.md (kept outside the repo).

Live at https://jer04.github.io/bet-tracker/ once deployed.

## Develop

```sh
npm install
npm run dev      # http://localhost:5173/bet-tracker/
npm test
npm run lint
npm run build && npm run preview   # the production build, with offline support
```

## Deploy

Deploys are manual. Pushing to `main` never publishes anything.

- GitHub: Actions → **Deploy to GitHub Pages** → Run workflow, or
- Terminal: `gh workflow run deploy.yml`

The workflow runs the tests, lint and build, and publishes only if all of them pass.
Installed copies of the app show a "new version is ready" banner after a deploy.
