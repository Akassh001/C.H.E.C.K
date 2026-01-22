import logging
import re

logger = logging.getLogger(__name__)

class EntityExtractor:
    """
    Heuristic-based Entity Extractor to identify people, organizations, and locations.
    avoiding heavy NLP library dependencies for speed.
    """
    def __init__(self):
        # 1. Known Knowledge Base (Extensible)
        # In a real app, this might load from a JSON file or DB
        self.knowledge_base = {
            "PERSON": [
                "Biden", "Trump", "Putin", "Zelenskyy", "Macron", "Scholz", "Xi Jinping", "Modi",
                "Elon Musk", "Zuckerberg", "Netanyahu", "Sunak", "Trudeau"
            ],
            "ORG": [
                "NATO", "EU", "UN", "United Nations", "WHO", "IMF", "World Bank", 
                "Apple", "Google", "Microsoft", "Meta", "Amazon", "OpenAI",
                "CNN", "BBC", "Fox News", "Reuters", "Hamas", "IDF", "CIA", "FBI"
            ],
            "GPE": [ # Geopolitical Entity (Countries, Cities)
                "USA", "US", "United States", "America", "Russia", "Ukraine", "China", "Taiwan",
                "Israel", "Gaza", "Palestine", "Iran", "Iraq", "Syria", "London", "Washington",
                "Kyiv", "Moscow", "Beijing", "Brussels", "Paris", "Berlin", "Tehran"
            ]
        }
        
        # compiled regex for faster lookup 
        # matches capitalized words taking into account boundaries
        self.cap_word_pattern = re.compile(r'\b[A-Z][a-z]+\b')
        
        logger.info("EntityExtractor initialized with heuristic knowledge base.")

    def extract(self, text: str) -> dict:
        """
        Extracts entities from the text.
        Returns a dictionary with 'entities' list and detailed 'categorized' dict.
        """
        text_norm = text # keep case for heuristic check, but maybe lower for lookup?
        # Actually for lookups in this simple list, we will look for exact matches or 
        # could iterate and lower everything. Let's iterate our KB against the text.

        found_entities = set()
        categorized = {"PERSON": [], "ORG": [], "GPE": [], "UNKNOWN": []}
        
        # 1. Check Knowledge Base
        for category, terms in self.knowledge_base.items():
            for term in terms:
                # Simple containment check, usually robust enough for this level
                # using word boundary to avoid "US" matching "USA" inside or "Is" inside "Israel"
                # But for multi-word like "United States", we need care.
                # Let's just do simple 'in' check for now, can optimize with regex later if needed.
                if term in text: 
                     # Check if it's a sub-word match for short acronyms like "US", "EU"
                    if len(term) <= 3 and not re.search(rf'\b{re.escape(term)}\b', text):
                        continue
                        
                    found_entities.add(term)
                    categorized[category].append(term)

        # 2. Heuristic for Unknowns (Capitalized words not in KB/Common words)
        # This is a very rough approximation of NER
        # We ignore common sentence starters if possible (future improvement)
        potential_entities = self.cap_word_pattern.findall(text)
        
        ignored_common_words = {"The", "A", "An", "This", "That", "It", "We", "They", "He", "She", "In", "On", "At", "To", "For", "Of", "With", "By", "Is", "Are", "Was", "Were"}
        
        for word in potential_entities:
            if word not in found_entities and word not in ignored_common_words:
                # Add as unknown entity logic? 
                # For this first version, let's strictly stick to our KB for high precision
                # and maybe add "VERY likely" ones.
                # Let's SKIP aggressive unknown extraction to avoid noise like "Hello", "Monday"
                # UNLESS the user explicitly wanted everything.
                # Let's stick to the prompt: "Identify who and where".
                # To be safe, let's ONLY return what we are confident in (KB) + maybe high confidence regexes
                pass

        # Flatten list
        all_entities = list(found_entities)
        
        return {
            "all": sorted(all_entities),
            "categorized": categorized
        }

if __name__ == "__main__":
    # Test
    ee = EntityExtractor()
    sample = "Putin and Biden might meet in Geneva or Brussels to discuss NATO."
    print(ee.extract(sample))
