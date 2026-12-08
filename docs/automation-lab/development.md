# Extending and testing Automation Lab

## Runtime and editor

The activity uses native browser modules and the Arcade save and navigation contract. The registry in `core/registry.mjs` gives each instruction a category, label, explanation, parameter schema, structural shape and execution function. Add instructions there and cover the new behavior with a production-runtime test. When a field depends on another field or the enclosing structure, put its rule in the same entry’s optional validateArgs function. The schema supplies type lookup, object and variable lookup, and the enclosing loop depth. Register new expressions in `core/expressions.mjs`. Both the expression builder and the logic gate lab read the operator definitions. The project validator and editor use the same parameter metadata.

The interpreter maintains a stack of calls, sequences and loops. The scheduler owns ready work, scheduled events, an injectable virtual clock and bounded trace records. The playground model owns property defaults and allowed ranges. The browser driver connects virtual time to a monotonic clock, uses one scheduled wake and sleeps when only user input can advance the project. The UI translates input into runtime events and sound records into local audio. Stop and activity teardown release those resources.

Definitions and running simulations have separate lifetimes. A structural edit or undo updates the definition after validation. A run takes a private snapshot. The debugger uses the same records available to automated observers. Keep rendering, device handling, storage and educational expectations outside the instruction evaluator.

## Authoring a challenge

Declare a new challenge with a title, objective, conceptual hint, a fresh reference-project factory and checks. Factories in `content/kit.mjs` build ordinary project JSON. The default starter retains the reference's playground, variable declarations and trigger headings and clears its instruction lists. Supply a custom starter when a partially working project is the exercise.

A test case creates a fresh probe with `t.run()`. A case may set a deterministic seed, script answers, or vary the initial value of an advertised input. Send button, switch and slider actions through `press`, respond with `answer`, advance virtual milliseconds with `wait`, and inspect an object's public properties or the trace. All actions go through the production runtime. Expect visible results and timings. When the objective explicitly teaches a construct, inspect its executed behavior. Use role bindings so regenerated internal IDs also pass.

For each challenge, verify a reference, a materially different valid solution and a plausible mistake. Vary input values, timing and seeds when appropriate. For a Boolean device, exercise initial states and transitions. Fix It uses the same evaluator on a deliberately broken starter. The twelve example projects run the same checks as their underlying objectives. The web verifier runs a local module worker. The Windows child app evaluates bounded cases with a yield between them.

## Running checks

From the Arcade root, install the repository's locked dependencies. The shared save and shell regressions also use the locked dependencies in `cloudflare/chess-worker`.

```sh
npm ci
npm --prefix cloudflare/chess-worker ci
npx playwright install chromium
npm run test:automation-lab
npm run test:automation-lab:browser
npm run test:automation-lab:package
node tools/test-shell-navigation.mjs
node tools/test-offline-runtime.mjs
npm run test:project-stress
npm run test:browser
```

The browser harness accepts the repository's usual `ARCADE_CHROMIUM` executable override. Kid mode is the default; `tools/test-automation-lab-kid.mjs` covers it, and the full-workbench suites first turn on Grown-up tools through the real hold control (`tools/automation-lab-grown-up.mjs`). Kid mode only decides what is offered (`ui/kid.mjs`): when adding a block, value, trigger or object type, decide whether it belongs in the kid set, and remember that anything a challenge's reference solution uses is revealed automatically. Keep `index.html` module preloads in step with the static imports of `app.mjs`; `tests/preload.test.mjs` checks this. Set `AUTOMATION_LAB_PREVIOUS_ROOT` to a clean checkout of the preceding release to exercise a real old snapshot and failed update before the candidate installs. The PR workflow checks out the released Game Bot snapshot for this test. The verifier waits for the new service worker to take control, checks both retained versions, shuts down the origin server, and opens a fresh offline tab. The browser evidence directory is `test-results/automation-lab/`. To use the independent release archive, extract it, run `python3 -m http.server 8787` in the extracted folder, and open `http://localhost:8787/`. The Arcade shell automatically registers its service worker on the production GitHub Pages origin. For manual snapshot testing on localhost or a separate HTTPS origin, open the Arcade root and run `await navigator.serviceWorker.register('./sw.js')` in its browser console, reload, and choose Offline. Wait for Offline Ready before taking the browser offline. The automated upgrade test performs this registration itself.

Changes to deployable content require regeneration with `node tools/generate-offline-manifest.mjs --version <new-snapshot-id>`. Package with `python3 tools/package-web-release.py --output <zip>`. The Settings download continues to use GitHub's main-branch source ZIP. The runtime ZIP is independently reproducible from the committed manifest.

The service worker recognizes older complete snapshots and keeps active and previous version records in its metadata cache. New staging cache names include the installation scope. On browsers with Web Locks, an active writer holds a per-cache lock and an interrupted writer releases it. Older browsers can leave an unmarked stage behind after abrupt process termination. Ordinary failed refreshes discard their own stage. The retained active and previous snapshots remain available for recovery.

For Windows, run the standard child snapshot preparation, policy and WebView2 smoke suites. For Android, exercise the hosted update in the existing wrapper. Physical sound, keyboard, rotation, system picker and reopening behavior need device testing. A first-time child usability session is a separate acceptance check.

