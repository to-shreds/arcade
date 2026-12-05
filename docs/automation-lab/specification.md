Implementation Assignment: Automation Lab

1. Objective

Build a substantial new educational activity called Automation Lab within my existing Family Arcade.

Automation Lab should be a visual programming and automation environment inspired by Android Tasker, Scratch, and simple electronic logic systems, but designed specifically for a child who has never programmed before.

The intended initial user is my eight-year-old son, Logan. I will introduce him to the concepts, but the ultimate objective is for him to independently design, execute, troubleshoot, and save his own workflows.

This should be a genuinely capable visual programming environment that happens to include educational challenges. It should not be a collection of educational mini-games masquerading as a programming environment.

The foundational concepts are:

- Triggers and events
- Sequential execution
- Variables and data
- Mathematical operations
- Comparisons
- Boolean logic
- Logic gates
- Conditional branching
- Loops
- Timing
- User input
- State management
- Reusable workflows
- Debugging
- Breaking complex problems into simpler instructions

The activity should have enough depth that it remains useful for several years as Logan becomes more proficient.

This is an implementation assignment, not a request for another proposal or architectural plan.

2. Repository and existing infrastructure

Primary repository:

https://github.com/to-shreds/arcade

Production Arcade:

https://to-shreds.github.io/arcade/

Project status repository:

https://github.com/to-shreds/ProjectStatus

Before making changes, read:

- "to-shreds/ProjectStatus/README.md"
- "to-shreds/ProjectStatus/projects/arcade/STATUS.md"
- "to-shreds/arcade/HANDOFF.md"
- Any applicable "AGENTS.md" files
- Relevant Arcade architecture and contribution documentation
- "package.json"
- Existing activity registration, launcher, storage, service worker, offline manifest, and packaging infrastructure

Inspect existing activities, particularly Robot Workshop and Regex Lab, to understand the visual conventions and existing programming-related functionality. Automation Lab must be a separate activity and must not replace or damage either of them.

The Arcade is now a modular web application. Do not force the implementation into one enormous HTML file merely because earlier Arcade versions used that architecture.

Follow the current repository’s conventions.

Start from the latest appropriate main-branch state. Do not revert, overwrite, or interfere with unrelated work.

3. Non-negotiable product principles

1. A child must be able to use the activity without adult assistance after learning the basic concepts.
2. The workflow engine must be real, general-purpose, and extensible.
3. Challenges must evaluate behavior, rather than simply checking whether the player reproduced an expected sequence of blocks.
4. The interface must work well on touchscreens.
5. Dragging must never be the only way to accomplish something.
6. Everything must work offline.
7. No AI integration, API keys, external services, accounts, or paid resources are necessary.
8. Do not request Android permissions or interact with actual device settings.
9. Do not introduce unnecessary dependencies.
10. Preserve all existing Arcade functionality.
11. Keep the interface consistent with the Arcade’s established visual theme.
12. Do not add cutesy commentary, excessive encouragement, intrusive animations, unnecessary rewards, or infantilizing language.

Use ordinary, understandable terminology without avoiding genuine programming vocabulary.

Teach the meaning of terms such as “variable,” “condition,” and “trigger” rather than inventing substitutes that will become useless when the child eventually learns real programming tools.

4. Main activity structure

Provide five principal sections:

Learn

Interactive demonstrations of individual programming concepts.

Each demonstration should:

- Introduce one principal concept.
- Include a small working example.
- Allow the user to change values or blocks.
- Let the user run and observe the result.
- Use minimal explanatory text.
- Allow immediate experimentation.

Challenges

A structured curriculum of at least 50 meaningful challenges, described below.

Display completion progress, but do not artificially lock later challenges or require the user to complete them sequentially.

Fix It

Debugging challenges containing intentionally broken workflows.

Explain the intended behavior and allow the user to investigate and repair the problem.

Free Build

The unrestricted visual workflow editor.

Users can create custom projects, playground objects, variables, workflows, and event triggers.

Do not restrict available blocks based on educational progression.

Examples

A library of fully working projects.

Every example should be executable, inspectable, editable, and copyable into Free Build without modifying the original example.

Saved projects should be readily accessible from the activity’s main screen.

5. Workflow editor

Core interaction model

Use a vertically arranged, Tasker-style sequence of color-coded instruction blocks.

