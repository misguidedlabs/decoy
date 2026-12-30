import path from "node:path";
import { describe, expect, it } from "vitest";
import type { TsconfigPreprocessor } from "../stryker-tsconfig.js";
import {
	copyDepth,
	rewriteFromDepth,
	strykerTsconfigPreprocessor,
} from "../stryker-tsconfig.js";

/** Stryker's own preprocessor, changed on an object of its own. */
async function preprocessor(depth: number): Promise<TsconfigPreprocessor> {
	const stryker = await strykerTsconfigPreprocessor();
	if (stryker === undefined) throw new Error("Stryker's preprocessor moved");
	const own = Object.assign(Object.create(stryker) as TsconfigPreprocessor, {
		touched: new Set<string>(),
	});
	rewriteFromDepth(own, depth);
	return own;
}

const tsconfig = path.resolve("tsconfig.json");

describe("the tsconfig paths of the copy the tests run in", () => {
	// A Stryker upgrade that moves the file would quietly undo the fix.
	it("finds the preprocessor in the Stryker this package depends on", async () => {
		expect(await strykerTsconfigPreprocessor()).toBeDefined();
	});

	it("counts the copy's own directory", () => {
		expect(copyDepth(".decoy/check-tmp/run")).toBe(4);
	});

	// zod: `extends` climbed two directories from a copy four down.
	it("climbs out of the copy to a tsconfig above the package", async () => {
		const own = await preprocessor(4);

		const rewritten = own.tryRewriteReference(
			"../../tsconfig.base.json",
			tsconfig,
		);

		const copy = path.resolve(".decoy/check-tmp/run/sandbox-x");
		expect(path.resolve(copy, String(rewritten))).toBe(
			path.resolve("../../tsconfig.base.json"),
		);
	});

	it("leaves a path inside the package, and an absolute one, as they are", async () => {
		const own = await preprocessor(4);

		expect(own.tryRewriteReference("./tsconfig.base.json", tsconfig)).toBe(
			false,
		);
		expect(
			own.tryRewriteReference(path.resolve("../base.json"), tsconfig),
		).toBe(false);
	});

	it("rewrites each entry of a list of extends", async () => {
		const own = await preprocessor(4);
		const config = { extends: ["../a.json", "./b.json"] };

		await own.rewriteExtends({ files: new Map() }, config, tsconfig);

		expect(config.extends).toEqual(["../../../../../a.json", "./b.json"]);
	});
});
