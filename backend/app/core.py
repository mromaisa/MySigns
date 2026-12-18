import os
from pathlib import Path
import httpx
import psycopg
from psycopg.rows import dict_row
from fastapi import Header, HTTPException
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

DEMO_USERS = {
    "parent": {
        "id": "00000000-0000-0000-0000-000000000001",
        "name": "Demo Parent",
        "email": "parent@demo.local",
        "role": "parent",
    },
    "teacher": {
        "id": "00000000-0000-0000-0000-000000000002",
        "name": "Demo Teacher",
        "email": "teacher@demo.local",
        "role": "teacher",
    },
}

def env(k):
    return os.environ[k]

def db():
    return psycopg.connect(env("DATABASE_URL"), row_factory=dict_row, prepare_threshold=None)

def auth_user(x_demo_role: str = Header(default="parent")):
    """Bypass login: return a fixed demo user based on optional X-Demo-Role header."""
    role = x_demo_role.lower().strip()
    if role not in DEMO_USERS:
        role = "parent"
    return DEMO_USERS[role]

def ensure_demo_user(c, u):
    """Make sure the demo user exists in the users table so foreign keys never fail."""
    c.execute(
        "insert into users(id, name, email, role) values(%s, %s, %s, %s) on conflict (id) do nothing",
        [u["id"], u["name"], u["email"], u["role"]],
    )
    return c.execute("select * from users where id=%s", [u["id"]]).fetchone()

def child_role(c, uid, cid):
    r = c.execute(
        """select case when guardian_id=%(u)s then 'guardian'
           when exists(select 1 from child_access a
             where a.child_id=ch.id and a.user_id=%(u)s and a.revoked_at is null) then 'view_suggest' end r
           from children ch where id=%(c)s and deleted_at is null""",
        {"u": uid, "c": cid},
    ).fetchone()
    return r and r["r"]

def require(c, uid, cid, guardian=False):
    role = child_role(c, uid, cid)
    if not role or (guardian and role != "guardian"):
        raise HTTPException(404, "Not found")
    return role

def storage(method, path, **kw):
    key = env("SUPABASE_SERVICE_KEY")
    h = {"apikey": key, "Authorization": f"Bearer {key}", **kw.pop("headers", {})}
    r = httpx.request(method, f'{env("SUPABASE_URL")}/storage/v1/object/{path}', headers=h, timeout=60, **kw)
    if r.status_code >= 300:
        raise HTTPException(502, "Storage error, please retry")
    return r