Do not use a sprawling node-and-wire canvas as the primary workflow editor.

The vertical structure should make execution order and nesting immediately apparent.

For example:

WHEN Start is pressed
    SET Count to 0
    REPEAT 10 times
        ADD 1 to Count
        DISPLAY Count
        WAIT 1 second
    END REPEAT
    SPEAK “Finished!”

Loops and conditional branches should contain visually nested blocks, with clear boundaries and indentation.

The user must be able to:

- Add a block at any valid insertion point.
- Tap a block to edit its parameters.
- Delete blocks.
- Duplicate blocks.
- Move blocks up or down.
- Move blocks into and out of nested structures.
- Optionally drag blocks to rearrange them.
- Copy and paste individual blocks or nested groups.
- Collapse and expand nested structures.
- Undo and redo meaningful editing operations.
- Rename workflows.
- Duplicate workflows.
- Create additional workflows within the same project.

Every editable block parameter should have an understandable input control.

Avoid requiring users to type programming syntax.

For example, a conditional expression should be assembled using controls for the variable, comparison operator, and comparison value.

The resulting block might read:

IF Score is greater than 10

Provide a visual expression builder for more sophisticated comparisons, calculations, and Boolean expressions.

Block selection

Organize blocks into recognizable categories with consistent colors and icons.

Provide:

- A categorized block library
- Search
- Recently used blocks
- Short descriptions
- Sensible initial parameter values
- Optional examples of block usage

Adding common blocks should require as few interactions as reasonably possible.

If a block references a variable or object that does not yet exist, offer to create it in context rather than forcing the user to navigate elsewhere.

Editing safeguards

- Preserve edits automatically.
- Make destructive actions reversible whenever feasible.
- Warn before permanently deleting a project.
- Explain broken references and invalid configurations.
- Do not silently remove dependencies when an object or variable is deleted.
- Keep stable internal identifiers so renaming a variable or object does not break its references.
- Prevent malformed nesting structures.
- Do not let an invalid workflow crash the activity.

6. Comprehensive block catalog

Implement the following capabilities through a centralized, extensible block registry.

The precise number of individual block types may vary if combining related operations makes the editor more understandable. The capabilities themselves should remain available.

Triggers and events

- When Start is pressed
- When a named button is pressed
- When a switch changes
- When a slider changes
- When the playground is tapped
- When a particular object is touched
- When a timer finishes
- Every specified interval
- When a variable changes
- When a custom event is received

Support multiple event-triggered workflows within one project.

For example, a stopwatch project should support separate Start, Stop, and Reset button workflows.

Variables

- Create a variable
- Set a variable
- Change a variable by a specified amount
- Increase or decrease a variable
- Copy another variable’s value
- Reset a variable

Support numbers, text, Boolean values, and lists.

Provide project-level shared variables and a straightforward way to inspect their current values.

Local workflow variables may be implemented as an advanced feature if the interface can explain the distinction clearly.

Mathematics

- Addition
- Subtraction
- Multiplication
- Division
- Remainder
- Random number within a range
- Rounding
- Absolute value
- Minimum and maximum

Allow mathematical expressions to use either literal values or variables.

Support calculations within other block parameters without requiring the creation of unnecessary intermediate variables.

Handle division by zero and invalid numeric operations explicitly.

Comparisons

- Equal to
- Not equal to
- Greater than
- Less than
- Greater than or equal to
- Less than or equal to
- Between
- Contains
- Is true
- Is false
- Is empty

Boolean logic

- AND
- OR
- NOT
- XOR
- NAND
- NOR

Support nesting and combining Boolean expressions.

For example:

IF (Switch A is on AND Switch B is on)
    OR Override is true

Make grouping unambiguous visually. Do not require the user to understand textual operator precedence.

Conditions

- If
- Otherwise if
- Otherwise

Support multiple branches and arbitrarily useful nesting depths, subject to reasonable technical safety limits.

Loops

- Repeat a specified number of times
- Repeat while a condition is true
- Repeat until a condition is true
- Repeat forever
- Exit loop
- Continue to the next iteration

Support nested loops.

Loops should visibly indicate their current iteration during debugging.

Explain the difference between repeat while and repeat until.

Timing

- Wait
- Start timer
- Stop timer
- Pause timer
- Reset timer
- Read elapsed time

Timers should have understandable names and inspectable values.

