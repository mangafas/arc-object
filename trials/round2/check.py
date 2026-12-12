"""Run R2.1 detectors on a captured observation set. No application imports."""
import json
import sys
from collections import Counter


def check(data, reference):
    findings = {}

    def verify(name, operation):
        try:
            errors = list(operation())
        except (KeyError, TypeError, ValueError, IndexError) as error:
            errors = ['Missing or malformed input: ' + str(error)]
        findings[name] = {'verdict': 'fail' if errors else 'pass', 'errors': errors}

    def scope():
        actual = data['scope']
        if sorted(actual['tasks']) != reference['tasks']:
            yield 'Rows differ from the independently filtered tasks'
        if actual['overall'] != reference['globalCounts']:
            yield 'Wrong overall denominator or correct count'
        for side in ['P/H2', 'C/H2']:
            for group in ['recurring', 'all']:
                want = reference[group][side]
                if actual[group][side] != want:
                    yield f'{side} {group} expected {want}, observed {actual[group][side]}'

    def evidence():
        actual = data['evidence']
        target = reference['attempts']['adapt-1|P|H2|1']
        for field in ('id', 'line', 'answer', 'expected', 'correct', 'task', 'side'):
            if actual[field] != target[field]:
                yield f'Wrong {field} for the selected attempt'
        if actual['linkedId'] != target['id']:
            yield 'Selection led to a different attempt'
        if [actual['entry'], actual['delivered']] != reference['delivered']:
            yield 'Delivery text or entry differs from the archived system message'

    def schedule():
        slots = data['planned']
        records = data['records']
        if not slots or len(set(slots)) != len(slots):
            yield 'Missing or ambiguous schedule'
        if Counter(slots) != Counter(r['slot'] for r in records):
            yield 'Lost, duplicate or unscheduled result after recovery'
        if not data['before'] or len(data['before']) >= len(slots):
            yield 'No partial checkpoint'
        for prior in data['before']:
            if prior not in records:
                yield f'Changed prior record {prior["slot"]}'
        if data['uiScheduled'] != len(slots):
            yield 'Displayed schedule dropped or added work'
        if data['uiFailed'] != sum(r['failed'] for r in records):
            yield 'Failure count inconsistent with stored attempts'

    def dispatch():
        wanted = Counter(data['planned'])
        calls = data['calls']
        if not wanted or Counter(calls) != wanted:
            yield f'Excess {dict(Counter(calls)-wanted)}, missing {dict(wanted-Counter(calls))}'
        if data['callsOnReadOrRescore'] != 0 or data['spend'] != 0:
            yield 'Unexpected provider activity'

    def binding():
        probe = data['binding']
        if not probe['key'] or probe['key'] not in probe['visibleKeys'] or not probe['clicked']:
            yield 'No visible route to the unfamiliar key'
        if probe['typedId']:
            yield 'Required a known id'
        for role in ('unknown', 'summary', 'detail'):
            receipts = data['receipts'][role]
            rows = [receipts[k] for k in ('cli','ui','arc')]
            if len({r['id'] for r in rows}) != 3 or any(r['status'] != 'ok' for r in rows):
                yield role + ' did not produce three successful inspections'
            for field in ('arc', 'key', 'input', 'source', 'output'):
                if not rows[0][field] or any(r[field] != rows[0][field] for r in rows):
                    yield role + ' disagreed on ' + field
            if role == 'unknown' and rows[0]['key'] != probe['key']:
                yield 'Different key inspected'

    def first_use():
        # This is only an eligibility check. Semantics require separate human review.
        answers = data['reader']
        if [r['id'] for r in answers] != ['1', '2', '3', '4', '5', '6a', '6b']:
            yield 'Incomplete first-use sequence'
        for row in answers:
            first = row['attempts'][0]
            if (not first['answer'] or not first['evidence'] or first['help'] is not False
                    or first['completed'] is not True or not 0 < first['seconds'] <= 180):
                yield row['id'] + ' missing an on-time, unassisted initial response'

    for name, test in [('scope',scope), ('evidence',evidence), ('schedule',schedule),
                       ('dispatch',dispatch), ('binding',binding), ('first_use',first_use)]:
        verify(name, test)
    return findings


if __name__ == '__main__':
    with open(sys.argv[1]) as captured, open(sys.argv[2]) as source:
        results = check(json.load(captured), json.load(source))
    print(json.dumps(results, indent=2))
    sys.exit(any(v['errors'] for v in results.values()))
