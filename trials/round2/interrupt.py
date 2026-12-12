from pathlib import Path
import json, os, time, signal, subprocess, sqlite3
out=Path(os.environ['E'])
home=Path(os.environ['ARC_DATA_DIR'])/'runs'
if home.resolve() != (out/'home/runs').resolve() or home.exists():
    raise SystemExit('Use a new isolated probe home under $E/home')


def cli(*args):
    return json.loads(subprocess.check_output(['bin/arc',*args], stderr=subprocess.DEVNULL))
def save(name, d):
    (out/(name+'.json')).write_text(json.dumps(d, indent=2))
def calls():
    if not (home/'provider.sqlite').exists(): return []
    db=sqlite3.connect((home/'provider.sqlite').as_uri()+'?mode=ro',uri=True)
    db.row_factory=sqlite3.Row
    return [dict(row) for row in db.execute("select * from calls")]
save('pre',calls())
save('rescore',cli('run',json.dumps(dict(action='rescore',id='check1',attempt='spike-91-153a583cab563a3e'))))
save('rescored',cli('ask','workbench','localRun','{"id":"check1"}'))
save('afterScore',calls())
r=cli('run',json.dumps(dict(action='start',id='studyRun')))
save('accepted',r)
for _ in range(800):
    for path in home.glob('*/state.json'):
        run=json.loads(path.read_text())
        if run['id']=='studyRun' and run['state']=='running' and run['completed']==1 and not run.get('inFlight'):
            if run['workerPid'] != r['workerPid']:
                raise RuntimeError('Unexpected worker PID')
            cmd=subprocess.check_output(['ps','-p',str(r['workerPid']),'-o','command='],text=True)
            if 'worker.py --work studyRun' not in cmd:
                raise RuntimeError('Unexpected worker command')
            os.kill(r['workerPid'],signal.SIGKILL)
            save('interrupted',cli('ask','workbench','localRun','{"id":"studyRun"}'))
            save('beforeResume',calls())
            raise SystemExit(0)
    time.sleep(.01)
raise RuntimeError("No safe interruption point")
