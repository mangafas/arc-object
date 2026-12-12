import { execFile } from "node:child_process";
import { resolve } from "node:path";

export interface RunSummary {
	id: string;
	kind: "local" | "rescore";
	at: string;
	state: "accepted" | "running" | "completed" | "failed" | "cancelled" | "interrupted" | "unknown";
	scheduled: number;
	completed: number;
	errors: number;
	calls: number | null;
}

/** Only the explicit execution surfaces call this. Arc representations read runs/read.py. */
export async function command(dataDir: string, input: unknown): Promise<RunSummary> {
	const json = JSON.stringify(input);
	if (!json || json.length > 4096) throw new Error("Expected a local run request");
	return new Promise((accept, reject) => {
		const child = execFile(process.env.ARC_PYTHON || "python3",
			["-I", "-B", resolve(import.meta.dirname, "worker.py"), process.execPath], {
				env: { ...process.env, ARC_DATA_DIR: resolve(dataDir) },
				timeout: 30_000,
			}, (error, stdout, stderr) => {
				if (error) return reject(new Error(stderr.trim().split("\n").at(-1) || error.message));
				try { accept(JSON.parse(stdout)); }
				catch (e) { reject(e); }
			});
		child.stdin!.on("error", reject);
		child.stdin!.end(json);
	});
}
