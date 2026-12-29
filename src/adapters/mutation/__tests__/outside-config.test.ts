import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { outsideImport } from "../outside-config.js";

let root: string;
let cwd: string;

beforeEach(() => {
	root = mkdtempSync(path.join(tmpdir(), "decoy-outside-"));
	cwd = path.join(root, "packages", "lib");
	mkdirSync(path.join(cwd, "src"), { recursive: true });
	writeFileSync(path.join(root, "vitest.shared.ts"), "export default {};\n");
	writeFileSync(path.join(root, "packages", "lib", "helper.ts"), "");
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("outsideImport", () => {
	// As Vite 7 (esbuild), Vite 8 (Rolldown) and Node print it.
	it.each([
		'vitest.config.ts:3:19: ERROR: Could not resolve "../../vitest.shared.js"',
		"[UNRESOLVED_IMPORT] Could not resolve '../../vitest.shared.js' in vitest.config.ts",
		"Cannot find module '../../vitest.shared.js'\nRequire stack:",
	])("names the file a config loads from outside: %s", (message) => {
		expect(outsideImport(message, cwd)).toBe("../../vitest.shared.js");
	});

	it("leaves a file that is missing in place too to the engine's own error", () => {
		expect(
			outsideImport('Could not resolve "../../vitest.gone.js"', cwd),
		).toBeUndefined();
	});

	it("says nothing of a path that stays in the package, or another error", () => {
		expect(
			outsideImport('Could not resolve "../lib/helper"', cwd),
		).toBeUndefined();
		expect(outsideImport("TypeError: x is not a function", cwd)).toBe(
			undefined,
		);
	});
});
