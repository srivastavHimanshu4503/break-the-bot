import urllib.request
import json
import ssl
import sys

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
        return json.loads(res.read().decode('utf-8'))

# 1. Login
token = request('POST', '/auth/login', {'username': 'admin', 'password': 'Admin123!'})['access_token']

# 2. Get events
events = request('GET', '/admin/events', token=token)
nexus = next(e for e in events if e["name"].lower() == "nexus incident")
event_id = nexus["id"]
print("Event:", event_id)

# 3. Get summary to find tier 4
summary = request('GET', f'/admin/events/{event_id}/summary', token=token)
tier4 = next(t["tier"] for t in summary["tiers"] if t["tier"]["order"] == 4)
tier_id = tier4["id"]
print("Tier 4 ID:", tier_id)

# 4. Add hint
payload = {
    "order": 99,
    "text": "This is a test hint.",
    "penalty_points": 10
}
hint = request('POST', f'/admin/tiers/{tier_id}/hints', payload, token=token)
hint_id = hint["id"]
print("Created hint:", hint)

# 5. Edit hint
payload_edit = {
    "text": "This is an EDITED test hint.",
    "penalty_points": 20
}
edited_hint = request('PUT', f'/admin/hints/{hint_id}', payload_edit, token=token)
print("Edited hint:", edited_hint)
