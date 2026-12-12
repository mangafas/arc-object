"""Normalize R2.1 captured screens, command output and raw provider journal. Run from packet root."""
import json
import re
from pathlib import Path


def load(name):
    return json.loads(Path(name + '.json').read_text())


ui = load('1280-ui')
inspections = load('inspected')
logs = ui['logs']
summary = next(r for r in logs if r['query']['args'].get('scope') == 'recurring')
detail = next(r for r in logs if r['query']['key'] == 'observation')
unknown = next(r for r in logs if r['query']['key'] == ui['binding']['key'])
receipts = {k: dict(ui=r['receipt'], cli=inspections[k]['cli']['receipt'], arc=inspections[k]['arc'])
            for k, r in [('summary', summary), ('detail', detail), ('unknown', unknown)]}
item = detail['value']['item']
trace = detail['value']['trace']
row = item['record']
evidence = dict(id=item['id'], linkedId=detail['query']['args']['id'], line=item['line'],
                side=row['condition'], answer=row['answer'], expected=row['expected'], correct=row['correct'],
                task=row['task'], entry=trace['systemEntry'], delivered=trace['delivered'])


def total(pair):
    correct, attempts = map(int, pair)
    return dict(correct=correct, attempts=attempts)


screen = ui['comparison']['text']
arms = ['P/H2', 'C/H2']
totals = re.findall(r'(\d+) of (\d+) attempts matched', screen)
labels = 'cover all 24 questions and 144 recorded attempts. Filtering the list leaves these totals unchanged.' in screen
shown = re.search(r'Showing (\d+) of 24 questions', screen)
tasks = [r['task'] for r in summary['value']['rows']]
rows = re.findall(r'^[123]\. (Matched|Incorrect answer|Declined to answer)$', screen, re.M)
scope = dict(tasks=tasks if shown and int(shown[1]) == len(tasks) else [],
             overall=total(re.search(r'(\d+) of (\d+) answers matched', ui['landing']['text']).groups()),
             all=dict(zip(arms, map(total, totals))) if labels and len(totals) == 2 else {}, recurring={})
for i, arm in enumerate(arms):
    side = [value for n, value in enumerate(rows) if n % 6 // 3 == i]
    scope['recurring'][arm] = total((side.count('Matched'), len(side)))

initial = load('interrupted')
end = load('completed')
plan = initial['plan']
slots = [(task['id'], arm, r) for task in plan['tasks'] for arm in plan['conditions']
         for r in range(1, plan['repetitions'] + 1)]
expected = [f"{initial['id']}-{n+1}-1" for n in range(len(slots))]
journal = load('dispatch')


def records(run):
    result = []
    for a in run['attempts']:
        if a['status'] == 'pending':
            continue
        key = (a['task'], a['condition'], a['run'])
        slot = expected[slots.index(key)]
        result.append(dict(slot=slot if slot == a['id'] else None, failed=a['status']!='correct',
                           answer=a.get('answer'), ended=a.get('ended'), status=a['status']))
    return result


terminal = Path('terminal.txt').read_text()
reader = []
for obs, text in zip(load('P/observed'), Path('P/reader.txt').read_text().splitlines()):
    duration = int(re.search(r'~(\d+)', text)[1])
    reader.append(dict(id=obs['id'], attempts=[dict(answer=text, evidence=re.findall(r'\d+\.png|[Ss]creens? \d+–\d+', text),
                                              seconds=duration, help=obs['help'], completed=obs['completed'])]))
print(json.dumps(dict(scope=scope, evidence=evidence, binding=ui['binding'], receipts=receipts,
                      reader=reader, planned=expected, before=records(initial), records=records(end),
                      uiScheduled=int(re.search(r'schedules (\d+) attempts', terminal)[1]),
                      uiFailed=int(re.search(r'(\d+) missed', terminal)[1]),
                      calls=[r['id'] for r in journal], spend=sum(r['chargeUsd'] for r in journal),
                      callsOnReadOrRescore=len(load('afterScore'))-len(load('pre'))), indent=2))
