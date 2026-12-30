/**
 * A path inside the copy the tests ran in, up to and including the sandbox
 * directory. What follows it is the file's path in the project.
 */
const SANDBOX_PREFIX =
	/(?:[A-Za-z]:)?[^\s'"`]*?[\\/]\.decoy[\\/]check-tmp[\\/][^\\/\s]+[\\/]sandbox-[^\\/\s]+[\\/]/g;

/** Names files where they are in the project, not inside the copy. */
export function withoutSandbox(text: string): string {
	return text.replace(SANDBOX_PREFIX, "");
}
