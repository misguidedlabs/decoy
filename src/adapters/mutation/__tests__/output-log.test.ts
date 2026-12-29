import { describe, expect, it } from "vitest";
import { OutputLog } from "../output-log.js";
import { parseFailingTests } from "../stryker.js";

const encode = (text: string): Uint8Array => new TextEncoder().encode(text);

function listOf(count: number): string {
	const entries = Array.from(
		{ length: count },
		(_, i) => `\tsrc/t${i}.test.ts (did not load)\n\t\tno such file ${i}\n`,
	);
	return `12:00:00 (1) ERROR DryRunExecutor One or more tests failed in the initial test run:\n${entries.join("")}12:00:00 (1) ERROR Stryker There were failed tests in the initial test run.\n`;
}

describe("OutputLog", () => {
	// zod: 197 files failed, and the report named none of them.
	it("keeps every failing test, however many there are", () => {
		const log = new OutputLog();
		const { write, end } = log.stream();

		write(encode(listOf(500)));
		end();

		const failing = parseFailingTests(log.text());
		expect(failing).toHaveLength(500);
		expect(failing[0]).toEqual({
			name: "src/t0.test.ts (did not load)",
			message: "no such file 0",
		});
	});

	it("joins lines and characters split between chunks", () => {
		const log = new OutputLog();
		const { write, end } = log.stream();

		const bytes = encode(listOf(3).replace("no such file 1", "no such file é"));
		for (const byte of bytes) write(Uint8Array.of(byte));
		end();

		expect(parseFailingTests(log.text()).map((test) => test.message)).toEqual([
			"no such file 0",
			"no such file é",
			"no such file 2",
		]);
	});

	it("is not cut short by the other stream printing meanwhile", () => {
		const log = new OutputLog();
		const out = log.stream();
		const err = log.stream();
		const text = listOf(4);
		const middle = text.indexOf("\tsrc/t2");

		out.write(encode(text.slice(0, middle)));
		err.write(encode("a warning\n"));
		out.write(encode(text.slice(middle)));

		expect(parseFailingTests(log.text())).toHaveLength(4);
		expect(log.text()).toContain("a warning");
	});

	it("keeps only the last lines of everything else", () => {
		const log = new OutputLog();
		const { write } = log.stream();

		for (let i = 0; i < 1000; i++) write(encode(`line ${i}\n`));

		const lines = log.text().split("\n");
		expect(lines).toHaveLength(200);
		expect(lines.at(-1)).toBe("line 999");
	});
});
