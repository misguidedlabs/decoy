// Imported from the leaf module rather than the `types/` barrel, which reaches
// back into core and would make this a cycle.
import type { TaskProvenance } from "../types/provenance.js";
import type { RunnerKind } from "./check/runner.js";

export class DecoyError extends Error {
	hint?: string;
	/** Lines of evidence printed between the message and the hint. */
	details?: string[];
	/**
	 * Why the task that produced this failure was running. Attached by the
	 * runner so the failure and its reason travel together; absent on errors
	 * belonging to no task (config, CLI usage) and on successful runs.
	 *
	 * This says nothing about why the task FAILED — see `RunReason`.
	 */
	provenance?: TaskProvenance;
	constructor(
		public code: string,
		message: string,
		options?: ErrorOptions,
	) {
		super(message, options);
		this.name = "DecoyError";
	}
}

export class ConfigError extends DecoyError {
	constructor(message: string, options?: ErrorOptions) {
		super("CONFIG_ERROR", message, options);
		this.hint = "Run `decoy doctor` to diagnose configuration issues.";
	}
}

export class CycleError extends DecoyError {
	constructor(public cycle: string[]) {
		super("CYCLE_ERROR", `Circular dependency detected: ${cycle.join(" -> ")}`);
		this.hint = "Remove or reorder `dependsOn` entries to break the cycle.";
	}
}

export class TaskExecutionError extends DecoyError {
	constructor(
		public task: string,
		public exitCode: number,
		message?: string,
		options?: ErrorOptions,
	) {
		super(
			"TASK_EXECUTION_ERROR",
			message ?? `Task "${task}" failed with exit code ${exitCode}`,
			options,
		);
		this.hint = `Check the output above, fix the failing command in task "${task}", then re-run.`;
	}
}

export class CacheError extends DecoyError {
	constructor(message: string, options?: ErrorOptions) {
		super("CACHE_ERROR", message, options);
		this.hint = "Delete `.decoy/cache/` and retry.";
	}
}

export class GraphError extends DecoyError {
	constructor(message: string, options?: ErrorOptions) {
		super("GRAPH_ERROR", message, options);
		this.hint = "Delete `.decoy/graph/` and retry.";
	}
}

export class GitRefError extends DecoyError {
	constructor(message: string) {
		super("GIT_REF_ERROR", message);
		this.hint =
			"Check the ref with `git rev-parse --verify <ref>`. In CI, check out with `fetch-depth: 0` and pass a remote-tracking ref such as `origin/main`.";
	}
}

/**
 * A detected base that does not exist: the first push of a branch has no
 * previous commit, and a force-push can name one that is gone. Nobody made a
 * mistake, so a command that found its base this way reports it and succeeds.
 */
export class NoBaseCommitError extends DecoyError {
	constructor() {
		super(
			"NO_BASE_COMMIT",
			"This push has no previous commit to compare against",
		);
		this.hint =
			"The first push of a branch, or a force-push whose old head is gone. Pass --base to compare against a commit of your choice.";
	}
}

export class ImpactReportError extends DecoyError {
	constructor(message: string) {
		super("IMPACT_REPORT_ERROR", `Could not read the test report: ${message}`);
		this.hint =
			"Pass a Vitest `--reporter=json --outputFile=<path>` or Jest `--json --outputFile=<path>` report.";
	}
}

export class NoTestFilesError extends DecoyError {
	constructor() {
		super(
			"NO_TEST_FILES",
			"No test files found, so there is nothing to predict",
		);
		this.hint =
			"decoy finds TypeScript tests named `*.test.ts` or `*.spec.ts` (also `.tsx`, `.mts`, `.cts`) or placed under `__tests__/`. JavaScript files are not indexed.";
	}
}

/**
 * `decoy check` found nothing that says what the change is: a clean tree on
 * the default branch, or no default branch at all. Guessing the previous
 * commit would check something the developer may not mean.
 */
export class NoChangeBaseError extends DecoyError {
	constructor(message: string) {
		super("NO_CHANGE_BASE", message);
		this.hint =
			"Pass --base <ref> to say what to compare against, for example `--base HEAD~1` or `--base origin/main`.";
	}
}

