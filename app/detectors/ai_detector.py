import logging

logger = logging.getLogger(__name__)

try:
    import torch
    from transformers import AutoTokenizer, AutoModelForSequenceClassification
    TORCH_AVAILABLE = True
except ImportError:
    TORCH_AVAILABLE = False
    logger.info("ℹ️ Deep Learning modules not found. AIDetector switching to LIGHTWEIGHT (Pattern) mode.")

class AIDetector:
    def __init__(self):
        self.model_path = "./models/ai_agent/"
        self.enabled = False

        if not TORCH_AVAILABLE:
            self.enabled = True
            return

        try:
            self.tokenizer = AutoTokenizer.from_pretrained(self.model_path)
            self.model = AutoModelForSequenceClassification.from_pretrained(self.model_path)
            self.model.eval()
            self.enabled = True
            logger.info(f"AIDetector initialized with model at {self.model_path}")
        except Exception as e:
            logger.warning(f"AIDetector model load failed: {e}. Using Fallback.")
            self.enabled = True

    def predict(self, text: str) -> float:
        """
        Detects if text is AI-generated.
        Returns:
            float: Probability that text is AI-generated (0.0 to 1.0).
        """
        # --- FALLBACK ---
        if not TORCH_AVAILABLE or not hasattr(self, 'model'):
            # Heuristic: Repetitive, too perfect grammar (mock)
            # For now, simplistic check for "as an AI language model" etc
            if "language model" in text.lower() or "regenerate" in text.lower():
                return 0.99
            return 0.1 # Default to human
            
        if not self.enabled:
            return 0.0
            
        try:
            inputs = self.tokenizer(text, return_tensors="pt", truncation=True, max_length=512)
            
            with torch.no_grad():
                outputs = self.model(**inputs)
                probs = torch.softmax(outputs.logits, dim=-1)
                
                # Model trained with: Class 0 = Human, Class 1 = AI
                ai_prob = probs[0][1].item()
                
            return float(ai_prob)
            
        except Exception as e:
            logger.error(f"Error during AIDetector inference: {e}")
            return 0.0
