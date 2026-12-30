import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	realpathSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { linkOwnName } from "../self-link.js";

let run: string;
let copy: string;

function name(value: unknown): void {
	writeFileSync(
		path.join(copy, "package.json"),
		JSON.stringify({ name: value }),
	);
}

beforeEach(() => {
	run = realpathSync(mkdtempSync(path.join(tmpdir(), "decoy-self-")));
	copy = path.join(run, "sandbox-x");
	mkdirSync(copy);
});

afterEach(() => rmSync(run, { recursive: true, force: true }));

describe("linkOwnName", () => {
	it.each(["lib", "@acme/lib"])("links %s to the copy", (packageName) => {
		name(packageName);

		linkOwnName(copy);

		expect(realpathSync(path.join(run, "node_modules", packageName))).toBe(
			copy,
		);
	});

	it("does nothing the second time, for the run's other workers", () => {
		name("lib");
		linkOwnName(copy);

		expect(() => linkOwnName(copy)).not.toThrow();
	});

	it("leaves a package that installs another version of itself alone", () => {
		name("lib");
		mkdirSync(path.join(copy, "node_modules", "lib"), { recursive: true });

		linkOwnName(copy);

		expect(existsSync(path.join(run, "node_modules"))).toBe(false);
	});

	it.each([
		undefined,
		"../../escape",
		"a/b/c",
		"",
	])("makes no link for the name %s", (packageName) => {
		name(packageName);

		linkOwnName(copy);

		expect(readdirSync(run)).toEqual(["sandbox-x"]);
	});
});
