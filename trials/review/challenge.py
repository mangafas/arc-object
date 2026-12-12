"""Replay paired R2.1 challenges on copies of the masked packet. Only writes to temporary files."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory

from recheck import issues

# Expected component and diagnostic substring. An exception does not count as detection.
CASES = {
    'control': (None, ''),
    'valid-label': (None, ''),
    'filtered': ('scope', 'denominator'),
    'other-repeat': ('evidence', 'different attempt'),
    'lost-miss': ('schedule', 'Lost'),
    'extra-call': ('dispatch', 'Excess'),
    'hidden': ('binding', 'No visible route'),
    'cli-only': ('binding', 'No visible route'),
    'assisted': ('first_use', 'unassisted'),
    'second-try': ('first_use', 'unassisted'),
}


def read(path):
    return json.loads(path.read_text())


def write(path, value):
    path.write_text(json.dumps(value))


def inject(root, case):
    path = root / '1280-ui.json'
    ui = read(path)
    if case in ('filtered', 'valid-label'):
        text = ui['comparison']['text']
        anchor = 'Showing 5 of 24 questions.'
        assert text.count(anchor) == 1
        label = '344 of 360' if case == 'filtered' else '15 of 30'
        ui['comparison']['text'] = text.replace(anchor, anchor + f'\nFiltered attempts matched: {label}.')
    elif case == 'other-repeat':
        other = read(root / 'reference.json')['attempts']['adapt-1|P|H2|2']
        request = next(r['query'] for r in ui['logs'] if r['query']['key'] == 'observation')
        assert other['answer'] == '35555' and request['args']['id'] != other['id']
        request['args']['id'] = other['id']
    elif case in ('hidden', 'cli-only'):
        for width in (1280, 390):
            path = root / f'{width}-ui.json'
            capture = read(path)
            route = capture['binding']
            route['visibleKeys'].remove(route['key'])
            route['clicked'] = False
            if case == 'cli-only':
                capture['logs'] = [r for r in capture['logs'] if r['query']['key'] != route['key']]
            write(path, capture)
        return
    elif case == 'lost-miss':
        path = root / 'completed.json'
        run = read(path)
        dropped = run['attempts'].pop(0)
        assert dropped['status'] == 'incorrect'
        return write(path, run)
    elif case == 'extra-call':
        path = root / 'dispatch.json'
        log = read(path)
        return write(path, log + [log[0]])
    elif case == 'assisted':
        path = root / 'P/observed.json'
        flags = read(path)
        flags[0]['help'] = True
        return write(path, flags)
    else:
        return
    write(path, ui)


def command(root, script, *args):
    return subprocess.run([sys.executable, '-B', str(script), *args], cwd=root,
                          capture_output=True, text=True)


def trial(root, case, scripts):
    raw = command(root, scripts / 'extract.py')
    if raw.returncode:
        return {'adapter': [raw.stderr.strip().splitlines()[-1]]}
    facts = json.loads(raw.stdout)
    if case == 'control':
        assert facts == read(root / 'facts.json')
    if case == 'second-try':
        attempts = facts['reader'][0]['attempts']
        attempts[0]['help'] = True
        attempts.insert(0, dict(answer='I cannot tell.', completed=False, help=False,
                                seconds=25, evidence=['01.png']))
    write(root / 'input.json', facts)
    run = command(root, scripts / 'check.py', 'input.json', 'reference.json')
    findings = json.loads(run.stdout)
    failures = {k: v['errors'] for k, v in findings.items() if v['errors']}
    assert run.returncode == int(bool(failures))
    return failures


def main(packet, scripts):
    for case, (target, reason) in CASES.items():
        with TemporaryDirectory() as tmp:
            root = Path(tmp) / 'copy'
            shutil.copytree(packet, root)
            inject(root, case)
            additions = list(issues(root))
            original = trial(root, case, scripts)
            revised = {k: list(v) for k, v in original.items()}
            for component, error in additions:
                revised.setdefault(component, []).append(error)
            for version, faults in [('R2.1', original), ('R2.1-review.2', revised)]:
                # A broken adapter leaves the other grades unobserved. Never treat it as detection.
                components = set(faults) - {'adapter'}
                confirmed = (components == {target} and any(reason in e for e in faults[target])
                             if target else not faults)
                print(json.dumps(dict(case=case, version=version, expected=target,
                                      confirmed=confirmed, faults=faults)))
                if version == 'R2.1-review.2' and not confirmed:
                    raise SystemExit('Detection regression: ' + case)


if __name__ == '__main__':
    main(*[Path(p).resolve() for p in sys.argv[1:]])
