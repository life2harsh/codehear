# CodeHear V3 Updates

Date: 2026-04-18

## Baseline and Intent

This document is the full delta after V2.2.

Everything listed here happened after the V2.2 state and is included in the current staged V3 scope.

## Delta Snapshot (After V2.2)

- Files changed: 41
- New files: 18
- Modified files: 23
- Diff size: 4005 insertions, 451 deletions

## What Changed After V2.2

## 1) New Ecosystem Mode Architecture

- Added a dedicated mode manager and mode command layer.
- Added 13 ecosystem modes with mode-specific narration context and actions.
- Added voice-intent mode switching with ambiguity handling.
- Added mode context propagation through VS Code context keys.

Primary files:
- src/workflows/modeManagerService.ts
- src/commands/ecosystemCommands.ts
- src/extension.ts
- src/commands/structuralCommands.ts

## 2) Mission Engine and Guided Workflow System

- Added mission templates for bug-fix, feature, and review workflows.
- Added mission lifecycle commands: start, next, repeat, status, complete.
- Added persisted mission state for step-based continuity.

Primary files:
- src/workflows/missionEngineService.ts
- src/commands/ecosystemCommands.ts
- MISSIONS_GUIDE.md

## 3) Command Surface Expansion

- Added ecosystem mode commands.
- Added local AI status/model commands.
- Added mission commands.
- Added sticky-mode exit command and improved quick context behavior.
- Extended keybindings for new command families.

Primary files:
- package.json
- src/commands/ecosystemCommands.ts
- src/commands/structuralCommands.ts
- src/commands/workflowCommands.ts

## 4) Local AI (Ollama) Enhancements

- Improved guided setup narration and onboarding copy.
- Added setup quick-test response check.
- Fixed stale-settings issue in setup flow by constructing immediate updated settings snapshot.
- Standardized spoken notice phrasing to "Using local AI reasoning."

Primary files:
- src/ai/setupLocalAiGuidedCommand.ts
- src/ai/localIntentCommand.ts
- src/workflows/repoInsightService.ts

## 5) Reliability and Hardening Added After V2.2

- Added startup recovery narration error catch and logging to avoid silent failure.
- Guarded speech and earcon stdin writes to avoid stream-close edge-case crashes.
- Added changed-line memory lifecycle clear hooks in selection pipeline and extension save/close handlers.
- Improved call-path lookup anchoring on enclosing symbol selection range.

Primary files:
- src/extension.ts
- src/audio/audioManager.ts
- src/pipeline/selectionNarrationPipeline.ts
- src/callpath/callPathService.ts

## 6) PR Review and Diff Parsing Accuracy

- Hardened status parsing for changed file extraction.
- Improved quoted path and rename parsing behavior.
- Merged staged and unstaged numstat inputs for accurate risk sizing.
- Exported parser utilities for targeted tests.

Primary file:
- src/workflows/prReviewService.ts

## 7) Config Model Expansion and Alignment

- Expanded types to include ecosystem modes and richer voice settings.
- Added normalization and compatibility aliases in runtime settings loader.
- Expanded defaults and fallback config for new settings.
- Expanded profile import/export setting coverage.

Primary files:
- src/config/types.ts
- src/config/settings.ts
- src/config/configLoader.ts
- config/defaultSettings.json
- src/profile/profileService.ts

## 8) Documentation Overhaul After V2.2

- Added full user POV guide for all commands, modes, models, and settings.
- Added dedicated accessibility, modes, missions, and local Ollama guides.
- Reworked README into full ecosystem-facing guide.
- Updated troubleshooting and manual validation matrix.
- Updated legacy docs/accessibility guide to point to root authoritative guide.

Primary files:
- README.md
- USER_POV_EXTENSION_GUIDE.md
- ACCESSIBILITY_GUIDE.md
- MODES_GUIDE.md
- MISSIONS_GUIDE.md
- OLLAMA_SETUP.md
- TROUBLESHOOTING.md
- docs/accessibility-guide.md
- docs/manual-validation-matrix.md

## 9) Test Expansion and Regression Coverage

- Added new test suites for call path, mission engine, mode manager, narration behavior, PR parser, and profile serialization.
- Updated bootstrap mock utilities for newer APIs used by test flows.
- Updated local AI test fixture shape for expanded settings model.

