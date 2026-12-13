import runpy


def judgement(arc, id=None, view=None):
    return runpy.run_path("desk/judgements.py")["inspect"](arc, id, view)
