# CodeHear Accessibility Guide

## Quick Start

1. Open Command Palette.
2. Run `CodeHear: Describe Current Context` to verify speech.
3. Set `codeHear.keybindingPreset` to `nvda-friendly`, `voiceover-friendly`, or `custom`.
4. If needed, enable `codeHear.pushToTalkMode`.

## Speech Control

- `codeHear.repeatLastAnnouncement`: repeats previous narration immediately.
- `codeHear.spellCurrentToken`: spells symbol under cursor; uses phonetic mode when enabled.
- `codeHear.verbosityProfile`: `minimal`, `standard`, or `detailed`.
- `codeHear.punctuationStyle`: `none`, `standard`, or `all`.
- `codeHear.narrationThrottleMs`: anti-spam dedupe window.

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

## Advanced Workflows

- `codeHear.intentQuery`: ask intent questions and jump/summarize results.
- `codeHear.summarizeFunctionChangesSinceSave`: unsaved change summary plus risk hints.
- `codeHear.speakCallPath`: best-effort caller-to-callee narration.
- `codeHear.enterStickyCommandMode`: keyboard-first loop for repeated actions.
- `codeHear.repeatLastAction`: replays previous command action.
- `codeHear.quickContext`: concise context snapshot.

## Local AI (Ollama Only)

- `codeHear.setupLocalAiGuided`: accessible guided setup.
- Local AI is always localhost-only and never used for realtime cursor narration.
- Spoken pre-notice is configurable with `codeHear.localAI.spokenNoticeEnabled`.
- If a request fails, CodeHear speaks a deterministic fallback and fix suggestion.

## Profiles

- `codeHear.exportProfile`: writes current accessibility profile to JSON.
- `codeHear.importProfile`: imports profile JSON and applies workspace settings.

## Recommended Demo Flow

1. Orientation (`fileOrientationSummary`).
2. Breadcrumb and structural jumps.
3. Diagnostic jump and explanation.
4. Intent query and call path.
5. Sticky mode quick workflow.
