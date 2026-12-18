import hashlib, json, os, re, secrets, uuid
from uuid import UUID
from fastapi import Depends, FastAPI, File, Form, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from .core import auth_user, db, ensure_demo_user, require, storage
from .search import rank

app = FastAPI(title="My Signs (Live Demo)")
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)

BUCKET, MAX_BYTES, GROUPS = "sign-videos", 25 * 1024 * 1024, ("body", "hand", "movement", "orientation")

@app.get("/health", include_in_schema=False)
def health():
    try:
        with db() as c:
            c.execute("select 1")
        return {"status": "ok"}
    except Exception:
        raise HTTPException(status_code=503, detail="Database unavailable")

def me(u=Depends(auth_user)):
    with db() as c:
        return ensure_demo_user(c, u)

class Profile(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    role: str = Field(pattern="^(parent|teacher)$")

@app.get("/me")
def get_me(user=Depends(me)):
    return user

@app.post("/me")
def create_me(p: Profile, u=Depends(auth_user)):
    """Keep endpoint alive for frontend compatibility; updates demo profile in-place."""
    with db() as c:
        ensure_demo_user(c, u)
        return c.execute(
            "update users set name=%s, role=%s where id=%s returning *",
            [p.name, p.role, u["id"]],
        ).fetchone()

class Child(BaseModel):
    display_name: str = Field(min_length=1, max_length=60)
    avatar: str | None = Field(None, max_length=8)

@app.get("/children")
def children(user=Depends(me)):
    with db() as c:
        return c.execute(
            """select id,display_name,avatar from children where deleted_at is null and (guardian_id=%(u)s or id in
              (select child_id from child_access where user_id=%(u)s and revoked_at is null)) order by created_at""",
            {"u": user["id"]},
        ).fetchall()

@app.post("/children")
def add_child(b: Child, user=Depends(me)):
    if user["role"] != "parent":
        raise HTTPException(403, "Parents only")
    with db() as c:
        return c.execute(
            "insert into children(guardian_id,display_name,avatar) values(%s,%s,%s) returning id,display_name,avatar",
            [user["id"], b.display_name, b.avatar],
        ).fetchone()

SELECT = """select s.*, array(select alias from sign_aliases a where a.sign_id=s.id) aliases,
 coalesce((select json_object_agg(grp,v) from (select grp,json_agg(value) v from sign_features f where f.sign_id=s.id group by grp) x),'{}') features from signs s"""

@app.get("/children/{cid}/signs")
def signs(
    cid: UUID,
    q: str = "",
    category: str = "",
    exact: bool = False,
    body: list[str] = Query([]),
    hand: list[str] = Query([]),
    movement: list[str] = Query([]),
    orientation: list[str] = Query([]),
    user=Depends(me),
):
    with db() as c:
        role = require(c, user["id"], cid)
        rows = c.execute(
            SELECT + " where child_id=%s and (status='active' or %s)",
            [cid, role == "guardian"],
        ).fetchall()
    return rank(rows, q, category, dict(zip(GROUPS, (body, hand, movement, orientation))), exact)

class SignData(BaseModel):
    meaning: str = Field(min_length=1, max_length=100)
    category: str = Field(min_length=1, max_length=50)
    context: str = Field("", max_length=500)
    aliases: list[str] = []
    features: dict[str, list[str]] = {}
    status: str = Field("active", pattern="^(active|retired)$")

def save_extras(c, sid, d):
    c.execute("delete from sign_aliases where sign_id=%s", [sid])
    c.execute("delete from sign_features where sign_id=%s", [sid])
    for a in set(filter(None, (x.strip() for x in d.aliases))):
        c.execute("insert into sign_aliases(sign_id,alias) values(%s,%s)", [sid, a])
    for g in GROUPS:
        for v in set(d.features.get(g, [])):
            c.execute("insert into sign_features(sign_id,grp,value) values(%s,%s,%s)", [sid, g, v])

@app.post("/children/{cid}/signs")
def add_sign(cid: UUID, data: str = Form(), duration: float = Form(), video: UploadFile = File(), user=Depends(me)):
    with db() as c:
        require(c, user["id"], cid, True)
    try:
        d = SignData(**json.loads(data))
    except ValueError:
        raise HTTPException(422, "Invalid sign details")
    mime, blob = (video.content_type or "").split(";")[0], video.file.read(MAX_BYTES + 1)
    magic = {"video/webm": blob[:4] == b"\x1aE\xdf\xa3", "video/mp4": blob[4:8] == b"ftyp"}
    if not magic.get(mime):
        raise HTTPException(415, "Only WebM or MP4 video")
    if len(blob) > MAX_BYTES:
        raise HTTPException(413, "Video exceeds 25 MB")
    if not 1 <= duration <= 20:
        raise HTTPException(422, "Video must be 1-20 seconds")
    key = f"{cid}/{uuid.uuid4()}.{mime.split('/')[1]}"
    storage("POST", f"{BUCKET}/{key}", content=blob, headers={"Content-Type": mime})
    try:
        with db() as c:
            sid = c.execute(
                "insert into signs(child_id,meaning,category,context) values(%s,%s,%s,%s) returning id",
                [cid, d.meaning, d.category, d.context],
            ).fetchone()["id"]
            c.execute(
                "insert into sign_media(sign_id,storage_key,mime,size,duration) values(%s,%s,%s,%s,%s)",
                [sid, key, mime, len(blob), duration],
            )
            save_extras(c, sid, d)
    except Exception:
        storage("DELETE", f"{BUCKET}/{key}")
        raise
    return {"id": sid}

def load_sign(c, sid, user, guardian=False):
    s = c.execute("select * from signs where id=%s for update", [sid]).fetchone()
    if not s:
        raise HTTPException(404, "Not found")
    if require(c, user["id"], s["child_id"], guardian) != "guardian" and s["status"] != "active":
        raise HTTPException(404, "Not found")
    return s

def apply_change(c, s, meaning, context):
    if (meaning, context) != (s["meaning"], s["context"]):
        c.execute(
            "insert into sign_versions(sign_id,version,meaning,context) values(%s,%s,%s,%s)",
            [s["id"], s["version"], s["meaning"], s["context"]],
        )
        c.execute(
            "update signs set meaning=%s,context=%s,version=version+1,updated_at=now() where id=%s",
            [meaning, context, s["id"]],
        )

@app.patch("/signs/{sid}")
def edit_sign(sid: UUID, d: SignData, user=Depends(me)):
    with db() as c:
        apply_change(c, load_sign(c, sid, user, True), d.meaning, d.context)
        c.execute("update signs set category=%s,status=%s,updated_at=now() where id=%s", [d.category, d.status, sid])
        save_extras(c, sid, d)
    return {"ok": True}

@app.delete("/signs/{sid}")
def delete_sign(sid: UUID, user=Depends(me)):
    with db() as c:
        load_sign(c, sid, user, True)
        key = c.execute("select storage_key from sign_media where sign_id=%s", [sid]).fetchone()["storage_key"]
        storage("DELETE", f"{BUCKET}/{key}")
        c.execute("delete from signs where id=%s", [sid])
    return {"ok": True}

@app.get("/signs/{sid}/url")
def media_url(sid: UUID, user=Depends(me)):
    with db() as c:
        load_sign(c, sid, user)
        key = c.execute("select storage_key from sign_media where sign_id=%s", [sid]).fetchone()["storage_key"]
    r = storage("POST", f"sign/{BUCKET}/{key}", json={"expiresIn": 60}).json()
    return {"url": os.environ["SUPABASE_URL"] + "/storage/v1" + r["signedURL"]}

def digest(t):
    return hashlib.sha256(t.encode()).hexdigest()

CODE_ALPHABET = "ABCDEFGHJKMNPQRSTVWXYZ23456789"

def new_code():
    return "".join(secrets.choice(CODE_ALPHABET) for _ in range(12))

def normalize_code(t):
    return re.sub(r"[^A-Za-z0-9]", "", t).upper()

class Invite(BaseModel):
    email: str | None = None

class Accept(BaseModel):
    token: str

@app.post("/children/{cid}/invitations")
def invite(cid: UUID, b: Invite, user=Depends(me)):
    token = new_code()
    with db() as c:
        require(c, user["id"], cid, True)
        c.execute(
            "insert into invitations(child_id,token_hash,email,expires_at) values(%s,%s,%s,now()+interval '48 hours')",
            [cid, digest(token), (b.email or "").strip().lower() or None],
        )
    return {"token": token}

@app.post("/invitations/accept")
def accept(b: Accept, user=Depends(me)):
    if user["role"] != "teacher":
        raise HTTPException(403, "Switch to Demo Teacher to accept invitations")
    candidates = list(dict.fromkeys([digest(b.token), digest(normalize_code(b.token))]))
    with db() as c:
        inv = None
        for h in candidates:
            inv = c.execute(
                """update invitations set accepted_at=now() where token_hash=%s and accepted_at is null and expires_at>now()
                  and (email is null or email=%s) returning child_id""",
                [h, user["email"].lower()],
            ).fetchone()
            if inv:
                break
        if not inv:
            raise HTTPException(404, "Invitation is invalid or expired")
        c.execute(
            "insert into child_access(child_id, user_id) values(%s, %s) on conflict (child_id, user_id) where revoked_at is null do nothing",
            [inv["child_id"], user["id"]],
        )
    return inv

@app.get("/children/{cid}/access")
def access(cid: UUID, user=Depends(me)):
    with db() as c:
        require(c, user["id"], cid, True)
        return c.execute(
            "select u.id,u.name,u.email from child_access a join users u on u.id=a.user_id where child_id=%s and revoked_at is null",
            [cid],
        ).fetchall()

@app.delete("/children/{cid}/access/{uid}")
def revoke(cid: UUID, uid: UUID, user=Depends(me)):
    with db() as c:
        require(c, user["id"], cid, True)
        c.execute(
            "update child_access set revoked_at=now() where child_id=%s and user_id=%s and revoked_at is null",
            [cid, uid],
        )
        c.execute("update invitations set expires_at=now() where child_id=%s and accepted_at is null", [cid])
    return {"ok": True}

class Suggestion(BaseModel):
    meaning: str = Field("", max_length=100)
    context: str = Field("", max_length=500)
    note: str = Field("", max_length=500)

class Review(Suggestion):
    accept: bool

@app.post("/signs/{sid}/suggestions")
def suggest(sid: UUID, b: Suggestion, user=Depends(me)):
    if not (b.meaning.strip() or b.context.strip()):
        raise HTTPException(422, "Suggest a meaning or context")
    with db() as c:
        load_sign(c, sid, user)
        if user["role"] != "teacher":
            raise HTTPException(403, "Switch to Demo Teacher to suggest edits")
        c.execute(
            "insert into sign_suggestions(sign_id,teacher_id,meaning,context,note) values(%s,%s,%s,%s,%s)",
            [sid, user["id"], b.meaning.strip(), b.context.strip(), b.note],
        )
    return {"ok": True}

@app.get("/children/{cid}/suggestions")
def pending(cid: UUID, user=Depends(me)):
    with db() as c:
        require(c, user["id"], cid, True)
        return c.execute(
            """select g.id,g.meaning,g.context,g.note,s.meaning current_meaning,s.context current_context from sign_suggestions g
              join signs s on s.id=g.sign_id where s.child_id=%s and g.status='pending' order by g.created_at""",
            [cid],
        ).fetchall()

@app.get("/children/{cid}/suggestions/mine")
def my_suggestions(cid: UUID, user=Depends(me)):
    if user["role"] != "teacher":
        raise HTTPException(403, "Teachers only")
    with db() as c:
        require(c, user["id"], cid)
        return c.execute(
            """select g.id,g.sign_id,g.meaning,g.context,g.note,g.status,g.created_at,g.reviewed_at,
              s.meaning current_meaning,s.context current_context from sign_suggestions g
              join signs s on s.id=g.sign_id where s.child_id=%s and g.teacher_id=%s order by g.created_at desc""",
            [cid, user["id"]],
        ).fetchall()

@app.patch("/children/{cid}")
def edit_child(cid: UUID, b: Child, user=Depends(me)):
    with db() as c:
        require(c, user["id"], cid, True)
        return c.execute(
            "update children set display_name=%s, avatar=coalesce(%s, avatar) where id=%s returning id,display_name,avatar",
            [b.display_name, b.avatar, cid],
        ).fetchone()

@app.delete("/children/{cid}")
def delete_child(cid: UUID, user=Depends(me)):
    with db() as c:
        require(c, user["id"], cid, True)
        c.execute("update children set deleted_at=now() where id=%s", [cid])
        c.execute("update child_access set revoked_at=now() where child_id=%s and revoked_at is null", [cid])
        c.execute("update invitations set expires_at=now() where child_id=%s and accepted_at is null", [cid])
    return {"ok": True}

@app.post("/suggestions/{gid}/review")
def review(gid: UUID, b: Review, user=Depends(me)):
    with db() as c:
        g = c.execute("select * from sign_suggestions where id=%s and status='pending' for update", [gid]).fetchone()
        if not g:
            raise HTTPException(404, "Not found")
        s = load_sign(c, g["sign_id"], user, True)
        if b.accept:
            apply_change(c, s, b.meaning.strip() or s["meaning"], b.context.strip() or s["context"])
        c.execute(
            "update sign_suggestions set status=%s,reviewed_at=now() where id=%s",
            ["accepted" if b.accept else "rejected", gid],
        )
    return {"ok": True}