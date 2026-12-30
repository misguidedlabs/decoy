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

	// A config in a folder of its own: the path is read from where the config
	// is, and from the package it named nothing, so the stack trace came back.
	it.each([
		'config/vitest.config.ts:2:15: ERROR: Could not resolve "../../../vitest.shared"',
		"[UNRESOLVED_IMPORT] Could not resolve '../../../vitest.shared' in config/vitest.config.ts\n   ╭─[ config/vitest.config.ts:2:15 ]",
		'Failed to resolve import "../../../vitest.shared" from "config/vitest.config.ts". Does the file exist?',
	])("reads the path from the file that imports it: %s", (message) => {
		mkdirSync(path.join(cwd, "config"));
		expect(outsideImport(message, cwd)).toBe("../../../vitest.shared");
	});

	it("reads the path from the file Node says required it, named inside the copy", () => {
		const importer = path.join(
			cwd,
			".decoy",
			"check-tmp",
			"run-1",
			"sandbox-abc123",
			"config",
			"jest.config.js",
		);
		expect(
			outsideImport(
				`Cannot find module '../../../vitest.shared'\nRequire stack:\n- ${importer}\n- /somewhere/else.js`,
				cwd,
			),
		).toBe("../../../vitest.shared");
	});

	it("reads the path from the config given, where the error names no file", () => {
		expect(
			outsideImport(
				'Could not resolve "../../../vitest.shared"',
				cwd,
				"config/vitest.config.ts",
			),
		).toBe("../../../vitest.shared");
	});

	it("says nothing of a path that stays in the package from where the config is", () => {
		writeFileSync(path.join(root, "packages", "helper.ts"), "");
		expect(
			outsideImport(
				"Could not resolve '../helper' in config/vitest.config.ts",
				cwd,
			),
		).toBeUndefined();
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
