import type { GrammarBook } from "./types";

export function createDefaultGrammar(): GrammarBook {
  return {
    fallbacks: {
      default: "{type}",
      unknown: "Code block",
      error: "Syntax incomplete",
      missingParser: "No parser configured"
    },
    shared: {
      function: "Function {name} taking {args} arguments",
      method: "Method {name} taking {args} arguments",
      class: "Class {name}",
      call: "Call to {name}",
      import: "Import statement",
      export: "Export statement",
      conditional: "Conditional block",
      loop: "Loop block",
      list: "List with {count} items",
      object: "Object with {count} entries",
      assignment: "Assignment",
      return: "Return statement",
      comment: "Comment",
      block: "Code block spanning {lines} lines"
    },
    languages: {
      javascript: {
        aliases: {
          function_declaration: "function",
          method_definition: "method",
          class_declaration: "class",
          call_expression: "call",
          import_statement: "import",
          export_statement: "export",
          if_statement: "conditional",
          switch_statement: "conditional",
          ternary_expression: "conditional",
          for_statement: "loop",
          while_statement: "loop",
          do_statement: "loop",
          array: "list",
          object: "object",
          pair: "assignment",
          lexical_declaration: "assignment",
          variable_declarator: "assignment",
          return_statement: "return",
          comment: "comment"
        },
        templates: {
          jsx_element: "JSX element {name}",
          arrow_function: "Arrow function taking {args} arguments"
        }
      },
      typescript: {
        aliases: {
          function_declaration: "function",
          method_definition: "method",
          class_declaration: "class",
          call_expression: "call",
          import_statement: "import",
          export_statement: "export",
          if_statement: "conditional",
          switch_statement: "conditional",
          for_statement: "loop",
          while_statement: "loop",
          do_statement: "loop",
          array: "list",
          object: "object",
          lexical_declaration: "assignment",
          variable_declarator: "assignment",
          return_statement: "return",
          interface_declaration: "class",
          comment: "comment"
        },
        templates: {
          arrow_function: "Arrow function taking {args} arguments"
        }
      },
      tsx: {
        aliases: {
          function_declaration: "function",
          method_definition: "method",
          class_declaration: "class",
          call_expression: "call",
          if_statement: "conditional",
          for_statement: "loop",
          while_statement: "loop",
          array: "list",
          object: "object",
          return_statement: "return",
          lexical_declaration: "assignment"
        },
        templates: {
          jsx_element: "JSX element {name}",
          jsx_self_closing_element: "JSX element {name}"
        }
      },
      python: {
        aliases: {
          function_definition: "function",
          class_definition: "class",
          call: "call",
          import_statement: "import",
          import_from_statement: "import",
          if_statement: "conditional",
          elif_clause: "conditional",
          else_clause: "conditional",
          for_statement: "loop",
          while_statement: "loop",
          list: "list",
          dictionary: "object",
          assignment: "assignment",
          return_statement: "return",
          comment: "comment"
        }
      },
      java: {
        aliases: {
          method_declaration: "method",
          class_declaration: "class",
          method_invocation: "call",
          import_declaration: "import",
          if_statement: "conditional",
          for_statement: "loop",
          enhanced_for_statement: "loop",
          while_statement: "loop",
          local_variable_declaration: "assignment",
          return_statement: "return",
          block: "block"
        }
      }
    }
  };
}
