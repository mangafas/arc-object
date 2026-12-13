import { DatabaseSync } from "node:sqlite";
import { setTimeout as delay } from "node:timers/promises";
import { fauxAssistantMessage } from "@earendil-works/pi-ai";

export interface Request { question:string; numbers:number[]; condition:string }

// A journal independent of the dispatcher's reservation allows reconciliation
// after process death, without issuing another provider request.
export async function scripted(path:string, operation:string, id:string, input:Request, timeout:number) {
	const db = new DatabaseSync(path);
	try {
		db.exec(`create table if not exists calls (
			id text primary key, operation text, request text, at text, ended text,
			answer text, error text, wallMs integer, chargeUsd integer default 0)`);
		db.prepare("insert into calls(id,operation,request,at) values(?,?,?,?)")
			.run(id,operation,JSON.stringify(input),new Date().toISOString());
		const start = Date.now();
		await delay(Math.min(timeout,200));
		const error = timeout < 200 ? "Local provider timed out" : null;
		const [a,b] = input.numbers;
		const answer = error ? null : String(input.condition === "First number" ? a : a+b);
		db.prepare("update calls set ended=?,answer=?,error=?,wallMs=? where id=?")
			.run(new Date().toISOString(),answer,error,Date.now()-start,id);
		return fauxAssistantMessage(JSON.stringify({answer}));
	} finally { db.close(); }
}
