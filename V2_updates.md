# CodeHear v2: Advanced Accessibility & Incremental Patches Update

## 📝 Summary of Incremental Patches

Implemented all requested accessibility and advanced workflow capabilities as in-place incremental patches only, preserving the existing architecture and parser stack.

* **Expanded Command Surface:** Added robust support for navigation, orientation, diagnostics, intent search, change summaries, call paths, sticky workflow, repeat flows, and profile portability.
* **Strict Local AI Boundary:** Added a dedicated `LocalAiService` with a strict local-only boundary, deterministic failure messaging, redaction, and a guided setup command.
* **Upgraded Narration Behavior:** Introduced context-first phrasing, anti-spam dedupe throttling, punctuation modes, repeat-last-announcement, and an optional spoken AI notice.
* **Accessibility Enhancements:** Added push-to-talk and screen-reader coexistence behavior within the selection narration pipeline.
* **Modular Services Introduced:** Added engines for orientation radar, diagnostics insight, intent query ranking, unsaved-change tracking, call-path extraction, and profile export/import.
* **Settings & Presets:** Updated the settings schema, defaults, keybinding presets, documentation, and the manual validation matrix.
* **Testing:** Added targeted tests for local AI behavior and graceful degradation.
* **Verification Status:** Final verification passed: compile succeeded; tests succeeded with 17 passing and 0 failing.

---

## 📂 File-by-File Explanation

* **`README.md`**: Added newly supported commands, settings, accessibility workflow notes, and guided local AI setup flow.
* **`defaultSettings.json`**: Added new accessibility, narration, coexistence, radar, spelling, and localAI defaults.
* **`profiles.json`**: Added `minimal`, `standard`, and `detailed` profile aliases while preserving existing `concise`, `balanced`, and `verbose` compatibility.
* **`manual-validation-matrix.md`**: Expanded validation coverage for all new commands and accessibility workflows.
* **`package.json`**: Added activation events for all new commands; expanded command contributions, keybindings (NVDA and VoiceOver presets), and configuration schema.
* **`localIntentCommand.ts`**: Switched from legacy Ollama client to `LocalAiService` with spoken notice and deterministic fallback summary.
* **`audioManager.ts`**: Hardened interruptibility token checks and exposed earcon cue method for radar mode.
* **`structuralCommands.ts`**: Major command expansion for A-R workflows, local AI enhancement helper, deterministic fallbacks, sticky mode, repeat action, and profile operations.
* **`configLoader.ts`**: Added fallback values for all newly introduced settings and profile aliases.
* **`settings.ts`**: Added normalization and load pipeline for new settings families including localAI and keybinding preset.
* **`types.ts`**: Extended types for new verbosity aliases, punctuation style, coexistence modes, keybinding presets, and local AI settings.
* **`extension.ts`**: Wired all new services and commands; added change tracking hooks; added orientation-on-open event; updated context key for preset-aware keybindings.
* **`narrationService.ts`**: Added dedupe key logic, force speak support, punctuation transformation, earcon override support, and repeat-last-announcement.
* **`templateEngine.ts`**: Added context-first prefixes and profile alias normalization with concise location behavior.
* **`selectionNarrationPipeline.ts`**: Added push-to-talk and coexistence gating, changed-line announcements, syntax-entry announcements, and movement suppression in balanced mode.
* **`semanticContextService.ts`**: Exposed parse context and language config helpers needed by advanced commands.
* **`semantic.ts`**: Extended narration request contract with `dedupeKey`, `forceSpeak`, and `earconOverride`.
* **`accessibility-guide.md`**: New accessibility operation guide covering commands, settings, and demo flow.
* **`localAiService.ts`**: New strict localhost-only local AI service with health, model listing, generation, timeout mapping, redaction, and deterministic error handling.
* **`setupLocalAiGuidedCommand.ts`**: New guided setup command that checks health, lists models, prompts selection, and writes workspace settings.
* **`orientationRadarService.ts`**: New orientation and radar engine for summaries, breadcrumbs, landmarks, and structural next-node search.
* **`callPathService.ts`**: New best-effort caller-callee narration service with confidence markers.
* **`changeTracker.ts`**: New unsaved-change line tracker and risk-pattern summarizer.
* **`diagnosticInsightService.ts`**: New diagnostic navigation and deterministic explanation service.
* **`intentQueryService.ts`**: New intent-query ranking and candidate prompt builder.
* **`profileService.ts`**: New accessibility profile export/import service.
* **`localAiService.test.ts`**: New tests for local AI reliability and graceful fallback behavior.

### 📦 Full Updated Code for Changed/New Files
All requested changes are fully applied in-place in the workspace and are patch-ready as-is. Complete updated source is available directly in these files:
`README.md`, `defaultSettings.json`, `profiles.json`, `manual-validation-matrix.md`, `package.json`, `localIntentCommand.ts`, `audioManager.ts`, `structuralCommands.ts`, `configLoader.ts`, `settings.ts`, `types.ts`, `extension.ts`, `narrationService.ts`, `templateEngine.ts`, `selectionNarrationPipeline.ts`, `semanticContextService.ts`, `semantic.ts`, `accessibility-guide.md`, `localAiService.ts`, `setupLocalAiGuidedCommand.ts`, `orientationRadarService.ts`, `callPathService.ts`, `changeTracker.ts`, `diagnosticInsightService.ts`, `intentQueryService.ts`, `profileService.ts`, `localAiService.test.ts`.

---

## 🚀 New Commands, Settings & Keybindings

