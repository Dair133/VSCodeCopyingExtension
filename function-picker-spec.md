# Function Picker — VS Code Extension Spec

## What This Is

A VS Code extension that shows a panel listing all functions/methods in the currently open file. The user toggles between **overwrite** (single-function copy, replaces clipboard) and **append** (accumulates multiple functions into a buffer, then copies all at once). Each function has a single clipboard icon — click it and the behaviour follows whichever mode is active.

## Core Problem

When you need 5 specific functions from a 500-line file (e.g. to paste into an LLM chat, a code review, or documentation), the current workflow is painfully manual: scroll, select, copy, paste somewhere, scroll to the next one, repeat. Each copy overwrites the last. This extension lets you click-click-click-copy and be done.

## Technical Approach

### Symbol Discovery

- Use `vscode.commands.executeCommand('vscode.executeDocumentSymbolProvider', uri)` to get all symbols in the active file
- Filter to functions, methods, and class methods (`SymbolKind.Function`, `SymbolKind.Method`)
- Recurse into children — class methods are nested under `SymbolKind.Class` symbols
- Use each symbol's `range` to extract the full source text from the document

### UI — Webview Panel

- Register a **bottom panel** (webview in the Panel area, not sidebar)

#### Mode Toggle

- At the top of the panel, a **toggle switch** (standard CSS sliding toggle — the binary on/off style) switching between two modes:
  - **Overwrite** — clicking a function immediately writes its source to the system clipboard, replacing whatever was there. Simple single-function copy.
  - **Append** — clicking a function appends its source to an in-memory buffer. Nothing is written to the system clipboard until the user explicitly clicks "Copy All".
- Default mode: **Append** (the more useful mode for the core use case)
- Label the toggle clearly, e.g. "Overwrite | Append" with the active side highlighted

#### Function List

- List each function with:
  - Function name
  - Line number
  - A **clipboard icon** (📋 or a similar copy-to-clipboard icon — use a VS Code codicon like `$(clippy)` if available in webview, otherwise an SVG clipboard icon). One icon per function, that's it.
  - Clicking the icon does **either** overwrite or append depending on the current toggle state
  - Brief visual feedback on click (e.g. icon briefly changes to a checkmark, or a subtle flash) so the user knows it registered

#### Buffer Section (only visible in Append mode)

- Show a **buffer section** below the function list:
  - Lists the names of all functions currently in the buffer, in order added
  - A "Remove" button next to each buffered item
  - A "Copy All to Clipboard" button — writes the full accumulated text to `vscode.env.clipboard.writeText()`
  - A "Clear" button to reset the buffer
- Hide this section entirely when in Overwrite mode (it's not relevant)

#### Auto-Update

- The panel should **update automatically** when:
  - The active editor changes (different file)
  - The document is saved (functions may have changed)

### Clipboard Behaviour

- **Overwrite mode**: Clicking a function's icon immediately calls `vscode.env.clipboard.writeText()` with that single function's source. No buffer involved.
- **Append mode**: Clicking a function's icon appends its full source text to an in-memory array. Nothing touches the system clipboard until "Copy All" is clicked.
- "Copy All" joins the buffer array with `\n\n` separators and writes to the system clipboard
- The buffer persists across file switches (so you can pick functions from multiple files)
- Adding the same function twice should be allowed (no deduplication — user might want it)
- Switching from Append to Overwrite mode does **not** clear the buffer (user might switch back)

## Extension Manifest (`package.json`)

- `activationEvents`: `onStartupFinished` (always active)
- Contribute a command: `functionPicker.show` to toggle the panel
- Register the webview panel as a view in the Panel area

## File Structure

```
function-picker/
├── package.json
├── tsconfig.json
├── src/
│   ├── extension.ts        # Activation, command registration
│   ├── symbolProvider.ts   # Fetches and filters symbols from active editor
│   ├── bufferManager.ts    # Manages the in-memory clipboard buffer
│   └── panelProvider.ts    # Webview panel, HTML/JS rendering, message handling
├── media/
│   └── panel.css           # Optional styling for the webview
└── README.md
```

## What NOT to Build (Yet)

- No settings/configuration (hardcode sensible defaults)
- No syntax highlighting in the panel (just plain function names and line numbers)
- No language-specific parsing — rely entirely on the VS Code symbol provider, which means it works for any language that has a language server installed
- No multi-file tree view — keep it flat, one file at a time in the list
- No publishing/packaging setup — just get it running locally with F5 first

## Testing

1. Open any TypeScript/Python/JS file with multiple functions
2. Run the "Function Picker: Show" command
3. Panel should list all functions with line numbers and a clipboard icon each
4. **Test Overwrite mode**: Toggle to Overwrite, click a function's icon, paste into a text editor — should be just that one function
5. Click a different function's icon, paste again — should have replaced the first one
6. **Test Append mode**: Toggle to Append, click 3-4 function icons — buffer section should appear listing their names
7. Click "Copy All" — paste into a text editor to verify all function bodies are there, separated by blank lines
8. Switch to a different file — panel updates with new functions, buffer retains previously added functions
9. Toggle back to Overwrite — buffer section hides but buffer is not lost
