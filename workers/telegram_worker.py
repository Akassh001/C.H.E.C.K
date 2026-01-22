"""
Telegram Worker for C.H.E.C.K.
Real-time streaming of messages using Telethon.

Requires:
- Telegram API ID & Hash (https://my.telegram.org)
- Environment variables: TELEGRAM_API_ID, TELEGRAM_API_HASH, TELEGRAM_PHONE
"""

import asyncio
import os
import sys
import logging
import json
from typing import List, Optional, Dict, Any
import requests

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from dotenv import load_dotenv
load_dotenv()

try:
    from telethon import TelegramClient, events
except ImportError:
    print("ERROR: telethon not installed. Run: pip install telethon")
    TelegramClient = None

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s [%(levelname)s] [%(name)s] %(message)s',
    handlers=[
        logging.FileHandler('check_workers.log'),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger("CHECK.Telegram")


class TelegramWorker:
    """Telegram worker for monitoring channels in real-time."""
    
    def __init__(self):
        self.platform_name = "Telegram"
        self.logger = logger
        self.fastapi_url = os.getenv('FASTAPI_URL', 'http://localhost:8000/api/scan')
        self.is_running = False
        self.message_count = 0
        
        self.api_id = os.getenv('TELEGRAM_API_ID')
        self.api_hash = os.getenv('TELEGRAM_API_HASH')
        self.phone = os.getenv('TELEGRAM_PHONE')
        
        # Load channels from system_config.json if available, else env
        self.channels = self._load_channels()
        
        self.client = None
    
    async def connect(self) -> bool:
        """Connect to Telegram using Telethon."""
        if not TelegramClient:
            self.logger.error("Telethon not installed!")
            return False
        
        if not self.api_id or not self.api_hash:
            self.logger.error("Missing TELEGRAM_API_ID or TELEGRAM_API_HASH in environment variables!")
            return False
        
        try:
            session_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'telegram_session')
            self.client = TelegramClient(session_path, int(self.api_id), self.api_hash)
            await self.client.start(phone=self.phone)
            self.logger.info("[OK] Connected to Telegram!")
            return True
        except Exception as e:
            self.logger.error(f"[ERROR] Failed to connect to Telegram: {e}")
            return False
    
    async def disconnect(self) -> None:
        """Disconnect from Telegram."""
        if self.client:
            await self.client.disconnect()
            self.logger.info("[DISCONNECTED] Disconnected from Telegram.")
    
    async def scan_message(self, text: str, source: str, metadata: Dict[str, Any]) -> None:
        """Send message to FastAPI for scanning."""
        try:
            payload = {
                "text": text,
                "channel": f"telegram:{source}",
                "metadata": metadata
            }
            response = requests.post(self.fastapi_url, json=payload, timeout=10)
            if response.status_code in (200, 201):
                self.message_count += 1
                result = response.json()
                risk = result.get('risk_score', 0)
                self.logger.info(f"[SCAN] Scanned message #{self.message_count} | Risk: {risk:.2f}")
            else:
                self.logger.warning(f"Scan API returned {response.status_code}")
        except Exception as e:
            self.logger.error(f"Scan failed: {e}")
    
    async def backfill_history(self, channel: str, limit: int = 100) -> None:
        """Fetch historical messages for a channel."""
        if not self.client:
            return

        self.logger.info(f"[BACKFILL] Fetching last {limit} messages from {channel}...")
        try:
            # Telethon get_messages
            messages = await self.client.get_messages(channel, limit=limit)
            
            count = 0
            for msg in messages:
                if msg.text:
                    author = "Unknown"
                    if msg.sender:
                        author = getattr(msg.sender, 'username', None) or getattr(msg.sender, 'first_name', 'Unknown')
                    
                    await self.scan_message(
                        msg.text, 
                        channel, 
                        {
                            "message_id": msg.id,
                            "sender": author,
                            "timestamp": msg.date.isoformat(),
                            "is_historical": True
                        }
                    )
                    count += 1
            
            self.logger.info(f"[DONE] Backfill complete for {channel}: {count} messages sent.")
        except Exception as e:
            self.logger.error(f"[ERROR] Backfill failed for {channel}: {e}")

    def _load_channels(self) -> List[str]:
        """Load channels from system_config.json."""
        try:
            # Absolute path to ensure we hit the right file
            config_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'system_config.json')
            if not os.path.exists(config_path):
                # Try sibling
                config_path = 'system_config.json'
                
            with open(config_path, 'r') as f:
                config = json.load(f)
                return config.get('channels', [])
        except Exception as e:
            self.logger.error(f"Config load error: {e}")
            # Fallback
            return ['@worldnews']

    async def update_channels(self):
        """Check for new channels and backfill them."""
        new_channels = self._load_channels()
        
        # Identify added channels
        added = [c for c in new_channels if c not in self.channels]
        if added:
            self.logger.info(f"[NEW] New channels detected: {added}")
            self.channels = new_channels
            
            # Re-subscribe triggers are complex in Telethon while running.
            # Easiest way is to just backfill now, and restart the listener or add event/handler?
            # Telethon handlers on specific chats might need re-registering.
            # BUT: self.client.on(events.NewMessage(chats=self.channels)) might implicitly check self.channels if it's a reference? 
            # Actually, 'chats' argument is evaluating once usually. 
            # A global handler without 'chats' filter but filtering inside function is better for dynamic updates.
            
            for channel in added:
                await self.backfill_history(channel)
        
        self.channels = new_channels

    async def start_listening(self) -> None:
        """Start listening for new messages."""
        if not self.client:
            return

        self.logger.info(f"[LISTEN] Listening on channels: {self.channels}")
        
        # Initial Backfill
        for channel in self.channels:
            await self.backfill_history(channel, limit=50) # Initial scan

        # Global handler - filters by specific list inside
        @self.client.on(events.NewMessage())
        async def handler(event):
            if not self.is_running:
                return

            chat = await event.get_chat()
            channel_name = getattr(chat, 'username', getattr(chat, 'title', 'Unknown'))
            
            # Simple normalization to handle @ or not
            # If our config has @worldnews, and channel is worldnews.
            normalized_config = [c.replace('@', '') for c in self.channels]
            normalized_current = str(channel_name).replace('@', '')
            
            if normalized_current not in normalized_config:
                return # Ignore unmonitored channels

            text = event.message.message
            sender = await event.get_sender()
            sender_name = "Unknown"
            if sender:
                 sender_name = getattr(sender, 'username', getattr(sender, 'first_name', 'Unknown'))
            
            self.logger.info(f"[LIVE] {channel_name}: {text[:30]}...")
            
            await self.scan_message(
                text, 
                channel_name,
                {
                    "message_id": event.message.id,
                    "sender": sender_name,
                    "timestamp": event.message.date.isoformat()
                }
            )

        # Periodic Config Check Task
        async def config_loop():
            while self.is_running:
                await self.update_channels()
                await asyncio.sleep(10)

        # Start background task
        asyncio.create_task(config_loop())

        # Keep running until stopped (blocks here)
        await self.client.run_until_disconnected()

    async def run(self) -> None:
        """Main entry point."""
        self.logger.info(f"Starting {self.platform_name} worker...")
        
        if await self.connect():
            self.is_running = True
            try:
                await self.start_listening()
            except KeyboardInterrupt:
                self.logger.info("Stopped by user")
            except Exception as e:
                self.logger.error(f"Runtime error: {e}")
            finally:
                await self.disconnect()
                self.is_running = False
        else:
            self.logger.error("Failed to connect")

async def main():
    worker = TelegramWorker()
    await worker.run()

if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        logger.info("Stopped by user")
