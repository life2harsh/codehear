# CodeHear

CodeHear is a VS Code extension skeleton for structural audio navigation.

It is built around four ideas:
- Tree-sitter parses code into structure
- a JSON grammar map turns raw nodes into spoken labels
- an audio layer speaks and cues navigation
- editor commands move through code semantically, not line by line

## What is in this skeleton

- TypeScript VS Code extension scaffold
- parser registry with dynamic WASM lookup
- document session cache
- grammar-driven node labeling
- cursor listener with debounce
- structural navigation commands
- interruptible speech layer
- optional intent-summary hook

## What is not done yet

- bundled Tree-sitter language WASM files
- real cue `.wav` assets
- incremental parse updates
- local model integration for intent summaries
- user testing and phrase tuning

## Commands

- `CodeHear: Describe Current Node`
- `CodeHear: Move To Parent Node`
- `CodeHear: Move To Next Sibling`
- `CodeHear: Move To Previous Sibling`
- `CodeHear: Select Current Node`
- `CodeHear: Summarize Intent`

## Expected assets

Put parser files in `parsers/`:
- `tree-sitter-javascript.wasm`
- `tree-sitter-typescript.wasm`
- `tree-sitter-tsx.wasm`
- `tree-sitter-python.wasm`
- `tree-sitter-java.wasm`

Put optional cues in `resources/cues/`:
- `tick.wav`
- `pop.wav`
- `swoosh.wav`
- `warn.wav`

## Run

```bash
npm install
npm run compile
```

Then launch the extension in VS Code from the workspace.

## Layout

- `src/app.ts` wires events and commands
- `src/parser/` handles parser loading and document sessions
- `src/core/` handles grammar loading and speech labels
- `src/audio/` handles spoken output and cues
- `src/navigation/` handles structural cursor movement
- `src/ai/` reserves the optional local summary path
