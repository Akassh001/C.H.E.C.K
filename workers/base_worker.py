"""
Base Worker Abstract Class
Defines the interface for all social media workers in C.H.E.C.K.
"""

import asyncio
import logging
import requests
from abc import ABC, abstractmethod
from typing import Optional, Dict, Any
from dotenv import load_dotenv
import os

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


class BaseWorker(ABC):
    """Abstract base class for all social media workers."""
    
    def __init__(self, platform_name: str):
        self.platform_name = platform_name
        self.logger = logging.getLogger(f"CHECK.{platform_name}")
        self.fastapi_url = os.getenv('FASTAPI_URL', 'http://localhost:8000/api/scan')
        self.is_running = False
        self.message_count = 0
    
    @abstractmethod
    async def connect(self) -> bool:
        """Establish connection to the platform. Returns True on success."""
        pass
    
    @abstractmethod
    async def disconnect(self) -> None:
        """Clean shutdown of the worker."""
        pass
    
    @abstractmethod
    async def start_listening(self) -> None:
        """Start listening for new messages."""
        pass
    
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
    
    def get_status(self) -> Dict[str, Any]:
        """Get current worker status."""
        return {
            "platform": self.platform_name,
            "running": self.is_running,
            "messages_processed": self.message_count
        }
    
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
