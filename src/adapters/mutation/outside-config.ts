/**
 * @module
 * Recognizes a test config that loads a file from outside the package, such
 * as a workspace's shared one. The tests run in a copy of the package, where
 * that path names nothing, and the bundler's stack trace did not say so.
 */

import { readdirSync } from "node:fs";
import path from "node:path";

/** As esbuild, Rolldown and Node each say a relative import was not found. */
const UNRESOLVED =
	/(?:Could not resolve|Cannot find module|Failed to resolve import) ["'`](\.\.[\\/][^"'`\n]+)["'`]/;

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
 */
export function outsideImport(
	message: string,
	cwd: string,
): string | undefined {
	const specifier = UNRESOLVED.exec(message)?.[1];
	if (specifier === undefined) return undefined;
	const file = path.resolve(cwd, specifier);
	if (!path.relative(cwd, file).startsWith("..")) return undefined;
	return exists(file) ? specifier.replace(/\\/g, "/") : undefined;
}

export function outsideImportReason(specifier: string): string {
	return `the test config loads ${specifier}, which is outside this package. check runs the tests in a copy of the package, where that file is not; pass a config that stands alone with --vitest-config or --jest-config`;
}
