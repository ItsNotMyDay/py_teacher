def normalize_output(value: str) -> str:
    """Normalize line endings without hiding meaningful whitespace."""
    return value.replace("\r\n", "\n").replace("\r", "\n")


def output_matches(actual: str, expected: str) -> bool:
    return normalize_output(actual) == normalize_output(expected)
