# CodeHear User Guide (Simple, Complete, User Point of View)

This guide is for people who use CodeHear day to day.

Goal of this file:

- explain what the extension does in simple language
- show how to access and use every major feature
- list all modes, commands, settings, and local AI usage
- help you choose the right workflow for your use case quickly

## 1) What CodeHear Is

CodeHear is a VS Code accessibility extension designed for blind, visually impaired, and low-vision developers.

Instead of only reading plain text line by line, it narrates structure:

- function/class/loop context
- parent-child-sibling code relationships
- diagnostics and likely fix direction
- call path and repository orientation

It works in one extension with many modes and workflows.

## 2) Who Should Use It (Ideal Use Cases)

- You want faster code orientation in large files.
- You prefer structural narration over raw punctuation streams.
- You need keyboard-first workflows with minimal mouse usage.
- You do debugging and PR review and want spoken guidance.
- You want optional local AI reasoning without cloud dependency.

## 3) Quick Start (First 10 Minutes)

1. Open VS Code and open your project.
2. Open Command Palette (`Ctrl+Shift+P`).
3. Run `CodeHear: Describe Current Context`.
4. Run `CodeHear: Quick Context`.
5. Run `CodeHear: File Orientation Summary`.
6. Run `CodeHear: Switch Ecosystem Mode` and pick a mode.
7. If you want local AI features, run `CodeHear: Setup Local AI Guided`.

## 4) How To Access Features

There are 3 main ways:

- Command Palette: all features are available here.
- Keyboard shortcuts: fast path for frequent actions.
- Voice intent (typed/speech-to-text phrase input): mode switching flow.

## 5) Ecosystem Modes (13)

| Mode ID | What it is best for | Best first commands |
| --- | --- | --- |
| `ide` | Normal coding with structural narration | `codeHear.quickContext`, `codeHear.moveParent` |
| `repohear` | Understanding repository architecture | `codeHear.understandRepo`, `codeHear.repoOverviewLocal` |
| `debughear` | Bug triage and diagnostics | `codeHear.jumpToNextDiagnostic`, `codeHear.startDebugCopilotLoop` |
| `reviewhear` | Risk-first code review | `codeHear.reviewChangedFiles`, `codeHear.reviewRiskSummaryLocal` |
| `testhear` | Test failure explanation | `codeHear.testFailureExplanationLocal`, `codeHear.jumpToNextDiagnostic` |
| `learnhear` | Learning code in plain narration | `codeHear.quickContext`, `codeHear.summarizeIntentLocal` |
| `terminalhear` | Translating terminal failures to action | `codeHear.testFailureExplanationLocal`, `codeHear.quickContext` |
| `githear` | Change awareness and handoff prep | `codeHear.reviewChangedFiles`, `codeHear.generateHandoffSummary` |
| `dochear` | Documentation and setup mapping | `codeHear.repoOverviewLocal`, `codeHear.intentQuery` |
| `securityhear` | Security hotspot review | `codeHear.reviewRiskSummaryLocal`, `codeHear.explainCurrentDiagnostic` |
| `perfhear` | Performance hotspot checks | `codeHear.audioRadar`, `codeHear.summarizeFunctionChangesSinceSave` |
| `collabhear` | Team handoff and standup context | `codeHear.generateHandoffSummary`, `codeHear.missionStatus` |
| `focushear` | Low-vision reduced-clutter workflow | `codeHear.quickContext`, `codeHear.fileOrientationSummary` |

## 6) Voice Mode Switching (What You Can Say)

Use command: `CodeHear: Switch Mode By Voice Intent`.

Blind-friendly behavior:

- If speech is not captured, CodeHear opens an accessible mode picker automatically.
- If phrase parsing fails, CodeHear opens the same picker so mode switching is still possible without re-speaking.
- `hear` and `here` variants are both accepted (for example `repo hear` and `repo here`).

Accepted keywords:

- IDE: `ide`, `editor`, `code mode`, `coding`
- RepoHear: `repohear`, `repo hear`, `repo`, `repository`
- DebugHear: `debughear`, `debug hear`, `debug`, `debugging`
- ReviewHear: `reviewhear`, `review hear`, `review`, `code review`, `pr review`
- TestHear: `testhear`, `test hear`, `test`, `testing`
- LearnHear: `learnhear`, `learn hear`, `learn`, `learning`
- TerminalHear: `terminalhear`, `terminal hear`, `terminal`, `console`
- GitHear: `githear`, `git hear`, `git`, `source control`
- DocHear: `dochear`, `doc hear`, `docs`, `documentation`
- SecurityHear: `securityhear`, `security hear`, `security`, `secure`
- PerfHear: `perfhear`, `perf hear`, `performance`, `perf`
- CollabHear: `collabhear`, `collab hear`, `collab`, `collaboration`, `handoff`
- FocusHear: `focushear`, `focus hear`, `focus`, `low vision`

