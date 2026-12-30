/**
 * @module
 * Recognizes a test config that loads a file from outside the package, such
 * as a workspace's shared one. The tests run in a copy of the package, where
 * that path names nothing, and the bundler's stack trace did not say so.
 */

import { readdirSync } from "node:fs";
import path from "node:path";
import { withoutSandbox } from "./sandbox-path.js";

/** As esbuild, Rolldown, Vite and Node each say a relative import was not found. */
const UNRESOLVED =
	/(?:Could not resolve|Cannot find module|Failed to resolve import) ["'`](\.\.[\\/][^"'`\n]+)["'`]/;

/**
 * The file holding the import, where the error names it: before the message
 * with a position (esbuild), after it (Rolldown, Vite), or first in Node's
 * require stack. Node names it inside the copy, so it is read as the same
 * file in the package.
 */
function importer(message: string, found: RegExpExecArray): string | undefined {
	const before = message.slice(0, found.index).split("\n").pop() ?? "";
	const after = message.slice(found.index + found[0].length);
	const file =
		/^\s*(.+?):\d+:\d+: ERROR: $/.exec(before)?.[1] ??
		/^ in ([^\n]+)/.exec(after)?.[1] ??
		/^ from ["'`]([^"'`\n]+)["'`]/.exec(after)?.[1] ??
		/^[^\n]*\nRequire stack:\n- ([^\n]+)/.exec(after)?.[1];
	return file === undefined ? undefined : withoutSandbox(file.trim());
}

/** Whether a file of that name is there, under any extension: `.js` can name a `.ts`. */
function exists(file: string): boolean {
	const stem = path.basename(file).replace(/\.[cm]?[jt]sx?$/, "");
	try {
		return readdirSync(path.dirname(file)).some(
			(name) =>
				name === path.basename(file) ||
				name.replace(/\.[cm]?[jt]sx?$/, "") === stem,
		);
	} catch {
		return false;
	}
}

/**
 * The outside file an engine error is about, or undefined when it is about
 * something else. Only a file that is really there counts: one that is
 * missing in place too is the user's own broken import.
 *
 * The path is read from the file that imports it, else from the config given,
 * else from the package. A config in a folder of its own climbs further than
 * one at the root: read from the package, its path named nothing and the
 * stack trace came back.
 */
export function outsideImport(
	message: string,
	cwd: string,
	configFile?: string,
): string | undefined {
	const found = UNRESOLVED.exec(message);
	const specifier = found?.[1];
	if (found === null || specifier === undefined) return undefined;
	const from = importer(message, found) ?? configFile;
	const file = path.resolve(
		from === undefined ? cwd : path.dirname(path.resolve(cwd, from)),
		specifier,
	);
	if (!path.relative(cwd, file).startsWith("..")) return undefined;
	return exists(file) ? specifier.replace(/\\/g, "/") : undefined;
}

export function outsideImportReason(specifier: string): string {
	return `the test config loads ${specifier}, which is outside this package. check runs the tests in a copy of the package, where that file is not; pass a config that stands alone with --vitest-config or --jest-config`;
}
