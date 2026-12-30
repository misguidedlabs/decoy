/**
 * @module
 * The process Stryker runs in. Stryker has no way to stop a run part-way, so
 * `decoy check` runs it here and ends this process (and the workers it
 * starts) when the limit, the budget or Ctrl-C says to.
 */

import { createRequire } from "node:module";
import { Stryker } from "@stryker-mutator/core";
import { outsideImport, outsideImportReason } from "./outside-config.js";
import type { HostMessage, HostRequest } from "./protocol.js";
import { UNSUPPORTED } from "./protocol.js";
import { RUNNER_PACKAGES, strykerOptions } from "./stryker-options.js";
import {
	copyDepth,
	rewriteFromDepth,
	strykerTsconfigPreprocessor,
} from "./stryker-tsconfig.js";
import {
	strykerObjectUtils,
	tolerateFailedKills,
} from "./stryker-worker-kill.js";

function send(message: HostMessage): void {
	process.send?.(message);
}

// The workers Stryker starts do not watch for their parent dying. If
// `decoy check` itself is killed, take them down with this process.
process.on("disconnect", () => {
	if (process.platform === "win32") process.exit(1);
	try {
		process.kill(-process.pid, "SIGKILL");
	} catch {
		process.exit(1);
	}
});

process.once("message", (request: HostRequest) => {
	void run(request);
});

function failureMessage(message: string, configFile?: string): HostMessage {
	const unsupported = message.indexOf(UNSUPPORTED);
	if (unsupported !== -1) {
		return {
			kind: "unsupported",
			reason:
				message.slice(unsupported + UNSUPPORTED.length).split("\n")[0] ?? "",
		};
	}
	if (/failed tests in the initial test run/i.test(message)) {
		return { kind: "baseline-failed" };
	}
	const outside = outsideImport(message, process.cwd(), configFile);
	return outside === undefined
		? { kind: "error", message }
		: { kind: "unsupported", reason: outsideImportReason(outside) };
}

async function run(request: HostRequest): Promise<void> {
	const runnerPlugin = createRequire(import.meta.url).resolve(
		RUNNER_PACKAGES[request.runner.kind],
	);
	const preprocessor = await strykerTsconfigPreprocessor();
	if (preprocessor !== undefined) {
		rewriteFromDepth(preprocessor, copyDepth(request.tempDirName));
	}
	const objectUtils = await strykerObjectUtils();
	if (objectUtils !== undefined) tolerateFailedKills(objectUtils);
	try {
		await new Stryker(
			strykerOptions(request, {
				cwd: process.cwd(),
				runnerPlugin,
			}),
		).runMutationTest();
		send({ kind: "finished" });
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		send(failureMessage(message, request.runner.configFile));
	}
	// Stays alive until `decoy check` ends this process tree. Exiting here
	// would cut the tree: on Windows a child outlives its parent, and a test
	// worker or esbuild process left running holds the project directory.
}
