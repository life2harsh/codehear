# CodeHear Modes Guide

## Mode Manager Overview

CodeHear mode manager keeps a single active ecosystem mode and supports voice or keyboard switching.

Core commands:

- `codeHear.switchMode`
- `codeHear.switchModeByVoice`
- `codeHear.currentMode`
- `codeHear.listModes`

Voice phrases supported:

- "Switch to DebugHear mode"
- "Switch to RepoHear"
- "Enable FocusHear"
- "Go to ReviewHear mode"

If voice text is ambiguous, CodeHear speaks options and opens keyboard selection.

## Modes and Primary Actions

### ide

- Primary: structural navigation and quick context
- Suggested commands: `quickContext`, `moveParent`, `moveNextSibling`

### repohear

- Primary: repository orientation and reading path
- Suggested commands: `understandRepo`, `intentQuery`, `speakCallPath`

### debughear

- Primary: diagnostic triage and stack reasoning
- Suggested commands: `jumpToNextDiagnostic`, `explainCurrentDiagnostic`, `startDebugCopilotLoop`

### reviewhear

- Primary: risk-first change review
- Suggested commands: `reviewChangedFiles`, `reviewRiskSummaryLocal`, `speakCallPath`

### testhear

- Primary: test failure explanation and regression clues
- Suggested commands: `testFailureExplanationLocal`, `jumpToNextDiagnostic`

### learnhear

- Primary: beginner-friendly explanation flow
- Suggested commands: `quickContext`, `summarizeIntentLocal`, `speakBreadcrumbPath`

### terminalhear

- Primary: terminal output interpretation via spoken summaries
- Suggested commands: `testFailureExplanationLocal`, `jumpToNextDiagnostic`

### githear

- Primary: changed-file awareness and commit confidence
- Suggested commands: `reviewChangedFiles`, `reviewRiskSummaryLocal`, `generateHandoffSummary`

### dochear

- Primary: setup/usage/troubleshooting orientation
- Suggested commands: `repoOverviewLocal`, `intentQuery`

### securityhear

- Primary: risky pattern awareness
- Suggested commands: `reviewRiskSummaryLocal`, `reviewChangedFiles`, `explainCurrentDiagnostic`

### perfhear

- Primary: hotspot and complexity awareness
- Suggested commands: `audioRadar`, `summarizeFunctionChangesSinceSave`

### collabhear

- Primary: standup and handoff summaries
- Suggested commands: `generateHandoffSummary`, `missionStatus`

### focushear

- Primary: low-vision reduced-clutter workflow
- Suggested commands: `quickContext`, `fileOrientationSummary`, `audioRadar`

## Persistence

Settings:

- `codeHear.mode.default`
- `codeHear.mode.persistPerWorkspace`

With persistence on, selected mode survives workspace reloads.
