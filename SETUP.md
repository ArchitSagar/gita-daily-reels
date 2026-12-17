# Daily Gita reel: one-time setup (about 1-2 hours, then it runs from your phone)

```
Claude cloud routine (daily, Pro plan)  ->  content/<date>.json pushed to GitHub
GitHub Actions (free)                    ->  voice + video  ->  Telegram preview on your phone
You tap Approve in the GitHub app        ->  posts to YouTube, Facebook, Instagram
```
Nothing needs your laptop after setup. Reject in the GitHub app = nothing is posted.

## 1. GitHub repo (free)
- Create a **public** repo (environment approval is free only on public repos; your keys stay hidden in Secrets).
- Upload this folder to it (everything except `out/`).
- Install the **GitHub mobile app** and turn on notifications.

## 2. Character art (once)
Follow `character/CHARACTER.md`, put the 5 PNGs in `character/`, commit them.

## 3. Approval gate
Repo -> Settings -> Environments -> New environment `production` -> **Required reviewers: you** -> Save.

## 4. Telegram preview (free)
- In Telegram, message **@BotFather** -> `/newbot` -> copy the token -> secret `TG_TOKEN`.
- Send any message to your new bot, then open `https://api.telegram.org/bot<TOKEN>/getUpdates` and copy `chat.id` -> secret `TG_CHAT`.

## 5. Platform keys (Repo -> Settings -> Secrets and variables -> Actions)

**YouTube** (`YT_CLIENT_ID`, `YT_CLIENT_SECRET`, `YT_REFRESH_TOKEN`)
1. console.cloud.google.com -> new project -> enable **YouTube Data API v3**.
2. OAuth consent screen: External, add your email as test user, then **Publish app** (in "Testing" the token dies after 7 days).
3. Credentials -> OAuth client ID -> Desktop app -> download JSON.
4. On your laptop once: `python pipeline/youtube_auth.py client_secret.json` -> copy the printed values.
5. Important: Google keeps API uploads **private** until you pass their free API audit
   (search "YouTube API Services audit and quota extension form"). Until then, flip each Short to public in the YouTube Studio app.

**Instagram + Facebook** (`FB_PAGE_ID`, `FB_PAGE_TOKEN`, `IG_USER_ID`)
1. Switch Instagram to a **Creator/Business** account and link it to a **Facebook Page**.
2. developers.facebook.com -> Create app (type Business). Add products *Facebook Login for Business* and *Instagram Graph API*.
   Stay in development mode; it works for your own accounts.
3. Graph API Explorer: get a User token with `pages_show_list, pages_read_engagement, pages_manage_posts,
   instagram_basic, instagram_content_publish, business_management`.
4. Exchange it for a long-lived token (Access Token Debugger -> "Extend"), then call `GET /me/accounts`
   with it: the Page `access_token` there never expires -> `FB_PAGE_TOKEN`, Page `id` -> `FB_PAGE_ID`.
5. `GET /<FB_PAGE_ID>?fields=instagram_business_account` -> that id -> `IG_USER_ID`.

## 5b. Moving clips of Madhav (optional, free)
Hook and story get a 5-second AI motion clip from a free Hugging Face video model; if it's busy or out of
quota that day, the reel uses the animated picture instead. For your own daily quota: huggingface.co ->
sign up -> Settings -> Access Tokens -> New token (Read) -> secret `HF_TOKEN`.

## 6. Daily brain (Claude cloud routine)
In Claude Code: ask Claude to "schedule a daily cloud task at 6:00 IST on this repo using ROUTINE_PROMPT.md".
It connects the repo through the Claude GitHub app.

## Test
GitHub app -> Actions -> reel -> Run workflow. You should get a Telegram video, then an approval request.
