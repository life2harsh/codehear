# CodeHear Requirements

## 1. What this is

CodeHear is a VS Code extension that helps blind and visually impaired developers understand code structure through sound.

Instead of reading code like flat text, CodeHear should let the user hear:
- where they are
- what block they are inside
- how code is structured
- what they can jump to next

The core idea is to break the "linearity trap":
- normal screen readers read code one character/line at a time
- CodeHear should expose structure, not just text

## 2. Problem statement

Current accessibility tools are strong at reading text, but weak at representing code structure.

That creates a few real problems:
- users have to listen to too much low-value syntax
- nested logic is mentally expensive to reconstruct
- moving around a file is slow
- React/Python/JS nesting becomes painful
- users know the text, but not the shape

In short:
- sighted developers can scan code shape instantly
- blind developers often have to rebuild that shape in their heads line by line

## 3. Product goal

Build a structural navigation engine for code that is:
- local-first
- language-independent in design
- fast enough for live editor use
- simple enough to demo in a hackathon

The product should feel like:
- "listen to the logic, not the lines"
- "hear the tree, not just the text"

## 4. Users

- blind developers
- visually impaired developers
- keyboard-first developers who benefit from structural navigation

## 5. Main user need

The user wants to move through code semantically, not linearly.

They should be able to:
- hear what construct the cursor is inside
- jump to parent/child/sibling structures
- select meaningful blocks quickly
- get short summaries of what a code block is doing

## 6. Core product idea

CodeHear should:
- parse source code with Tree-sitter
- build an AST for the active file
- map AST node types to human-friendly spoken descriptions
- play small audio cues for navigation/context
- support structural movement through hotkeys

Important principle:
- solve "all languages" with architecture, not hardcoded rules

## 7. Scope for hackathon MVP

### In scope
- VS Code extension
- Tree-sitter integration
- support for a small set of preloaded languages
- generic JSON-driven abstraction layer
- cursor tracking
- node resolution at cursor
- spoken structural feedback
- short sound cues
- structural hotkeys
- graceful handling of invalid code
- optional local AI summary command

### Out of scope for MVP
- full support for 50+ languages in polished form
- custom TTS engine
- cloud APIs
- full screen-reader replacement
- advanced workspace-wide refactoring
- perfect semantic understanding across all grammars

## 8. MVP demo story

The demo should be simple and memorable.

Expected judge experience:
- no complex UI first
- ask judges to listen
- move through a React or Python file
- cursor move gives a short cue + spoken context
- entering function gives a distinct cue + function summary
- hotkey selects full block and announces selection

Example output:
- "Inside array 'users', item 3 of 5."
- "Function 'calculateTotal' taking 2 arguments."
- "Selected function block 'calculateTotal', 14 lines."

Success condition:
- a person can understand the shape of a file by sound alone

## 9. Functional requirements

### FR-1 Active editor integration
The extension must:
- detect the currently active editor
- detect the current document language
- react when the text selection/cursor changes

### FR-2 Multi-language parsing
The system must:
- use Tree-sitter parsers
- load parser binaries dynamically based on VS Code language ID
- support at least 2-5 languages in the hackathon build

Suggested first languages:
- JavaScript / TypeScript
- Python
- Java
- C++
- maybe Golang or Rust if time allows

### FR-3 Unified AST abstraction layer
The system must:
- translate raw AST node types into human-friendly descriptions
- use a config-driven mapping file like `grammar.json`
- avoid language-specific logic in the core audio engine when possible

The abstraction layer should support:
- aliases
- templates
- fallback behavior
- per-language overrides when unavoidable

Example:
- `function_declaration` -> "Function {name}"
- `function_definition` -> same shared function template
- `ERROR` -> "Syntax incomplete"

### FR-4 Cursor-to-node resolution
When the cursor changes, the system must:
- map editor position to Tree-sitter position
- locate the deepest relevant AST node at that position
- decide what information is worth speaking

This should use debounce so the extension does not spam speech while arrow keys are being held.

### FR-5 Audio feedback
The system must provide:
- speech output
- short sound cues before or with speech

Speech should describe:
- current construct
- function/class/block names when available
- relative location where useful

Sound cues should indicate:
- generic movement
- entering a deeper structure
- selecting a block
- maybe errors/syntax incomplete

### FR-6 Interruptible speech
The audio engine must:
- stop old speech before new speech begins
- prevent queue stacking
- remain usable during rapid navigation

This is mandatory. Overlapping speech will ruin the demo.

### FR-7 Structural navigation hotkeys
The extension should expose commands for:
- move to parent node
- move to next sibling
- move to previous sibling
- move to first child if feasible
- select current structural block

These commands should:
- move the cursor or selection in the editor
- trigger speech/audio feedback

### FR-8 Graceful degradation
If a node type is not mapped, the system should:
- fall back to a generic description
- or read a compact raw label/text snippet
- never fail silently

If parsing encounters invalid code:
- system should not crash
- system should announce a useful fallback like "Syntax incomplete"

### FR-9 Optional AI command
The AI feature must be optional and not part of the critical path.

Suggested command:
- `CodeHear: Summarize Intent`

Behavior:
- user selects code or current block
- local model generates a short explanation
- summary is spoken aloud

AI requirement:
- fully local
- no cloud dependency
- cached after first download/load