Examples:

- "switch to debughear mode"
- "go to repo mode"
- "switch to repo here mode"
- "enable focushear"

## 7) Full Command Catalog (All Contributed Commands)

### A) Structural Navigation and Context

- `codeHear.describeCurrentContext`
- `codeHear.quickContext`
- `codeHear.moveParent`
- `codeHear.moveFirstChild`
- `codeHear.moveNextSibling`
- `codeHear.movePreviousSibling`
- `codeHear.selectCurrentBlock`
- `codeHear.jumpNextFunction`
- `codeHear.jumpNextClass`
- `codeHear.jumpNextLoop`
- `codeHear.jumpNextErrorNode`
- `codeHear.fileOrientationSummary`
- `codeHear.audioRadar`
- `codeHear.speakBreadcrumbPath`
- `codeHear.speakCallPath`
- `codeHear.intentQuery`
- `codeHear.summarizeFunctionChangesSinceSave`
- `codeHear.repeatLastAnnouncement`
- `codeHear.spellCurrentToken`
- `codeHear.enterStickyCommandMode`
- `codeHear.exitStickyCommandMode`
- `codeHear.repeatLastAction`

### B) Diagnostics and Debug

- `codeHear.jumpToNextDiagnostic`
- `codeHear.explainCurrentDiagnostic`
- `codeHear.startDebugCopilotLoop`
- `codeHear.explainCurrentStackFrame`
- `codeHear.summarizeVariableChanges`
- `codeHear.suggestNextBreakpoint`
- `codeHear.speakCallStackBreadcrumb`

### C) Modes and Missions

- `codeHear.openActionCenter`
- `codeHear.switchMode`
- `codeHear.switchModeByVoice`
- `codeHear.currentMode`
- `codeHear.listModes`
- `codeHear.startMission`
- `codeHear.nextMissionStep`
- `codeHear.repeatMissionStep`
- `codeHear.missionStatus`
- `codeHear.completeMission`

### D) Local AI (Ollama, Local Only)

- `codeHear.setupLocalAiGuided`
- `codeHear.checkLocalAiStatus`
- `codeHear.pullLocalAiModel`
- `codeHear.selectLocalAiModel`
- `codeHear.summarizeIntentLocal`
- `codeHear.repoOverviewLocal`
- `codeHear.reviewRiskSummaryLocal`
- `codeHear.testFailureExplanationLocal`
- `codeHear.generateHandoffSummary`

### E) Workflow, Memory, and Collaboration

- `codeHear.setTaskMode`
- `codeHear.startTask`
- `codeHear.understandRepo`
- `codeHear.reviewChangedFiles`
- `codeHear.showProductivityMetrics`
- `codeHear.showRecentLandmarks`
- `codeHear.addBookmarkWithLabel`
- `codeHear.jumpToBookmark`
- `codeHear.runMacro`
- `codeHear.selectVoicePackTheme`
- `codeHear.exportProfile`
- `codeHear.importProfile`

## 8) Task Modes (Different from Ecosystem Modes)

Task modes tune narration behavior inside workflows:

- `read`
- `debug`
- `refactor`
- `pr-review`

Use command: `CodeHear: Set Task Mode`.

## 9) Local AI Models and Services

### Local AI provider support

- Only `ollama` provider is supported.
- Endpoint must be local: `localhost`, `127.0.0.1`, or `::1`.
- Remote endpoints are blocked by design.

### Typical model options

Any model installed in your local Ollama can be selected.

Common choices:

- `llama3.2:latest`
- `llama3.2:1b`
- `mistral:7b`

### How to set up and verify local AI

1. Run `CodeHear: Setup Local AI Guided`.
2. If needed, run `CodeHear: Pull Local AI Model` (starts `ollama pull` in terminal).
3. Run `CodeHear: Select Local AI Model`.
4. Run `CodeHear: Check Local AI Status`.

5. Understand model resilience behavior:
	- If configured model is missing, CodeHear retries using a closest installed model automatically.
	- If `codeHear.localAI.baseUrl` is invalid or non-local, CodeHear can fall back to legacy `codeHear.ollamaEndpoint` when local.

6. Run a local reasoning command like `CodeHear: Repo Overview (Local Reasoning)`.

### What local AI is used for

- repo overview narration enhancement
- review risk summary phrasing
- test failure explanation
- handoff summary generation
- intent summarization commands

### What local AI is NOT used for

- real-time cursor movement narration
- base structural navigation path

## 10) User-Visible Service Map (What Each Service Does)

This section maps internal services to user-visible behavior.

