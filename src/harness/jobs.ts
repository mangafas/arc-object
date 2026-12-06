/**
 * Background asks. `start` returns a job id at once; the representation lands
 * on the job when the runner finishes, with its receipt logged as for any ask.
 * Agent keys always go through here; any other key can too.
 *
 * Jobs live in this process only. A job running when the process exits is lost.
 */
import { type Answer, type AskOptions, askAsync } from "../core/ask.ts";
import type { World } from "../core/world.ts";
import type { Args } from "../core/runners.ts";

export interface Job {
	id: string;
	arc: string;
	key: string;
	args: Args;
	state: "running" | "done";
	startedAt: string;
	answer?: Answer;
	/** Set once the answer has been handed to whoever is waiting on it. */
	collected?: true;
}

export class Jobs {
	private next = 1;
	private readonly jobs = new Map<string, Job>();
	private readonly running = new Map<string, Promise<void>>();
	private readonly aborts = new Map<string, AbortController>();

	start(world: World, arc: string, key: string, args: Args = {}, options: AskOptions = {}): Job {
		const id = `job-${this.next++}`;
		const job: Job = { id, arc, key, args, state: "running", startedAt: new Date().toISOString() };
		const abort = new AbortController();
		this.jobs.set(id, job);
		this.aborts.set(id, abort);
		this.running.set(
			id,
			askAsync(world, arc, key, args, { ...options, signal: abort.signal }).then((answer) => {
				job.answer = answer;
				job.state = "done";
				this.running.delete(id);
				this.aborts.delete(id);
			}),
		);
		return job;
	}

	get(id: string): Job | undefined {
		return this.jobs.get(id);
	}

	list(): Job[] {
		return [...this.jobs.values()];
	}

	/**
	 * Wait until every named job is done, or `timeoutMs` passes. With no ids,
	 * waits on every job still running. Returns the named jobs as they stand;
	 * done ones are marked collected.
	 */
	async wait(ids?: readonly string[], timeoutMs = 600_000): Promise<{ jobs: Job[]; unknown: string[] }> {
		const named = ids ?? [...this.running.keys()];
		const unknown = named.filter((id) => !this.jobs.has(id));
		const known = named.filter((id) => this.jobs.has(id));
		const pending = known.flatMap((id) => this.running.get(id) ?? []);
		let timer: NodeJS.Timeout | undefined;
		await Promise.race([Promise.all(pending), new Promise<void>((done) => (timer = setTimeout(done, timeoutMs)))]);
		clearTimeout(timer);
		const jobs = known.map((id) => this.jobs.get(id)!);
		for (const job of jobs) if (job.state === "done") job.collected = true;
		return { jobs, unknown };
	}

	/** Stop every running job. Their receipts log as errors. */
	async cancelAll(): Promise<void> {
		for (const abort of this.aborts.values()) abort.abort();
		await Promise.all(this.running.values());
	}
}
