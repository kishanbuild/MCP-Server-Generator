import { describe, it, expect } from "vitest";
import {
  resolveContainedPath,
  sanitizeEnvValue,
  sanitizeServerName,
  validateRcUrl,
} from "../src/core/security.js";

describe("core security helpers", () => {
  it("validates generated server names and blocks traversal", () => {
    expect(sanitizeServerName("onboarding-bot_1")).toBe("onboarding-bot_1");
    expect(() => sanitizeServerName("../evil")).toThrow();
    expect(() => sanitizeServerName("bad name; rm -rf")).toThrow();
  });

  it("strips newlines and control chars from .env values", () => {
    expect(sanitizeEnvValue("tok123\nNODE_OPTIONS=--eval")).toBe(
      "tok123NODE_OPTIONS=--eval",
    );
    expect(sanitizeEnvValue("user\r\n")).toBe("user");
  });

  it("validates Rocket.Chat URLs strictly for http/https", () => {
    expect(validateRcUrl("https://chat.example.com/")).toBe(
      "https://chat.example.com",
    );
    expect(validateRcUrl("http://localhost:3000")).toBe("http://localhost:3000");
    expect(() => validateRcUrl("javascript:alert(1)")).toThrow();
    expect(() => validateRcUrl("not-a-url")).toThrow();
  });

  it("blocks directory traversal outside output root", () => {
    const inside = resolveContainedPath("/tmp/rc-out", "src/tools/send.ts");
    expect(inside).toBe("/tmp/rc-out/src/tools/send.ts");
    expect(() =>
      resolveContainedPath("/tmp/rc-out", "../../etc/passwd"),
    ).toThrow("Path traversal blocked");
  });
});
