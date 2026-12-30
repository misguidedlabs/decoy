/**
 * @module
 * Which runner `decoy check` runs the package's tests with, decided before
 * Stryker starts: on a package it cannot run, Stryker spent seconds starting
 * up and then said only that no tests ran.
 */

import path from "node:path";
import { parseArgsStringToArgv } from "string-argv";
import { CliUsageError } from "../errors.js";

/** The test runners `decoy check` drives. */
export type RunnerKind = "vitest" | "jest";

export const RUNNER_NAMES: Readonly<Record<RunnerKind, string>> = {
	vitest: "Vitest",
	jest: "Jest",
};

/** What `decoy check` runs the tests with. */
export interface CheckRunner {
	kind: RunnerKind;
	/** The config to run them with, relative to cwd; absent for the runner's own lookup. */
	configFile?: string;
	/** Node flags for the processes the tests run in. */
	nodeArgs?: string[];
	/** Variables the package's `test` script sets for the tests. */
	env?: Record<string, string>;
}

/**
 * The runner with its config named relative to cwd, which is where the copy
 * the tests run in has it. Named outside cwd, or by an absolute path, it
 * would be the real package's config, and the runner would test the real
 * files: Jest's root follows its config, snapshots and all.
 */
export function withConfigInside(
	cwd: string,
	runner: CheckRunner,
): CheckRunner {
	if (runner.configFile === undefined) return runner;
	const relative = path.relative(cwd, path.resolve(cwd, runner.configFile));
	if (
		relative === "" ||
		relative === ".." ||
		relative.startsWith(`..${path.sep}`) ||
		path.isAbsolute(relative)
	) {
		const error = new CliUsageError(
			`--${runner.kind}-config must name a file inside this package, and ${runner.configFile} is not`,
		);
		error.hint =
			"decoy check runs the tests in a copy of this package; a config outside it would run them against the real files.";
		throw error;
	}
	return { ...runner, configFile: relative.split(path.sep).join("/") };
}

export interface RunnerVerdict {
	kind: RunnerKind | "none";
	/**
	 * Node flags the package's `test` script runs the tests with that the
	 * runner's workers need too: Jest's ESM mode is off without
	 * `--experimental-vm-modules`, and every test file then fails to load.
	 */
	nodeArgs: string[];
	/**
	 * Variables the `test` script sets for each runner it runs. Both, since
	 * --runner can name the one not detected.
	 */
	env?: Partial<Record<RunnerKind, Record<string, string>>>;
}

interface Manifest {
	dependencies?: Record<string, string>;
	devDependencies?: Record<string, string>;
	scripts?: Record<string, string>;
	jest?: unknown;
}

function parse(manifest: string | null): Manifest | null {
	if (manifest === null) return null;
	try {
		return JSON.parse(manifest) as Manifest;
	} catch {
		return null;
	}
}

const NODE_FLAGS = ["--experimental-vm-modules"];

const ASSIGNMENT = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/s;
const SETS_VARIABLES = new Set(["cross-env", "cross-env-shell", "env"]);
const PACKAGE_MANAGERS = new Set(["npm", "pnpm", "yarn", "bun"]);

/**
 * Sets `NAME=value` in `env` and says whether the word was one. A value a
 * shell would have to expand is not set, and neither is NODE_OPTIONS, which
 * would reach the engine's own process too.
 */
