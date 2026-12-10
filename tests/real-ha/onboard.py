"""First run: create the user and connect WebRTC Camera to go2rtc. Every run:
a fresh access token in .work/tokens.json for the browser scripts."""
import json
import os
import time
import urllib.parse
import urllib.error
import urllib.request

B = os.environ["B"]
WORK = os.environ["WORK"]
CID = B + "/"
TOKENS = os.path.join(WORK, "tokens.json")


def call(path, data=None, token=None, form=False):
    body = None
    headers = {}
    if data is not None:
        if form:
            body = urllib.parse.urlencode(data).encode()
            headers["Content-Type"] = "application/x-www-form-urlencoded"
        else:
            body = json.dumps(data).encode()
            headers["Content-Type"] = "application/json"
    if token:
        headers["Authorization"] = "Bearer " + token
    req = urllib.request.Request(B + path, data=body, headers=headers)
    with urllib.request.urlopen(req) as r:
        text = r.read().decode()
        return json.loads(text) if text else None


try:
    steps = {s["step"]: s["done"] for s in call("/api/onboarding")}
except urllib.error.HTTPError as e:  # 404 once onboarding is finished
    if e.code != 404:
        raise
    steps = {"user": True}
if not steps.get("user"):
    code = call("/api/onboarding/users", {
        "client_id": CID, "name": "Test", "username": "test",
        "password": "test1234", "language": "it",
    })["auth_code"]
    tok = call("/auth/token", {"grant_type": "authorization_code", "code": code, "client_id": CID}, form=True)
    for step in ("core_config", "analytics"):
        try:
            call(f"/api/onboarding/{step}", {}, tok["access_token"])
        except Exception:
            pass
    call("/api/onboarding/integration", {"client_id": CID, "redirect_uri": B + "/?auth_callback=1"}, tok["access_token"])
    json.dump(tok, open(TOKENS, "w"))

tok = json.load(open(TOKENS))
fresh = call("/auth/token", {"grant_type": "refresh_token", "refresh_token": tok["refresh_token"], "client_id": CID}, form=True)
tok.update(fresh)
json.dump(tok, open(TOKENS, "w"))
T = tok["access_token"]

entries = call("/api/config/config_entries/entry", token=T)
if not any(e["domain"] == "webrtc" for e in entries):
    for _ in range(20):
        flow = call("/api/config/config_entries/flow", {"handler": "webrtc"}, T)
        res = call("/api/config/config_entries/flow/" + flow["flow_id"], {"url": "http://127.0.0.1:1984"}, T)
        if res.get("type") == "create_entry":
            break
        time.sleep(2)
print("Cameras:", ", ".join(s["entity_id"] for s in call("/api/states", token=T) if s["entity_id"].startswith("camera.")))
