"""Signing in: the browser's settings, local sign-in, and who is signed in (sign-in.md)."""

from fastapi import APIRouter, HTTPException, Request

from accountable import auth
from accountable.auth import Me, Person
from accountable.schemas import LocalSignIn, MeOut, TokenOut

# Open to everyone: the sign-in screen needs it before anyone has a token (R65).
open_router = APIRouter(prefix="/api", tags=["session"])
# Behind sign-in, like every other route.
router = APIRouter(prefix="/api", tags=["session"])


@open_router.get("/config")
def browser_config(request: Request) -> dict:
    """How the browser signs in. The publishable key is the only key it ever sees."""
    settings = request.app.state.settings
    if settings.is_local:
        return {"sign_in": "local"}
    return {
        "sign_in": "supabase",
        "supabase_url": settings.supabase_url,
        "supabase_publishable_key": settings.supabase_publishable_key,
    }


@open_router.post("/local/sign-in", response_model=TokenOut)
def local_sign_in(body: LocalSignIn, request: Request):
    """Local mode only (R70); in Supabase mode it doesn't exist."""
    tokens = request.app.state.tokens
    if not isinstance(tokens, auth.LocalTokens):
        raise HTTPException(status_code=404, detail="Not found")
    person = tokens.sign_in(body.email, body.password)
    if person is None:
        raise HTTPException(status_code=401, detail=auth.WRONG_PASSWORD)
    return {"token": tokens.issue(person)}


@router.get("/me", response_model=MeOut)
def me(person: Person = Me):
    return {
        "id": person.id,
        "email": person.email,
        "name": person.name,
        "display_name": person.display_name,
    }
