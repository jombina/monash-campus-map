"""Rewrites openMetres / coveredMetres of the bundled routes listed in
src/data/shelteredWalks.json: the stretch's metres minus its open part become covered."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ROUTES = ROOT / 'src' / 'data' / 'sampleRoutes'


def apply(option, walk):
    first, last = walk['segments']
    stretch = round(sum(s['metres'] for s in option['segments'][first:last + 1]), 1)
    sheltered = round(stretch - walk['openMetres'], 1)
    base_open = round(sum(s['metres'] for s in option['segments'] if not s['indoor']), 1)
    option['openMetres'] = round(base_open - sheltered, 1)
    option['coveredMetres'] = round(option.get('coveredMetres', 0) + sheltered, 1)


def main():
    for walk in json.loads((ROOT / 'src' / 'data' / 'shelteredWalks.json').read_text())['walks']:
        path = ROUTES / f"{walk['file']}.json"
        route = json.loads(path.read_text(encoding='utf-8'))
        apply(route[walk['option']], walk)
        path.write_text(json.dumps(route, separators=(',', ':'), ensure_ascii=False), encoding='utf-8')


if __name__ == '__main__':
    main()
