# Block and expression catalog

The editor offers 40 instruction types and 35 expression operators. Parameters can hold literals, a variable, a playground property, or a nested expression wherever their type permits. Create and name variables in Variables or in a parameter editor. Set accepts another variable as its value. Changing by 1 or −1 increments or decrements. Declaring a list, or setting a list variable to a list literal, creates a list.

## Triggers

- `start` — Run is pressed
- `button` — Button is pressed
- `switch` — Switch changes
- `slider` — Slider changes
- `tap` — Playground is tapped
- `touch` — Object is touched
- `timer` — Timer finishes
- `interval` — Every interval
- `variable` — Variable changes
- `custom` — Custom event arrives
- `manual` — Called by another script

## Output

| Instruction | Type | Fields | Behavior |
| --- | --- | --- | --- |
| Display | `display` | Object, Value | Show a value on a display. |
| Append text | `append` | Object, Value | Add text after the current message. |
| Clear display | `clear` | Object | Empty a text display. |

## Variables

| Instruction | Type | Fields | Behavior |
| --- | --- | --- | --- |
| Set variable | `set` | Variable, Value | Store a value or copy another variable. |
| Change variable by | `change` | Variable, Amount | Add an amount. A negative amount subtracts. |
| Reset variable | `resetVar` | Variable | Restore the configured starting value. |

## Decisions

| Instruction | Type | Fields | Behavior |
| --- | --- | --- | --- |
| If | `if` | Condition | Run the first branch whose condition is true. |

## Loops

| Instruction | Type | Fields | Behavior |
| --- | --- | --- | --- |
| Repeat | `repeat` | Times | Run the enclosed blocks a whole number of times. |
| Repeat while | `while` | Condition | Check before each turn. Continue when the condition is true. |
| Repeat until | `until` | Condition | Check before each turn. Continue when the condition is false. |
| Repeat forever | `forever` | — | Repeat until stopped. Use Wait to set the pace. |
| For each item | `each` | List | Run once per item in a snapshot of the list. Read Current item inside. |
| Exit loop | `break` | — | Leave the nearest loop. |
| Next iteration | `continue` | — | Skip to the next turn of the nearest loop. |

## Timing

| Instruction | Type | Fields | Behavior |
| --- | --- | --- | --- |
| Wait | `wait` | Seconds | Let other workflows run for this many seconds. |
| Control timer | `timer` | Object, Action | Start or resume, pause, stop, or reset a timer. |

## Playground

| Instruction | Type | Fields | Behavior |
| --- | --- | --- | --- |
| Switch light | `light` | Object, Value | Turn a light on or off. |
| Change color | `color` | Object, Color | Choose a color for an object. |
| Show or hide | `visible` | Object, Value | Set whether an object is visible. |
| Move by | `move` | Object, Across, Down | Use playground grid columns and rows. |
| Set position | `position` | Object, Column, Row | Use playground grid columns and rows. |
| Change size | `size` | Object, Value | Set the size property. |
| Set rotation | `rotate` | Object, Value | Set the rotation property. |
| Change displayed text | `label` | Object, Value | Set the text property. |
| Set object value | `setValue` | Object, Value | Set the value property. |
| Set switch | `setSwitch` | Object, Value | Set the on property. |

## Input

| Instruction | Type | Fields | Behavior |
| --- | --- | --- | --- |
| Ask for input | `ask` | Ask for, Variable, Question, Selection options | Wait for an answer and store it in a variable. |

## Audio

| Instruction | Type | Fields | Behavior |
| --- | --- | --- | --- |
| Speak | `speak` | Value | Read text with an installed voice. A caption is always available. |
| Beep or sound effect | `sound` | Sound | Play a locally made sound. |
| Stop sound | `silence` | — | Stop current speech and sounds. |

## Lists

| Instruction | Type | Fields | Behavior |
| --- | --- | --- | --- |
| Add item | `listAdd` | Variable, Value | Put an item at the end. |
| Clear list | `listClear` | Variable | Remove every item. |
| Remove item | `listRemove` | Variable, Position (starts at 1) | Choose a one-based position. |
| Replace item | `listReplace` | Variable, Position (starts at 1), Value | Choose a one-based position. |

## Workflows

| Instruction | Type | Fields | Behavior |
| --- | --- | --- | --- |
| Call script | `call` | Script | Run another script and wait for it to finish. |
| Return | `return` | — | Return to the calling workflow, or finish this one. |
| Send event | `send` | Event name, Value | Queue this named event for all listening workflows. |
| Enable or disable trigger | `enable` | Workflow, Value | Choose whether a workflow accepts new events. |
| Stop script | `stop` | Stop | End this run of the script, or stop the whole project. |
| Restart script | `restart` | — | Start the current script from the top again. |

## Expression operators

| Group | Operators |
| --- | --- |
| Mathematics | Add (`add`), Subtract (`sub`), Multiply (`mul`), Divide (`div`), Remainder (`mod`), Minimum (`min`), Maximum (`max`), Round (`round`), Absolute value (`abs`), Random whole number (`random`) |
| Comparisons | Equals (`eq`), Does not equal (`ne`), Greater than (`gt`), Less than (`lt`), At least (`ge`), At most (`le`), Between (including endpoints) (`between`), Contains (`contains`), Is empty (`empty`), Is true (`true`), Is false (`false`) |
| Logic | AND (`AND`), OR (`OR`), NOT (`NOT`), XOR (`XOR`), NAND (`NAND`), NOR (`NOR`) |
| Text | Combine text (`join`), Number to text (`text`), Text to number (`number`), Text length (`length`), Part of text (start, length) (`slice`) |
| Lists | Count items (`count`), Item at position (`at`), Random item (`pick`) |

Clock time and elapsed timer values are measured in seconds. Text part selection and list positions start at 1. Between includes both endpoints. The visual editor makes the grouping of each nested calculation explicit.

## Playground types

Button, Switch, Light, Text display, Number display, Counter, Timer, Slider, Progress bar, Character, Shape, Image. Each object has its own position, size, rotation, visibility and color. Controls and displays expose their additional properties directly in the expression builder.
