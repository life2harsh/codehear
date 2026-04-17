# CodeHear Manual Validation Matrix

## Matrix

| Language | Feature | Steps | Expected narration / behavior |
| --- | --- | --- | --- |
| JavaScript | Cursor narration in function | Open JS file, place cursor in function body | "Function [name] taking [n] arguments" + parent/sibling/range depending profile |
| JavaScript | `moveParent` | Place cursor inside nested if block, run command | Cursor moves to parent AST node start and speaks updated context |
| JavaScript | `moveNextSibling` / `movePreviousSibling` | Place cursor on first/last sibling and run command | Moves when sibling exists, edge says no next/previous sibling |
| JavaScript | `selectCurrentBlock` | Place cursor in function and run command | Selection spans node range and speaks selected block phrase |
| JavaScript | Invalid syntax handling | Create incomplete expression | Narrates configured syntax incomplete phrase, no crash |
| Python | Cursor narration in function | Open Python function with indentation blocks | Structural narration with Python overlay appendix |
| Python | Parent/sibling metadata | Move between sibling statements | Item x of y metadata updates under balanced/verbose profile |
| Python | Invalid syntax handling | Incomplete `def` or colon removal | Parser fallback narration, extension remains responsive |
| TypeScript | Basic wiring | Open TS file and move cursor | Narration occurs with partial semantics and unknown-node fallback as needed |
| Java | Basic wiring | Open Java file and move cursor | Parser loads and narrates generic/known categories |
| C | Basic wiring | Open C file and move cursor | Parser loads and narrates generic/known categories |
| C++ | Basic wiring | Open CPP file and move cursor | Parser loads and narrates generic/known categories |
| Any supported | Unsupported edge config | Remove language entry temporarily and reload | Unsupported-language narration path works |
| Any supported | Large file guard | Open file larger than maxFileSizeBytes | Narrates file-too-large fallback |
| Any supported | Audio interrupt behavior | Rapidly move cursor through file | No speech overlap; new narration cancels old |
| Any supported | Earcon optional behavior | Enable earcons and set paths | Earcons play for cursor/move/select actions when file exists |
| Any supported | No active editor command | Close editors and run command | Graceful "No active editor" narration |
| Any supported | Describe current context | Run `codeHear.describeCurrentContext` | Speaks resolved semantic context |
| Any supported | Repeat last announcement | Trigger any narration, then run `codeHear.repeatLastAnnouncement` | Last phrase repeats even when anti-spam dedupe is active |
| Any supported | Spell current token | Place cursor on symbol and run `codeHear.spellCurrentToken` | Token characters are spoken (phonetic if enabled) |
| Any supported | Breadcrumb narration | Run `codeHear.speakBreadcrumbPath` in nested scope | Speaks root -> current node path |
| Any supported | First-child navigation | Run `codeHear.moveFirstChild` on a node with children | Cursor moves to first named child and narrates context |
| Any supported | Jump next function/class/loop | Run jump commands repeatedly | Cursor moves to next matching structural node or narrates clear not-found reason |
| Any supported | Jump next error node | Introduce syntax error, run `codeHear.jumpNextErrorNode` | Navigates via nearest valid ancestor and speaks syntax incomplete hint |
| Any supported | File orientation summary | Run `codeHear.fileOrientationSummary` | Speaks class/function/loop counts, diagnostics count, current section, landmarks |
| Any supported | Auto orientation on open | Enable `autoFileOrientationOnOpen`, switch files | Orientation summary auto-runs on active editor change |
| Any supported | Audio radar | Run `codeHear.audioRadar` | Speaks compact file map including nesting depth; optional earcon cues when enabled |
| Any supported | Push-to-talk mode | Enable `pushToTalkMode`, move cursor, run explicit commands | Auto cursor narration is muted; explicit commands still speak |
| Any supported | Screen-reader coexistence balanced | Set coexistence to `balanced`, move cursor rapidly | Short/noisy micro-movements are reduced |
| Any supported | Sticky command mode | Run `codeHear.enterStickyCommandMode` and execute multiple picks | Commands execute repeatedly without reopening command palette until exit |
| Any supported | Repeat last action | Run a structural command, then `codeHear.repeatLastAction` | Previous CodeHear command reruns |
| Any supported | Quick context | Run `codeHear.quickContext` | Concise location/context narration |
| Any supported | Change-aware narration | Edit file without saving and move into changed lines | "Changed line n" is spoken on entering changed regions |
| Any supported | Function changes summary | Run `codeHear.summarizeFunctionChangesSinceSave` | Speaks changed-line counts and risk hints for current function/scope |
| Any supported | Diagnostic jump mode | Run `codeHear.jumpToNextDiagnostic` | Cursor jumps to next diagnostic and speaks root-cause/fix pattern hint |
| Any supported | Diagnostic explain mode | Run `codeHear.explainCurrentDiagnostic` | Speaks deterministic explanation with optional local AI enhancement |
| Any supported | Intent query | Run `codeHear.intentQuery`, ask natural query, select result action | Ranked results are presented; user can jump or read summary |
| Any supported | Call path narration | Run `codeHear.speakCallPath` on callable symbol | Best-effort caller -> callee narration with confidence phrase |
| Any supported | Task mode switch | Run `codeHear.setTaskMode` across all 4 modes | Context key updates and mode priority narration changes |
| Any supported | Goal-driven task assistant | Run `codeHear.startTask` with bug/flow/refactor prompts | Step list is narrated and checkpoints are spoken while navigating |
| Any supported | Debug copilot loop | Run `codeHear.startDebugCopilotLoop` while paused in debugger | Diagnostic + stack + mutation + breakpoint + callstack narration sequence completes |
| Any supported | Stack frame narration | Run `codeHear.explainCurrentStackFrame` in active debug session | Current frame function/file/line are spoken with fallback when unavailable |
| Any supported | Variable mutation summary | Run `codeHear.summarizeVariableChanges` | Current-scope mutation counts are narrated |
| Any supported | Breakpoint suggestion | Run `codeHear.suggestNextBreakpoint` | Suggested line and reason are narrated |
| Any supported | Call stack breadcrumb | Run `codeHear.speakCallStackBreadcrumb` in debugger | Frame breadcrumb is spoken or adapter fallback message |
| Any supported | Repo onboarding | Run `codeHear.understandRepo` | Architecture/data-flow/hotspots/entrypoints output + narration is produced |
| Any supported | PR review mode | Run `codeHear.reviewChangedFiles` on dirty repo | Changed-file risk levels and review-first list are narrated |
| Any supported | Productivity metrics | Run `codeHear.showProductivityMetrics` after a task session | Benchmark-style metrics summary appears with chart-like bars |
| Any supported | Recent landmarks memory | Navigate around then run `codeHear.showRecentLandmarks` | Last 10 landmarks are listed and jump works |
| Any supported | Bookmark labels | Run `codeHear.addBookmarkWithLabel` then `codeHear.jumpToBookmark` | Spoken bookmark workflow works end-to-end |
| Any supported | Macro execution | Run `codeHear.runMacro` | Macro steps execute and checkpoint narration is spoken |
| Any supported | Voice/earcon personalization | Run `codeHear.selectVoicePackTheme` and speak commands | Speech pacing and earcon profile behavior updates |
| Any supported | Profile export/import | Run `codeHear.exportProfile`, then `codeHear.importProfile` | JSON profile is written and reapplied successfully |
| Any supported | Diagnostics | Enable diagnostics and exercise commands | Output channel logs parser/backend events |
| Any supported + Ollama local | Local summarize command success | Start Ollama, run command | Speaks one-sentence local summary |
| Any supported + Ollama local | Guided local AI setup | Run `codeHear.setupLocalAiGuided` | Service health is checked, model picker appears, selected model is saved |
| Any supported + Ollama local | Ollama missing model | Use unknown model and run command | Clear model-missing guidance |
| Any supported + Ollama local | Remote endpoint blocked | Set non-local endpoint and run command | Command fails with strict local-only boundary message |