export interface FailingTest {
	name: string;
	message: string;
}

/** The runner adapter names a test file that could not run like this. */
export const DID_NOT_LOAD = " (did not load)";

function baselineMessage(failingTests: readonly FailingTest[]): string {
	const files = failingTests.filter((test) => test.name.endsWith(DID_NOT_LOAD));
	const tests = failingTests.length - files.length;
	const parts = [
		...(files.length > 0
			? [
					`${files.length} test file${files.length === 1 ? "" : "s"} did not load`,
				]
			: []),
		...(tests > 0 ? [`${tests} test${tests === 1 ? " fails" : "s fail"}`] : []),
	];
	return parts.length === 0
		? "The tests fail before any mutation, so no result could be trusted"
		: `${parts.join(" and ")} before any mutation, so no result could be trusted`;
}

/** Failing tests named in the error; the JSON output has them all. */
const LISTED_FAILURES = 10;

/** How a runner's tests are run by hand, for hints. */
const RUN_COMMAND: Readonly<Record<RunnerKind, string>> = {
	vitest: "vitest run",
	jest: "jest",
};

/**
 * Tests that fail with no mutation in place. Every later failure would be
 * indistinguishable from one a mutation caused, so nothing is interpreted.
 */
export class BaselineFailedError extends DecoyError {
	constructor(
		public failingTests: readonly FailingTest[],
		public output: string,
		runner: RunnerKind,
	) {
		super("BASELINE_FAILED", baselineMessage(failingTests));
		const more = failingTests.length - LISTED_FAILURES;
		this.details = [
			...failingTests
				.slice(0, LISTED_FAILURES)
				.map((test) =>
					test.message === "" ? test.name : `${test.name}: ${test.message}`,
				),
			...(more > 0 ? [`… and ${more} more`] : []),
		];
		this.hint = `Make the tests pass first. If \`${RUN_COMMAND[runner]}\` already passes outside decoy, the cause is how decoy runs them: in a copy of this directory, where a path outside it, git used by a test or an absolute path can fail, and with only the environment variables your shell and the \`test\` script set.`;
	}
}

/** The mutation-testing engine could not run, or stopped on an error of its own. */
export class CheckBackendError extends DecoyError {
	constructor(
		message: string,
		public output: string,
		runner: RunnerKind,
	) {
		super("CHECK_BACKEND", message);
		const lines = output.split(/\r?\n/).filter((line) => line.trim() !== "");
		this.details = lines.slice(-12);
		this.hint =
			lines.length > 0
				? `Above is the engine's last output. If the tests pass with \`${RUN_COMMAND[runner]}\`, please report this with it.`
				: `If the tests pass with \`${RUN_COMMAND[runner]}\`, please report this.`;
	}
}

/**
 * Run from a workspace root, a package imported by name resolves through
 * `node_modules` to its real source rather than to the copy being mutated, so
 * its mutants would read "no test reached this" when tests do.
 */
export class CheckWorkspaceRootError extends DecoyError {
	constructor() {
		super(
			"CHECK_WORKSPACE_ROOT",
			"`decoy check` runs from a package directory, not a workspace root",
		);
		this.hint =
			"cd into the package whose code changed and run `decoy check` there.";
	}
}

/**
 * No runner `check` can run the package's tests with, or a setup it does not
 * run, which `reason` names.
 */
export class CheckRunnerError extends DecoyError {
	constructor(reason?: string) {
		super(
			"CHECK_RUNNER",
			reason === undefined
				? "No test runner here: no Vitest or Jest dependency, script or config in this package"
				: `decoy check cannot run these tests: ${reason}`,
		);
		this.hint =
			reason === undefined
				? "Run it from the package whose tests cover the change, or name the runner with --runner vitest or --runner jest."
				: "docs/check.md lists the setups check runs.";
	}
}

export class CliUsageError extends DecoyError {
	constructor(message: string) {
		super("CLI_USAGE", message);
		this.hint = "Run `decoy --help` for usage information.";
	}
}
