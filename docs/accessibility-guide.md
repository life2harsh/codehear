# CodeHear Accessibility Guide

## Quick Start

1. Open Command Palette.
2. Run `CodeHear: Describe Current Context` to verify speech.
3. Set `codeHear.keybindingPreset` to `nvda-friendly`, `voiceover-friendly`, or `custom`.
4. If needed, enable `codeHear.pushToTalkMode`.
5. Set `codeHear.taskMode` to `read`, `debug`, `refactor`, or `pr-review`.

## Speech Control

- `codeHear.repeatLastAnnouncement`: repeats previous narration immediately.
- `codeHear.spellCurrentToken`: spells symbol under cursor; uses phonetic mode when enabled.
- `codeHear.verbosityProfile`: `minimal`, `standard`, or `detailed`.
- `codeHear.punctuationStyle`: `none`, `standard`, or `all`.
- `codeHear.narrationThrottleMs`: anti-spam dedupe window.
- `codeHear.voicePack`: natural, calm, expressive, or crisp voice profile.
- `codeHear.earconTheme`: default, soft, minimal, or off.
- `codeHear.naturalSpeechPauses`: adds short clause pauses for less robotic pacing.

## Orientation and Navigation

- `codeHear.fileOrientationSummary`: whole-file landmarks and current section.
- `codeHear.audioRadar`: compact map of classes/functions/loops/diagnostics/depth.
- `codeHear.speakBreadcrumbPath`: root-to-current node path.
- `codeHear.moveParent`, `codeHear.moveFirstChild`, `codeHear.moveNextSibling`, `codeHear.movePreviousSibling`.
- `codeHear.jumpNextFunction`, `codeHear.jumpNextClass`, `codeHear.jumpNextLoop`, `codeHear.jumpNextErrorNode`.

## Diagnostics and Debugging

- `codeHear.jumpToNextDiagnostic`: jumps and narrates message with fix pattern.
- `codeHear.explainCurrentDiagnostic`: deterministic explanation with optional local AI enhancement.
- `codeHear.autoAnnounceSyntaxIssues`: speaks syntax hints on entry into parser-error regions.
- `codeHear.startDebugCopilotLoop`: full blind-first debug cycle.
- `codeHear.explainCurrentStackFrame`: stack frame context narration.
- `codeHear.summarizeVariableChanges`: mutation summary in current scope.
- `codeHear.suggestNextBreakpoint`: breakpoint recommendation from nearby control flow.
- `codeHear.speakCallStackBreadcrumb`: call stack breadcrumb from active debugger.

## Advanced Workflows

- `codeHear.intentQuery`: ask intent questions and jump/summarize results.
- `codeHear.startTask`: goal-driven assistant that builds and narrates engineering checkpoints.
- `codeHear.setTaskMode`: quick switch between read/debug/refactor/PR priorities.
- `codeHear.summarizeFunctionChangesSinceSave`: unsaved change summary plus risk hints.
- `codeHear.speakCallPath`: best-effort caller-to-callee narration.
- `codeHear.enterStickyCommandMode`: keyboard-first loop for repeated actions.
- `codeHear.repeatLastAction`: replays previous command action.
- `codeHear.quickContext`: concise context snapshot.
- `codeHear.understandRepo`: 60-second onboarding summary.
- `codeHear.reviewChangedFiles`: changed-file risk and review ordering.
- `codeHear.showProductivityMetrics`: benchmark-style demo metrics.

## Local AI (Ollama Only)

- `codeHear.setupLocalAiGuided`: accessible guided setup.
- Local AI is always localhost-only and never used for realtime cursor narration.
- Spoken pre-notice is configurable with `codeHear.localAI.spokenNoticeEnabled`.
- If a request fails, CodeHear speaks a deterministic fallback and fix suggestion.

## Profiles

- `codeHear.exportProfile`: writes current accessibility profile to JSON.
- `codeHear.importProfile`: imports profile JSON and applies workspace settings.
- `codeHear.showRecentLandmarks`: jumps through last 10 visited landmarks.
- `codeHear.addBookmarkWithLabel` and `codeHear.jumpToBookmark`: spoken bookmark workflow.
- `codeHear.runMacro`: executes built-in task macros like auth validation path and payment trace.

## Recommended Demo Flow

1. Orientation (`fileOrientationSummary`).
2. Breadcrumb and structural jumps.
3. Diagnostic jump and explanation.
4. Intent query and call path.
5. Sticky mode quick workflow.
