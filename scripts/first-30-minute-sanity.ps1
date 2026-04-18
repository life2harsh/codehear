$ErrorActionPreference = 'Stop'

Write-Host "[CodeHear] Starting first 30-minute sanity checks..." -ForegroundColor Cyan

if (-not (Test-Path "package.json")) {
  throw "Run this script from the CodeHear project root."
}

Write-Host "[1/7] Installing dependencies" -ForegroundColor Yellow
npm install

Write-Host "[2/7] Compiling TypeScript" -ForegroundColor Yellow
npm run compile

Write-Host "[3/7] Running unit/smoke tests" -ForegroundColor Yellow
npm test

Write-Host "[4/7] Verifying Tree-sitter runtime wasm" -ForegroundColor Yellow
$runtimeWasm = Join-Path (Join-Path "node_modules" "web-tree-sitter") "tree-sitter.wasm"
if (-not (Test-Path $runtimeWasm)) {
  $runtimeWasm = Join-Path (Join-Path (Join-Path "node_modules" "web-tree-sitter") "lib") "tree-sitter.wasm"
}
if (-not (Test-Path $runtimeWasm)) {
  throw "Tree-sitter runtime wasm not found."
}
Write-Host "Runtime wasm: $runtimeWasm" -ForegroundColor Green

Write-Host "[5/7] Verifying grammar wasm files" -ForegroundColor Yellow
$required = @(
  @{ package = 'tree-sitter-javascript'; wasm = 'tree-sitter-javascript.wasm' },
  @{ package = 'tree-sitter-typescript'; wasm = 'tree-sitter-typescript.wasm' },
  @{ package = 'tree-sitter-typescript'; wasm = 'tree-sitter-tsx.wasm' },
  @{ package = 'tree-sitter-python'; wasm = 'tree-sitter-python.wasm' },
  @{ package = 'tree-sitter-java'; wasm = 'tree-sitter-java.wasm' },
  @{ package = 'tree-sitter-c'; wasm = 'tree-sitter-c.wasm' },
  @{ package = 'tree-sitter-cpp'; wasm = 'tree-sitter-cpp.wasm' },
  @{ package = 'tree-sitter-go'; wasm = 'tree-sitter-go.wasm' },
  @{ package = 'tree-sitter-rust'; wasm = 'tree-sitter-rust.wasm' }
)

foreach ($entry in $required) {
  $candidateA = Join-Path (Join-Path "node_modules" $entry.package) $entry.wasm
  $candidateB = Join-Path (Join-Path (Join-Path "node_modules" $entry.package) "dist") $entry.wasm
  if ((-not (Test-Path $candidateA)) -and (-not (Test-Path $candidateB))) {
    throw "Missing grammar wasm: $($entry.package)/$($entry.wasm)"
  }
}
Write-Host "Grammar wasm checks passed." -ForegroundColor Green

Write-Host "[6/7] Optional local Ollama readiness check" -ForegroundColor Yellow
try {
  $ollama = Invoke-RestMethod -Method Get -Uri "http://127.0.0.1:11434/api/tags" -TimeoutSec 3
  $count = if ($ollama.models) { $ollama.models.Count } else { 0 }
  Write-Host "Ollama reachable. Installed models: $count" -ForegroundColor Green
} catch {
  Write-Host "Ollama not reachable (optional). Local summarize command will fail until service is running." -ForegroundColor DarkYellow
}

Write-Host "[7/7] Next manual validation" -ForegroundColor Yellow
Write-Host "1. Press F5 in VS Code to launch extension host." -ForegroundColor White
Write-Host "2. Open sample files for JavaScript/JSX, TypeScript/TSX, Python, Java, C, C++, Go, and Rust." -ForegroundColor White
Write-Host "3. Move cursor and run CodeHear commands from Command Palette." -ForegroundColor White

Write-Host "[CodeHear] Sanity checks complete." -ForegroundColor Cyan