### 🛠 New Commands
* `codeHear.repeatLastAnnouncement`
* `codeHear.spellCurrentToken`
* `codeHear.speakBreadcrumbPath`
* `codeHear.moveFirstChild`
* `codeHear.jumpNextFunction`
* `codeHear.jumpNextClass`
* `codeHear.jumpNextLoop`
* `codeHear.jumpNextErrorNode`
* `codeHear.fileOrientationSummary`
* `codeHear.audioRadar`
* `codeHear.jumpToNextDiagnostic`
* `codeHear.explainCurrentDiagnostic`
* `codeHear.intentQuery`
* `codeHear.summarizeFunctionChangesSinceSave`
* `codeHear.speakCallPath`
* `codeHear.enterStickyCommandMode`
* `codeHear.repeatLastAction`
* `codeHear.quickContext`
* `codeHear.exportProfile`
* `codeHear.importProfile`
* `codeHear.setupLocalAiGuided`

### ⚙️ New & Expanded Settings
* `codeHear.narrationThrottleMs`
* `codeHear.punctuationStyle`
* `codeHear.autoAnnounceSyntaxIssues`
* `codeHear.autoAnnounceChangedLines`
* `codeHear.autoFileOrientationOnOpen`
* `codeHear.pushToTalkMode`
* `codeHear.screenReaderCoexistenceMode`
* `codeHear.keybindingPreset`
* `codeHear.radarEarconPatterns`
* `codeHear.phoneticSpellingEnabled`
* `codeHear.localAI.enabled`
* `codeHear.localAI.provider`
* `codeHear.localAI.baseUrl`
* `codeHear.localAI.model`
* `codeHear.localAI.timeoutMs`
* `codeHear.localAI.maxTokens`
* `codeHear.localAI.temperature`
* `codeHear.localAI.spokenNoticeEnabled`
* `codeHear.verbosityProfile` *(now supports `minimal`, `standard`, `detailed` aliases in addition to `concise`, `balanced`, `verbose`)*

### ⌨️ Keybinding Preset Behavior
* **NVDA Preset:** Binds structural and workflow commands primarily on `Ctrl+Alt` combinations on Windows and `Cmd+Ctrl` on macOS for contributed keys.
* **VoiceOver Preset:** Adds `Cmd+Ctrl` alternatives for key actions.
* Preset switch is controlled by the `codeHear.keybindingPreset` context and setting.
* *Source of truth for commands, settings, and keybindings remains `package.json`.*

---

## 🧪 Test Additions

**New unit test file:** `localAiService.test.ts`

**New test coverage includes:**
* Health fallback when service unavailable.
* Model listing response parsing.
* Timeout to deterministic request-timeout mapping.
* Deterministic failure when local AI is disabled.
* `summarizeIntentLocal` graceful degradation path.

**Verification status:**
* ✅ Compile passed
* ✅ Lint passed
* ✅ Test suite passed with 17 passing and 0 failing

---

## ✅ Manual Validation Checklist (Blind/VI Workflows)

Use the expanded matrix in `manual-validation-matrix.md` and run the following checks:

- [ ] Verify baseline context narration and repeat last announcement.
- [ ] Verify phonetic token spelling with `codeHear.spellCurrentToken`.
- [ ] Verify breadcrumb narration and first-child navigation.
- [ ] Verify `jumpNextFunction`, `jumpNextClass`, `jumpNextLoop`, `jumpNextErrorNode` behavior.
- [ ] Verify `fileOrientationSummary` and `audioRadar` narration.
- [ ] Enable `pushToTalkMode` and confirm cursor auto narration is muted while explicit commands still speak.
- [ ] Set `screenReaderCoexistenceMode` to balanced and verify reduced micro-movement chatter.
- [ ] Verify sticky mode loop and `repeatLastAction`.
- [ ] Verify `quickContext` command.
- [ ] Make unsaved edits and verify changed-line auto announcements.
- [ ] Run `summarizeFunctionChangesSinceSave` and verify risk-signal narration.
- [ ] Verify `jumpToNextDiagnostic` and `explainCurrentDiagnostic` narration.
- [ ] Verify `intentQuery` result ranking and jump or summary action.
- [ ] Verify `speakCallPath` output and confidence phrase.
- [ ] Verify `exportProfile` and `importProfile` round-trip.
- [ ] Run `setupLocalAiGuided` with local Ollama running and verify model selection persistence.
- [ ] Force local AI error states and verify deterministic fallback narration and suggested fixes.

---

## ⚠️ Known Limitations & Fallback Behavior

* **Call Path Reliability:** Call path is best-effort and confidence-based due to provider availability and symbol resolution variability.
* **Intent Query Ranking:** Ranking is heuristic first; optional local AI rerank expects parseable numeric ordering and falls back safely when parsing fails.
* **Diagnostics Insights:** Diagnostic root-cause explanations are deterministic pattern mappings, not full semantic theorem proving.
* **Local AI Constraints:** Local AI is strictly localhost-only by design; any non-local endpoint is explicitly blocked. Furthermore, Local AI *never* drives continuous cursor narration; only explicit on-demand commands invoke it.
* **Local AI Fallbacks:** If local AI is unavailable, disabled, times out, model-missing, or malformed, commands fall back to deterministic spoken summaries and include actionable guidance where possible.
* **Change Tracking Lifecycle:** Change tracking reflects unsaved in-session edits and resets completely upon save/close events.
* **Parser Dependencies:** Orientation and structural jumps depend on parser availability and language registry mappings; parse failures trigger explicit fallback narration instead of silent failure.