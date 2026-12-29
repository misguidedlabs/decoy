/**
 * @module
 * Makes a package's own name resolve to the copy its tests run in.
 *
 * In a workspace, `node_modules/<name>` above the package links back to its
 * real source. A test that imports the package by name, from a package with
 * no `exports` (with them, runners resolve the name to the package itself),
 * walked up past the copy to that link and tested the unmutated files: every
 * mutation read as reached by no test. A link just above the copy is found
 * first.
 */

import {
	existsSync,
	lstatSync,
	mkdirSync,
	readFileSync,
	symlinkSync,
} from "node:fs";
import path from "node:path";

/** npm's own shape for a name, so nothing else becomes a path. */
const PACKAGE_NAME =
	/^(?:@[a-z0-9~_-][a-z0-9._~-]*\/)?[a-z0-9~_-][a-z0-9._~-]*$/i;

function packageName(copy: string): string | undefined {
	try {
		const { name } = JSON.parse(
			readFileSync(path.join(copy, "package.json"), "utf8"),
		) as { name?: unknown };
		return typeof name === "string" && PACKAGE_NAME.test(name)
			? name
			: undefined;
	} catch {
		return undefined;
	}
}

function isLink(file: string): boolean {
	try {
		return lstatSync(file).isSymbolicLink();
	} catch {
		return false;
	}
}

/**
 * Called by each test worker before the runner starts, with the copy it runs
 * in. The link goes in the run's own directory, which is removed with it.
 */
export function linkOwnName(copy: string): void {
	const name = packageName(copy);
	if (name === undefined) return;
	// A package that depends on a published version of itself means that one.
	if (existsSync(path.join(copy, "node_modules", name))) return;
	const link = path.join(path.dirname(copy), "node_modules", name);
	try {
		mkdirSync(path.dirname(link), { recursive: true });
		symlinkSync(copy, link, process.platform === "win32" ? "junction" : "dir");
	} catch (error) {
		// Another of the run's workers made it first.
		if (!isLink(link)) throw error;
	}
}
