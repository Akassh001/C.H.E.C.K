"""
Bluesky Worker for C.H.E.C.K.
Real-time monitoring of posts using Bluesky's REST API (no external library needed).

Requires:
- Bluesky account (free at https://bsky.app)
- Environment variables: BLUESKY_HANDLE, BLUESKY_APP_PASSWORD
"""

import asyncio
import os
import sys
import logging
from typing import List, Optional, Dict, Any
import requests

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from dotenv import load_dotenv
load_dotenv()

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s [%(levelname)s] [%(name)s] %(message)s',
    handlers=[
        logging.FileHandler('check_workers.log'),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger("CHECK.Bluesky")

# Bluesky API endpoints
BSKY_API = "https://bsky.social/xrpc"


class BlueskyWorker:
    """Bluesky worker using REST API for monitoring posts."""
    
    def __init__(self):
        self.platform_name = "Bluesky"
        self.logger = logger
        self.fastapi_url = os.getenv('FASTAPI_URL', 'http://localhost:8000/api/scan')
        self.is_running = False
        self.message_count = 0
        
        self.handle = os.getenv('BLUESKY_HANDLE', '')
        self.app_password = os.getenv('BLUESKY_APP_PASSWORD', '')
        self.keywords = self._parse_keywords(os.getenv('BLUESKY_KEYWORDS', 'news,breaking,misinformation'))
        
        self.access_token = None
        self.did = None
        self.seen_posts = set()
    
    def _parse_keywords(self, keywords_str: str) -> List[str]:
        """Parse comma-separated keywords from env."""
        if not keywords_str:
            return ['news', 'breaking']
        return [k.strip() for k in keywords_str.split(',') if k.strip()]
    
    def scan_message_sync(self, text: str, channel: str, metadata: Optional[Dict[str, Any]] = None) -> None:
        """Send message to FastAPI /scan endpoint."""
        if len(text) < 10:
            return
        
        payload = {"text": text, "channel": f"{self.platform_name}:{channel}"}
        
        try:
            resp = requests.post(self.fastapi_url, json=payload, timeout=10)
            if resp.ok:
                self.message_count += 1
                self.logger.info(f"[SCANNED] @{channel}: {text[:60]}...")
        except Exception as e:
            self.logger.error(f"[SCAN ERROR] {e}")
    
    async def connect(self) -> bool:
        """Authenticate with Bluesky API."""
        if not self.handle or not self.app_password:
            self.logger.error("BLUESKY_HANDLE or BLUESKY_APP_PASSWORD not configured")
            return False
        
        try:
            # Create session (login)
            resp = requests.post(
                f"{BSKY_API}/com.atproto.server.createSession",
                json={"identifier": self.handle, "password": self.app_password}
            )
            
            if resp.status_code != 200:
                self.logger.error(f"Login failed: {resp.text}")
                return False
            
            data = resp.json()
            self.access_token = data.get('accessJwt')
            self.did = data.get('did')
            
            self.logger.info(f"✅ Connected to Bluesky as @{self.handle}")
            self.logger.info(f"Monitoring keywords: {self.keywords}")
            return True
            
        except Exception as e:
            self.logger.error(f"Failed to connect: {e}")
            return False
    
    async def disconnect(self) -> None:
        """Disconnect from Bluesky."""
        self.access_token = None
        self.logger.info("Disconnected from Bluesky")
    
    def _search_posts(self, keyword: str) -> List[Dict]:
        """Search for posts containing keyword."""
        try:
            resp = requests.get(
                f"{BSKY_API}/app.bsky.feed.searchPosts",
                params={"q": keyword, "limit": 25},
                headers={"Authorization": f"Bearer {self.access_token}"}
            )
            
            if resp.status_code == 200:
                return resp.json().get('posts', [])
            return []
        except Exception as e:
            self.logger.error(f"Search error: {e}")
            return []
    
    async def start_listening(self) -> None:
        """Poll for new posts matching keywords."""
        self.logger.info("Polling Bluesky for posts...")
        
        while self.is_running:
            try:
                for keyword in self.keywords:
                    posts = self._search_posts(keyword)
                    
                    for post in posts:
                        uri = post.get('uri', '')
                        
                        if uri in self.seen_posts:
                            continue
                        
                        self.seen_posts.add(uri)
                        
                        # Extract post data
                        record = post.get('record', {})
                        text = record.get('text', '')
                        author = post.get('author', {}).get('handle', 'unknown')
                        
                        if text:
                            self.logger.info(f"📨 Post by @{author}: {text[:60]}...")
                            self.scan_message_sync(text, author, {"post_uri": uri})
                    
                    await asyncio.sleep(1)
                
                # Limit cache size
                if len(self.seen_posts) > 10000:
                    self.seen_posts = set(list(self.seen_posts)[-5000:])
                
                await asyncio.sleep(30)  # Poll every 30 seconds
                
            except Exception as e:
                self.logger.error(f"Polling error: {e}")
                await asyncio.sleep(60)
    
    async def run(self) -> None:
        """Main entry point."""
        self.logger.info(f"Starting {self.platform_name} worker...")
        
        if await self.connect():
            self.is_running = True
            try:
                await self.start_listening()
            except KeyboardInterrupt:
                self.logger.info("Stopped by user")
            finally:
                await self.disconnect()
                self.is_running = False
        else:
            self.logger.error("Failed to connect")


async def main():
    worker = BlueskyWorker()
    await worker.run()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        logger.info("Stopped by user")
