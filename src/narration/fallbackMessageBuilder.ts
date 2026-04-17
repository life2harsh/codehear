import { NarrationTemplateConfig } from "../config/types";
import { ParseContext } from "../types/semantic";

export const buildParseFallbackMessage = (
  parseContext: ParseContext,
  templates: NarrationTemplateConfig,
  explicitMessage?: string,
): string => {
  if (explicitMessage) {
    return explicitMessage;
  }

  if (parseContext.status === "unsupported-language") {
    const template = templates.suffixTemplates.unsupported ?? "Language {{languageId}} is not supported in CodeHear yet.";
    return template.replace("{{languageId}}", parseContext.languageId);
  }

  if (parseContext.status === "empty-document") {
    return templates.suffixTemplates.empty ?? "Document is empty.";
  }

  if (parseContext.status === "file-too-large") {
    return templates.suffixTemplates.tooLarge ?? "File too large for low-latency narration.";
  }

  if (parseContext.error?.message) {
    return `CodeHear parser issue: ${parseContext.error.message}`;
  }

  return "CodeHear could not build structural context.";
};
