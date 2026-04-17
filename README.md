# CodeHear

CodeHear is a VS Code extension that narrates code structure for blind developers using local parsing and local speech.

Instead of reading punctuation streams line-by-line, CodeHear describes structural context such as function, class, loop, call, and scope relationships.

## Why CodeHear

Screen-reader coding is often linear:
- character by character,
- word by word,
- line by line.

CodeHear adds AST-driven structural narration so movement and commands can speak what the code unit means, not only how symbols are spelled.

## Core Design Guarantees

- Local-first pipeline for parsing and narration.
- Deterministic command behavior with explicit fallback messages.
- Graceful handling of malformed or incomplete syntax.
- Data-driven language extensibility through registry, alias mapping, and templates.
- Strict local-only boundary for optional AI summarization (`codeHear.summarizeIntentLocal`) through localhost Ollama only.
- Push-to-talk and screen-reader coexistence modes for production accessibility workflows.
- Strict interruptible single-channel speech with anti-spam dedupe and repeat-on-demand.

## Supported Languages

The architecture is wired for:
- JavaScript (`javascript`, `javascriptreact`)
- TypeScript (`typescript`, `typescriptreact`)
- Python (`python`)
- Java (`java`)
- C (`c`)
- C++ (`cpp`)

Support meaning:
- JS and Python: full demonstration path with richer semantic mapping.
- TypeScript/Java/C/C++: parser and mapping wiring is present with generic fallback handling for unmapped nodes.

## Commands

- `codeHear.moveParent`
- `codeHear.moveNextSibling`
- `codeHear.movePreviousSibling`
- `codeHear.moveFirstChild`
- `codeHear.jumpNextFunction`
- `codeHear.jumpNextClass`
- `codeHear.jumpNextLoop`
- `codeHear.jumpNextErrorNode`
- `codeHear.selectCurrentBlock`
- `codeHear.describeCurrentContext`
- `codeHear.quickContext`
- `codeHear.speakBreadcrumbPath`
- `codeHear.fileOrientationSummary`
- `codeHear.audioRadar`
- `codeHear.jumpToNextDiagnostic`
- `codeHear.explainCurrentDiagnostic`
- `codeHear.intentQuery`
- `codeHear.speakCallPath`
- `codeHear.summarizeFunctionChangesSinceSave`
- `codeHear.repeatLastAnnouncement`
- `codeHear.spellCurrentToken`
- `codeHear.enterStickyCommandMode`
- `codeHear.repeatLastAction`
- `codeHear.exportProfile`
- `codeHear.importProfile`
- `codeHear.summarizeIntentLocal` (optional, local Ollama only)
- `codeHear.setupLocalAiGuided`
- `codeHear.setTaskMode`
- `codeHear.startTask`
- `codeHear.startDebugCopilotLoop`
- `codeHear.explainCurrentStackFrame`
- `codeHear.summarizeVariableChanges`
- `codeHear.suggestNextBreakpoint`
- `codeHear.speakCallStackBreadcrumb`
- `codeHear.understandRepo`
- `codeHear.reviewChangedFiles`
- `codeHear.showProductivityMetrics`
- `codeHear.showRecentLandmarks`
- `codeHear.addBookmarkWithLabel`
- `codeHear.jumpToBookmark`
- `codeHear.runMacro`
- `codeHear.selectVoicePackTheme`

## Settings

Key settings (all under `codeHear.*`):
- `debounceMs`
- `quickMoveDebounceMs`
- `verbosityProfile`
- `punctuationStyle`
- `narrationThrottleMs`
- `taskMode`
- `taskModeAutoPreset`
- `enableEarcons`
- `radarEarconPatterns`
- `voicePack`
- `earconTheme`
- `naturalSpeechPauses`
- `syntaxIncompletePhrase`
- `autoAnnounceSyntaxIssues`
- `autoAnnounceChangedLines`
- `autoFileOrientationOnOpen`
- `pushToTalkMode`
- `screenReaderCoexistenceMode`
- `keybindingPreset`
- `maxFileSizeBytes`
- `speechBackend`
- `audioTimeoutMs`
- `phoneticSpellingEnabled`
- `earconTickPath`
- `earconPopPath`
- `earconSwooshPath`
- `ollamaEndpoint`
- `ollamaModel`
- `ollamaTimeoutMs`
- `localAI.enabled`
- `localAI.provider`
- `localAI.baseUrl`
- `localAI.model`
- `localAI.timeoutMs`
- `localAI.maxTokens`
- `localAI.temperature`
- `localAI.spokenNoticeEnabled`
- `enableDiagnostics`

