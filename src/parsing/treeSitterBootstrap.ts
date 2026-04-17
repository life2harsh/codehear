import * as fs from "node:fs";
import * as path from "node:path";
import { Parser } from "web-tree-sitter";
import { Logger } from "../diagnostics/logger";

let initialized = false;
let runtimeWasmPathCache: string | undefined;

const resolvePackageRootFromEntry = (entryPath: string): string => {
  let current = path.dirname(entryPath);

  while (current !== path.dirname(current)) {
    const packageJsonPath = path.join(current, "package.json");
    if (fs.existsSync(packageJsonPath)) {
      return current;
    }

    current = path.dirname(current);
  }

  const rootPackageJsonPath = path.join(current, "package.json");
  if (fs.existsSync(rootPackageJsonPath)) {
    return current;
  }

  throw new Error(`Unable to resolve package root from entry path: ${entryPath}`);
};

const resolveRuntimeWasmPath = (): string => {
  if (runtimeWasmPathCache) {
    return runtimeWasmPathCache;
  }

  const packageEntry = require.resolve("web-tree-sitter");
  const packageRoot = resolvePackageRootFromEntry(packageEntry);
  const candidates = [
    path.join(packageRoot, "tree-sitter.wasm"),
    path.join(packageRoot, "lib", "tree-sitter.wasm"),
    path.join(path.dirname(packageEntry), "tree-sitter.wasm"),
    path.join(path.dirname(packageEntry), "lib", "tree-sitter.wasm"),
  ];

  const match = candidates.find((candidate) => fs.existsSync(candidate));
  if (!match) {
    throw new Error("CodeHear could not locate web-tree-sitter runtime wasm file.");
  }

  runtimeWasmPathCache = match;
  return runtimeWasmPathCache;
};

export const initializeTreeSitterRuntime = async (logger: Logger): Promise<void> => {
  if (initialized) {
    return;
  }

  const runtimeWasmPath = resolveRuntimeWasmPath();
  logger.info(`Initializing Tree-sitter runtime from ${runtimeWasmPath}`);

  await Parser.init({
    locateFile: () => runtimeWasmPath,
  });

  initialized = true;
};
