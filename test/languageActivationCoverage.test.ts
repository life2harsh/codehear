import { strict as assert } from "node:assert";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { Logger } from "../src/diagnostics/logger";
import { ConfigLoader } from "../src/config/configLoader";

describe("language activation coverage", () => {
  it("includes activation events for all configured registry language IDs", () => {
    const repoRoot = process.cwd();

    const packageJson = JSON.parse(
      fs.readFileSync(path.join(repoRoot, "package.json"), "utf-8"),
    ) as { activationEvents?: string[] };

    const registry = JSON.parse(
      fs.readFileSync(path.join(repoRoot, "config", "languageRegistry.json"), "utf-8"),
    ) as {
      languages?: Array<{ languageId?: string }>;
    };

    const activationLanguageIds = new Set(
      (packageJson.activationEvents ?? [])
        .filter((entry) => entry.startsWith("onLanguage:"))
        .map((entry) => entry.slice("onLanguage:".length)),
    );

    const registryLanguageIds = (registry.languages ?? [])
      .map((entry) => entry.languageId)
      .filter((id): id is string => Boolean(id));

    const missing = registryLanguageIds.filter((id) => !activationLanguageIds.has(id));

    assert.deepEqual(
      missing,
      [],
      `Missing activation events for configured language IDs: ${missing.join(", ")}`,
    );
  });

  it("includes node alias mappings for all configured alias groups", () => {
    const repoRoot = process.cwd();

    const registry = JSON.parse(
      fs.readFileSync(path.join(repoRoot, "config", "languageRegistry.json"), "utf-8"),
    ) as {
      languages?: Array<{ aliasGroup?: string }>;
    };

    const aliasMappings = JSON.parse(
      fs.readFileSync(path.join(repoRoot, "config", "nodeAliasMappings.json"), "utf-8"),
    ) as Record<string, unknown>;

    const configuredAliasGroups = Array.from(
      new Set(
        (registry.languages ?? [])
          .map((entry) => entry.aliasGroup)
          .filter((group): group is string => Boolean(group)),
      ),
    ).sort();

    const missingAliasGroups = configuredAliasGroups.filter((group) => !(group in aliasMappings));

    assert.deepEqual(
      missingAliasGroups,
      [],
      `Missing node alias mappings for configured alias groups: ${missingAliasGroups.join(", ")}`,
    );
  });

  it("keeps fallback language registry aligned with configured language IDs", () => {
    const repoRoot = process.cwd();

    const configuredRegistry = JSON.parse(
      fs.readFileSync(path.join(repoRoot, "config", "languageRegistry.json"), "utf-8"),
    ) as {
      languages?: Array<{ languageId?: string; aliasGroup?: string }>;
    };

    const configuredLanguageIds = (configuredRegistry.languages ?? [])
      .map((entry) => entry.languageId)
      .filter((id): id is string => Boolean(id))
      .sort();

    const tempExtensionPath = fs.mkdtempSync(path.join(os.tmpdir(), "codehear-config-loader-test-"));
    try {
      const loader = new ConfigLoader(tempExtensionPath, new Logger());
      const runtime = loader.load();
      const fallbackLanguageIds = runtime.languageRegistry.languages.map((entry) => entry.languageId).sort();
      const configuredAliasGroups = Array.from(
        new Set(
          (configuredRegistry.languages ?? [])
            .map((entry) => entry.aliasGroup)
            .filter((group): group is string => Boolean(group)),
        ),
      ).sort();
      const fallbackAliasGroups = Object.keys(runtime.nodeAliases).sort();
      const missingFallbackAliasGroups = configuredAliasGroups.filter(
        (group) => !fallbackAliasGroups.includes(group),
      );

      assert.deepEqual(
        fallbackLanguageIds,
        configuredLanguageIds,
        "ConfigLoader fallback language registry is out of sync with config/languageRegistry.json",
      );
      assert.deepEqual(
        missingFallbackAliasGroups,
        [],
        `ConfigLoader fallback node aliases are missing configured alias groups: ${missingFallbackAliasGroups.join(", ")}`,
      );
    } finally {
      fs.rmSync(tempExtensionPath, { recursive: true, force: true });
    }
  });
});
