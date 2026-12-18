"""Needs TEST_DATABASE_URL pointing at an EMPTY throwaway Postgres. Supabase Auth and Storage are faked."""
import os, json, pathlib, psycopg
os.environ.update(DATABASE_URL=os.environ["TEST_DATABASE_URL"], SUPABASE_URL="http://fake", SUPABASE_SERVICE_KEY="x")
from fastapi.testclient import TestClient
from app import main, core

def test_full_workflow():
    with psycopg.connect(os.environ["DATABASE_URL"]) as c:
        c.execute((pathlib.Path(__file__).parent.parent / "migrations/001_schema.sql").read_text())
    api = TestClient(main.app)
    assert api.get("/children").status_code == 401
    class R:
        def json(self): return {"signedURL": "/signed"}
    main.storage = lambda *a, **k: R()
    who = {}
    main.app.dependency_overrides[core.auth_user] = lambda: who["u"]
    def be(i): who["u"] = {"id": f"00000000-0000-0000-0000-00000000000{i}", "email": f"u{i}@x.test"}
    for i, role in [(1, "parent"), (2, "parent"), (3, "teacher")]:
        be(i); assert api.post("/me", json={"name": role, "role": role}).status_code == 200
    be(1)
    r = api.post("/children", json={"display_name": "Sam"}); assert r.status_code == 200, r.text
    cid = r.json()["id"]
    sid = api.post(f"/children/{cid}/signs", data={"data": json.dumps({"meaning": "Water", "category": "Food", "aliases": ["drink"], "features": {"hand": ["pointing"]}}), "duration": 5},
                   files={"video": ("a.webm", b"\x1aE\xdf\xa3abc", "video/webm")}).json()["id"]
    for i in (2, 3):
        be(i); assert api.get(f"/children/{cid}/signs").status_code == 404
        assert api.get(f"/signs/{sid}/url").status_code == 404
    be(1); token = api.post(f"/children/{cid}/invitations", json={}).json()["token"]
    assert len(token) == 12 and token.isalnum() and token.upper() == token
    code = "-".join(token[i:i + 4] for i in range(0, 12, 4)).lower()
    be(3); assert api.post("/invitations/accept", json={"token": code}).status_code == 200
    assert api.post("/invitations/accept", json={"token": token}).status_code == 404
    assert api.get(f"/children/{cid}/signs?q=drink").json()[0]["features"] == {"hand": ["pointing"]}
    assert api.get(f"/signs/{sid}/url").status_code == 200
    assert api.post(f"/signs/{sid}/suggestions", json={"meaning": "Juice"}).status_code == 200
    mine = api.get(f"/children/{cid}/suggestions/mine")
    assert mine.status_code == 200 and mine.json()[0]["status"] == "pending"
    assert api.get(f"/children/{cid}/signs").json()[0]["meaning"] == "Water"
    be(1); g = api.get(f"/children/{cid}/suggestions").json()[0]
    assert api.get(f"/children/{cid}/suggestions/mine").status_code == 403
    assert api.post(f"/suggestions/{g['id']}/review", json={"accept": True, "meaning": "Juice"}).status_code == 200
    assert api.get(f"/children/{cid}/signs").json()[0]["version"] == 2
    be(3); assert api.get(f"/children/{cid}/suggestions/mine").json()[0]["status"] == "accepted"
    be(1); api.delete(f"/children/{cid}/access/00000000-0000-0000-0000-000000000003")
    be(3); assert api.get(f"/signs/{sid}/url").status_code == 404
    assert api.get(f"/children/{cid}/suggestions/mine").status_code == 404
    be(1); assert api.delete(f"/signs/{sid}").status_code == 200
