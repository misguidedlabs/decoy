/**
 * @module
 * The baseline's failures as Stryker can log them. It prints a failing test
 * as a tab and its name, then two tabs and its message, and decoy reads the
 * list back from that log: a message of several lines ended it early.
 */

import type { DryRunResult } from "@stryker-mutator/api/test-runner";
import { DryRunStatus, TestStatus } from "@stryker-mutator/api/test-runner";
import { withoutColor } from "./output-log.js";

const MESSAGE_LENGTH = 300;

/** A failure message on one line, without the stack that follows it. */
export function oneLine(message: string): string {
	const lines = withoutColor(message).split(/\r?\n/);
	const stack = lines.findIndex((line) => /^\s+at\s/.test(line));
	const text = (stack > 0 ? lines.slice(0, stack) : lines)
		.map((line) => line.trim())
		.filter((line) => line !== "")
		.join(" ");
	return text.length > MESSAGE_LENGTH
		? `${text.slice(0, MESSAGE_LENGTH)}…`
		: text;
}

export function withOneLineFailures(result: DryRunResult): DryRunResult {
	if (result.status !== DryRunStatus.Complete) return result;
	if (!result.tests.some((test) => test.status === TestStatus.Failed)) {
		return result;
	}
	return {
		...result,
		tests: result.tests.map((test) =>
			test.status === TestStatus.Failed
				? {
						...test,
						name: oneLine(test.name),
						failureMessage: oneLine(test.failureMessage),
					}
				: test,
		),
	};
}
