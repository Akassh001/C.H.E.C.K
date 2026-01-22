import pandas as pd
import pickle
import os
import time
from database import get_all_scans_text

# Path to persist the vectorizer
MEMORY_PATH = "neural_memory.pkl"

class NeuralMemory:
    """
    Vector Retrieval System for C.H.E.C.K. Algorithm.
    Uses TF-IDF + Cosine Similarity to find semantic matches in history.
    """
    def __init__(self):
        self.vectorizer = None
        self.tfidf_matrix = None
        self.metadata = [] # List of dicts (id, message, verdict, score)
        self.last_train = 0
        self.load_memory()

    def load_memory(self):
        """Load cached memory if exists"""
        if os.path.exists(MEMORY_PATH):
            try:
                with open(MEMORY_PATH, 'rb') as f:
                    data = pickle.load(f)
                    self.vectorizer = data['vectorizer']
                    self.tfidf_matrix = data['matrix']
                    self.metadata = data['metadata']
                    self.last_train = data.get('timestamp', 0)
                print("🧠 [NEURAL CORE] Memory Loaded.")
            except Exception as e:
                print(f"🧠 [NEURAL CORE] Load Error: {e}")

    def refresh_index(self):
        """Re-train vectorizer on latest DB content"""
        try:
            from sklearn.feature_extraction.text import TfidfVectorizer
        except ImportError:
            print("🧠 [NEURAL CORE] sklearn not found.")
            return

        records = get_all_scans_text()
        if not records:
            return

        texts = [r['message'] for r in records]
        self.metadata = records
        
        # Train TF-IDF
        self.vectorizer = TfidfVectorizer(stop_words='english', max_features=2000)
        self.tfidf_matrix = self.vectorizer.fit_transform(texts)
        self.last_train = time.time()
        
        # Persist
        with open(MEMORY_PATH, 'wb') as f:
            pickle.dump({
                'vectorizer': self.vectorizer,
                'matrix': self.tfidf_matrix,
                'metadata': self.metadata,
                'timestamp': self.last_train
            }, f)
        print(f"🧠 [NEURAL CORE] Index Refreshed ({len(records)} memories).")

    def recall(self, query, top_n=5):
        """Find top_n similar messages"""
        if not self.vectorizer or not self.tfidf_matrix:
            self.refresh_index()
            if not self.vectorizer: return []
            
        try:
            from sklearn.metrics.pairwise import cosine_similarity
            import numpy as np
        except ImportError:
            return []

        query_vec = self.vectorizer.transform([query])
        
        # Compute similarities
        similarities = cosine_similarity(query_vec, self.tfidf_matrix).flatten()
        
        # Get top indices
        top_indices = similarities.argsort()[-top_n:][::-1]
        
        results = []
        for idx in top_indices:
            score = similarities[idx]
            if score > 0.1: # Threshold for relevance
                item = self.metadata[idx].copy()
                item['similarity'] = score
                results.append(item)
                
        return results

class AdaptiveEngine:
    """
    Analyses historical matches to adjust confidence.
    """
    def analyze_history(self, matches):
        if not matches:
            return 0.0, "No precedents found."
            
        total_risk = 0
        weight_sum = 0
        
        for m in matches:
            sim = m['similarity']
            past_risk = m.get('risk_score', 0) or 0
            
            # Weighted average based on similarity
            total_risk += past_risk * sim
            weight_sum += sim
            
        if weight_sum == 0:
            return 0.0, "Inconclusive history."
            
        historical_prob = total_risk / weight_sum
        
        # Boosting Logic
        boost_msg = ""
        if historical_prob > 0.7:
            boost_msg = "⚠️ HIGH RISK PRECEDENT: History suggests this is malicious."
        elif historical_prob < 0.3:
            boost_msg = "✅ LOW RISK PRECEDENT: Similar past messages were safe."
        else:
            boost_msg = "ℹ️ MIXED HISTORY: Precedents are inconclusive."
            
        return historical_prob, boost_msg
