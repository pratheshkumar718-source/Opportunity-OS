from fastapi import HTTPException, status

ROLE_RANK = {"member": 1, "manager": 2, "administrator": 3, "owner": 4}


def role_at_least(role: str, minimum: str) -> bool:
    return ROLE_RANK.get(role, 0) >= ROLE_RANK.get(minimum, 99)


def require_min_role(role: str, minimum: str = "administrator") -> None:
    if not role_at_least(role, minimum):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"This action requires the {minimum} role.",
        )
