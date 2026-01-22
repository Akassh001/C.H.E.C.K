
import logging
import re

logger = logging.getLogger(__name__)

class ThreatClassifier:
    """
    Categorizes the type of threat based on keyword heuristics and risk context.
    Categories: Violence, Scam, Propaganda, Political, Spam, Toxic, Safe.
    """
    def __init__(self):
        # Keywords for categorization (extensible)
        self.categories = {
            "Violence/Hate": [
                "kill", "attack", "bomb", "destroy", "death", "murder", "blood", "gun", "terror",
                "fight", "hurt", "die", "slaughter", "explode", "weapon", "shoot"
            ],
            "Scam/Phishing": [
                "free", "click", "claim", "won", "prize", "urgent", "password", "bank", "verify", 
                "gift", "limited time", "exclusive offer", "bitcoin", "investment", "profit",
                "wallet", "account", "login", "contest", "giveaway"
            ],
            "Propaganda/Fake News": [
                "fake", "lie", "truth about", "conspiracy", "agenda", "hoax", "matrix", 
                "government secret", "leaked", "coverup", "sheep", "wake up", "censored"
            ],
            "Political": [
                "vote", "election", "campaign", "senate", "congress", "president", "policy", 
                "democracy", "regime", "party", "ballot", "candidate"
            ]
        }
        logger.info("ThreatClassifier initialized with keyword heuristics.")

    def categorize(self, text: str, risk_score: float) -> str:
        """
        Determines the category of the message.
        Priority: Violence > Scam > Propaganda > Political > Spam/Toxic/Safe
        """
        if risk_score <= 0.4:
            return "Safe"
            
        text_lower = text.lower()
        
        # Check against categories in priority order
        for category, keywords in self.categories.items():
            if any(keyword in text_lower for keyword in keywords):
                return category
                
        # Fallback categories based on risk score
        if risk_score > 0.8:
            return "Toxic/Spam (Uncategorized)"
        elif risk_score > 0.6:
            return "Suspicious"
        else:
            return "Low Risk"

    def get_related_topics(self, text: str) -> list:
        """
        Extracts key topics from the categorization mapping that triggered.
        Returns a list of keywords found.
        """
        text_lower = text.lower()
        topics = []
        for cat_keywords in self.categories.values():
            found = [k for k in cat_keywords if k in text_lower]
            topics.extend(found)
        
        # Dedup and limit
        return list(set(topics))[:5]
