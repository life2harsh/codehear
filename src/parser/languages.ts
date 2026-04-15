export interface LanguageSpec {
  key: string;
  ids: string[];
  wasmFile: string;
}

const specs: LanguageSpec[] = [
  {
    key: "javascript",
    ids: ["javascript"],
    wasmFile: "tree-sitter-javascript.wasm"
  },
  {
    key: "typescript",
    ids: ["typescript"],
    wasmFile: "tree-sitter-typescript.wasm"
  },
  {
    key: "tsx",
    ids: ["typescriptreact", "javascriptreact", "tsx"],
    wasmFile: "tree-sitter-tsx.wasm"
  },
  {
    key: "python",
    ids: ["python"],
    wasmFile: "tree-sitter-python.wasm"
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

export function allLanguageSpecs(): LanguageSpec[] {
  return [...specs];
}
