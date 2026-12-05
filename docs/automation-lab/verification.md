# Automation Lab implementation verification

This report covers the pre-release activity. The SHA-specific QA handoff and verified ZIP are recorded under the Arcade project in ProjectStatus. Production deployment requires separate review and authorization.

## What was exercised

| Area | Evidence |
| --- | --- |
| Engine, registry, editor model and curriculum | 299 individual Node tests, including execution coverage for all 40 instruction types, 35 expression operators and every trigger. The tests run the shipped interpreter. |
| Challenges | All 50 references pass. Each challenge also accepts a different working solution and rejects a broken solution. Tests regenerate internal identifiers, vary input and time, enumerate gate inputs, and use controlled random sources. |
| Fix It and Examples | All 15 original faults fail their behavior check and each repaired project passes. All 12 example projects run and pass their scenario checks. |
| Scheduler | Repeated Run/Stop, multiple timers, shared state, simultaneous events, call depth, queued triggers, waiting for input, cancellation, an immediate runaway and more than 13,000 paced self-events. |
| Real Chromium interactions | 16 editor, playground, lifecycle, responsive and offline cases, 15 persistence and transfer scenarios, and seven project library and lesson journeys. Tests create and reopen work, build nested instructions, repair a counter, operate a multi-trigger stopwatch, and export and reimport actual project files. |
| Screen sizes | 320 × 568, 390 × 844, 568 × 320, 832 × 384, 768 × 1024, 1024 × 768 and 1280 × 800. Checks include touch, pointer, keyboard, focus, control dimensions and horizontal overflow. |
| Local storage | Real IndexedDB transactions, concurrent tabs, rollback, quota exhaustion, recovery export, deletion and restoration. Denied access and unavailable speech also have explicit test cases. |
| Offline distribution | A prior Arcade snapshot opens offline. A candidate update with a damaged file is rejected and the old snapshot opens again. A successful retry installs the candidate worker and snapshot, preserves the active and previous records, and opens a cold tab with the origin server shut down. The Lab runs, saves, returns Home and resumes. |
| Portable package | A repeated build produces identical ZIP bytes. The test verifies CRC and per-file runtime hashes, extracts the ZIP, then launches a workflow and returns Home through the extracted Arcade shell. |
| Windows packaging | The Windows x64 build cross-publishes and policy tests check its embedded child snapshot, permitted runtime files and text-only project transfer. The smoke project compiled on Linux and the Windows CI runner executed native WebView2 successfully. |
| Existing activities | Catalog, navigation, Android wrapper, activity-save, and Robot Workshop and Train Trouble integration have separate regression exercises. The handoff records exact runs and identifies any baseline failures. |

The activity uses browser interaction tests with deterministic virtual time for grading. Browser touch emulation establishes layout and event behavior. A child’s first independent session, a physical Android device, installed offline voices, and physical Windows input and WebView2 still require direct observation.

## Corrections during review

- Repeated real upgrades exposed a cache cleanup rule that could remove the active and previous snapshot records or an in-progress download. The revised cleanup preserves these records across worker replacement. The browser test verifies both snapshot versions after the new worker takes control.
- Equal-time timer and wake ordering now follows insertion order. A finished timer starts a fresh countdown after Pause and Start.
- A self-triggering workflow may continue across real waits. Immediate work and queue growth still have bounds. Overflow cancels outstanding input and wakes.
- A nested ordinary Repeat retains access to the enclosing For each item. Between checks both bounds for compatible types.
- Variable and event references remain stable after renaming. Imported data, expressions and serialized UTF-8 sizes are checked before execution.
- Behavior checks now use the visible message, lit color, countdown, or position at the requested time. A hidden intermediate value no longer supplies a missing step. A correctly staged value counts when it actually appears.
- Switch repairs exercise changes after startup. Timer, score and event repairs exercise different runs, inputs and elapsed times. Equivalent visible label updates and repeated presentations are covered.
- Restarting an exercise is undoable and preserves progress. Reopening a library example starts from its original definition. Its edited copies remain in Saved projects.
- A conflicting tab can recover its own draft as a separate project. A project still in memory after a failed save can be exported when leaving the Lab.
- Changed variables and the current instruction have textual or shape indicators. Editing controls and dialogs stay reachable in short landscape.

## Browser evidence

[Lab home](evidence/home.png) · [Nested workflow](evidence/nested-conditional-workflow.png) · [Gate circuit](evidence/gate-circuit.png) · [320-pixel phone playground](evidence/viewport-320x568.png)

See the [testing instructions](development.md), [original assignment](specification.md) and [interpreter semantics](engine.md).
