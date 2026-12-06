# Automation Lab

Open Automation Lab on Arcade Home. Choose **Free Build**, tap **Add Display**, tap the new block, enter a message, and choose **Save block**. Press **Run** to see it on the playground. The Run, Step, Stop and speed controls remain available as you scroll. The last executed block appears above the views; tap it to find that block. Press **Stop** to edit again. **Saved projects** opens the list in this browser. Reopen Automation Lab at the same address in the same browser and tap the project name. Give your project a name so you can find it later.

**Learn** has 15 short experiments. In Logic gates, change the gate, try the inputs, and follow the highlighted truth-table row. Add another gate to make a circuit. **Open as workflow** turns the circuit into an editable project with switches and a light.

**Challenges** offers 50 projects across ten subjects. Pick any one, run your work, then choose **Check project**. The check simulates real input and time in a separate run. **Fix It** gives you 15 programs to investigate. Start by observing what happens, then open Debugger and use Step. **Examples** offers 12 running projects. Edit your own copy or use **Copy to Free Build**.

## Working with projects

A trigger specifies when a workflow begins. Instructions run from the top down. Open an instruction to change a value or build an expression. Variables store values that workflows can share. Type `%Count` directly in a block value to use a variable named Count, or `%{My score}` for a name containing spaces. In text fields, `Score: %Count` combines text with the current value. Type `%%` for a literal percent sign. Number fields accept a number or a single compatible variable; the visual expression builder and variable picker still work. Shorthand is compiled to existing variable IDs and expressions, so changing a variable name does not break saved blocks. Duplicate names must be resolved with the picker. The playground has separate starting settings and live values. The Variables and Debugger panels show what changed during a run.

Changes are saved on this device. Use Save for explicit confirmation. Saved projects on the Lab home screen have options to rename, copy, export or delete them. Deleted projects can be restored until you choose permanent deletion.

Export a project for another device. A browser can download a JSON file or display selectable JSON. The Android wrapper can import a file and export selectable text. The locked Windows app uses manual JSON text transfer. Each import creates a new project. If storage fails, keep the page open and export the work you want to keep.

## Development

Serve the repository root over HTTP and open the Arcade home page. A direct link to this activity opens its entry page. The production interpreter, local assets and learning library run offline after Arcade refreshes its offline snapshot.

See the [project format](../docs/automation-lab/schema.md), [engine semantics](../docs/automation-lab/engine.md), [block catalog](../docs/automation-lab/blocks.md), [content and testing guide](../docs/automation-lab/development.md), and [verification report](../docs/automation-lab/verification.md).