## Accessibility Workflow Notes

- Use `codeHear.keybindingPreset` to switch default bindings between `nvda-friendly`, `voiceover-friendly`, and `custom`.
- Use `codeHear.setTaskMode` to switch between `read`, `debug`, `refactor`, and `pr-review` modes.
- Enable `codeHear.pushToTalkMode` to silence auto cursor narration and speak only on explicit commands.
- Use `codeHear.enterStickyCommandMode` for fast repeated actions without reopening the command palette.
- Use `codeHear.exportProfile` and `codeHear.importProfile` to share team accessibility profiles.
- Use `codeHear.voicePack`, `codeHear.earconTheme`, and `codeHear.naturalSpeechPauses` to make speech output feel less robotic.

## Workflow Features

- `CodeHear: Start Task` converts goals such as "find why login fails" into narrated step checkpoints.
- `CodeHear: Start Debug Copilot Loop` runs a blind-first debug flow: next error, explanation, stack frame, variable changes, breakpoint suggestion, call stack breadcrumb.
- `CodeHear: Understand This Repo` narrates architecture map, data flow path, hotspots, and entrypoints in about 60 seconds.
- `CodeHear: Review Changed Files` narrates changed-file risk, security/performance smells, and review-first ordering.
- `CodeHear: Show Productivity Metrics` reports benchmark-style scores for bug location speed, keypresses-to-target, orientation time, and error triage speed.
- Session memory includes last 10 landmarks, bookmark labels, macro commands, and recovery hinting after unclean exits.

## Prerequisites

- Node.js 20+
- npm 10+
- VS Code 1.89+
- OS local speech capability:
  - Windows: PowerShell + `System.Speech`
  - macOS: `say`
  - Linux: `espeak` (or change backend strategy)
- Optional for local AI summary: Ollama running on localhost

## Install / Build / Run

```bash
npm install
npm run compile
npm test
```

Run extension in debug host:
1. Open project in VS Code.
2. Press `F5` (Run Extension).
3. Open a JS or Python file and move cursor.
4. Trigger commands from Command Palette (`Ctrl+Shift+P`).

Optional local AI setup:
1. Ensure Ollama is installed and running locally (`ollama serve`).
2. Run `CodeHear: Setup Local AI Guided`.
3. Select an installed model from the guided picker.
4. Use `codeHear.summarizeIntentLocal`, `codeHear.explainCurrentDiagnostic`, `codeHear.intentQuery`, or `codeHear.summarizeFunctionChangesSinceSave`.

## First 30 Minutes Sanity Script

Windows PowerShell:

```powershell
./scripts/first-30-minute-sanity.ps1
```

This script checks:
- dependency install,
- compile,
- test run,
- parser wasm discovery,
- optional local Ollama readiness.

## Architecture Overview

Main modules:
- activation/runtime wiring: `src/extension.ts`
- parser boot + caching: `src/parsing/*`
- semantic abstraction + context: `src/semantic/*`
- narration templating: `src/narration/*`
- offline speech and earcons: `src/audio/audioManager.ts`
- structural commands: `src/commands/*`
- local Ollama integration: `src/ai/*`
- config loading and validation: `src/config/*`

## Adding A New Language Parser

1. Add language entry to `config/languageRegistry.json`:
   - `languageId`
   - parser package name
   - wasm filename
   - `aliasGroup`
2. Install grammar npm package with wasm artifact.
3. Add node aliases in `config/nodeAliasMappings.json` under the alias group.
4. Validate compile and run.
5. Add manual matrix rows and tests.

## Adding New Alias / Narration Templates

1. Update `config/nodeAliasMappings.json`.
2. Update `config/narrationTemplates.json`.
3. Ensure fallback remains safe (`unknown`, `error`, parse-status fallback).
4. Run `npm run compile` and `npm test`.

## Troubleshooting

See `TROUBLESHOOTING.md` for:
- WASM path failures,
- parser load issues,
- no narration,
- speech backend problems,
- local Ollama connectivity/model/timeout issues.

## Privacy & Locality

- Core CodeHear pipeline never requires cloud APIs.
- Optional summarization command refuses non-local Ollama endpoints.
- Local AI is used only for explicit, on-demand features (change summary, diagnostic explanation, intent ranking, repo overview narrative) and never for real-time cursor narration.
- No hidden telemetry pipeline is included.