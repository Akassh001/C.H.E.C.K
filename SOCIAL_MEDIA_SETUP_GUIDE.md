# C.H.E.C.K. Social Media Workers Setup Guide

Complete guide for configuring all social media monitoring platforms.

---

## 🎮 Discord Setup (FREE)

Discord allows monitoring server messages in real-time.

### Step 1: Create Discord Application
1. Go to [Discord Developer Portal](https://discord.com/developers/applications)
2. Click **"New Application"** → Name it "CHECK Monitor"
3. Go to **Bot** section → Click **"Add Bot"**

### Step 2: Configure Bot Settings
1. Under **Privileged Gateway Intents**, enable:
   - ✅ **Message Content Intent** (required to read messages)
   - ✅ **Server Members Intent** (optional)
2. Click **"Reset Token"** → Copy the token

### Step 3: Invite Bot to Server
1. Go to **OAuth2 → URL Generator**
2. Select scopes: `bot`
3. Select permissions: `Read Messages/View Channels`, `Read Message History`
4. Copy the generated URL → Open in browser → Select server

### Step 4: Add to `.env`
```env
DISCORD_BOT_TOKEN=your_bot_token_here
DISCORD_CHANNEL_IDS=  # Leave empty to monitor all channels
```

### Start Worker
```bash
curl -X POST http://localhost:8000/api/workers/discord/start
```

---

## 🔴 Reddit Setup (FREE)

Reddit allows monitoring subreddit posts and comments.

### Step 1: Create Reddit App
1. Go to [Reddit Apps](https://www.reddit.com/prefs/apps)
2. Scroll down → Click **"create another app..."**
3. Fill in:
   - **Name**: CHECK Monitor
   - **Type**: Select **script**
   - **Redirect URI**: `http://localhost:8000`
4. Click **Create app**

### Step 2: Get Credentials
After creation, you'll see:
- **Client ID**: Under the app name (short string)
- **Client Secret**: Labeled "secret"

### Step 3: Add to `.env`
```env
REDDIT_CLIENT_ID=your_client_id
REDDIT_CLIENT_SECRET=your_secret
REDDIT_USER_AGENT=CHECK_Monitor/1.0
REDDIT_SUBREDDITS=news,worldnews,technology,politics
```

### Start Worker
```bash
curl -X POST http://localhost:8000/api/workers/reddit/start
```

---

## 🦋 Bluesky Setup (FREE)

Bluesky monitors posts by keyword search.

### Step 1: Create Account
1. Go to [bsky.app](https://bsky.app) and sign up (or use existing account)

### Step 2: Create App Password
1. Go to **Settings → App Passwords**
2. Click **"Add App Password"**
3. Name it "CHECK Monitor"
4. Copy the generated password

### Step 3: Add to `.env`
```env
BLUESKY_HANDLE=yourname.bsky.social
BLUESKY_APP_PASSWORD=xxxx-xxxx-xxxx-xxxx
BLUESKY_KEYWORDS=news,breaking,misinformation,deepfake
```

### Start Worker
```bash
curl -X POST http://localhost:8000/api/workers/bluesky/start
```

---

## 🐦 X (Twitter) Setup (PAID ~$100/month)

> **WARNING**: X API requires a paid subscription. Free tier has very limited access.

### Step 1: Apply for Developer Access
1. Go to [X Developer Portal](https://developer.x.com)
2. Sign up for **Basic** tier ($100/month) or higher

### Step 2: Create Project & App
1. Create new project
2. Create app within project
3. Generate **Bearer Token**

### Step 3: Add to `.env`
```env
X_BEARER_TOKEN=your_bearer_token
X_KEYWORDS=#news,#breaking,misinformation,deepfake
```

### Start Worker
```bash
curl -X POST http://localhost:8000/api/workers/x/start
```

---

## 📱 Telegram Setup (FREE - Already Configured)

Telegram worker is already set up in your project.

### Credentials Needed
```env
TELEGRAM_API_ID=your_api_id      # from my.telegram.org
TELEGRAM_API_HASH=your_api_hash
TELEGRAM_PHONE=+1234567890
TELEGRAM_CHANNELS=@channel1,@channel2
```

### Start Worker
```bash
curl -X POST http://localhost:8000/api/workers/telegram/start
```

---

## 📊 Quick Reference

| Platform | Free? | Rate Limit | Best For |
|----------|-------|------------|----------|
| Discord | ✅ Yes | Unlimited | Server monitoring |
| Reddit | ✅ Yes | 100 req/min | Public discussions |
| Bluesky | ✅ Yes | Unlimited | Twitter alternative |
| Telegram | ✅ Yes | Reasonable | Channels/groups |
| X/Twitter | ❌ $100+/mo | Varies | Trending topics |

---

## 🚀 API Endpoints

```bash
# Start a worker
POST /api/workers/{type}/start

# Stop a worker  
POST /api/workers/{type}/stop

# Get all statuses
GET /api/workers/status

# Get specific worker status
GET /api/workers/{type}/status
```

**Worker types:** `telegram`, `x`, `reddit`, `discord`, `bluesky`

---

## 🔧 Troubleshooting

### Worker won't start
- Check `.env` credentials are correct
- Ensure backend is running: `npm run start:dev`
- Check logs: `curl http://localhost:8000/api/workers/{type}/status`

### No messages appearing
- Discord: Ensure Message Content Intent is enabled
- Reddit: Check subreddit names are correct (no r/ prefix)
- Bluesky: Verify app password, not account password
