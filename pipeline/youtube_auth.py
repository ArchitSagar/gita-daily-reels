"""One-time, on your laptop: get the YouTube refresh token to store as the YT_REFRESH_TOKEN secret.
usage: python pipeline/youtube_auth.py client_secret.json
"""
import sys

from google_auth_oauthlib.flow import InstalledAppFlow

flow = InstalledAppFlow.from_client_secrets_file(
    sys.argv[1], ["https://www.googleapis.com/auth/youtube.upload"])
creds = flow.run_local_server(port=0, access_type="offline", prompt="consent")
print("YT_CLIENT_ID     =", creds.client_id)
print("YT_REFRESH_TOKEN =", creds.refresh_token)