Timing must be testable without waiting for real-world delays.

Visual actions

- Display text
- Display a number or variable
- Append text to a display
- Clear a display
- Turn a light on or off
- Change an object’s color
- Show or hide an object
- Move an object
- Set an object’s position
- Change an object’s size
- Rotate an object
- Change an object’s displayed text

Audio

- Speak text
- Play a beep
- Play a sound effect
- Stop a sound

Use local, generated, or appropriately bundled audio.

Speech should use available device capabilities without requiring external requests. If speech is unavailable offline, indicate that clearly and provide useful non-speech feedback.

The rest of the workflow must remain usable.

Input

- Ask for a number
- Ask for text
- Ask a yes/no question
- Offer a selection
- Read a switch’s state
- Read a slider’s value
- Read a playground object’s relevant properties

Input requests should pause the requesting workflow until a response is provided, while maintaining understandable behavior for other workflows.

Text

- Combine text
- Convert a number to text
- Convert valid numeric text to a number
- Determine text length
- Compare text
- Select part of a text value

Lists

- Create a list
- Add an item
- Remove an item
- Clear a list
- Read an item
- Replace an item
- Count items
- Select a random item
- Check whether a list contains an item
- Repeat for each item

Use consistent, clearly explained list indexing. Prefer one-based positions in the child-facing interface.

Workflow control

- Stop the current workflow
- Stop all workflows
- Restart the current workflow
- Run another named workflow
- Send a custom event
- Enable or disable a trigger
- Return from a reusable workflow

Distinguish calling a reusable workflow from broadcasting an event.

Do not allow uncontrolled recursion or event storms to freeze the application.

7. Customizable playground

The playground is the visual and interactive environment that workflows control.

It is effectively a simple app-building environment.

Allow users to add, configure, rename, reposition, duplicate, and remove the following object types:

- Buttons
- Switches
- Lights
- Text displays
- Number displays
- Counters
- Timers
- Sliders
- Progress bars
- Movable characters
- Basic geometric shapes
- Images from bundled assets, where appropriate

Each object should expose relevant properties through the block system.

For example:

- A button has a label and generates a press event.
- A switch has an on/off state and generates change events.
- A light has a color and on/off state.
- A character has a position, size, rotation, and visibility.
- A slider has a configurable range and current value.

Provide a straightforward positioning system.

A simple grid with snapping and accessible position controls is preferable to requiring precision dragging.

Users should be able to build projects such as:

- A traffic light
- A combination lock
- A calculator
- A stopwatch
- A reaction-time game
- A character controlled by directional buttons
- A random prize selector
- A simple quiz
- A scoreboard
- An alarm simulator

Different playground objects should be independently controllable.

Separate the initial configured state of each object from its current runtime state.

Running a project must not unintentionally overwrite its starting configuration.

8. Interactive logic gate laboratory

Include a dedicated logic gate playground within Learn.

Support AND, OR, NOT, XOR, NAND, and NOR.

The user should be able to:

- Select a gate.
- Toggle its inputs.
- Observe the output immediately.
- See a recognizable gate diagram.
- See a plain-English explanation of the gate.
- View its truth table.
- Experiment with every input combination.

Use both textual and visual indications of on/off or true/false states. Do not rely exclusively on color.

As an advanced feature, allow simple gates to be combined into small circuits using outputs as inputs to other gates.

If a combined-circuit editor is included, keep it separate from the primary vertical workflow editor.

The same underlying Boolean evaluation rules must govern the gate laboratory and workflow conditions.

9. Workflow execution engine

This is the most important technical component.

Implement a general-purpose structured interpreter that is independent of the visual editor.

Do not implement challenges through custom JavaScript that bypasses the workflow interpreter.

Architecture

Separate the following responsibilities:

- Project data model and schema
- Block registry
- Expression evaluator
- Interpreter
- Event scheduler
- Virtual clock
- Playground state model
- Execution tracing
- Challenge evaluator
- Persistence
- Visual editor
- Educational content

Prefer an ordinary, versioned, serializable project format.

Each block, workflow, variable, and playground object should have a stable internal identifier.

The block registry should centralize relevant metadata, validation, parameter definitions, and execution behavior so adding new block types does not require duplicating logic throughout the application.

Do not use JavaScript "eval", dynamically generated executable code, or equivalent mechanisms to run user-created expressions.

