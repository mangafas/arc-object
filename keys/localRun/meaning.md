Read the scripted schedule and history, or inspect one run with {id}. Earlier workbench snapshots are read-only.
Use bin/arc run or tools.arc_run({input}) with {"action":"evaluate","arc":"workbench","id":"my-run","grant":{"maxCalls":4,"timeoutMs":2000,"pauseAfterOne":true}}. Use resume or cancel with the same arc and id. Read judgements on the returned trial arc.
