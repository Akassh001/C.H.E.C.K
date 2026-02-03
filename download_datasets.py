"""
Dataset Download Script for C.H.E.C.K. ML Models
Downloads high-quality datasets for LLM detection and misinformation detection.

Datasets:
- HC3 (Human ChatGPT Comparison Corpus)
- M4 (Multi-generator Machine-generated Text)
- LIAR (Fake Statement Detection)
- FakeNewsNet Subset
"""

import os
import sys
from pathlib import Path

# Check for required packages
try:
    from datasets import load_dataset
    import pandas as pd
except ImportError:
    print("Installing required packages...")
    os.system(f"{sys.executable} -m pip install datasets pandas huggingface_hub")
    from datasets import load_dataset
    import pandas as pd

# Output directory
DATASET_DIR = Path("./ml_datasets")
DATASET_DIR.mkdir(exist_ok=True)

def download_hc3():
    """Download HC3 - Human ChatGPT Comparison Corpus"""
    print("\n" + "="*60)
    print("📥 Downloading HC3 Dataset (Human vs ChatGPT)")
    print("="*60)
    
    try:
        dataset = load_dataset("Hello-SimpleAI/HC3", "all")
        
        # Process and save
        records = []
        for split in dataset:
            for item in dataset[split]:
                # Human answers
                for answer in item.get('human_answers', []):
                    records.append({
                        'text': answer,
                        'label': 0,  # 0 = Human
                        'source': 'hc3',
                        'question': item.get('question', '')
                    })
                # ChatGPT answers
                for answer in item.get('chatgpt_answers', []):
                    records.append({
                        'text': answer,
                        'label': 1,  # 1 = AI/LLM
                        'source': 'hc3',
                        'question': item.get('question', '')
                    })
        
        df = pd.DataFrame(records)
        output_path = DATASET_DIR / "hc3_llm_detection.csv"
        df.to_csv(output_path, index=False)
        print(f"✅ HC3 saved: {len(df)} samples → {output_path}")
        return df
        
    except Exception as e:
        print(f"❌ HC3 download failed: {e}")
        return None

def download_m4():
    """Download M4 Dataset - Multi-generator detection"""
    print("\n" + "="*60)
    print("📥 Downloading M4 Dataset (Multi-generator)")
    print("="*60)
    
    try:
        # M4 monolingual English subset
        dataset = load_dataset("SemEval2024Task8/M4", "monolingual", split="train")
        
        records = []
        for item in dataset:
            records.append({
                'text': item['text'],
                'label': item['label'],  # 0 = human, 1 = machine
                'source': 'm4',
                'model': item.get('model', 'unknown')
            })
        
        df = pd.DataFrame(records)
        output_path = DATASET_DIR / "m4_llm_detection.csv"
        df.to_csv(output_path, index=False)
        print(f"✅ M4 saved: {len(df)} samples → {output_path}")
        return df
        
    except Exception as e:
        print(f"❌ M4 download failed: {e}")
        # Try alternative
        try:
            print("   Trying alternative source...")
            dataset = load_dataset("yaful/M4Corpus", split="train[:50000]")
            records = [{'text': item['text'], 'label': item['label'], 'source': 'm4'} for item in dataset]
            df = pd.DataFrame(records)
            output_path = DATASET_DIR / "m4_llm_detection.csv"
            df.to_csv(output_path, index=False)
            print(f"✅ M4 (alt) saved: {len(df)} samples → {output_path}")
            return df
        except Exception as e2:
            print(f"❌ M4 alternative also failed: {e2}")
            return None

def download_liar():
    """Download LIAR Dataset - Fake statement detection"""
    print("\n" + "="*60)
    print("📥 Downloading LIAR Dataset (Fact-checking)")
    print("="*60)
    
    try:
        dataset = load_dataset("liar")
        
        # Map labels: pants-fire, false, barely-true = fake (1); half-true, mostly-true, true = real (0)
        label_map = {
            'pants-fire': 1, 'false': 1, 'barely-true': 1,
            'half-true': 0, 'mostly-true': 0, 'true': 0
        }
        
        records = []
        for split in ['train', 'validation', 'test']:
            for item in dataset[split]:
                label_str = item['label']
                records.append({
                    'text': item['statement'],
                    'label': label_map.get(label_str, 0),
                    'source': 'liar',
                    'speaker': item.get('speaker', ''),
                    'context': item.get('context', ''),
                    'original_label': label_str
                })
        
        df = pd.DataFrame(records)
        output_path = DATASET_DIR / "liar_misinfo.csv"
        df.to_csv(output_path, index=False)
        print(f"✅ LIAR saved: {len(df)} samples → {output_path}")
        return df
        
    except Exception as e:
        print(f"❌ LIAR download failed: {e}")
        return None

def download_fake_news():
    """Download Fake News dataset"""
    print("\n" + "="*60)
    print("📥 Downloading Fake News Dataset")
    print("="*60)
    
    try:
        # Try GonzaloA/fake_news first
        dataset = load_dataset("GonzaloA/fake_news", split="train")
        
        records = []
        for item in dataset:
            text = item.get('text', '') or item.get('title', '')
            if text:
                records.append({
                    'text': text,
                    'label': item['label'],  # 0 = real, 1 = fake
                    'source': 'fake_news',
                    'title': item.get('title', '')
                })
        
        df = pd.DataFrame(records)
        output_path = DATASET_DIR / "fake_news_misinfo.csv"
        df.to_csv(output_path, index=False)
        print(f"✅ Fake News saved: {len(df)} samples → {output_path}")
        return df
        
    except Exception as e:
        print(f"❌ Fake News download failed: {e}")
        return None

def create_combined_datasets():
    """Combine datasets for training"""
    print("\n" + "="*60)
    print("🔄 Creating Combined Datasets")
    print("="*60)
    
    # LLM Detection combined
    llm_files = list(DATASET_DIR.glob("*_llm_detection.csv"))
    if llm_files:
        dfs = [pd.read_csv(f) for f in llm_files]
        combined = pd.concat(dfs, ignore_index=True)
        # Keep only essential columns
        combined = combined[['text', 'label', 'source']].dropna(subset=['text'])
        combined = combined[combined['text'].str.len() > 20]  # Filter too short
        output_path = DATASET_DIR / "combined_llm_detection.csv"
        combined.to_csv(output_path, index=False)
        print(f"✅ Combined LLM Detection: {len(combined)} samples → {output_path}")
    
    # Misinformation combined
    misinfo_files = list(DATASET_DIR.glob("*_misinfo.csv"))
    if misinfo_files:
        dfs = [pd.read_csv(f) for f in misinfo_files]
        combined = pd.concat(dfs, ignore_index=True)
        combined = combined[['text', 'label', 'source']].dropna(subset=['text'])
        combined = combined[combined['text'].str.len() > 20]
        output_path = DATASET_DIR / "combined_misinfo.csv"
        combined.to_csv(output_path, index=False)
        print(f"✅ Combined Misinformation: {len(combined)} samples → {output_path}")

def main():
    print("="*60)
    print("🚀 C.H.E.C.K. ML Dataset Downloader")
    print("="*60)
    print(f"Output directory: {DATASET_DIR.absolute()}")
    
    # Download all datasets
    download_hc3()
    download_m4()
    download_liar()
    download_fake_news()
    
    # Create combined datasets
    create_combined_datasets()
    
    print("\n" + "="*60)
    print("✅ Dataset download complete!")
    print("="*60)
    print("\nNext steps:")
    print("  1. Run: python train_llm_detector.py")
    print("  2. Run: python train_misinfo_detector.py")

if __name__ == "__main__":
    main()
