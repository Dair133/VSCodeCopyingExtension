# Function Picker

A VS Code extension that lists all functions and methods in your current file and lets you copy them to your clipboard — individually or in bulk.

## Why

When you need several specific functions from a large file (for pasting into an LLM chat, a code review, docs, etc.), the usual scroll-select-copy-paste loop is tedious and each copy overwrites the last. This extension lets you click the ones you want and copy them all at once.

## How It Works

Open the **Function Picker** panel (command palette: `Function Picker: Show`, or click the `{}` icon in the status bar). It shows every function/method in the active file with line numbers.

### Two Modes

- **Overwrite** — clicking a function's copy icon immediately writes it to your clipboard, replacing whatever was there.
- **Append** (default) — clicking a function adds it to a buffer. When you're done selecting, hit **Copy Functions** to write them all to your clipboard, separated by blank lines.

The buffer persists across file switches, so you can pick functions from multiple files before copying.

### Auto-Updates

The function list refreshes automatically when you switch files, edit code, or save.

## Running Locally

1. Clone the repo and run `npm install`
2. Open the folder in VS Code
3. Press **F5** to launch the Extension Development Host
4. Open any file with functions and use the Function Picker panel

## Language Support

Works with any language that has a VS Code language server providing document symbols — TypeScript, JavaScript, Python, Go, Rust, Java, C#, etc.
