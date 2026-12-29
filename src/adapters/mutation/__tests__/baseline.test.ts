import type { DryRunResult } from "@stryker-mutator/api/test-runner";
import { DryRunStatus, TestStatus } from "@stryker-mutator/api/test-runner";
import { describe, expect, it } from "vitest";
import { oneLine, withOneLineFailures } from "../baseline.js";

describe("oneLine", () => {
	it("keeps what failed and drops the stack", () => {
		expect(
			oneLine(
				"Error: expect(received).toBe(expected)\n\nExpected: false\nReceived: true\n    at Object.<anonymous> (/x/a.test.ts:3:4)\n    at run (/x/b.js:1:1)",
			),
		).toBe(
			"Error: expect(received).toBe(expected) Expected: false Received: true",
		);
	});

	it("shortens a message that would fill the screen", () => {
		expect(oneLine("x".repeat(1000))).toHaveLength(301);
	});
});

describe("withOneLineFailures", () => {
	it("changes only the failing tests", () => {
		const passed = {
			id: "a",
			name: "a",
			status: TestStatus.Success,
			timeSpentMs: 1,
		} as const;
		const result = withOneLineFailures({
			status: DryRunStatus.Complete,
			tests: [
				passed,
				{
					id: "b",
					name: "b",
					status: TestStatus.Failed,
					failureMessage: "one\ntwo",
					timeSpentMs: 1,
				},
			],
		});

		expect(result).toMatchObject({
			tests: [passed, { id: "b", failureMessage: "one two" }],
		});
	});

	it("leaves a passing baseline as it was", () => {
		const passing: DryRunResult = { status: DryRunStatus.Complete, tests: [] };

		expect(withOneLineFailures(passing)).toBe(passing);
	});
});
