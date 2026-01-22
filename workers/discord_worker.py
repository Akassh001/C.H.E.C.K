"""
Discord Worker for C.H.E.C.K.
Real-time monitoring of Discord server messages using discord.py.

Requires:
- Discord Bot Token (free at https://discord.com/developers/applications)
- Bot invited to servers with Message Content Intent enabled
- Environment variables: DISCORD_BOT_TOKEN, DISCORD_CHANNEL_IDS (optional)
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
    import discord
    from discord.ext import commands
except ImportError:
    print("ERROR: discord.py not installed. Run: pip install discord.py")
    discord = None

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s [%(levelname)s] [%(name)s] %(message)s',
    handlers=[
        logging.FileHandler('check_workers.log'),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger("CHECK.Discord")


class DiscordWorker:
    """Discord worker for monitoring server messages in real-time."""
    
    def __init__(self):
        self.platform_name = "Discord"
        self.logger = logger
        self.fastapi_url = os.getenv('FASTAPI_URL', 'http://localhost:8000/api/scan')
        self.is_running = False
        self.message_count = 0
        
        self.bot_token = os.getenv('DISCORD_BOT_TOKEN', '')
        self.channel_ids = self._parse_channel_ids(os.getenv('DISCORD_CHANNEL_IDS', ''))
        
        self.bot = None
    
    def _parse_channel_ids(self, ids_str: str) -> List[int]:
        """Parse comma-separated channel IDs from env."""
        if not ids_str:
            return []  # Empty = monitor all channels bot has access to
        try:
            return [int(c.strip()) for c in ids_str.split(',') if c.strip()]
        except ValueError:
            return []
    
    def scan_message_sync(self, text: str, channel: str, metadata: Optional[Dict[str, Any]] = None) -> None:
        """Send message to FastAPI /scan endpoint (sync version for discord events)."""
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
                self.logger.info(f"[SCANNED] #{channel}: {text[:60]}...")
        except Exception as e:
            self.logger.error(f"[SCAN ERROR] {e}")
    
    async def connect(self) -> bool:
        """Initialize Discord bot."""
        if not discord:
            self.logger.error("discord.py library not installed")
            return False
        
        if not self.bot_token:
            self.logger.warning("DISCORD_BOT_TOKEN not configured - skipping Discord monitoring")
            return False
        
        # Set up intents
        intents = discord.Intents.default()
        intents.message_content = True  # Required for reading message content
        intents.messages = True
        
        self.bot = commands.Bot(command_prefix='!', intents=intents)
        
        worker = self  # Reference for event handlers
        
        @self.bot.event
        async def on_ready():
            worker.logger.info(f"✅ Connected as {worker.bot.user}")
            worker.logger.info(f"Monitoring {len(worker.bot.guilds)} servers")
            if worker.channel_ids:
                worker.logger.info(f"Filtered to channels: {worker.channel_ids}")
            else:
                worker.logger.info("Monitoring ALL accessible channels")
        
        @self.bot.event
        async def on_message(message):
            # Skip bot messages
            if message.author.bot:
                return
            
            # Filter by channel if specified
            if worker.channel_ids and message.channel.id not in worker.channel_ids:
                return
            
            text = message.content
            if not text or len(text) < 10:
                return
            
            channel_name = f"{message.guild.name}#{message.channel.name}" if message.guild else "DM"
            
            worker.logger.info(f"📨 Message in {channel_name}: {text[:60]}...")
            
            # Scan the message
            worker.scan_message_sync(
                text,
                channel_name,
                {"author": str(message.author), "message_id": str(message.id)}
            )
        
        return True
    
    async def disconnect(self) -> None:
        """Disconnect from Discord."""
        if self.bot:
            await self.bot.close()
        self.logger.info("Disconnected from Discord")
    
    async def start_listening(self) -> None:
        """Start the Discord bot."""
        if not self.bot:
            return
        
        self.logger.info("Starting Discord bot...")
        try:
            await self.bot.start(self.bot_token)
        except discord.LoginFailure:
            self.logger.error("Invalid bot token")
        except Exception as e:
            self.logger.error(f"Discord error: {e}")
    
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
            self.logger.info("Worker disabled or failed to connect (check config)")


async def main():
    worker = DiscordWorker()
    await worker.run()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        logger.info("Stopped by user")
