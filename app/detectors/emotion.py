class EmotionDetector:
    def __init__(self):
        self.keywords = {
            "anger": ["hate", "kill", "fail", "stupid", "idiot", "destroy", "attack", "rage", "furious", "enemy"],
            "fear": ["scared", "afraid", "danger", "bioweapon", "nuclear", "threat", "warning", "deadly", "panic", "run"],
            "joy": ["win", "success", "great", "good", "happy", "love", "victory", "safe", "secure", "profit"],
            "sadness": ["loss", "dead", "fail", "poor", "sad", "grief", "tear", "cry", "victim", "hurt"]
        }

    def detect(self, text: str) -> dict:
        text_lower = text.lower()
        scores = {"anger": 0.0, "fear": 0.0, "joy": 0.0, "sadness": 0.0}
        
        total_hits = 0
        for emotion, keywords in self.keywords.items():
            for kw in keywords:
                if kw in text_lower:
                    scores[emotion] += 1.0
                    total_hits += 1
        
        # Normalize if hits
        if total_hits > 0:
            for k in scores:
                scores[k] = round(scores[k] / total_hits, 2)
        else:
            # Default "neutral" ish
            pass

        return scores