function assign(env: Record<string, string>, word: string): boolean {
	const [, key, value] = ASSIGNMENT.exec(word) ?? [];
	if (key === undefined || value === undefined) return false;
	if (key !== "NODE_OPTIONS" && !/[$`]/.test(value)) {
		// The parser keeps the quotes of a value quoted after its `=`.
		env[key] = value.replace(/^(["'])(.*)\1$/s, "$2");
	}
	return true;
}

/**
 * The variables the `test` script runs `tool` with, followed through the
 * scripts it calls: `cross-env TZ=UTC jest`, `export TZ=UTC && jest`, or `npm
 * run lint && npm run unit` where `unit` is one of those. Without them the
 * baseline fails on a package whose own tests pass (found on cron-parser).
 *
 * Only what is written out, as `assign` reads it.
 */
export function scriptEnvironment(
	scripts: Readonly<Record<string, unknown>>,
	tool: RunnerKind,
): Record<string, string> | undefined {
	const seen = new Set<string>();
	const follow = (
		name: string,
		inherited: Readonly<Record<string, string>>,
	): Record<string, string> | undefined => {
		const script = scripts[name];
		if (typeof script !== "string" || seen.has(name)) return undefined;
		seen.add(name);
		// What `export` has set so far: for the commands after it and the
		// scripts they call, and not for the script that called this one.
		const exported = { ...inherited };
		for (const command of script.split(/&&|\|\||[;|]/)) {
			const words = parseArgsStringToArgv(command);
			const env = { ...exported };
			let first = 0;
			for (; first < words.length; first++) {
				const word = words[first] ?? "";
				if (!assign(env, word) && !SETS_VARIABLES.has(word)) break;
			}
			const [program = "", ...rest] = words.slice(first);
			if (program === "export") {
				for (const word of rest) assign(exported, word);
				continue;
			}
			if (PACKAGE_MANAGERS.has(program)) {
				const called = rest.find(
					(word) => word in scripts && !word.startsWith("-"),
				);
				const found = called === undefined ? undefined : follow(called, env);
				if (found !== undefined) return found;
				if (called !== undefined) continue;
			}
			if ([program, ...rest].some((word) => runsTool(word, tool))) return env;
		}
		return undefined;
	};
	const env = follow("test", {});
	return env !== undefined && Object.keys(env).length > 0 ? env : undefined;
}

/**
 * `jest`, or a path to its own file: `node_modules/.bin/jest`,
 * `node_modules/jest/bin/jest.js`. A path that only ends in the name is a
 * directory another command was given: `rimraf coverage/vitest` read as the
 * runner, and the variables of the command after it were lost.
 */
function runsTool(word: string, tool: RunnerKind): boolean {
	return (
		word === tool ||
		new RegExp(`[\\\\/](?:\\.bin[\\\\/]${tool}|${tool}\\.[cm]?js)$`).test(word)
	);
}

const OLDEST_VITEST = 2;

/**
 * Why `check` cannot run this Vitest, if it cannot. Before 2 it lacks what
 * the engine passes a mutant to the tests with, and the run crashed with a
 * stack trace (0.34 and 1.5, found on ufo).
 */
export function unsupportedVitest(version: string): string | undefined {
	const major = Number(/^(\d+)\./.exec(version)?.[1]);
	return major < OLDEST_VITEST
		? `Vitest ${version} is installed, and check needs Vitest ${OLDEST_VITEST} or newer`
		: undefined;
}

/**
 * From the package's own `package.json` and the names of the files beside it.
 * Where both runners show, the `test` script says which one the package
 * runs; where it names neither, Vitest: a package moving off Jest keeps its
 * Jest config for a while.
 */
export function detectRunner(
	manifestText: string | null,
	fileNames: readonly string[],
): RunnerVerdict {
	const manifest = parse(manifestText);
	const declares = (name: string): boolean =>
		name in (manifest?.devDependencies ?? {}) ||
		name in (manifest?.dependencies ?? {});
	const scripts = Object.values(manifest?.scripts ?? {}).filter(
		(command): command is string => typeof command === "string",
	);
	const scriptRuns = (tool: RegExp): boolean =>
		scripts.some((command) => tool.test(command));
	const testScript =
		typeof manifest?.scripts?.["test"] === "string"
			? manifest.scripts["test"]
			: "";
	const nodeArgs = NODE_FLAGS.filter((flag) => testScript.includes(flag));
	const vitestEnv = scriptEnvironment(manifest?.scripts ?? {}, "vitest");
	const jestEnv = scriptEnvironment(manifest?.scripts ?? {}, "jest");
	const found = {
		nodeArgs,
		...((vitestEnv !== undefined || jestEnv !== undefined) && {
			env: {
				...(vitestEnv !== undefined && { vitest: vitestEnv }),
				...(jestEnv !== undefined && { jest: jestEnv }),
			},
		}),
	};

	const vitest =
		declares("vitest") ||
		scriptRuns(/\bvitest\b/) ||
		fileNames.some((name) => /^vitest\.(config|workspace)\./.test(name));
	const jest =
		fileNames.some((name) => /^jest\.config\./.test(name)) ||
		scriptRuns(/\bjest\b/) ||
		manifest?.jest !== undefined ||
		declares("jest");

	if (vitest && jest) {
		const followsJest =
			/\bjest\b/.test(testScript) && !/\bvitest\b/.test(testScript);
		return { kind: followsJest ? "jest" : "vitest", ...found };
	}
	if (vitest) return { kind: "vitest", ...found };
	if (jest) return { kind: "jest", ...found };
	return { kind: "none", ...found };
}

export interface RunnerFlags {
	runner?: string;
	jestConfig?: string;
	vitestConfig?: string;
}

/** The runner the command line names, if it names one. */
export function requestedRunner(flags: RunnerFlags): CheckRunner | undefined {
	const { runner, jestConfig, vitestConfig } = flags;
	if (runner !== undefined && runner !== "vitest" && runner !== "jest") {
		throw new CliUsageError(`--runner takes vitest or jest, not "${runner}"`);
	}
	if (jestConfig !== undefined && vitestConfig !== undefined) {
		throw new CliUsageError(
			"--jest-config and --vitest-config name different runners; pass one of them",
		);
	}
	const implied: RunnerKind | undefined =
		jestConfig !== undefined
			? "jest"
			: vitestConfig !== undefined
				? "vitest"
				: undefined;
	if (runner !== undefined && implied !== undefined && runner !== implied) {
		throw new CliUsageError(
			`--runner ${runner} and --${implied}-config name different runners`,
		);
	}
	const kind = runner ?? implied;
	if (kind === undefined) return undefined;
	const configFile = jestConfig ?? vitestConfig;
	return { kind, ...(configFile !== undefined && { configFile }) };
}
