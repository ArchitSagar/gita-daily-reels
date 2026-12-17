"""Publish an approved reel to YouTube, the Facebook Page and Instagram.
Runs only after you approve in GitHub. A platform whose secrets are missing is skipped.

usage: python pipeline/publish.py content/2026-12-17.json reel.mp4
"""
import json
import os
import sys
import time
from pathlib import Path

import requests

G = "https://graph.facebook.com/v21.0"


def caption(c):
    return c["caption"].strip() + "\n\n" + " ".join(c["hashtags"])


def call(method, url, **kw):
    r = requests.request(method, url, timeout=300, **kw)
    if not r.ok:
        raise RuntimeError(f"{r.status_code} {url.split('?')[0]}: {r.text[:500]}")
    return r.json()


def upload_binary(url, token, video):
    with open(video, "rb") as f:
        call("POST", url, data=f, headers={
            "Authorization": f"OAuth {token}", "offset": "0", "file_size": str(os.path.getsize(video))})


def youtube(c, video):
    from google.oauth2.credentials import Credentials
    from googleapiclient.discovery import build
    from googleapiclient.http import MediaFileUpload

    creds = Credentials(None, refresh_token=os.environ["YT_REFRESH_TOKEN"],
                        client_id=os.environ["YT_CLIENT_ID"], client_secret=os.environ["YT_CLIENT_SECRET"],
                        token_uri="https://oauth2.googleapis.com/token")
    body = {
        "snippet": {"title": c["youtube_title"][:90] + " #Shorts", "description": caption(c),
                    "categoryId": "27", "defaultLanguage": "hi"},
        "status": {"privacyStatus": "public", "selfDeclaredMadeForKids": False, "containsSyntheticMedia": True},
    }
    res = build("youtube", "v3", credentials=creds).videos().insert(
        part="snippet,status", body=body, media_body=MediaFileUpload(video, resumable=True)).execute()
    return f"https://youtube.com/shorts/{res['id']}"


def facebook(c, video):
    page, tok = os.environ["FB_PAGE_ID"], os.environ["FB_PAGE_TOKEN"]
    vid = call("POST", f"{G}/{page}/video_reels", data={"upload_phase": "start", "access_token": tok})["video_id"]
    upload_binary(f"https://rupload.facebook.com/video-upload/v21.0/{vid}", tok, video)
    call("POST", f"{G}/{page}/video_reels", data={
        "upload_phase": "finish", "video_id": vid, "video_state": "PUBLISHED",
        "description": caption(c), "access_token": tok})
    return f"facebook reel {vid}"


def instagram(c, video):
    ig, tok = os.environ["IG_USER_ID"], os.environ["FB_PAGE_TOKEN"]
    box = call("POST", f"{G}/{ig}/media", data={
        "media_type": "REELS", "upload_type": "resumable", "caption": caption(c),
        "share_to_feed": "true", "access_token": tok})
    upload_binary(box["uri"], tok, video)
    for _ in range(60):  # Instagram processes the video before it can be published
        status = call("GET", f"{G}/{box['id']}", params={"fields": "status_code", "access_token": tok})
        if status.get("status_code") == "FINISHED":
            break
        if status.get("status_code") == "ERROR":
            raise RuntimeError(f"instagram processing failed: {status}")
        time.sleep(10)
    else:
        raise TimeoutError("instagram still processing after 10 minutes")
    res = call("POST", f"{G}/{ig}/media_publish", data={"creation_id": box["id"], "access_token": tok})
    return f"instagram media {res['id']}"


PLATFORMS = {
    "youtube": (youtube, ["YT_CLIENT_ID", "YT_CLIENT_SECRET", "YT_REFRESH_TOKEN"]),
    "facebook": (facebook, ["FB_PAGE_ID", "FB_PAGE_TOKEN"]),
    "instagram": (instagram, ["IG_USER_ID", "FB_PAGE_TOKEN"]),
}


def main(content_path, video):
    c = json.loads(Path(content_path).read_text(encoding="utf-8"))
    failed = []
    for name, (fn, keys) in PLATFORMS.items():
        if not all(os.environ.get(k) for k in keys):
            print(f"skip {name}: secrets not set")
            continue
        try:  # one platform failing must not stop the others; no auto-retry to avoid double posts
            print(f"posted {name}: {fn(c, video)}")
        except Exception as e:
            print(f"FAILED {name}: {e}")
            failed.append(name)
    if failed:
        sys.exit(f"failed: {', '.join(failed)} (re-run only those by unsetting the others)")


if __name__ == "__main__":
    main(*sys.argv[1:3])