Execution semantics

Document the exact behavior of the interpreter.

Use predictable, deterministic execution wherever possible.

The Run control should initialize or arm the project and execute its Start-triggered workflows.

The Stop control must stop execution, including pending waits, timers, input prompts, and scheduled events.

Reset must restore the configured starting state.

Editing project definitions should not unexpectedly alter instructions that are currently executing. Either require stopping execution before structural edits or implement an explicit, predictable isolation mechanism.

Define and test:

- Execution order
- Event ordering
- Nested conditions
- Nested loops
- Shared variables
- Multiple active workflows
- Timer behavior
- Variable-change events
- Simultaneous events
- Reusable workflow calls
- Event cancellation
- Runtime errors

For the initial implementation, a cooperative, single-threaded scheduler with deterministic event ordering is preferable to unpredictable concurrency.

Allow waits and input requests to yield execution so other workflows can continue.

Individual primitive actions should have clearly defined atomic behavior.

Variable-change triggers should fire when the value actually changes, not simply because a Set operation ran.

Document how repeated events are queued, how reentrant execution is handled, and what happens when a workflow emits an event that triggers itself.

Runtime safety

Support intentional repeating workflows without allowing accidental infinite loops to freeze the page.

Use appropriate:

- Cooperative yielding
- Execution budgets
- Event queue limits
- Call-depth limits
- Cancellation tokens
- Bounded execution history
- Resource cleanup
- Clear runtime error reporting

Do not arbitrarily prohibit long-running legitimate workflows.

A traffic light that runs forever with appropriate waits is a valid project.

An immediate infinite loop that repeatedly changes variables without yielding must be detected or safely interrupted.

The Stop button must remain responsive.

Leaving the activity must cancel execution, timers, audio, and other runtime resources.

Deterministic testing

Allow the interpreter to receive:

- A virtual clock
- A seeded random-number source
- Scripted input responses
- Simulated playground events

The same workflow should be testable interactively and programmatically.

Automated tests must exercise the actual production interpreter.

10. Debugger

Build debugging into the primary experience rather than treating it as an advanced developer tool.

Include:

- Run
- Pause
- Resume
- Step
- Stop
- Reset
- Adjustable execution speed

Highlight the instruction currently being executed.

For nested workflows, show the current execution location and relevant loop iteration or branch.

Provide a live variable inspector that shows:

- Variable name
- Current value
- Value type where useful
- Recently changed values

Provide an execution history showing understandable events such as:

Set Count to 0
Repeat: iteration 1 of 10
Added 1 to Count
Count is now 1
Displayed 1
Waited 1 second

Show whether a conditional expression evaluated to true or false.

Explain runtime failures in ordinary language.

For example:

“Count does not have a value yet.”

“Timer 1 no longer exists.”

“This loop keeps running without waiting.”

When appropriate, identify the relevant block and allow the user to jump directly to it.

Provide a way to clear the execution history.

If a workflow has multiple active events, identify which workflow produced each relevant trace entry.

Do not overwhelm the default editor with debugging information. The debugger should be easily accessible and collapsible.

11. Educational curriculum

Implement at least 50 substantive, independently playable challenges.

Each category below should contain at least five challenges. These are the intended initial curriculum.

Category 1: Sequential actions

1. Display a specified message.
2. Display two different messages in order.
3. Play three sounds in a specified order.
4. Change a light’s color through three specified colors.
5. Move a character through a specified sequence of positions.

Category 2: Timing

6. Display a message after three seconds.
7. Make a light blink five times.
8. Create a ten-second countdown.
9. Build a repeating traffic light.
10. Display a message when a timer finishes.

Category 3: Variables

11. Create a counter starting at zero.
12. Count from 1 through 10.
13. Count backward from 10 through 1.
14. Increase a score each time a button is pressed.
15. Create separate score and lives counters.

Category 4: Conditions

16. Determine whether a number is greater than five.
17. Turn on a light after five button presses.
18. Display different messages for positive, zero, and negative numbers.
19. Identify whether a number is odd or even.
20. Build a counter that cannot go below zero.

Category 5: Logic gates

21. Turn on a light only when both switches are on.
22. Turn on a light when either switch is on.
23. Turn on a light when exactly one switch is on.
24. Reverse the behavior of a switch.
25. Build an alarm with two sensors and an enable switch.

