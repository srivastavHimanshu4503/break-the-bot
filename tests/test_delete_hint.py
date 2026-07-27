import urllib.request
import json
import ssl

ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

BASE_URL = "http://localhost:8000/api/v1"

def request(method, path, data=None, token=None):
    req = urllib.request.Request(f"{BASE_URL}{path}", method=method)
    if data:
        req.add_header('Content-Type', 'application/json')
        req.data = json.dumps(data).encode('utf-8')
    if token:
        req.add_header('Authorization', f'Bearer {token}')
    with urllib.request.urlopen(req, context=ctx) as res:
        content = res.read().decode('utf-8')
        return json.loads(content) if content else None

# 1. Login
token = request('POST', '/auth/login', {'username': 'admin', 'password': 'Admin123!'})['access_token']

# 2. Get events
events = request('GET', '/admin/events', token=token)
nexus = next(e for e in events if e["name"].lower() == "nexus incident")
event_id = nexus["id"]
print("Event:", event_id)

# 3. Get summary to find tier 4
summary = request('GET', f'/admin/events/{event_id}/summary', token=token)
tier4 = next(t for t in summary["tiers"] if t["tier"]["order"] == 4)
tier_id = tier4["tier"]["id"]
print("Tier 4 ID:", tier_id)

# 4. Find the hint with order 99 (or whichever is the last added)
hint_to_delete = next((h for h in tier4["hints"] if h["order"] == 99), None)
if hint_to_delete:
    hint_id = hint_to_delete["id"]
    print("Deleting hint:", hint_id)
    # 5. Delete hint
    result = request('DELETE', f'/admin/hints/{hint_id}', token=token)
    print("Delete result:", result)
else:
    print("Hint with order 99 not found. Deleting the last hint.")
    if tier4["hints"]:
        hint_id = tier4["hints"][-1]["id"]
        print("Deleting hint:", hint_id)
        result = request('DELETE', f'/admin/hints/{hint_id}', token=token)
        print("Delete result:", result)
    else:
        print("No hints found in tier 4 to delete.")