## 10. Non-functional requirements

### NFR-1 Performance
- parsing should feel responsive in normal coding flow
- editor UI must not visibly freeze
- speech should trigger with low latency
- should work acceptably on files up to at least several thousand lines

### NFR-2 Reliability
- extension should not crash on broken/incomplete code
- missing parser should fail gracefully
- unknown node mappings should degrade gracefully

### NFR-3 Privacy
- core product must be 100% local
- no code should leave the machine
- optional AI should also run locally if included

### NFR-4 Accessibility
- full keyboard usability
- minimal visual dependency
- spoken messages must be short and clear
- avoid overwhelming the user with too much detail

### NFR-5 Extensibility
- adding a language should mostly be data/config work
- parser and audio logic should stay decoupled

## 11. Technical architecture requirements

### 11.1 Platform
- VS Code extension
- TypeScript preferred for speed of development

### 11.2 Parsing layer
- use `web-tree-sitter`
- preload parser WASM files in a `/parsers` folder
- dynamic parser lookup by language ID

### 11.3 Abstraction layer
- use a central `grammar.json`
- support:
  - shared templates
  - aliases
  - language-specific overrides
  - fallback templates

### 11.4 Audio layer
- use native/offline speech, likely via `say`
- use a simple audio player for `.wav` cues
- implement singleton/interruptible behavior

### 11.5 AI layer
- use `transformers.js`
- run a small quantized local model
- only enable via command

## 12. Assumptions

- VS Code extension runtime can load Tree-sitter WASM correctly
- pre-downloaded parser binaries are available
- local audio/speech works on the demo machine
- optional local model is either pre-cached or small enough to load in time

## 13. Constraints

### Hard constraints
- 12-hour hackathon timeline
- demo must be stable
- internet may be unreliable
- packaging must not become too large/heavy

### Strategic constraints
- do not hardcode 50 languages
- do not make AI the core engine
- do not depend on cloud APIs
- do not spend too long on UI polish over core loop

## 14. Risks

### Risk 1: Tree-sitter WASM setup issues
This is the biggest implementation risk.

Mitigation:
- test loader first
- keep a fallback parser strategy ready
- prove one language early

### Risk 2: speech overlap
If speech stacks, usability collapses.

Mitigation:
- singleton audio manager
- stop current speech before new speech
- debounce selection events

### Risk 3: abstraction layer oversimplification
Different languages use different node names for similar constructs.

Mitigation:
- use aliases/shared templates
- support language-specific mappings when needed

### Risk 4: AI distraction
Local LLM work can eat time and hurt core stability.

Mitigation:
- make AI strictly optional
- only add after parser + navigation + audio are working

### Risk 5: demo machine instability
Audio/model/parser behavior may differ on the demo laptop.

Mitigation:
- pre-cache assets
- test offline
- keep a minimal demo path ready

## 15. Prioritization

### P0: must have
- one working language parser
- cursor to AST node resolution
- spoken node feedback
- interruptible speech
- one or two structural hotkeys

### P1: should have
- 2-5 language parsers
- grammar.json abstraction
- sound cues
- graceful invalid-code handling

### P2: nice to have
- more structural commands
- better phrases
- local AI summary
- better demo polish

## 16. 12-hour build plan

### Hours 0-2
- scaffold extension
- load one parser
- print current node type to console

### Hours 2-4
- wire selection change listener
- resolve cursor to node
- prototype grammar mapping

### Hours 4-6
- get speech working
- make it interruptible
- announce current node

### Hours 6-9
- add abstraction layer
- add more languages
- handle invalid code and fallbacks

### Hours 9-12
- add structural hotkeys
- add sound cues
- polish demo
- add optional AI only if core loop is done

## 17. Success metrics

For the hackathon, success means:
- demo runs without crashing
- user can navigate a file by structure
- judges understand why the architecture scales
- the extension feels local, fast, and intentional

Nice measurable outcomes:
- speech starts quickly after cursor settles
- structural commands work on live code
- unknown nodes still produce useful output
- at least 2 languages work in the demo

## 18. Judge-facing engineering narrative

When asked "why this is strong engineering", the answer is:
- we solved language scaling through abstraction, not brute force
- we used deterministic parsing for the core navigation engine
- we added graceful degradation instead of brittle assumptions
- we kept everything local for privacy, reliability, and low latency
- AI is optional polish, not fake core logic

## 19. PPT / storytelling requirements

The deck should communicate:
- the problem simply
- the architecture clearly
- the scaling story confidently
- the demo experience memorably

Slides should emphasize:
- the linearity trap
- parse logic, not text
- unified AST abstraction
- local-first architecture
- optional local AI as cherry on top

## 20. Suggested tagline ideas

- CodeHear: Break the Line. Hear the Tree.
- CodeHear: Escape the Linearity Trap.
- CodeHear: Listen to the Logic, Not the Lines.
- CodeHear: Structural Awareness for a Flat-Text World.
- CodeHear: Navigate the Logic.

## 21. Easy summary

CodeHear helps blind developers understand code structure through sound.

Instead of forcing users to listen line by line, it parses the code, understands the structure, and speaks meaningful context like functions, blocks, and nesting. It works locally, scales across languages through a config-driven parser layer, and can optionally use a local AI model to summarize intent.
