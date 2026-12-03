import { resolve, sep } from "path";

const SERVER_NAME_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;

/**
 * Sanitize and validate a generated MCP server name to prevent path traversal
 * or malformed package identifiers.
 */
export function sanitizeServerName(raw: string): string {
  const cleaned = raw.trim();
  if (!SERVER_NAME_PATTERN.test(cleaned)) {
    throw new Error(
      `Invalid server name "${raw}". Use 1-64 characters matching [a-zA-Z0-9_-].`,
    );
  }
  return cleaned;
}

/**
 * Strip newline and control characters so user-supplied values cannot inject
 * extra keys into generated `.env` files.
 */
export function sanitizeEnvValue(raw: string): string {
  return raw.replace(/[\r\n\u0000]/g, "").trim();
}

/**
 * Validate a Rocket.Chat server URL (must be http:// or https:// without whitespace/control chars).
 */
export function validateRcUrl(raw: string): string {
  const cleaned = sanitizeEnvValue(raw);
  let parsed: URL;
  try {
    parsed = new URL(cleaned);
  } catch {
    throw new Error(`Invalid Rocket.Chat URL: "${raw}"`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(
      `Unsupported URL protocol "${parsed.protocol}". Use http:// or https://.`,
    );
  }
  return cleaned.replace(/\/+$/, "");
}

/**
 * Resolve `relativePath` inside `rootDir` and reject directory traversal escapes.
 */
export function resolveContainedPath(
  rootDir: string,
  relativePath: string,
): string {
  const absRoot = resolve(rootDir);
  const absTarget = resolve(absRoot, relativePath);
  if (absTarget !== absRoot && !absTarget.startsWith(absRoot + sep)) {
    throw new Error(
      `Path traversal blocked: "${relativePath}" escapes "${absRoot}"`,
    );
  }
  return absTarget;
}
