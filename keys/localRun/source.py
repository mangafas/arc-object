import runpy


def local_run(arc, **args):
    if arc.startswith("trial."):
        if args:
            raise ValueError("a trial identifies its own operation")
        args = {"id": arc[6:]}
    elif arc != "workbench":
        raise ValueError("unknown run collection")
    elif args == {"view":"preview"}:
        return runpy.run_path("desk/workbench.py")["preview"]()
    if set(args) - {"id"}:
        raise ValueError("inspect with an optional operation id")
    return runpy.run_path("desk/workbench.py")["inspect_run"](**args)
