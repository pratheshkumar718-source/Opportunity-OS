import logging

SENSITIVE_KEYS = ("key", "token", "secret", "password", "authorization")


def configure_logging() -> None:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s %(name)s :: %(message)s",
    )


def redact(payload: dict) -> dict:
    return {
        k: ("***" if any(s in k.lower() for s in SENSITIVE_KEYS) else v)
        for k, v in payload.items()
    }
