import type { Json } from "../core/runners.ts";
import type { Receipt } from "../core/receipts.ts";
import type { HandleForm } from "../harness/working-set.ts";
import type { evaluationTrace } from "./trace.ts";

type Capture = ReturnType<typeof evaluationTrace>;
type Subject = (
	| { driver: "arc-pi"; config: { universe: string; handleForm: HandleForm; hold: string[] } }
	| { driver: "model"; config: { inline?: string } }
) & { sources: Record<string, string> };

export type Attempt = {
	id: string;
	evaluation: string;
	revision: string;
	slot: { question: string; condition: string; repeat: number };
	subject: Subject;
	given: {
		prompt: string;
		opening: Capture["trace"]["requests"][number];
		hold?: string[];
		inline?: string;
	};
	answer: { raw: string | null; parsed?: Json };
	asks?: Receipt[];
	conversation?: string;
	responses: Capture["responses"];
	/** Provider requests the hooks observed, failed and retried ones included. Absent on older attempts. */
	requests?: number;
	state: "completed" | "failed" | "interrupted" | "unknown";
	error: string | null;
	started: string;
	elapsedMs: number | null;
} & ({ trace: Capture["trace"]; traceMissing?: never } | { trace: null; traceMissing: string });