- Parsing services (`ParserManager`, `DocumentAstService`): read syntax tree safely.
- Semantic services (`AliasResolver`, `ContextExtractor`, `SemanticContextService`): convert syntax into meaningful narration units.
- Narration stack (`TemplateEngine`, `NarrationService`, `AudioManager`): create and speak phrases.
- Diagnostics service (`DiagnosticInsightService`): diagnostic jump/explain commands.
- Intent service (`IntentQueryService`): "where is X" style query handling.
- Change tracker (`ChangeTracker`): changed-lines narration and summaries.
- Call path service (`CallPathService`): caller-callee path narration.
- Mode manager (`ModeManagerService`): ecosystem mode switching and voice parsing.
- Mission engine (`MissionEngineService`): step-by-step guided mission flow.
- Workflow services (`RepoInsightService`, `PrReviewService`, `DebugCopilotService`): repo understanding, review, debug loops.
- Session services (`SessionMemoryService`, `ProductivityMetricsService`): landmarks/bookmarks/macros and productivity reports.
- Profile service (`ProfileService`): import/export accessibility profiles.
- Local AI service (`LocalAiService`): local Ollama generation and health checks.

## 11) All Settings (Complete List)

Defaults shown are from the extension manifest.

| Setting | Type | Default | What it controls |
| --- | --- | --- | --- |
| `codeHear.announcementDedup` | boolean | `true` | deduplicate repeated announcements |
| `codeHear.announcementThrottleMs` | number | `400` | announcement dedupe window |
| `codeHear.audioTimeoutMs` | number | `9000` | speech timeout handling |
| `codeHear.autoAnnounceChangedLines` | boolean | `true` | changed line entry announcement |
| `codeHear.autoAnnounceSyntaxIssues` | boolean | `true` | syntax issue narration |
| `codeHear.autoFileOrientationOnOpen` | boolean | `false` | auto orientation summary on file switch |
| `codeHear.baseSpeechRate` | number | `0` | baseline speech rate |
| `codeHear.baseSpeechVolume` | number | `95` | baseline speech volume |
| `codeHear.coexistenceMode` | string | `balanced` | alias for screen-reader coexistence mode |
| `codeHear.debounceMs` | number | `300` | main selection narration debounce |
| `codeHear.dynamicVoiceStyle` | boolean | `true` | dynamic style prosody by action |
| `codeHear.earconPopPath` | string | `` | custom pop earcon path |
| `codeHear.earconSwooshPath` | string | `` | custom swoosh earcon path |
| `codeHear.earconTheme` | string | `default` | earcon profile |
| `codeHear.earconTickPath` | string | `` | custom tick earcon path |
| `codeHear.enableDiagnostics` | boolean | `true` | internal diagnostic logging |
| `codeHear.enableEarcons` | boolean | `false` | earcon playback enabled/disabled |
| `codeHear.includeCursorLocation` | boolean | `true` | include line/position narration |
| `codeHear.includeScopePath` | boolean | `true` | include scope path narration |
| `codeHear.keybindingPreset` | string | `nvda-friendly` | keybinding preset selection |
| `codeHear.localAI.baseUrl` | string | `http://localhost:11434` | local Ollama base URL |
| `codeHear.localAI.enabled` | boolean | `false` | enable local AI commands |
| `codeHear.localAI.maxTokens` | number | `220` | generation output length cap |
| `codeHear.localAI.model` | string | `llama3.2:latest` | active local model |
| `codeHear.localAI.provider` | string | `ollama` | local AI provider |
| `codeHear.localAI.spokenNoticeEnabled` | boolean | `true` | speak notice before local reasoning |
| `codeHear.localAI.temperature` | number | `0.2` | generation randomness |
| `codeHear.localAI.timeoutMs` | number | `2500` | local AI timeout |
| `codeHear.maxFileSizeBytes` | number | `800000` | parse size guard |
| `codeHear.minRepeatIntervalMs` | number | `120` | minimum repeat interval |
| `codeHear.mode.default` | string | `ide` | default ecosystem mode |
| `codeHear.mode.persistPerWorkspace` | boolean | `true` | mode persistence by workspace |
| `codeHear.narrationThrottleMs` | number | `400` | narration throttle |
| `codeHear.naturalSpeechPauses` | boolean | `true` | natural pause behavior |
| `codeHear.ollamaEndpoint` | string | `http://127.0.0.1:11434` | legacy ollama endpoint |
| `codeHear.ollamaModel` | string | `llama3.2:latest` | legacy ollama model |
| `codeHear.ollamaTimeoutMs` | number | `12000` | legacy ollama timeout |
| `codeHear.phoneticSpellingEnabled` | boolean | `true` | phonetic spelling in token spell |
| `codeHear.punctuationMode` | string | `medium` | punctuation verbosity alias |
| `codeHear.punctuationStyle` | string | `standard` | punctuation narration style |
| `codeHear.pushToTalk` | boolean | `false` | push-to-talk alias |
| `codeHear.pushToTalkMode` | boolean | `false` | mute auto narration until explicit command |
| `codeHear.quickMoveDebounceMs` | number | `120` | rapid movement debounce |
| `codeHear.radarEarconPatterns` | boolean | `false` | radar earcon patterns |
| `codeHear.screenReaderCoexistenceMode` | string | `balanced` | coexistence intensity |
| `codeHear.speechBackend` | string | `auto` | speech engine backend |
| `codeHear.syntaxErrorAutoAnnounce` | boolean | `true` | syntax announcement alias |
| `codeHear.syntaxIncompletePhrase` | string | `Syntax incomplete` | phrase for incomplete syntax |
| `codeHear.taskMode` | string | `read` | active task mode |
| `codeHear.taskModeAutoPreset` | boolean | `true` | auto-apply mode presets |
| `codeHear.verbosity` | string | `standard` | simplified verbosity setting |
| `codeHear.verbosityProfile` | string | `standard` | narration profile |
| `codeHear.voice.pausePunctuation` | boolean | `true` | punctuation micro-pauses |
| `codeHear.voice.pitch` | number | `0` | voice pitch |
| `codeHear.voice.preferredName` | string | `` | preferred voice name |
| `codeHear.voice.rate` | number | `0` | voice rate |
| `codeHear.voice.style` | string | `balanced` | voice style |
| `codeHear.voice.volume` | number | `95` | voice volume |
| `codeHear.voiceLocale` | string | `en-IN` | preferred locale |
| `codeHear.voiceName` | string | `` | explicit speech voice name |
| `codeHear.voicePack` | string | `natural` | voice behavior pack |

