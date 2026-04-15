export interface LanguageSpec {
  key: string;
  ids: string[];
  wasmFile: string;
  packageName?: string;
}

const specs: LanguageSpec[] = [
  {
    key: "javascript",
    ids: ["javascript"],
    wasmFile: "tree-sitter-javascript.wasm",
    packageName: "@lumis-sh/wasm-javascript"
  },
  {
    key: "typescript",
    ids: ["typescript"],
    wasmFile: "tree-sitter-typescript.wasm",
    packageName: "@lumis-sh/wasm-typescript"
  },
  {
    key: "tsx",
    ids: ["typescriptreact", "javascriptreact", "tsx"],
    wasmFile: "tree-sitter-tsx.wasm",
    packageName: "@lumis-sh/wasm-tsx"
  },
  {
    key: "python",
    ids: ["python"],
    wasmFile: "tree-sitter-python.wasm",
    packageName: "@lumis-sh/wasm-python"
  },
  {
    key: "java",
    ids: ["java"],
    wasmFile: "tree-sitter-java.wasm"
  }
];

export function findLanguageSpec(languageId: string): LanguageSpec | undefined {
  return specs.find((spec) => spec.ids.includes(languageId));
}

export function resolveLanguageKey(languageId: string): string {
  return findLanguageSpec(languageId)?.key ?? languageId;
}

export function allLanguageSpecs(): LanguageSpec[] {
  return [...specs];
}
