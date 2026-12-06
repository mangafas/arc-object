import math


def spread(values):
    """Basic statistics for a list of numbers."""
    xs = sorted(float(v) for v in values)
    n = len(xs)
    if n == 0:
        return None
    mean = sum(xs) / n
    mid = n // 2
    median = xs[mid] if n % 2 else (xs[mid - 1] + xs[mid]) / 2
    var = sum((x - mean) ** 2 for x in xs) / n
    return {
        "n": n,
        "min": xs[0],
        "max": xs[-1],
        "sum": sum(xs),
        "mean": mean,
        "median": median,
        "stdev": math.sqrt(var),
    }
