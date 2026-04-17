# CodeHear Manual Validation Matrix

## Matrix

| Language | Feature | Steps | Expected narration / behavior |
|---|---|---|---|
| JavaScript | Cursor narration in function | Open JS file, place cursor in function body | "Function <name> taking <n> arguments" + parent/sibling/range depending profile |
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
| Any supported | Diagnostics | Enable diagnostics and exercise commands | Output channel logs parser/backend events |
| Any supported + Ollama local | Local summarize command success | Start Ollama, run command | Speaks one-sentence local summary |
| Any supported + Ollama local | Ollama missing model | Use unknown model and run command | Clear model-missing guidance |
| Any supported + Ollama local | Remote endpoint blocked | Set non-local endpoint and run command | Command fails with strict local-only boundary message |
