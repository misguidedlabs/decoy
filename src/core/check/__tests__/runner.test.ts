import { describe, expect, it } from "vitest";
import { CliUsageError } from "../../errors.js";
import {
	detectRunner,
	requestedRunner,
	scriptEnvironment,
	unsupportedVitest,
} from "../runner.js";

const manifest = (fields: Record<string, unknown>): string =>
	JSON.stringify({ name: "app", ...fields });

const kind = (text: string | null, files: string[] = []) =>
	detectRunner(text, files).kind;

describe("detectRunner", () => {
	it("finds Vitest from a dependency, a script or a config", () => {
		expect(kind(manifest({ devDependencies: { vitest: "4.1.11" } }))).toBe(
			"vitest",
		);
		expect(kind(manifest({ scripts: { test: "vitest run" } }))).toBe("vitest");
		expect(kind(manifest({}), ["vitest.config.mts"])).toBe("vitest");
	});

	it("finds Jest from a config, a script, the jest key or a dependency", () => {
		expect(kind(manifest({}), ["jest.config.ts"])).toBe("jest");
		expect(kind(manifest({ scripts: { test: "jest --ci" } }))).toBe("jest");
		expect(kind(manifest({ jest: { preset: "ts-jest" } }))).toBe("jest");
		expect(kind(manifest({ devDependencies: { jest: "30.5.2" } }))).toBe(
			"jest",
		);
	});

	it("follows the test script where both runners show", () => {
		expect(
			kind(
				manifest({
					scripts: { test: "jest", "test:new": "vitest run" },
					devDependencies: { jest: "30.5.2", vitest: "4.1.11" },
				}),
			),
		).toBe("jest");
		expect(
			kind(
				manifest({
					scripts: { test: "vitest run" },
					devDependencies: { jest: "30.5.2", vitest: "4.1.11" },
				}),
				["jest.config.js"],
			),
		).toBe("vitest");
	});

	// A package moving to Vitest still has its Jest config for a while.
	it("takes Vitest where both show and the test script names neither", () => {
		expect(
			kind(
				manifest({
					scripts: { test: "turbo run test" },
					devDependencies: { vitest: "4.1.11" },
				}),
				["jest.config.js"],
			),
		).toBe("vitest");
	});

	it("finds neither in a package that runs no tests", () => {
		expect(kind(manifest({}), ["tsconfig.json"])).toBe("none");
		expect(kind(null)).toBe("none");
	});

	it("keeps the ESM flag a Jest test script runs with", () => {
		expect(
			detectRunner(
				manifest({
					scripts: { test: "NODE_OPTIONS=--experimental-vm-modules jest" },
				}),
				[],
			),
		).toEqual({ kind: "jest", nodeArgs: ["--experimental-vm-modules"] });
		expect(
			detectRunner(manifest({ scripts: { test: "jest" } }), []).nodeArgs,
		).toEqual([]);
	});
});

describe("requestedRunner", () => {
	it("names no runner when no flag does", () => {
		expect(requestedRunner({})).toBeUndefined();
	});

	it("takes a config flag as naming its runner", () => {
		expect(requestedRunner({ jestConfig: "jest.unit.config.js" })).toEqual({
			kind: "jest",
			configFile: "jest.unit.config.js",
		});
		expect(requestedRunner({ vitestConfig: "vitest.unit.ts" })).toEqual({
			kind: "vitest",
			configFile: "vitest.unit.ts",
		});
		expect(requestedRunner({ runner: "jest" })).toEqual({ kind: "jest" });
	});

	it.each([
		[{ runner: "mocha" }],
		[{ jestConfig: "a.js", vitestConfig: "b.ts" }],
		[{ runner: "vitest", jestConfig: "a.js" }],
	])("refuses flags that disagree: %o", (flags) => {
		expect(() => requestedRunner(flags)).toThrow(CliUsageError);
	});
});

describe("scriptEnvironment", () => {
	it.each([
		["TZ=UTC jest", { TZ: "UTC" }],
		["cross-env TZ=UTC LANG=C jest --coverage", { TZ: "UTC", LANG: "C" }],
		['cross-env NAME="two words" jest', { NAME: "two words" }],
		["TZ=UTC node node_modules/jest/bin/jest.js", { TZ: "UTC" }],
		["eslint . && TZ=UTC npx jest", { TZ: "UTC" }],
	])("reads %s", (test, expected) => {
		expect(scriptEnvironment({ test }, "jest")).toEqual(expected);
	});

	// cron-parser: `test` calls the script that sets TZ and runs Jest.
	it("follows the scripts the test script calls", () => {
		expect(
			scriptEnvironment(
				{
					test: "cross-env CI=1 npm run lint && npm run test:coverage",
					lint: "eslint .",
					"test:coverage": "cross-env TZ=UTC jest --coverage",
				},
				"jest",
			),
		).toEqual({ TZ: "UTC" });
		expect(
			scriptEnvironment(
				{ test: "LANG=C pnpm unit", unit: "TZ=UTC vitest run" },
				"vitest",
			),
		).toEqual({ LANG: "C", TZ: "UTC" });
	});

	it("takes nothing from a command that does not run the tests", () => {
		expect(
			scriptEnvironment(
				{ test: "NODE_ENV=production vite build && vitest run" },
				"vitest",
			),
		).toBeUndefined();
	});

	it("leaves out what a shell would expand, and NODE_OPTIONS", () => {
		expect(
			scriptEnvironment(
				{ test: "ROOT=$PWD NODE_OPTIONS=--inspect TZ=UTC jest" },
				"jest",
			),
		).toEqual({ TZ: "UTC" });
	});

	it("ends on scripts that call each other", () => {
		expect(
			scriptEnvironment({ test: "npm run a", a: "npm run test" }, "jest"),
		).toBeUndefined();
	});
});

describe("unsupportedVitest", () => {
	it.each(["0.34.6", "1.5.0"])("refuses %s, naming it", (version) => {
		expect(unsupportedVitest(version)).toContain(`Vitest ${version}`);
	});

	it.each([
		"2.0.3",
		"4.1.11",
		"5.1.2",
		"10.0.0",
		"unknown",
	])("takes %s", (version) => {
		expect(unsupportedVitest(version)).toBeUndefined();
	});
});
