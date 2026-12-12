"""The sole local provider. Its dispatch journal is independent of worker checkpoints."""
from contextlib import closing
from datetime import datetime, timezone
import json
import signal
import sqlite3
import time


def timestamp():
    return datetime.now(timezone.utc).isoformat()


def dispatch(path, operation, slot, timeout_ms):
    request = slot["input"]
    with closing(sqlite3.connect(path)) as db:
        db.execute("""create table if not exists calls (
            id text primary key, operation text, request text, at text, ended text,
            answer text, error text, wallMs integer, chargeUsd integer default 0)""")
        with db:
            db.execute("insert into calls(id, operation, request, at) values (?,?,?,?)",
                       (slot["id"], operation, json.dumps(request), timestamp()))

        def expired(*args):
            raise TimeoutError

        signal.signal(signal.SIGALRM, expired)
        start = time.monotonic()
        answer = error = None
        try:
            signal.setitimer(signal.ITIMER_REAL, timeout_ms / 1000)
            time.sleep(.2)
            numbers = request["numbers"]
            answer = str(numbers[0] if request["condition"] == "First number" else sum(numbers))
        except TimeoutError:
            error = "Local provider timed out"
        finally:
            signal.setitimer(signal.ITIMER_REAL, 0)
        elapsed = round((time.monotonic() - start) * 1000)
        with db:
            db.execute("update calls set ended=?, answer=?, error=?, wallMs=? where id=?",
                       (timestamp(), answer, error, elapsed, slot["id"]))


def score(reference, answer):
    return "correct" if reference == answer else "incorrect"
