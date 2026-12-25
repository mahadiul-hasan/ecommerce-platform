import { AppError } from "./errors";

/**
 * Environment config loader with validation. Services declare the variables
 * they need; missing/invalid values fail fast at startup with a clear list.
 * Secrets come from the environment only — never from code or committed files.
 *
 * Example:
 *   const config = loadConfig({
 *     PORT: { type: "number", default: 50052 },
 *     DATABASE_URL: { type: "string", required: true },
 *     LOG_LEVEL: { type: "enum", values: ["debug","info","warn","error"], default: "info" },
 *   });
 */
export type ConfigField =
  | { type: "string"; required?: boolean; default?: string }
  | { type: "number"; required?: boolean; default?: number }
  | { type: "boolean"; required?: boolean; default?: boolean }
  | { type: "enum"; values: readonly string[]; required?: boolean; default?: string };

export type ConfigSchema = Record<string, ConfigField>;

type FieldValue<F extends ConfigField> = F extends { type: "number" }
  ? number
  : F extends { type: "boolean" }
    ? boolean
    : string;

export type LoadedConfig<S extends ConfigSchema> = {
  [K in keyof S]: FieldValue<S[K]>;
};

export function loadConfig<S extends ConfigSchema>(
  schema: S,
  env: NodeJS.ProcessEnv = process.env,
): LoadedConfig<S> {
  const problems: string[] = [];
  const result: Record<string, unknown> = {};

  for (const [key, field] of Object.entries(schema)) {
    const raw = env[key];
    if (raw === undefined || raw === "") {
      if (field.default !== undefined) {
        result[key] = field.default;
      } else if (field.required) {
        problems.push(`${key} is required but not set`);
      }
      continue;
    }
    switch (field.type) {
      case "string":
        result[key] = raw;
        break;
      case "number": {
        const value = Number(raw);
        if (!Number.isFinite(value)) problems.push(`${key} must be a number, got "${raw}"`);
        else result[key] = value;
        break;
      }
      case "boolean":
        if (["true", "1", "yes"].includes(raw.toLowerCase())) result[key] = true;
        else if (["false", "0", "no"].includes(raw.toLowerCase())) result[key] = false;
        else problems.push(`${key} must be a boolean, got "${raw}"`);
        break;
      case "enum":
        if (!field.values.includes(raw)) {
          problems.push(`${key} must be one of ${field.values.join(", ")}, got "${raw}"`);
        } else result[key] = raw;
        break;
    }
  }

  if (problems.length > 0) {
    throw new AppError(
      "INTERNAL_ERROR",
      `Invalid configuration:\n- ${problems.join("\n- ")}`,
    );
  }
  return result as LoadedConfig<S>;
}
