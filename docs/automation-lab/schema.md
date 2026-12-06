# Automation Lab project files

The portable format is UTF-8 JSON. Export writes one project with format `automation-lab` and numeric version 1. The same document is the starting configuration for interactive runs, examples and automated checks.

| Field | Meaning |
| --- | --- |
| id, name | Stable project ID and editable display name |
| variables | Ordered declarations with id, name, type and initial value |
| objects | Ordered playground objects with id, name, type and props |
| workflows | Ordered workflows with id, name, trigger and blocks |

IDs are unique throughout a project. Renaming a display, variable or workflow preserves its ID. An optional role on an object or variable connects a curriculum scenario to its starting controls. Copying a project preserves its internal connections and assigns a new project ID. Duplicating a block gives its entire subtree fresh block IDs.

A text display and one Start workflow form a complete portable project.

```json
{
  "format": "automation-lab", "version": 1, "id": "myProject", "name": "Greeting",
  "variables": [],
  "objects": [{
    "id": "screen", "name": "Display", "type": "text",
    "props": {"x":0,"y":0,"size":100,"rotation":0,"visible":true,"color":"cyan","text":""}
  }],
  "workflows": [{
    "id": "main", "name": "Main", "trigger": {"type":"start"},
    "blocks": [{"id":"hello","type":"display","args":{"target":"screen","value":"Hello"}}]
  }]
}
```

## Expressions and nesting

Literal values can be numbers, text, Booleans or lists of those values. A variable reference takes the form `{"var":"score"}`. An object-property reference looks like `{"object":"clock","property":"elapsed"}`. Registered expressions carry an operator and its ordered operands, such as `{"op":"add","args":[{"var":"score"},1]}`. Nesting defines the grouping. Contextual values use `special` with `event`, `clock`, `iteration` or `item`. Read-only built-ins use the same expression field, with the canonical uppercase key (such as `{"special":"TIME"}`). See `core/globals.mjs` for the allowlist and types. They are not writable variable declarations. Old definitions load unchanged; exports using the new built-ins require a version that supports them. These are edited with labeled controls in the app.

Loop and conditional blocks own their nested block arrays. An If block also owns an ordered array of Otherwise if branches and an Otherwise body. Each Otherwise if has a condition called `when` and a `body`. This tree representation keeps matching group boundaries together during edits.

## Validation and storage

The import reader checks the encoded size before parsing. It rejects unsupported formats, unknown fields or operators, missing references, duplicate IDs, incompatible known types, invalid playground ranges and excessive nesting. Values with types that depend on a running event or loop are checked at execution. Labels are rendered as text. Images and sounds are selected from a bundled catalog.

Current limits include 1 MiB per project file, 100 workflows, 100 objects, 150 variables, 2,500 blocks, 20 levels of instruction or expression nesting, 512 items per list, 4,096 characters per text value and a combined list text budget of 32,768 units. The coordinate grid uses columns 0–3 and rows 0–11. List and text positions start at 1.

The project library uses the activity-specific IndexedDB database `arcade.automation-lab.v1`. Durable definitions, library headings, preferences and completion records are distinct. A revision check inside the write transaction protects edits made in different windows. Trash and permanent-deletion markers prevent a stale tab from resurrecting a removed project. Arcade's shared resume slot points to a committed project in the library. Exports contain only the project definition. A fresh Run constructs runtime values, timers, prompts and execution history from that definition.

### Optional button shortcut

A button may have an optional top-level `onPress` record (outside its literal starting `props`): `{"type":"set","variable":"count","value":1}`, `{"type":"clear","variable":"count"}`, or `{"type":"move","target":"rover","direction":"left"}`. Set accepts a type-compatible expression, including project variables, object properties and built-ins, but not loop/event-only values. All targets are stable IDs. Only buttons may have the record. Older projects omit it; exports with this extension require a compatible Lab release. The `anyButton` trigger has no source field and receives the button name as its event value. Existing `button` triggers continue to receive true.
