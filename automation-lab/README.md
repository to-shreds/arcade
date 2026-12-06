# Automation Lab

Open Automation Lab on Arcade Home. Choose **Free Build**, tap **Add Display**, tap the new block, enter a message, and choose **Save block**. Press **Run** to see it on the playground. The Run, Step, Stop and speed controls remain available as you scroll. The last executed block appears above the views; tap it to find that block. Press **Stop** to edit again. The default gray workbench has compact rows and a left control rail. **Layout** changes between left rail and top toolbar, compact and comfortable spacing, and three text sizes; preferences are saved on this device. **Saved projects** opens the list in this browser. Reopen Automation Lab at the same address in the same browser and tap the project name. Give your project a name so you can find it later.

**Learn** has 15 short experiments. In Logic gates, change the gate, try the inputs, and follow the highlighted truth-table row. Add another gate to make a circuit. **Open as workflow** turns the circuit into an editable project with switches and a light.

**Challenges** offers 50 projects across ten subjects. Pick any one, run your work, then choose **Check project**. The check simulates real input and time in a separate run. **Fix It** gives you 15 programs to investigate. Start by observing what happens, then open Debugger and use Step. **Examples** offers 12 running projects. Edit your own copy or use **Copy to Free Build**.

## Working with projects

A trigger specifies when a workflow begins. Instructions run from the top down. Open an instruction to change a value or build an expression. Variables store values that workflows can share. Type `%Count` directly in a block value to use a variable named Count, or `%{My score}` for a name containing spaces. In text fields, `Score: %Count` combines text with the current value. Names are case-insensitive; `100%` and `100%%` remain literal. Only `%Name` or `%{My score}` starts a variable reference. Use `\%Name` only if you deliberately want those literal characters instead of a variable. Tap **Insert variable** to search project variables and built-ins, inserting at the text cursor. **New variable** in that menu creates and inserts a variable directly; Save block commits both the variable and instruction, while Cancel leaves the project unchanged. Numeric fields accept numbers or numeric variables; the visual expression builder remains available. Read-only built-ins include `%TIME` (24-hour HH.mm), `%TIMES` and `%TIMEMS` (Unix timestamps), `%DATE` (local YYYY-MM-DD), `%DAY` (weekday name), `%DAYM`, `%DAYW` (Sunday=1), `%MONTH`, `%MONTHNAME`, `%YEAR`, `%HOUR`, `%MINUTE`, `%SECOND`, and `%ELAPSED` (virtual seconds since Run). Normal projects read the local device clock at evaluation time; challenge checking uses deterministic simulated time. Shorthand is compiled to existing variable IDs and expressions, so changing a variable name does not break saved blocks. New names cannot duplicate another name (ignoring case) or a built-in; imported legacy projects keep their ID references and can rename conflicting variables. The playground has separate starting settings and live values. The Variables and Debugger panels show what changed during a run.

Changes are saved on this device. Use Save for explicit confirmation. Saved projects on the Lab home screen have options to rename, copy, export or delete them. Deleted projects can be restored until you choose permanent deletion.

Export a project for another device. A browser can download a JSON file or display selectable JSON. The Android wrapper can import a file and export selectable text. The locked Windows app uses manual JSON text transfer. Each import creates a new project. If storage fails, keep the page open and export the work you want to keep.

## Development

Serve the repository root over HTTP and open the Arcade home page. A direct link to this activity opens its entry page. The production interpreter, local assets and learning library run offline after Arcade refreshes its offline snapshot.

See the [project format](../docs/automation-lab/schema.md), [engine semantics](../docs/automation-lab/engine.md), [block catalog](../docs/automation-lab/blocks.md), [content and testing guide](../docs/automation-lab/development.md), and [verification report](../docs/automation-lab/verification.md).


## Working with more than one workflow

Use **Flows** (Tracks) to edit workflows side by side. Each column has its own trigger, instructions and add controls. Swipe sideways on a narrow phone, or use landscape. Connections marked “May trigger” are possible relationships, not predictions. All columns edit the same saved project.

Use **Timeline** to compare execution on a shared time axis. Live records actual instruction order, waits, calls and event origins. Numbered markers group nearby instructions; tap them for exact times and order. Drag the playhead to inspect earlier execution, or tap Follow to return to the live position. Preview runs a separate copy for at most 30 seconds or 2,000 turns, with seeded randomness and no external taps or answers. It does not affect the playground, saved variables, or audio. The last 600 timeline entries are retained; older entries are explicitly reported as omitted. A call arrow shows entry to the called workflow; an event arrow shows the source of an observed trigger. The timeline is not an editor for dragging actions to arbitrary times: use Wait and other instructions to change behavior.

**Add block** now starts with a small popular-actions grid; choose a category or search across the entire library. **Change** next to a value opens a shared categorized value picker (Basic, Variables, Math, Compare, Logic, Date & time, Objects, This run, Text tools and Lists as applicable). Ordinary text and numeric inputs remain directly editable and Insert variable still allows creating a variable while editing.