## Required Accessibility QA Checklist

| Scenario | Steps | Expected |
| --- | --- | --- |
| Blind keyboard-only flow | Set keybinding preset, navigate using structural commands only | Full workflow possible without pointer interaction |
| Low-vision focus flow | Switch to `focushear`, set minimal or standard verbosity, run orientation + radar | Concise context narration with reduced clutter |
| NVDA coexistence | Enable NVDA, set coexistence mode to balanced/strict, navigate quickly | No disruptive overlap patterns, commands remain responsive |
| VoiceOver coexistence | Enable VoiceOver, use voiceover-friendly preset, run sticky mode loop | Narration remains usable with reduced collisions |
| Push-to-talk | Enable `pushToTalk`, move cursor, trigger explicit commands | Automatic narration muted, explicit narration works |
| Sticky mode speed workflow | Enter sticky mode, run repeated actions, exit via command | Repeated command loop works and exits cleanly |
| Malformed code typing flow | Introduce syntax break while typing | Syntax guidance spoken, nearest-valid navigation remains stable |
| Ollama unavailable flow | Stop Ollama, run local AI commands | Deterministic fallback + actionable fix hint spoken |
| Mode switch by voice flow | Run `codeHear.switchModeByVoice`, type/speak mode phrases | Mode switches with confirmation or disambiguation pick |
