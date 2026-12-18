import os, httpx, psycopg
from psycopg.rows import dict_row
from fastapi import Header, HTTPException

# import os
from pathlib import Path
from dotenv import load_dotenv

# Explicitly load /home/romaisa/my-signs/backend/.env regardless of where uvicorn is started
load_dotenv(Path(__file__).resolve().parent.parent / ".env")

def env(k):
    return os.environ[k]

# def env(k): return os.environ[k]
def db(): return psycopg.connect(env("DATABASE_URL"), row_factory=dict_row, prepare_threshold=None)

def auth_user(authorization: str = Header("")):
    """Validate the Supabase JWT by asking Supabase Auth."""
    if not authorization.startswith("Bearer "): raise HTTPException(401, "Sign in required")
    r = httpx.get(env("SUPABASE_URL") + "/auth/v1/user", headers={"apikey": env("SUPABASE_SERVICE_KEY"), "Authorization": authorization})
    if r.status_code != 200: raise HTTPException(401, "Invalid session")
    return r.json()

def child_role(c, uid, cid):
    r = c.execute("""select case when guardian_id=%(u)s then 'guardian' when exists(select 1 from child_access a
      where a.child_id=ch.id and a.user_id=%(u)s and a.revoked_at is null) then 'view_suggest' end r
      from children ch where id=%(c)s and deleted_at is null""", {"u": uid, "c": cid}).fetchone()
    return r and r["r"]

def require(c, uid, cid, guardian=False):
    role = child_role(c, uid, cid)
    if not role or (guardian and role != "guardian"): raise HTTPException(404, "Not found")
    return role

def storage(method, path, **kw):
    key = env("SUPABASE_SERVICE_KEY")
    h = {"apikey": key, "Authorization": f"Bearer {key}", **kw.pop("headers", {})}
    r = httpx.request(method, f'{env("SUPABASE_URL")}/storage/v1/object/{path}', headers=h, timeout=60, **kw)
    if r.status_code >= 300: raise HTTPException(502, "Storage error, please retry")
    return r
