# From screen limits to full-book risk

The author got read-only project access, the authoring arc's guidance and draft contract, and chose its own question. It targeted visible energy limits. I kept a joint shock question out of both author prompts. The desk uses a synthetic snapshot.

The conventional Pi session ran the desk engine correctly. The first Arc consumer saw the engine source and only energy rows. It declined to supply the full-book numbers. After seeing this failure I changed the guidance to trace the screen back to its underlying computation and preserve distinct scopes. A second author revised the first draft without seeing the question. Its consumer used the full rows and source to reconstruct the correct stress in four codemode calls.

I then edited the draft to expose the original stress function directly and moved snapshot-specific regression checks outside the key. A fresh consumer used one codemode call. See results.json for the answers and ask logs. These are single runs with different tools. The question influenced the guidance and final edit, so this is a development trace, not an independent performance comparison.

## Replay the reviewed draft

Requires the local Energy Portfolio checkout at ~/code/arc-projects/energy-portfolio with its working .venv. Inspect desk.json before running. The temporary Arc home isolates storage only. Python keys execute as the local user. From arc-object, run the offline checks with `node trials/energy/check.ts`. For a fresh model session with Pi credentials, run

```sh
ARC_DRAFT=trials/energy/desk.json \
ARC_BACKINGS='{"energyRoot":{"location":"~/code/arc-projects/energy-portfolio"}}' \
ARC_QUESTION="$(node -p 'require("./trials/energy/results.json").question')" \
node src/smoke-arc.ts energyPortfolioDesk
```
