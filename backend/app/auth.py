from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel

USERNAME = "user"
PASSWORD = "password"

router = APIRouter(prefix="/api")


class Credentials(BaseModel):
    username: str
    password: str


class User(BaseModel):
    username: str


def current_user(request: Request) -> User:
    username = request.session.get("username")
    if username is None:
        raise HTTPException(status_code=401, detail="Not signed in")
    return User(username=username)


CurrentUser = Annotated[User, Depends(current_user)]


@router.post("/login")
def login(credentials: Credentials, request: Request) -> User:
    if (credentials.username, credentials.password) != (USERNAME, PASSWORD):
        raise HTTPException(status_code=401, detail="Incorrect username or password")
    request.session["username"] = credentials.username
    return User(username=credentials.username)


@router.post("/logout", status_code=204)
def logout(request: Request) -> None:
    request.session.clear()


@router.get("/me")
def me(user: CurrentUser) -> User:
    return user
