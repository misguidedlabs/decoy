/**
 * @module
 * Stryker rewrites a tsconfig path that leaves the package so it still
 * resolves from the copy the tests run in, by putting `../../` before it.
 * That is right for its own layout, a copy two directories below the package.
 * decoy keeps its copies deeper, under `.decoy/check-tmp/<run>/`, so the
 * rewritten path named nothing: in a workspace whose packages extend a shared
 * tsconfig, every test file then failed to load (found on zod).
 */

import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

/** The parts of Stryker's internal `TSConfigPreprocessor` this changes. */
export interface TsconfigPreprocessor {
	/** The path to use from the copy, or false for one that stays inside it. */
	tryRewriteReference: (reference: string, tsconfig: string) => string | false;
	rewriteExtends: (
		project: unknown,
		config: { extends?: unknown },
		tsconfig: string,
	) => Promise<void>;
}

/**
 * The prototype Stryker builds its preprocessor from. Not exported by the
 * package, so loaded by its file; Stryker is pinned exactly, and a test fails
 * if the file moves.
 */
export async function strykerTsconfigPreprocessor(): Promise<
	TsconfigPreprocessor | undefined
> {
	try {
		const core = path.dirname(
			createRequire(import.meta.url).resolve(
				"@stryker-mutator/core/package.json",
			),
		);
		const loaded: {
			TSConfigPreprocessor?: { prototype?: Partial<TsconfigPreprocessor> };
		} = await import(
			pathToFileURL(
				path.join(core, "dist", "src", "sandbox", "ts-config-preprocessor.js"),
			).href
		);
		const prototype = loaded.TSConfigPreprocessor?.prototype;
		return typeof prototype?.tryRewriteReference === "function" &&
			typeof prototype.rewriteExtends === "function"
			? (prototype as TsconfigPreprocessor)
			: undefined;
	} catch {
		return undefined;
	}
}

/** Directories between the package and a copy made under `tempDirName`. */
export function copyDepth(tempDirName: string): number {
	return tempDirName.split("/").filter((part) => part !== "").length + 1;
}

/** Has paths out of the package climb `depth` directories more, not two. */
export function rewriteFromDepth(
	preprocessor: TsconfigPreprocessor,
	depth: number,
): void {
	const { tryRewriteReference, rewriteExtends } = preprocessor;
	preprocessor.tryRewriteReference = function (reference, tsconfig) {
		// An absolute path names the same file from anywhere.
		if (path.isAbsolute(reference)) return false;
		return tryRewriteReference.call(this, reference, tsconfig) === false
			? false
			: `${"../".repeat(depth)}${reference.replace(/\\/g, "/")}`;
	};
	// Stryker reads `extends` as one path; TypeScript 5 also takes a list.
	preprocessor.rewriteExtends = async function (project, config, tsconfig) {
		if (!Array.isArray(config.extends)) {
			await rewriteExtends.call(this, project, config, tsconfig);
			return;
		}
		const rewritten: unknown[] = [];
		for (const target of config.extends) {
			const single: { extends?: unknown } = { extends: target };
			await rewriteExtends.call(this, project, single, tsconfig);
			rewritten.push(single.extends);
		}
		config.extends = rewritten;
	};
}
