/** Background asks live for one harness. Completed answers stay available by id. */
import { type Answer, type AskOptions, askAsync } from "../core/ask.ts";
import type { World } from "../core/world.ts";
import type { Args } from "../core/runners.ts";

export interface Job {
	id: string;
	arc: string;
	key: string;
	answer?: Answer;
	pending?: { abort: AbortController; done: Promise<void> };
}

export class Jobs {
	private readonly jobs = new Map<string, Job>();

	start(world: World, arc: string, key: string, args: Args, options: AskOptions): Job {
		const job: Job = { id: `job-${this.jobs.size + 1}`, arc, key };
		const abort = new AbortController();
		const done = askAsync(world, arc, key, args, { ...options, signal: abort.signal }).then(answer => {
			job.answer = answer;
			delete job.pending;
		});
		job.pending = { abort, done };
		this.jobs.set(job.id, job);
		return job;
	}

	/** With no ids, wait only for jobs still running. A timeout leaves them running. */
	async wait(ids?: readonly string[], timeoutMs = 600_000) {
		const jobs: Job[] = [];
		const unknown: string[] = [];
		if (ids) {
			for (const id of ids) {
				const job = this.jobs.get(id);
				if (job) jobs.push(job);
				else unknown.push(id);
			}
		} else {
			for (const job of this.jobs.values()) if (job.pending) jobs.push(job);
		}
		const pending = jobs.flatMap(job => job.pending?.done ?? []);
		if (!pending.length) return { jobs, unknown };
		let timer: NodeJS.Timeout | undefined;
		try {
			const timeout = new Promise<void>(resolve => { timer = setTimeout(resolve, timeoutMs); });
			await Promise.race([Promise.all(pending), timeout]);
			return { jobs, unknown };
		} finally {
			clearTimeout(timer);
		}
	}

	async cancelAll(): Promise<void> {
		const pending = [...this.jobs.values()].flatMap(job => job.pending ?? []);
		for (const { abort } of pending) abort.abort();
		await Promise.all(pending.map(job => job.done));
	}
}
