# CodeHear Troubleshooting

## 1) WASM file path mismatch in extension package

Symptoms:
- narration says parser unavailable,
- diagnostics output mentions wasm not found.

Checks:
- open CodeHear Diagnostics output channel,
- verify resolved path for runtime wasm and grammar wasm.

Fix:
- confirm parser package is installed,
- confirm expected wasm filename in `config/languageRegistry.json`,
- run `npm install` again,
- package extension and inspect VSIX includes `node_modules` wasm files.

## 2) Parser loading failures

Symptoms:
- unsupported or parser-init failures for supported language IDs.

Checks:
- confirm active editor `languageId`,
- ensure language exists in registry config,
- check parser package names and wasm filename.

Fix:
- align registry entry with exact package name,
- update alias group if incorrect,
- restart Extension Host after dependency/config changes.

## 3) No narration while moving cursor

Symptoms:
- commands run but no audio,
- no spoken context.

Checks:
- verify `codeHear.speechBackend` is not `none`,
- check `codeHear.debounceMs` is reasonable,
- inspect diagnostics for parse-status fallback.

Fix:
- set backend to `auto` first,
- test with JS/Python sample file,
- ensure file size is below `codeHear.maxFileSizeBytes`.

## 4) Audio backend issues

### Windows (PowerShell SAPI)

Symptoms:
- process spawn errors or speech timeout warnings.

Fix:
- run PowerShell manually:
  `Add-Type -AssemblyName System.Speech`
- verify local policy allows running basic PowerShell commands.

### macOS (`say`)

Fix:
- run `say "CodeHear test"` in terminal.

### Linux (`espeak`)

Fix:
- install `espeak` and test `espeak "CodeHear test"`.

## 5) Earcon not playing

Symptoms:
- narration works but cue sounds do not play.

Checks:
- enable `codeHear.enableEarcons`,
- verify local path settings:
  - `codeHear.earconTickPath`
  - `codeHear.earconPopPath`
  - `codeHear.earconSwooshPath`
- confirm files exist.

Fix:
- use absolute file paths,
- test file playback with OS player command.

## 6) Invalid syntax crashes or broken narration

Expected behavior:
- CodeHear should narrate syntax incomplete state and continue.

If not:
- check diagnostics for thrown exceptions,
- verify `codeHear.syntaxIncompletePhrase` is configured,
- ensure parser packages match runtime ABI.

## 7) Local Ollama command fails

Command: `codeHear.summarizeIntentLocal`

### Service not running

Symptom:
- endpoint not found / connection errors.

Fix:
- start Ollama service locally,
- verify endpoint with:
  `curl http://127.0.0.1:11434/api/tags`

### Model missing

Symptom:
- model not found.

Fix:
- pull model:
  `ollama pull <model>`
- set `codeHear.ollamaModel` to installed model.

### Timeout

Symptom:
- timeout error from command.

Fix:
- increase `codeHear.ollamaTimeoutMs`,
- reduce code excerpt size if needed,
- test Ollama server load.

### Privacy guard blocks endpoint

Symptom:
- error saying remote endpoints blocked.

Fix:
- set `codeHear.ollamaEndpoint` to localhost/127.0.0.1/::1 only.

## 8) Diagnostics and recovery workflow

1. Enable `codeHear.enableDiagnostics`.
2. Reproduce issue in minimal JS/Python snippet.
3. Capture diagnostics output.
4. Validate config JSON files are parseable.
5. Re-run:
   - `npm run compile`
   - `npm test`