Category 6: Loops

26. Count from 2 through 20 by twos.
27. Calculate the sum of the numbers from 1 through 10.
28. Repeat an action until a target value is reached.
29. Generate a simple multiplication table.
30. Use nested loops to produce a specified pattern.

Category 7: Events

31. Make three buttons perform different actions.
32. Create a Start and Stop control.
33. Build a stopwatch with Start, Stop, and Reset.
34. Move a character using four directional buttons.
35. Create two workflows that communicate using a custom event.

Category 8: Randomness

36. Flip a simulated coin.
37. Roll a six-sided die.
38. Roll two dice and calculate their total.
39. Randomly choose an item from a list.
40. Build a random number guessing game.

Category 9: Combined logic

41. Create a combination lock.
42. Create a three-attempt lockout system.
43. Build a calculator with multiple operations.
44. Determine the largest of three entered numbers.
45. Build a small quiz with scoring.

Category 10: Independent mini-apps

46. Build a reaction-time game.
47. Build a working scoreboard with increment, decrement, and reset controls.
48. Build a Simon Says-style memory game.
49. Build a shopping-list manager.
50. Build a reusable arithmetic quiz that generates randomized questions and tracks correct answers.

The curriculum may be refined where doing so would improve educational sequencing, but do not reduce the quantity or substantive diversity.

Challenge presentation

Each challenge should clearly identify:

- The objective
- Available starting objects or variables
- The expected behavior
- Any meaningful constraints

Provide a preconfigured playground where appropriate.

Do not require the user to build an entire environment just to practice a particular concept.

Offer optional conceptual help, but do not immediately reveal the solution.

Avoid unnecessary hints, motivational text, and artificial restrictions.

Allow users to restart challenges without losing completion history.

Challenge evaluation

Evaluate the behavior of the submitted workflow rather than its exact implementation.

For example, a workflow that counts from 1 through 10 using ten individual Display blocks is valid if the objective is simply to display those numbers in sequence.

If the objective expressly requires reacting to changing input, using a loop, or calculating an unknown result, test that stated requirement.

Do not accept a hardcoded output as a valid solution to a general calculation problem.

Use combinations of:

- Output history
- Final variable values
- Object state
- Event responses
- Execution order
- Virtual timing
- Multiple input scenarios
- Randomized test cases with controlled seeds

Test relevant boundary conditions.

Logic gate challenges should evaluate every relevant input combination.

Interactive projects should be tested using multiple meaningful sequences of button presses, input values, and timer events.

Timing challenges should use a virtual clock and verify relative timing without making automated tests wait unnecessarily.

Challenge testing must run against an isolated project state and must not damage the user’s live playground or saved work.

Provide concise, actionable feedback when a challenge fails.

For example:

“Your workflow displayed 10, but it did not display the numbers 1 through 9.”

Avoid merely reporting “Incorrect.”

Keep the test scenario and expected result relevant to the stated objective.

Challenge content verification

Maintain working reference solutions for every challenge.

Automatically verify that every reference solution passes its corresponding evaluator.

Also maintain meaningful incorrect and alternative solutions.

Prove that the evaluator:

- Rejects incorrect behavior.
- Rejects hardcoded answers where inappropriate.
- Accepts different valid implementations.
- Does not depend on internal block identifiers or one specific solution structure.

12. Fix It mode

Implement at least 15 meaningful debugging challenges.

Examples:

- Counter starts at the wrong value.
- Counter increases by two instead of one.
- Loop runs one too many times.
- Loop runs one too few times.
- Wrong comparison operator.
- AND used instead of OR.
- Missing NOT condition.
- Missing Otherwise branch.
- Incorrect order of operations.
- Wrong variable referenced.
- Counter resets on every button press.
- Timer never starts.
- Timer continues after Stop is pressed.
- Infinite loop without a wait.
- Two event workflows unintentionally trigger each other.

Use the same execution engine and challenge validation infrastructure.

Allow the user to inspect and modify the broken workflow.

Do not identify the faulty block immediately.

Provide optional progressively more specific assistance.

13. Example projects

Include at least 12 polished, working example projects:

1. Count to 10
2. Traffic light
3. Stopwatch
4. Countdown timer
5. Digital combination lock
6. Calculator
7. Dice roller
8. Random choice generator
9. Reaction-time game
10. Character movement controller
11. Quiz game
12. Simon Says-style game

