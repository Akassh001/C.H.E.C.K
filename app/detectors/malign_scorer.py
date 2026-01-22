import logging

# Configure logging
logger = logging.getLogger(__name__)

# Safe Import for Torch/Transformers
try:
    import torch
    from transformers import AutoTokenizer, AutoModelForSequenceClassification
    TORCH_AVAILABLE = True
except ImportError:
    TORCH_AVAILABLE = False
    logger.info("ℹ️ Deep Learning modules not found. MalignScorer switching to LIGHTWEIGHT (Keyword) mode.")

class MalignScorer:
    def __init__(self):
        self.model_path = "./models/threat_agent/"
        self.enabled = False
        
        if not TORCH_AVAILABLE:
            logger.warning("MalignScorer running in LIGHTWEIGHT mode (Keywords only) - Deep Learning modules installing...")
            self.tokenizer = None
            self.model = None
            self.enabled = True # Keep enabled, but use fallback
            return

        try:
            # Load model and tokenizer from local path
            self.tokenizer = AutoTokenizer.from_pretrained(self.model_path)
            self.model = AutoModelForSequenceClassification.from_pretrained(self.model_path)
            self.model.eval()
            self.enabled = True
            logger.info(f"MalignScorer initialized with model at {self.model_path}")
        except Exception as e:
            logger.warning(f"Failed to load AI Model: {e}. Switching to Keyword Fallback.")
            self.enabled = True # Fallback
            self.tokenizer = None

    def score(self, text: str) -> int:
        """
        Scans text for toxicity using the custom trained model.
        Returns:
            int: 0-100 score (higher is more malign). 
                 Returns raw probability * 100 if toxic, else 10.
        """
        # --- FALLBACK: KEYWORD MODE ---
        if not self.tokenizer:
            # Simple heuristic if Torch is missing
            bad_words = ["hate", "kill", "die", "attack", "destroy", "stupid", "idiot", "scam", "fraud"]
            text_lower = text.lower()
            for word in bad_words:
                if word in text_lower:
                    return 85 # High likelihood of malign
            return 5 # Low likelihood
            
        try:
            # Tokenize
            inputs = self.tokenizer(text, return_tensors="pt", truncation=True, max_length=512)
            
            # Inference
            with torch.no_grad():
                outputs = self.model(**inputs)
                probs = torch.softmax(outputs.logits, dim=-1)
                
                # Logic: Index 0 = Safe, Index 1 = Toxic (based on training mapping)
                toxic_prob = probs[0][1].item()
                
            # Scoring Logic
            if toxic_prob > 0.5:
                return int(toxic_prob * 100)
            else:
                return 10
                
        except Exception as e:
            logger.error(f"Error during MalignScorer inference: {e}")
            return 0
