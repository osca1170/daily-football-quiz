# Kickognito

A daily football quiz. Each player gets seven timed questions and 25 seconds per answer. Rarer answers send the ball higher up the leagues. A perfect answer earns the Ballon d’Or.

## Play locally

Install Node.js 24 or newer with npm. From this directory run

```sh
npm start
```

Open http://127.0.0.1:3000. There are no third-party packages to install. Run `npm test` to check the quiz, answer matching, daily lock, timeouts and reset.

The local server uses one demo player and saves progress to `local.sqlite`. The quiz resets at midnight UTC. To simulate another player on macOS or Linux, stop the server and run `LOCAL_PLAYER=second npm start`.

## Questions

The public demo rotates between two sets of seven example questions. The live answer bank stays private. To use a separate bank, create `worker/questions.json` following the structure of `worker/sample.json` and restart. Both that private file and the compiled server bundle are ignored by Git.

Each of seven pools supplies one question per day. A question contains the prompt, accepted answers, category or date label, and answer type. Separate answers with `|` and aliases with `:`. Order answers from most familiar to rarest.

## Architecture

- `worker/game.html` contains the interface, animation and score chart.
- `worker/api.js` handles daily selection, matching, scoring and persistence.
- `build.mjs` creates the server module in `dist/server/index.js`.
- `local.mjs` provides a loopback-only development server with a SQLite adapter.

The live site is deployed separately. Production uses a Worker with a D1 database bound as `DB`. Anonymous players use a random browser ID. A trusted platform may supply `oai-authenticated-user-id` for signed-in visitors. Strip client-supplied copies of that header. Keep the compiled bundle server-side. GitHub Pages alone cannot run the backend.
