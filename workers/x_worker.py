"""
X (Twitter) Worker for C.H.E.C.K.
Real-time streaming of tweets using Tweepy StreamingClient.

Requires:
- X Developer Account with Elevated Access
- Bearer Token from X Developer Portal
- Environment variables: X_BEARER_TOKEN, X_KEYWORDS
"""

import asyncio
import os
import sys
import logging
from typing import Optional, List, Dict, Any
import requests

# Add parent directory to path for imports when running standalone
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from dotenv import load_dotenv
load_dotenv()

try:
    import tweepy
except ImportError:
    print("ERROR: tweepy not installed. Run: pip install tweepy")
    tweepy = None

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s [%(levelname)s] [%(name)s] %(message)s',
    handlers=[
        logging.FileHandler('check_workers.log'),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger("CHECK.X")


class XWorker:
    """X (Twitter) worker for monitoring tweets in real-time."""
    
    def __init__(self):
        self.platform_name = "X"
        self.logger = logger
        self.fastapi_url = os.getenv('FASTAPI_URL', 'http://localhost:8000/api/scan')
        self.is_running = False
        self.message_count = 0
        
        self.bearer_token = os.getenv('X_BEARER_TOKEN', '')
        self.keywords = self._parse_keywords(os.getenv('X_KEYWORDS', ''))
        self.stream = None
        
        if not self.bearer_token:
            self.logger.warning("X_BEARER_TOKEN not set in environment")
    
    def _parse_keywords(self, keywords_str: str) -> List[str]:
        """Parse comma-separated keywords from env."""
        if not keywords_str:
            return []
        return [k.strip() for k in keywords_str.split(',') if k.strip()]
    
    async def scan_message(self, text: str, channel: str, metadata: Optional[Dict[str, Any]] = None) -> None:
        """Send message to FastAPI /scan endpoint for analysis."""
        if len(text) < 10:
            return  # Skip very short messages
        
        payload = {
            "text": text,
            "channel": f"{self.platform_name}:{channel}",
            "metadata": metadata or {}
        }
        
        try:
            resp = requests.post(
                self.fastapi_url,
                json=payload,
                timeout=30,
                headers={'Content-Type': 'application/json'}
            )
            resp.raise_for_status()
            self.message_count += 1
            self.logger.info(f"[SCANNED] {channel}: {text[:60]}...")
        except requests.exceptions.RequestException as e:
            self.logger.error(f"[SCAN FAILED] {channel}: {e}")
        except Exception as e:
            self.logger.error(f"[SCAN ERROR] {e}")
    
    async def connect(self) -> bool:
        """Initialize connection to X API."""
        if not tweepy:
            self.logger.error("Tweepy library not installed")
            return False
        
        if not self.bearer_token:
            self.logger.error("X_BEARER_TOKEN not configured")
            return False
        
        if not self.keywords:
            self.logger.error("X_KEYWORDS not configured - need at least one keyword/hashtag to track")
            return False
        
        try:
            # Create streaming client
            self.stream = XStreamListener(self.bearer_token, self)
            
            # Clear existing rules
            existing_rules = self.stream.get_rules()
            if existing_rules.data:
                rule_ids = [rule.id for rule in existing_rules.data]
                self.stream.delete_rules(rule_ids)
                self.logger.info(f"Cleared {len(rule_ids)} existing rules")
            
            # Add new rules based on keywords
            rules = []
            for keyword in self.keywords:
                rules.append(tweepy.StreamRule(keyword))
            
            self.stream.add_rules(rules)
            self.logger.info(f"Added {len(rules)} filter rules: {self.keywords}")
            
            return True
            
        except tweepy.TweepyException as e:
            self.logger.error(f"Failed to connect to X API: {e}")
            return False
        except Exception as e:
            self.logger.error(f"Unexpected error connecting: {e}")
            return False
    
    async def disconnect(self) -> None:
        """Disconnect from X streaming API."""
        if self.stream:
            try:
                self.stream.disconnect()
                self.logger.info("Disconnected from X API")
            except Exception as e:
                self.logger.error(f"Error disconnecting: {e}")
            finally:
                self.stream = None
    
    async def start_listening(self) -> None:
        """Start the streaming connection."""
        if not self.stream:
            self.logger.error("Stream not initialized")
            return
        
        self.logger.info(f"Starting X stream with keywords: {self.keywords}")
        self.logger.info("Listening for tweets... (Ctrl+C to stop)")
        
        try:
            # Run stream in a thread to not block async loop
            # threaded=True runs the stream in a separate thread
            self.stream.filter(
                tweet_fields=['author_id', 'created_at', 'text'],
                threaded=True
            )
            
            # Keep the async loop alive while stream runs in thread
            while self.is_running:
                await asyncio.sleep(1)
                
        except Exception as e:
            self.logger.error(f"Streaming error: {e}")
            raise
    
    async def run(self) -> None:
        """Main entry point to start the worker."""
        self.logger.info(f"Starting {self.platform_name} worker...")
        
        if await self.connect():
            self.is_running = True
            self.logger.info(f"{self.platform_name} worker connected successfully")
            
            try:
                await self.start_listening()
            except KeyboardInterrupt:
                self.logger.info("Stopped by user")
            except Exception as e:
                self.logger.error(f"Worker error: {e}")
            finally:
                await self.disconnect()
                self.is_running = False
        else:
            self.logger.error(f"Failed to connect {self.platform_name} worker")


class XStreamListener(tweepy.StreamingClient):
    """Custom streaming client that handles incoming tweets."""
    
    def __init__(self, bearer_token: str, worker: XWorker):
        super().__init__(bearer_token, wait_on_rate_limit=True)
        self.worker = worker
        self._loop = None
    
    def _get_loop(self):
        if self._loop is None:
            try:
                self._loop = asyncio.get_running_loop()
            except RuntimeError:
                self._loop = asyncio.new_event_loop()
        return self._loop
    
    def on_connect(self):
        logger.info("✅ Connected to X streaming API")
    
    def on_disconnect(self):
        logger.warning("❌ Disconnected from X streaming API")
    
    def on_tweet(self, tweet):
        """Handle incoming tweet."""
        try:
            text = tweet.text
            tweet_id = tweet.id
            
            # Get author info if available
            author_id = tweet.author_id if hasattr(tweet, 'author_id') else 'unknown'
            
            # Build metadata
            metadata = {
                "tweet_id": str(tweet_id),
                "author_id": str(author_id),
                "platform": "x"
            }
            
            # Log the tweet
            logger.info(f"📨 Tweet from {author_id}: {text[:80]}...")
            
            # Process the tweet synchronously for simplicity
            self.worker.message_count += 1
            
            # Send to API in background
            try:
                payload = {
                    "text": text,
                    "channel": f"X:tweet_{author_id}",
                }
                resp = requests.post(
                    self.worker.fastapi_url,
                    json=payload,
                    timeout=10,
                    headers={'Content-Type': 'application/json'}
                )
                if resp.ok:
                    logger.info(f"✅ Scanned successfully")
            except Exception as e:
                logger.error(f"Scan failed: {e}")
            
        except Exception as e:
            logger.error(f"Error processing tweet: {e}")
    
    def on_errors(self, errors):
        logger.error(f"Stream errors: {errors}")
    
    def on_connection_error(self):
        logger.error("Connection error - will retry")
    
    def on_request_error(self, status_code):
        logger.error(f"Request error: {status_code}")
        if status_code == 429:
            logger.warning("Rate limited - waiting...")
            return True  # Keep connection alive
        if status_code == 402:
            logger.critical("Credits Depleted (402). Stopping worker to prevent spam.")
            self.worker.is_running = False
            return False # Disconnect
        if status_code == 403:
             logger.critical("Forbidden (403). Check your access level.")
             self.worker.is_running = False
             return False
        return False


async def main():
    """Main entry point for running X worker standalone."""
    worker = XWorker()
    await worker.run()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        logger.info("Stopped by user")
    except Exception as e:
        logger.error(f"Fatal error: {e}")
        import traceback
        logger.error(traceback.format_exc())
