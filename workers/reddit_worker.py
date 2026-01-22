"""
Reddit Worker for C.H.E.C.K.
Real-time streaming of posts and comments using PRAW.

Requires:
- Reddit App credentials (free at https://www.reddit.com/prefs/apps)
- Environment variables: REDDIT_CLIENT_ID, REDDIT_CLIENT_SECRET, REDDIT_SUBREDDITS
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

try:
    import praw
except ImportError:
    print("ERROR: praw not installed. Run: pip install praw")
    praw = None

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s [%(levelname)s] [%(name)s] %(message)s',
    handlers=[
        logging.FileHandler('check_workers.log'),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger("CHECK.Reddit")


class RedditWorker:
    """Reddit worker for monitoring subreddits in real-time."""
    
    def __init__(self):
        self.platform_name = "Reddit"
        self.logger = logger
        self.fastapi_url = os.getenv('FASTAPI_URL', 'http://localhost:8000/api/scan')
        self.is_running = False
        self.message_count = 0
        
        self.client_id = os.getenv('REDDIT_CLIENT_ID', '')
        self.client_secret = os.getenv('REDDIT_CLIENT_SECRET', '')
        self.user_agent = os.getenv('REDDIT_USER_AGENT', 'CHECK_Monitor/1.0')
        self.subreddits = self._parse_subreddits(os.getenv('REDDIT_SUBREDDITS', 'news,worldnews'))
        
        self.reddit = None
    
    def _parse_subreddits(self, subs_str: str) -> List[str]:
        """Parse comma-separated subreddits from env."""
        if not subs_str:
            return ['news', 'worldnews']
        return [s.strip().replace('r/', '') for s in subs_str.split(',') if s.strip()]
    
    async def scan_message(self, text: str, channel: str, metadata: Optional[Dict[str, Any]] = None) -> None:
        """Send message to FastAPI /scan endpoint."""
        if len(text) < 10:
            return
        
        payload = {
            "text": text,
            "channel": f"{self.platform_name}:{channel}",
        }
        
        try:
            resp = requests.post(self.fastapi_url, json=payload, timeout=10)
            if resp.ok:
                self.message_count += 1
                self.logger.info(f"[SCANNED] r/{channel}: {text[:60]}...")
        except Exception as e:
            self.logger.error(f"[SCAN ERROR] {e}")
    
    async def connect(self) -> bool:
        """Initialize Reddit connection."""
        if not praw:
            self.logger.error("PRAW library not installed")
            return False
        
        if not self.client_id or not self.client_secret:
            self.logger.error("REDDIT_CLIENT_ID or REDDIT_CLIENT_SECRET not configured")
            return False
        
        try:
            self.reddit = praw.Reddit(
                client_id=self.client_id,
                client_secret=self.client_secret,
                user_agent=self.user_agent
            )
            # Test connection
            self.reddit.user.me()  # Will be None for read-only
            self.logger.info(f"Connected to Reddit (monitoring: {'+'.join(self.subreddits)})")
            return True
        except Exception as e:
            self.logger.error(f"Failed to connect to Reddit: {e}")
            return False
    
    async def disconnect(self) -> None:
        """Disconnect from Reddit."""
        self.reddit = None
        self.logger.info("Disconnected from Reddit")
    
    async def start_listening(self) -> None:
        """Start streaming posts and comments from subreddits."""
        if not self.reddit:
            return
        
        subreddit = self.reddit.subreddit('+'.join(self.subreddits))
        self.logger.info(f"Streaming from r/{'+'.join(self.subreddits)}...")
        
        try:
            # Stream new submissions
            for submission in subreddit.stream.submissions(skip_existing=True):
                if not self.is_running:
                    break
                
                # Combine title and selftext
                text = f"{submission.title}\n{submission.selftext or ''}"
                
                self.logger.info(f"📨 Post in r/{submission.subreddit}: {submission.title[:60]}...")
                
                await self.scan_message(
                    text,
                    str(submission.subreddit),
                    {"post_id": submission.id, "author": str(submission.author)}
                )
                
                await asyncio.sleep(0.1)  # Small delay to prevent blocking
                
        except Exception as e:
            self.logger.error(f"Streaming error: {e}")
    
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
    worker = RedditWorker()
    await worker.run()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        logger.info("Stopped by user")
