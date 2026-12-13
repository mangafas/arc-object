/**
 * Where a key's source is held: `<dir>/<key>/source.<ext>`, with its meaning
 * next to it in `meaning.md`. The extension is only for whoever reads the
 * file; the key's type is declared in the home.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { assertId, type Type } from "./home.ts";

const EXTENSIONS: Record<Type, string> = {
	markdown: ".path",
	sqlite: ".sql",
	code: ".py",
	agent: ".agent",
	graph: ".graph",
};

/** Shipped keys take precedence. Only variants are written at runtime. */
export class KeySources {
	readonly keys: string;
	readonly variants: string;

	constructor(keys: string, variants: string) {
		this.keys = keys;
		this.variants = variants;
	}

	read(key: string): string | undefined {
		assertId(key);
		for (const root of [this.keys, this.variants]) {
			const folder = join(root, key);
			if (!existsSync(folder)) continue;
			const name = readdirSync(folder).find((file) => file.startsWith("source."));
			if (name) return readFileSync(join(folder, name), "utf-8");
		}
	}

	write(key: string, type: Type, source: string): void {
		assertId(key);
		const folder = join(this.variants, key);
		mkdirSync(folder, { recursive: true });
		writeFileSync(join(folder, `source${EXTENSIONS[type]}`), source);
	}
}
