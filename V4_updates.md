# CodeHear V4 Updates

Date: 2026-04-18

## V4 Scope

V4 is the dynamic accessibility intelligence release on top of V3. This pass also includes a full codebase re-verification and bug rectification sweep before release.

## 1) Dynamic Intelligence Features Implemented

### A) Live Intent State Engine

- Real-time state inference from cursor, diagnostics, commands, edit/backtrack behavior.
- Debounced transitions with confidence and reason narration.

Primary files:

- src/workflows/intentStateEngine.ts
- src/extension.ts

### B) Adaptive Narration + Fatigue Guard

- Narration profile shifts by intent state.
- Shift-rate guard (`maxShiftPerMinute`) to prevent oscillation.
- Fatigue checkpoints with confidence cues after long sessions.

Primary files:

- src/narration/narrationService.ts
- src/extension.ts

### C) Suggestion Engine (Next Best Action)

- Ranked suggestion queue with confidence/reason.
- Accept, dismiss, and queue-read command flow.

Primary files:

- src/workflows/suggestionEngine.ts
- src/commands/dynamicCommands.ts
- src/extension.ts

### D) Risk Pulse + Top Risk Jump

- Dynamic risk scoring over changed lines + diagnostics.
- Threshold interrupt narration and top-risk jump support.

Primary files:

- src/workflows/riskPulseService.ts
- src/commands/dynamicCommands.ts
- src/extension.ts

### E) Mission Autopilot Replanning

- Auto-replans active missions on diagnostics/test pressure/scope/intent shifts.
- Confidence + replan reasons announced.
- Added `test-fix` mission template.

Primary files:

- src/workflows/missionEngineService.ts
- src/commands/ecosystemCommands.ts
- src/extension.ts

### F) Context Rescue (Manual + Auto)

- Drift signal detection from navigation loops and file switching.
- Cooldown-aware auto rescue and immediate manual rescue command.

Primary files:

- src/workflows/contextRescueService.ts
- src/commands/dynamicCommands.ts
- src/extension.ts

### G) Predictive Navigation

- Predicted next location generation and confidence-gated jumps.
- Jump slots 1/2/3 for keyboard-first flow.

Primary files:

- src/workflows/predictiveJumpService.ts
- src/commands/dynamicCommands.ts

### H) Handoff Readiness Scoring

- Readiness score with blockers and next actions.
- Spoken summary + output channel report.

Primary files:

- src/workflows/handoffReadinessService.ts
- src/commands/dynamicCommands.ts

### I) Sonar Layer

- Adaptive earcon cues for structural depth and diagnostic proximity.
- Depth mapping modes (`linear`, `stepped`, `sensitive`).

Primary files:

- src/audio/sonarService.ts
- src/extension.ts

## 2) V4 Command and Settings Surface

- Added full dynamic command contribution set.
- Added dynamic keybindings (intent/suggest/risk/rescue/predict/handoff).
- Added settings schema and runtime loading for:
  - dynamicNarration
  - fatigueGuard
  - intentEngine
  - suggestionEngine
  - riskPulse
  - missionAutopilot
  - contextRescue
  - sonar
  - prediction
  - handoffReadiness

Primary files:

- package.json
- src/config/types.ts
- src/config/settings.ts
- src/config/configLoader.ts
- config/defaultSettings.json

## 3) Full Re-Verification Findings and Rectifications

### Finding 1: Dynamic settings were missing from profile export/import

Impact:

- Exported profile omitted V4 settings; importing profile silently lost dynamic behavior configuration.

Fix:

- Added all V4 dynamic keys to profile key whitelist and serializer.

Patched file:

- src/profile/profileService.ts

Regression coverage:

- test/profileService.test.ts

### Finding 2: Sonar depth mapping setting was declared but not used

Impact:

- `codeHear.sonar.depthMapping` had no runtime effect despite being exposed in settings.

Fix:

- Implemented mapping-aware depth thresholds and proximity sensitivity logic.

Patched file:

- src/audio/sonarService.ts

Regression coverage:

- test/sonarService.test.ts

### Finding 3: Test bootstrap mock lacked language diagnostics surface

Impact:

- Runtime test scaffolding could miss failures in sonar/risk code paths using diagnostics APIs.

Fix:

- Added `vscode.languages.getDiagnostics` in bootstrap mock.

Patched file:

- test/bootstrap.ts

## 4) Expanded V4 Test Coverage

New or updated tests now cover:

- intent transitions
- adaptive narration shift caps and fatigue checkpoints
- suggestion queue accept/dismiss behavior
- risk threshold crossings and explanations
- mission autopilot replans
- context rescue cooldown logic
- prediction confidence gating
- handoff readiness baseline
- push-to-talk and strict coexistence suppression
- local AI fallback behavior for dynamic commands
- sonar depthMapping behavior
- dynamic settings profile serialization

Primary test files:

- test/intentStateEngine.test.ts
- test/adaptiveNarration.test.ts
- test/suggestionRisk.test.ts
- test/missionAutopilotRescue.test.ts
- test/predictionHandoff.test.ts
- test/selectionPipelineCoexistence.test.ts
- test/dynamicCommandsFallback.test.ts
- test/sonarService.test.ts
- test/profileService.test.ts
- test/helpers/testSettings.ts
- test/bootstrap.ts

## 5) Validation Proof

Latest V4 verification results in this branch:

- npm run compile: pass
- npm run lint: pass
- npm test: pass (53 passing, 0 failing)
- npm run sanity:first30: pass (7/7 steps)

Non-blocking note:

- npm audit currently reports 4 vulnerabilities (2 moderate, 2 high).

## 6) V4 Outcome

V4 is feature-complete for the dynamic accessibility intelligence scope, validated end-to-end, and includes post-implementation rectification for previously hidden runtime/config parity gaps.