## 12) Keybinding Presets and Defaults

### Presets

- `nvda-friendly`
- `voiceover-friendly`
- `custom`

### Most used default keys (`nvda-friendly`)

- `Ctrl+Alt+D` describe current context
- `Ctrl+Alt+Q` quick context
- `Ctrl+Alt+S` switch mode
- `Ctrl+Alt+W` switch mode by voice intent
- `Ctrl+Alt+0` open mini action center
- `Ctrl+Alt+Y` current mode
- `Ctrl+Alt+E` jump to next diagnostic
- `Ctrl+Alt+M` enter sticky command mode
- `Ctrl+Alt+Shift+M` exit sticky command mode
- `Ctrl+Alt+R` repeat last announcement

### Workflow-gated keys

- `Ctrl+Alt+T`: start task (when task mode is `read`)
- `Ctrl+Alt+G`: start debug copilot loop (when task mode is `debug`)
- `Ctrl+Alt+V`: review changed files (when task mode is `pr-review`)

### Mission keys

- `Ctrl+Alt+Shift+T`: start mission
- `Ctrl+Alt+]`: next mission step
- `Ctrl+Alt+[`: mission status

## 13) End-to-End Practical Flows

### Flow 1: Daily coding navigation

1. switch to `ide` or `focushear`
2. run `quickContext`
3. move using parent/sibling/first-child commands
4. run `fileOrientationSummary` before edits

### Flow 2: Bug fix

1. switch to `debughear`
2. start bug-fix mission
3. run debug copilot loop
4. explain diagnostics and stack frame
5. complete mission and generate handoff

### Flow 3: PR review

1. switch to `reviewhear`
2. run review changed files
3. run review risk summary local
4. run handoff summary

### Flow 4: Test failure

1. switch to `testhear`
2. run test failure explanation local with pasted failure text
3. jump to next diagnostic and explain it
4. summarize function changes before rerun

### Flow 5: Repo onboarding

1. switch to `repohear`
2. run understand repo
3. run repo overview local
4. run intent query for specific functionality location

## 14) Privacy and Locality

- Core narration is local and deterministic.
- Local AI is optional and explicitly invoked by user commands.
- Local AI endpoint is restricted to localhost.
- No cloud dependency is required for base structural narration.

## 15) Troubleshooting Quick Pointers

- If narration is silent, check speech backend and audio settings.
- If AI command fails, run `CodeHear: Check Local AI Status`.
- If model missing, pull it with Ollama and run `CodeHear: Select Local AI Model`.
- If mode switch by phrase is ambiguous, select from disambiguation picker.

## 16) Related Docs

- `README.md`
- `ACCESSIBILITY_GUIDE.md`
- `MODES_GUIDE.md`
- `MISSIONS_GUIDE.md`
- `OLLAMA_SETUP.md`
- `TROUBLESHOOTING.md`
