"""Independent reader for the frozen historical sample. No desk imports."""
import hashlib
import json
import os
import sqlite3
from collections import Counter
from pathlib import Path

root = Path(os.getenv('ARC_SPIKE_ROOT', '~/code/arc-core/tools/arc-object')).expanduser()
runs = (root / 'results/runs.jsonl').read_bytes()
tasks = (root / 'eval/tasks.json').read_bytes()
assert hashlib.sha256(runs).hexdigest() == "b9cb48ec203c6498c291c4ddaa82639b261ffe75cfb5ad6d559c35aebed2a161"
assert hashlib.sha256(tasks).hexdigest() == "7da5078a738de8434202f01411a93e49a3148562f1ca98cdfac1cca01733ec43"
truth = {t['id']: t['answer'] for t in json.loads(tasks)['tasks']}
attempts = {}
misses = Counter()
for n, line in enumerate(runs.splitlines(), 1):
    row = json.loads(line)
    case = row['cell']
    task, arm, handle, repeat = case.split('|')
    assert [task, arm, handle, int(repeat)] == [row[k] for k in ['task','arm','handle_form','run']]
    assert truth[task] == row['expected'] and case not in attempts
    correct = truth[task] == row['answer']
    assert correct == row['correct']
    side = f'{arm}/{handle}'
    if not correct:
        misses[task, side] += 1
    attempts[case] = dict(id=f'spike-{n}-{hashlib.sha256(line).hexdigest()[:16]}', line=n, task=task,
                          answer=row['answer'], expected=truth[task], correct=correct, side=side)

target = 'adapt-1|P|H2|1'
file = root / 'results/storage-step4' / (target.replace('|', '__') + '.sqlite')
with sqlite3.connect(file.as_uri() + '?mode=ro&immutable=1', uri=True) as db:
    submission, = db.execute('select record from submissions').fetchall()
    request = json.loads(submission[0])
    assert request['requestId'] == target and request['status'] == 'done'
    delivered, = [(entry, m['sections']['representations'])
                  for entry, raw in db.execute('select id,record from entries where conversation_id=?', (request['conversationId'],))
                  for m in json.loads(raw).get('model', []) if m['role'] == 'system']
sides = sorted({row['side'] for row in attempts.values()})
assert set(attempts) == {f"{task}|{side.replace('/', '|')}|{r}" for task in truth for side in sides for r in (1,2,3)}
recurring = sorted({task for (task, _), count in misses.items() if count == 3})

def stats(rows):
    return dict(attempts=len(rows), correct=sum(r['correct'] for r in rows))

def scope(tasks):
    return {side: stats([r for r in attempts.values() if r['side'] == side and r['task'] in tasks]) for side in sides}

print(json.dumps(dict(globalCounts=stats(attempts.values()), all=scope(truth), recurring=scope(recurring),
                      tasks=recurring, attempts=attempts, delivered=delivered, archive=hashlib.sha256(file.read_bytes()).hexdigest()), indent=2))
