/**
 * The real model for the context-object spike: GPT-6.1 Sol through the
 * ChatGPT subscription (`openai-codex` OAuth), using the credential the pi CLI
 * already holds in ~/.pi/agent/auth.json.
 *
 * The file is shared with the pi CLI, and OAuth refresh rotates the refresh
 * token. Every write therefore takes the same `proper-lockfile` lock on
 * auth.json that pi's AuthStorage takes (30 s stale), and re-reads the file
 * under it, so neither side ever overwrites a token the other just rotated.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import lockfile from "proper-lockfile";
import {
	cleanupSessionResources,
	createModels,
	type Credential,
	type CredentialInfo,
	type CredentialStore,
	type MutableModels,
} from "@earendil-works/pi-ai";
import { openaiCodexProvider } from "@earendil-works/pi-ai/providers/openai-codex";

export const MODEL = { provider: "openai-codex", modelId: "gpt-6.1-sol" } as const;
export const THINKING = "high" as const;
/** Pass as `agent` to `harness.root()` / `createConversation()` for the real-model arms. */
export const REAL_AGENT = { model: MODEL, thinkingLevel: THINKING } as const;

export const PI_AUTH_PATH = process.env.PI_AUTH_PATH ?? join(homedir(), ".pi", "agent", "auth.json");

type AuthFile = Record<string, Credential>;

/** CredentialStore over pi's auth.json, lock-compatible with the pi CLI. */
export class PiAuthFileStore implements CredentialStore {
	readonly path: string;

	constructor(path = PI_AUTH_PATH) {
		this.path = path;
	}

	private load(): AuthFile {
		const text = readFileSync(this.path, "utf-8").replace(/^﻿/, "");
		return text.trim() ? (JSON.parse(text) as AuthFile) : {};
	}

	private save(all: AuthFile): void {
		writeFileSync(this.path, JSON.stringify(all, null, 2), { encoding: "utf-8", mode: 0o600 });
	}

	/** Read-modify-write of the whole file under pi's lock. Async fn is held inside the lock. */
	private async locked<T>(fn: (all: AuthFile) => Promise<T> | T, signal?: AbortSignal): Promise<T> {
		signal?.throwIfAborted();
		const release = await lockfile.lock(this.path, {
			stale: 30_000,
			retries: { retries: 20, minTimeout: 10, maxTimeout: 1_000, randomize: true },
		});
		try {
			signal?.throwIfAborted();
			return await fn(this.load());
		} finally {
			await release();
		}
	}

	async read(providerId: string): Promise<Credential | undefined> {
		return this.load()[providerId];
	}

	async list(): Promise<readonly CredentialInfo[]> {
		return Object.entries(this.load()).map(([providerId, c]) => ({ providerId, type: c.type }));
	}

	async modify(
		providerId: string,
		fn: (current: Credential | undefined) => Promise<Credential | undefined>,
		options?: { signal?: AbortSignal },
	): Promise<Credential | undefined> {
		// OAuth refresh runs inside fn, so it happens under the lock.
		return this.locked(async (all) => {
			const next = await fn(all[providerId]);
			if (next === undefined) return all[providerId];
			all[providerId] = next;
			this.save(all);
			return next;
		}, options?.signal);
	}

	async delete(providerId: string, options?: { signal?: AbortSignal }): Promise<void> {
		await this.locked((all) => {
			delete all[providerId];
			this.save(all);
		}, options?.signal);
	}
}

/**
 * Close pooled Codex WebSocket connections. Without this a process stays alive
 * for up to 5 minutes after its last request. Call after `harness.close()`.
 */
export function releaseModelConnections(): void {
	cleanupSessionResources();
}

/** Models with only the subscription provider registered. */
export function createSpikeModels(store: CredentialStore = new PiAuthFileStore()): MutableModels {
	const models = createModels({ credentials: store });
	models.setProvider(openaiCodexProvider());
	return models;
}