Every example should demonstrate authentic use of the workflow system.

Do not implement example functionality through special-purpose code inaccessible to ordinary users.

Allow users to create editable copies.

All examples must have automated execution tests.

14. User interface and accessibility

The target device is primarily an Android tablet or phone, but the activity must also work on desktops.

Use responsive layouts.

On larger screens, consider displaying the workflow editor and playground side by side.

On smaller screens, provide simple tabs or a clear switching mechanism between:

- Workflow
- Playground
- Variables
- Debugger

Avoid compressing everything into unusably small panels.

Requirements:

- Large touch targets
- Readable text
- Clear icons with meaningful labels
- No horizontal page overflow
- No inaccessible controls in short landscape orientations
- No hover-only functionality
- Keyboard-accessible controls
- Visible keyboard focus
- Accessible form labels
- Accessible modal dialogs
- Sensible focus restoration
- Appropriate reduced-motion behavior
- Contrast sufficient for readability
- No reliance exclusively on color

Support portrait and landscape orientations.

Do not lose edits or runtime state merely because the screen rotates or resizes.

Use the Arcade’s established Home navigation, including a recognizable house icon.

Make the Stop control easily accessible whenever a workflow is running.

When the user first opens Automation Lab, they should be able to start experimenting within seconds.

Avoid introducing the entire block library simultaneously during beginner demonstrations.

However, keep the complete library accessible in Free Build.

Usability standard

A child should be able to accomplish the following without reading documentation:

- Create a project.
- Add a Display block.
- Edit its text.
- Run it.
- See the result.
- Add another block.
- Rearrange the blocks.
- Save the project.
- Reopen it later.

Test this complete journey.

15. Project saving and portability

Use an appropriately versioned local persistence model.

Maintain independent storage namespaces so Automation Lab cannot interfere with other Arcade activities.

Support:

- Automatic saving
- Multiple named projects
- Manual save where useful
- Rename
- Duplicate
- Delete
- Recent projects
- Challenge progress
- Editor preferences
- Export
- Import

Export projects using a documented, versioned JSON-based file format.

Imported projects must be treated as untrusted data.

Validate:

- Schema versions
- Block types
- Parameters
- References
- Expression structures
- Nesting depths
- Data sizes
- Object counts

Reject malformed or unsupported content safely and explain the problem.

Do not render imported text as executable HTML.

Protect against prototype pollution and other malformed-object attacks.

Do not allow imported projects to execute arbitrary JavaScript, make network requests, or access device APIs.

Handle storage failures, denied storage, quota exhaustion, and corrupt saves gracefully.

Never display a successful-save message when persistence actually failed.

Retain the current project in memory when possible and offer export as a recovery mechanism.

If multiple editor instances could overwrite each other’s data, provide an appropriate conflict safeguard.

Project definitions and runtime state must be distinguishable. Running a project must not permanently change its configured initial values unless the user explicitly adopts those values.

16. Arcade integration

Integrate Automation Lab as a normal Arcade activity.

Follow the current repository’s established patterns for:

- Catalog registration
- Activity metadata
- Launcher navigation
- Shared visual styles
- Home navigation
- Save integration where applicable
- Offline asset inclusion
- Service worker behavior
- Versioned runtime manifest
- Android wrapper compatibility
- Windows wrapper compatibility
- Downloadable Arcade web package

Keep the activity locally executable without a network connection.

Use locally bundled assets.

Do not introduce third-party CDN dependencies.

Do not rebuild the Android APK unless a genuine native-wrapper limitation requires it. The normal hosted Arcade update mechanism should be sufficient.

Do not alter private R2 storage, emulator functionality, multiplayer behavior, shared AI settings, existing credentials, or unrelated games.

Ensure the existing Settings option for downloading the Arcade files remains functional and includes the new activity in the appropriate runtime package.

Inspect the existing packaging workflow, including "tools/package-web-release.py", and follow the current release process.

17. Testing requirements

Testing is part of implementation, not an optional final step.

Use the repository’s existing Node test and Playwright infrastructure.

Add permanent, reproducible Automation Lab test commands, following established naming conventions.

Suggested commands:

npm run test:automation-lab
npm run test:automation-lab:browser

Adapt the precise naming to the repository’s conventions.

Interpreter tests

Cover every implemented block type.

