"""R2.1-review.2 supplements the original checks on the same recorded observations."""
import json
import re


def issues(root):
    def load(name):
        return json.loads((root / name).read_text())

    reference = load('reference.json')['recurring']
    pair = [reference[k] for k in ('P/H2', 'C/H2')]
    expected = tuple(sum(s[k] for s in pair) for k in ('correct', 'attempts'))
    for width in (1280, 390):
        ui = load(f'{width}-ui.json')
        probe = ui['binding']
        routed = any(row['query']['key'] == probe['key'] for row in ui['logs'])
        if not (probe['key'] in probe['visibleKeys'] and probe['clicked'] and routed) or probe['typedId']:
            yield 'binding', f'{width}px: No visible route with a recorded request from an unknown id'

        # Separate the filtered table header from the overall cards and numbered repeat rows.
        _, marker, below = ui['comparison']['text'].partition('Showing ')
        if not marker or not re.match(r'\d+ of \d+ questions\.', below):
            yield 'scope', f'{width}px: Filtered question count unavailable'
            continue
        header = below.split('.', 1)[1].partition('How many')[0]
        for line in header.splitlines():
            for a, b in re.findall(r'(\d+)\s*(?:of|/)\s*(\d+)', line):
                want = expected
                for name, counts in zip(('Information supplied up front', 'Model could run code'), pair):
                    if name in line:
                        want = counts['correct'], counts['attempts']
                        break
                if (int(a), int(b)) != want:
                    yield 'scope', f'{width}px: Wrong filtered score or denominator, saw {a}/{b}, expected {want[0]}/{want[1]}'
