import logging

logger = logging.getLogger(__name__)

try:
    import torch
    from transformers import AutoTokenizer, AutoModelForSequenceClassification
    TORCH_AVAILABLE = True
except ImportError:
    TORCH_AVAILABLE = False
    logger.info("ℹ️ Deep Learning modules not found. FactChecker switching to LIGHTWEIGHT (Heuristic) mode.")

class FactChecker:
    def __init__(self):
        self.model_path = "./models/fact_agent/"
        self.enabled = False
        
        if not TORCH_AVAILABLE:
            self.enabled = True # Enabled but using fallback
            return

        try:
            self.tokenizer = AutoTokenizer.from_pretrained(self.model_path)
            self.model = AutoModelForSequenceClassification.from_pretrained(self.model_path)
            self.model.eval()
            self.enabled = True
            logger.info(f"FactChecker initialized with model at {self.model_path}")
        except Exception as e:
            logger.warning(f"FactChecker model load failed: {e}. using Fallback.")
            self.enabled = True

    def check(self, text: str) -> float:
        """
        Checks the credibility of the text using a custom trained model.
        Returns:
            float: Trust Score between 0.0 and 1.0.
        """
        # --- FALLBACK ---
        if not TORCH_AVAILABLE or not hasattr(self, 'model'):
            # Simple heuristic: longer texts with numbers/sources might be more "reliable" in a mock context, 
            # while screaming caps might be less.
            # Heuristic: Scam keywords -> Low Trust
            scam_words = ["free", "click", "link", "iphone", "prize", "won", "urgent", "password"]
            if any(w in text.lower() for w in scam_words):
                return 0.1 # Low trust (SCAM DETECTED)

            if text.isupper(): return 0.2
            if "http" in text or "source" in text.lower(): return 0.8
            return 0.6 # Moderate trust
            
        if not self.enabled:
            return 0.5 # Neutral fallback
            
        try:
            inputs = self.tokenizer(text, return_tensors="pt", truncation=True, max_length=512)
            
            with torch.no_grad():
                outputs = self.model(**inputs)
                probs = torch.softmax(outputs.logits, dim=-1)
                
                # Model was trained with: Class 0 = Real, Class 1 = Fake
                # We want the probability of it being Real.
                real_prob = probs[0][0].item()
                
            return float(real_prob)
            
        except Exception as e:
            logger.error(f"Error during FactChecker inference: {e}")
            return 0.5