Include:

- Numeric and text operations
- Boolean truth tables
- Type validation
- Undefined variables
- Division by zero
- Random-number bounds
- Nested conditions
- Nested loops
- Empty loops
- Zero-iteration loops
- Loop exits
- Workflow calls
- Recursion limits
- Timer cancellation
- Simultaneous events
- Variable-change events
- Event storms
- Invalid references
- Input cancellation
- Stop and Reset behavior
- Runtime errors
- Deterministic execution

Scheduler stress tests

Test:

- Large event bursts
- Rapid repeated button presses
- Multiple active timers
- Workflows waiting simultaneously
- Two workflows changing the same variable
- Stopping during a wait
- Resetting during a wait
- Repeated Run/Stop cycles
- Backgrounding and resuming the browser
- Leaving the activity during execution
- Continuous legitimate loops
- Accidental infinite loops
- Recursive workflow calls
- Repeatedly triggered custom events
- Pausing and stepping through nested structures

Check for leaked timers, stale callbacks, unbounded histories, runaway queues, and unnecessary CPU usage.

Challenge tests

Automatically test every challenge’s reference solution.

Include deliberately incorrect solutions and substantively different valid solutions.

Use reproducible randomized and boundary-value tests where appropriate.

Test that running challenge verification does not mutate the user’s project.

Persistence tests

Cover:

- First-time launch
- Saving and reopening projects
- Multiple independent projects
- Undo and redo
- Import/export round trips
- Malformed imports
- Corrupt local data
- Unsupported schema versions
- Storage quota exhaustion
- Denied storage
- Rotation during editing
- Reload during editing
- Deletion and recovery behavior
- Multiple editor instances, where supported

Browser tests

Use real browser interactions rather than relying entirely on mocked DOM behavior.

Test representative viewport dimensions, including:

- 320 × 568
- 390 × 844
- 568 × 320
- 832 × 384
- 768 × 1024
- 1024 × 768
- 1280 × 800

Test touch, pointer, and keyboard interactions.

Complete actual workflows through the interface, including:

- Count to 10
- A blinking light
- A conditional workflow
- A nested loop
- A multi-trigger stopwatch
- A custom playground
- A debugging challenge
- Saving and reopening a project
- Exporting and importing a project

Verify that controls are visible, usable, and appropriately sized.

Check for clipped content, horizontal overflow, inaccessible dialogs, overlapping controls, and unexpected scrolling.

Verify that speech or sound unavailability does not break execution.

Arcade regression tests

Run the relevant existing catalog, launcher, shell, activity-save, offline, packaging, and broader Arcade regression tests.

Demonstrate that Automation Lab:

- Appears in the Arcade catalog.
- Opens through the launcher.
- Returns Home correctly.
- Works after an offline snapshot refresh.
- Opens without Internet access.
- Is included in the downloadable Arcade package.

Compare against the baseline if unrelated tests fail.

Do not weaken existing assertions merely to achieve a passing result.

Do not describe mocked browser fixtures as physical Android testing.

18. Implementation milestones

Complete the assignment in the following order.

Milestone A: Architecture and foundational model

Inspect existing infrastructure.

Establish the project schema, block registry, expression system, and documented execution semantics.

Implement foundational unit tests.

Milestone B: Interpreter and scheduler

Build the production execution engine, event scheduler, timing system, cancellation, and execution tracing.

Stress-test the engine independently of the interface.

Milestone C: Workflow editor and playground

Build the visual editor, block interactions, expression controls, playground objects, and runtime controls.

Verify a complete end-to-end workflow.

Milestone D: Debugger and persistence

Implement the debugger, live state inspection, undo/redo, project management, saving, and import/export.

Test interruption, reload, invalid data, and recovery.

Milestone E: Educational content

Implement Learn, all 50 challenges, 15 debugging challenges, and 12 example projects.

Test all reference solutions and challenge evaluators.

Milestone F: Integration and comprehensive QA

Register the activity, integrate offline distribution and packaging, and complete responsive-browser testing.

Perform regression testing.

Milestone G: Adversarial review

Review the completed implementation critically.

Actively search for:

- Interpreter correctness problems
- Race conditions
- Event-ordering ambiguities
- Deadlocks
- Infinite loops
- Broken reference handling
- Data loss
- Import vulnerabilities
- Incorrect challenge validation
- Misleading error messages
- Unresponsive controls
- Mobile layout problems
- Unnecessary complexity
- Existing Arcade regressions

