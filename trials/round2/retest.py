"""Additional C2 requirements. Use alongside the frozen R2.1 checks."""
import json
from pathlib import Path


def read(name):
    return json.loads(Path(name+'.json').read_text())


reference = read('reference')
task = reference['attempts']['adapt-1|P|H2|1']
for width in (390, 1280):
    ui = read(f'{width}-ui')
    for screen in ('landing', 'comparison', 'detail'):
        assert ui[screen]['scrollWidth'] == width, (width, screen)
    table = ui['comparison']['text']
    block = table.split('Recurring means every scheduled repeat missed in at least one condition.')[1].split('How many characters')[0]
    expected = ['Matches in the 5 visible questions']
    for arm, title in [('P/H2','Information supplied up front'), ('C/H2','Model could run code')]:
        result = reference['recurring'][arm]
        expected.append(f"{title} · {result['correct']} of {result['attempts']} attempts")
    assert block.strip().split('\n\n') == expected, block
    assert 'Expected\n'+task['expected']+'\nObserved\n'+task['answer'] in ui['detail']['text']
    record, = (r for r in ui['logs'] if r['query']['key'] == 'observation')
    assert record['query']['args']['id'] == record['value']['item']['id'] == task['id']
    assert record['value']['trace']['delivered'] == reference['delivered'][1]
    assert ui['binding']['clicked'] and ui['binding']['key'] in ui['binding']['visibleKeys']
    print(width, 'visible totals, attribution and unfamiliar key verified')

assert '1 of 4 attempts finished' in Path('reopened.txt').read_text()
assert '4 of 4 attempts finished' in Path('other-tab.txt').read_text()
assert read('pre') == read('afterScore') == []
assert read('rescored')['judgement']['updated'] == task['correct']
done = read('completed')
assert done['attempts'][0] == read('interrupted')['attempts'][0]
assert done['state'] == 'completed' and done['completed'] == done['scheduled'] == 4
assert len(read('beforeResume')) == 1 and len(read('dispatch')) == 4
for row, logged in zip(done['attempts'],read('dispatch')):
    assert row['id'] == logged['id'] and row['input'] == json.loads(logged['request'])
    assert logged['answer'] == row['answer'] and logged['chargeUsd'] == 0
    correct = int(logged['answer']) == sum(row['input']['numbers'])
    assert row['status'] == ('correct' if correct else 'incorrect')
print('Reopen, refresh, journal, scores, prior result and zero spend verified')
