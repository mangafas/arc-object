/**
 * Where a key's source is held: `<dir>/<key>/source.<ext>`, with its meaning
 * next to it in `meaning.md`. The extension is only for whoever reads the
 * file; the key's type is declared in the home.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { assertId, type Type } from "./home.ts";

export const EXTENSIONS: Record<Type, string> = {
	markdown: ".path",
	sqlite: ".sql",
	code: ".py",
	agent: ".agent",
	graph: ".graph",
};

export interface KeySources {
	read(key: string): string | undefined;
	/** Write a key's source. Only variants are written at run time. */
	write(key: string, type: Type, source: string): void;
}

export class DirSources implements KeySources {
	readonly dir: string;

	constructor(dir: string) {
		this.dir = dir;
	}

	private file(key: string): string | undefined {
		const folder = join(this.dir, key);
		if (!existsSync(folder)) return undefined;
		const name = readdirSync(folder).find((f) => f.startsWith("source."));
		return name && join(folder, name);
	}

	read(key: string): string | undefined {
		assertId(key);
		const file = this.file(key);
		return file && readFileSync(file, "utf-8");
	}

	write(key: string, type: Type, source: string): void {
		assertId(key);
		const folder = join(this.dir, key);
		mkdirSync(folder, { recursive: true });
		writeFileSync(join(folder, `source${EXTENSIONS[type]}`), source);
	}
}

/** Read from each in turn; write to the last. Shipped keys first, variants after. */
export class LayeredSources implements KeySources {
	readonly layers: KeySources[];

	constructor(...layers: KeySources[]) {
		if (!layers.length) throw new Error("no source layers");
		this.layers = layers;
	}

	read(key: string): string | undefined {
		for (const layer of this.layers) {
			const source = layer.read(key);
			if (source !== undefined) return source;
		}
		return undefined;
	}

	write(key: string, type: Type, source: string): void {
		this.layers[this.layers.length - 1].write(key, type, source);
	}
}