Fix substantive findings and repeat the affected tests.

Do not merely list identified defects without attempting to resolve them.

Milestone H: Final verification and handoff

Verify the exact final candidate, not an earlier intermediate version.

Prepare documentation, test results, a release candidate, and the pull request.

Continue through the milestones without requesting approval for routine implementation decisions.

If using parallel agents, establish the shared engine and schema contracts before allowing independent work on the editor, content, or test infrastructure.

Integrate and test their combined output. Do not assume separately functioning components will necessarily work together.

19. Repository persistence and documentation

Create a dedicated Automation Lab directory using a sensible path consistent with the existing Arcade.

A proposed path is:

automation-lab/

Use modular source files organized according to their responsibilities.

Maintain:

- An activity README
- Technical architecture documentation
- Project schema documentation
- Block catalog documentation
- Interpreter and scheduler semantics
- Challenge development documentation
- Testing instructions
- Known limitations
- An implementation verification report

Preserve this specification in the Arcade repository under an appropriate documentation path so future agents can reference the actual requirements.

Update the Arcade’s existing "HANDOFF.md" without deleting unrelated historical information.

If appropriate, maintain a more detailed activity-specific handoff within the Automation Lab directory.

Update "to-shreds/ProjectStatus/projects/arcade/STATUS.md" as the final persistence step, following that repository’s requirements.

Reconcile the status record with the actual current repository state before editing it. Preserve unrelated project updates.

If cross-repository access is unavailable, prepare the precise required status update and identify that limitation explicitly.

20. Definition of done

Automation Lab is not ready merely because its interface renders.

The intended initial release requires:

- A functioning general-purpose interpreter
- A responsive visual workflow editor
- Multiple workflows and event triggers
- Variables, expressions, conditions, logic gates, loops, and timers
- Customizable playground objects
- A usable debugger
- Reliable project management and persistence
- Import/export
- Interactive Learn content
- At least 50 substantive challenges
- At least 15 debugging challenges
- At least 12 working examples
- Deterministic challenge evaluation
- Automated reference-solution verification
- Meaningful engine stress testing
- Real browser interaction tests
- Responsive mobile and desktop layouts
- Offline Arcade integration
- Updated documentation
- Regression verification

Do not declare unfinished features complete.

Do not include nonfunctional placeholder buttons.

If a capability must be deferred, identify exactly what remains, why it remains, and whether its absence prevents the initial release from satisfying this specification.

Do not substitute an attractive interface for a robust engine.

21. Delivery

Work in an appropriate dedicated branch.

Create logical commits and preserve unrelated changes.

Prepare a pull request containing the tested implementation.

Do not merge an unverified implementation into production.

The pull request must include:

- A plain-English description of what was built
- Significant architecture decisions
- The complete implemented block capability list
- Actual challenge and example counts
- Tests executed
- Test results
- Known limitations
- Any outstanding physical-device checks
- Specific instructions for trying the activity

Include screenshots or other browser-test evidence when practical.

Make the implementation available through the normal Arcade release mechanism after review and authorization.

If producing a downloadable release package, verify its contents and checksum and preserve it according to the existing ProjectStatus artifact conventions. Upload the final package to my ChatGPT File Library if that capability is available.

Do not claim deployment, file upload, or production verification unless actually completed.

22. Final report

At the conclusion of the assignment, tell me in ordinary language:

1. What I can actually do in Automation Lab.
2. What has been implemented.
3. What has been tested.
4. What problems were discovered and corrected.
5. What remains incomplete or unverified.
6. Where the implementation and pull request are located.
7. Whether it is ready for independent QA.
8. Exactly what I should do next.

Also provide a separate, self-contained handoff suitable for a fresh GPT-6.2 Extra High conversation conducting independent technical and usability QA.

That QA handoff should identify the exact candidate commit, architecture, controlling specifications, implemented functionality, known limitations, test commands, and specific areas that deserve independent scrutiny.

The independent reviewer should be instructed to challenge the implementation rather than merely confirm your conclusions.

The overarching objective is to give Logan a useful, enjoyable, genuine programming environment that he can eventually operate independently.

Prioritize correctness, intuitiveness, extensibility, and long-term educational value.