Primary files:
- test/callPathService.test.ts
- test/missionEngineService.test.ts
- test/modeManagerService.test.ts
- test/narrationService.test.ts
- test/prReviewService.test.ts
- test/profileService.test.ts
- test/bootstrap.ts
- test/localAiService.test.ts

## 10) Tooling and Build

- Updated TypeScript compiler settings to Node16 module and moduleResolution pairing.
- Added contribution inspection helper script.
- Added demo flow script.
- Added local workspace defaults for local AI.

Primary files:
- tsconfig.json
- _print_contributes.js
- scripts/demo-v22-flow.ps1
- .vscode/settings.json

## Complete File Inventory Added After V2.2

New files (18):
- .vscode/settings.json
- ACCESSIBILITY_GUIDE.md
- MISSIONS_GUIDE.md
- MODES_GUIDE.md
- OLLAMA_SETUP.md
- USER_POV_EXTENSION_GUIDE.md
- V3_updates.md
- _print_contributes.js
- scripts/demo-v22-flow.ps1
- src/commands/ecosystemCommands.ts
- src/workflows/missionEngineService.ts
- src/workflows/modeManagerService.ts
- test/callPathService.test.ts
- test/missionEngineService.test.ts
- test/modeManagerService.test.ts
- test/narrationService.test.ts
- test/prReviewService.test.ts
- test/profileService.test.ts

Modified files (23):
- README.md
- TROUBLESHOOTING.md
- config/defaultSettings.json
- docs/accessibility-guide.md
- docs/manual-validation-matrix.md
- package.json
- src/ai/localIntentCommand.ts
- src/ai/setupLocalAiGuidedCommand.ts
- src/audio/audioManager.ts
- src/callpath/callPathService.ts
- src/commands/structuralCommands.ts
- src/commands/workflowCommands.ts
- src/config/configLoader.ts
- src/config/settings.ts
- src/config/types.ts
- src/extension.ts
- src/narration/narrationService.ts
- src/pipeline/selectionNarrationPipeline.ts
- src/profile/profileService.ts
- src/workflows/prReviewService.ts
- test/bootstrap.ts
- test/localAiService.test.ts
- tsconfig.json

## Per-File Detail Summary for Modified Files

- README.md: Rewritten as complete ecosystem and user workflow guide.
- TROUBLESHOOTING.md: Clarified troubleshooting structure, wording, and fix steps.
- config/defaultSettings.json: Expanded defaults for new settings model.
- docs/accessibility-guide.md: Converted to legacy pointer doc to root guide.
- docs/manual-validation-matrix.md: Added broader accessibility QA checklist.
- package.json: Added new commands, keybindings, and expanded configuration schema.
- src/ai/localIntentCommand.ts: Standardized local reasoning spoken notice phrase.
- src/ai/setupLocalAiGuidedCommand.ts: Improved setup flow and stale-settings-safe quick test.
- src/audio/audioManager.ts: Voice payload expansion plus stdin-write hardening.
- src/callpath/callPathService.ts: Symbol-anchored reference lookup and safer self-filtering.
- src/commands/structuralCommands.ts: Added sticky exit command and mode-aware quick context.
- src/commands/workflowCommands.ts: Added local reasoning notices in workflow paths.
- src/config/configLoader.ts: Added fallback settings for new config surface.
- src/config/settings.ts: Added normalization/mapping logic for expanded settings.
- src/config/types.ts: Added ecosystem mode, voice settings, and related config types.
- src/extension.ts: Added ecosystem/mission wiring and reliability catches on startup narration.
- src/narration/narrationService.ts: Dedupe/throttle behavior aligned with new settings.
- src/pipeline/selectionNarrationPipeline.ts: Added changed-line memory clear API and cleanup.
- src/profile/profileService.ts: Export/import coverage expanded for new settings keys.
- src/workflows/prReviewService.ts: Parser hardening and staged+unstaged stat merge logic.
- test/bootstrap.ts: Updated VS Code mocks for expanded command/config APIs and range contains.
- test/localAiService.test.ts: Updated fixture shape for expanded settings object.
- tsconfig.json: Switched to Node16 module + moduleResolution alignment.

## Validation Status for Post-V2.2 Changes

Post-change validation passed:

- npm run compile: pass
- npm run lint: pass
- npm test: pass
- npm run sanity:first30: pass

## V3 Outcome

V3 is the complete post-V2.2 expansion and hardening release:

- ecosystem-mode driven
- mission-guided
- local-first reasoning support
- broader settings/profile model
- documentation-complete
- regression-tested
