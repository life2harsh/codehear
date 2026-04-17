# CodeHear Accessibility Guide

## Single-Extension Ecosystem

CodeHear runs as one extension with multiple modes tailored for blind, visually impaired, and low-vision workflows.

- Deterministic parser-based narration stays in the real-time loop.
- Optional local AI reasoning runs only on explicit commands.
- Keyboard-first control is available for every core flow.

## Blind Keyboard-Only Baseline

1. Set keybinding preset to `nvda-friendly` or `voiceover-friendly`.
2. Use `codeHear.switchMode` to choose module context.
3. Use structural navigation commands (`moveParent`, sibling moves, jump commands).
4. Use `codeHear.enterStickyCommandMode` for rapid command loops.
5. Use `codeHear.repeatLastAnnouncement` to replay any spoken message.

## Speech Profiles

Recommended profile combinations:

- Minimal: low cognitive load, fast scanning
  - `codeHear.verbosity = minimal`
  - `codeHear.punctuationMode = low`
- Standard: balanced day-to-day coding
  - `codeHear.verbosity = standard`
  - `codeHear.punctuationMode = medium`
- Detailed: deep debugging/review
  - `codeHear.verbosity = detailed`
  - `codeHear.punctuationMode = all`

Additional controls:

- `codeHear.voice.rate`
- `codeHear.voice.pitch`
- `codeHear.voice.volume`
- `codeHear.voice.style`
- `codeHear.voice.pausePunctuation`

## Low-Vision FocusHear Workflow

FocusHear is optimized for reduced clutter with strong context cues.

1. Run `codeHear.switchMode` and select `focushear`.
2. Set `codeHear.verbosity = minimal` or `standard`.
3. Enable `codeHear.pushToTalk` if continuous audio is distracting.
4. Use `codeHear.fileOrientationSummary` for line + block context.
5. Use `codeHear.audioRadar` to quickly assess structure density and diagnostics.

Integration note:

- Visual spotlight or contrast overlays are scaffolded via mode + settings integration points and can be layered with editor/theme accessibility features.

## Screen Reader Coexistence

Settings:

- `codeHear.pushToTalk` / `codeHear.pushToTalkMode`
- `codeHear.coexistenceMode` / `codeHear.screenReaderCoexistenceMode`

Profiles:

- `off`: full CodeHear narration priority.
- `balanced`: recommended default for NVDA/VoiceOver coexistence.
- `strict`: strongest suppression of potential narration overlap.

## Structural and Context Narration

Key commands:

- `codeHear.quickContext`
- `codeHear.speakBreadcrumbPath`
- `codeHear.fileOrientationSummary`
- `codeHear.audioRadar`
- `codeHear.jumpNextErrorNode`

Malformed code behavior:

- Syntax-incomplete regions are narrated as guidance.
- Nearest-valid-ancestor fallback keeps navigation stable.
- No hard failure when code is temporarily broken while typing.

## Sticky Command Mode

- Enter: `codeHear.enterStickyCommandMode`
- Exit: `codeHear.exitStickyCommandMode`

Use sticky mode for repeated operations without reopening command palette after each action.

## Profile Import / Export

- `codeHear.exportProfile`
- `codeHear.importProfile`

Use profile JSON to share team-standard accessibility setups across machines.

## Privacy and Offline Guarantees

- Core narration and navigation are fully local.
- No cloud AI calls are required.
- Local AI commands are localhost-only and blocked for remote endpoints.
- If local AI fails, deterministic fallback narration is always provided.
