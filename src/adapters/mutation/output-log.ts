/**
 * @module
 * What the host process printed, bounded: its last lines, and the whole list
 * of failing baseline tests. Stryker names those only in its log, under one
 * header; kept as last lines alone, a hundred failing files pushed the header
 * out and the report could name none of them (found on zod).
 */

const TAIL_LINES = 200;
/** Enough for ten thousand failing tests, at a name and a message each. */
const FAILING_LINES = 20_000;

// Built from the code, since a literal escape in a regex reads as a typo.
const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, "g");

const FAILING_HEADER = /tests failed in the initial test run:\s*$/i;

export function withoutColor(text: string): string {
	return text.replace(ANSI, "");
}

export function isFailingHeader(line: string): boolean {
	return FAILING_HEADER.test(withoutColor(line));
}

export class OutputLog {
	private readonly tail: string[] = [];
	private readonly failing: string[] = [];

	/**
	 * A sink for one stream. Each has its own: a chunk ends anywhere, in the
	 * middle of a line or of a character, and its rest is in the next chunk of
	 * the same stream.
	 */
	stream(): { write: (chunk: Uint8Array) => void; end: () => void } {
		const decoder = new TextDecoder();
		let partial = "";
		let listing = false;
		const add = (line: string): void => {
			if (isFailingHeader(line)) listing = true;
			else if (!line.startsWith("\t")) listing = false;
			if (listing) {
				if (this.failing.length < FAILING_LINES) this.failing.push(line);
				return;
			}
			this.tail.push(line);
			if (this.tail.length > TAIL_LINES) this.tail.shift();
		};
		return {
			write: (chunk) => {
				const lines = (partial + decoder.decode(chunk, { stream: true })).split(
					/\r?\n/,
				);
				partial = lines.pop() ?? "";
				for (const line of lines) add(line);
			},
			end: () => {
				if (partial !== "") add(partial);
				partial = "";
			},
		};
	}

	text(): string {
		return [...this.failing, ...this.tail].join("\n");
	}
}
