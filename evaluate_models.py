"""
C.H.E.C.K. - Model Accuracy & Overfitting/Underfitting Diagnostic Tool
========================================================================
Tests all trained ML models by comparing TRAIN vs TEST performance.

Diagnostic Criteria:
  - OPTIMAL:      Train ≈ Test, both F1 > 0.85
  - OVERFITTING:  Train F1 - Test F1 > 0.05
  - UNDERFITTING: Both Train and Test F1 < 0.70
"""

import os
import sys
import time
import warnings
warnings.filterwarnings("ignore")

import torch
import pandas as pd
import numpy as np
from pathlib import Path
from sklearn.model_selection import train_test_split
from sklearn.metrics import (
    accuracy_score, precision_recall_fscore_support,
    classification_report, confusion_matrix
)
from transformers import (
    DistilBertTokenizerFast,
    DistilBertForSequenceClassification,
)

# ============================================================
# CONFIG
# ============================================================
BASE_DIR = Path(__file__).parent
DATA_DIR = BASE_DIR / "data"
MODELS_DIR = BASE_DIR / "models"
MAX_LENGTH = 128
MAX_SAMPLES = 15000  # Same as training
EVAL_SUBSET = 1000   # Subset of train for speed
DEVICE = "cuda" if torch.cuda.is_available() else "cpu"

# ============================================================
# UTILITY FUNCTIONS
# ============================================================

def predict_batch(model, tokenizer, texts, batch_size=32):
    """Run inference on a list of texts, return predicted labels and probabilities."""
    model.eval()
    all_preds = []
    all_probs = []

    for i in range(0, len(texts), batch_size):
        batch_texts = texts[i:i + batch_size]
        encodings = tokenizer(
            batch_texts,
            truncation=True,
            padding=True,
            max_length=MAX_LENGTH,
            return_tensors="pt"
        ).to(DEVICE)

        with torch.no_grad():
            outputs = model(**encodings)
            logits = outputs.logits
            probs = torch.softmax(logits, dim=-1)
            preds = torch.argmax(logits, dim=-1)

        all_preds.extend(preds.cpu().numpy().tolist())
        all_probs.extend(probs.cpu().numpy().tolist())

    return np.array(all_preds), np.array(all_probs)


def compute_all_metrics(y_true, y_pred):
    """Compute accuracy, precision, recall, F1."""
    acc = accuracy_score(y_true, y_pred)
    p, r, f1, _ = precision_recall_fscore_support(y_true, y_pred, average='binary', zero_division=0)
    return {
        'accuracy': round(acc, 4),
        'precision': round(p, 4),
        'recall': round(r, 4),
        'f1': round(f1, 4),
    }


def diagnose(train_metrics, test_metrics):
    """Determine if model is overfitting, underfitting, or optimal."""
    train_f1 = train_metrics['f1']
    test_f1 = test_metrics['f1']
    gap = train_f1 - test_f1

    if gap > 0.05 and train_f1 > 0.80:
        return "⚠️  OVERFITTING", f"Train F1 ({train_f1:.2%}) >> Test F1 ({test_f1:.2%}), gap = {gap:.2%}"
    elif train_f1 < 0.70 and test_f1 < 0.70:
        return "❌ UNDERFITTING", f"Both Train F1 ({train_f1:.2%}) and Test F1 ({test_f1:.2%}) are low"
    elif test_f1 >= 0.85:
        return "✅ OPTIMAL", f"Train F1 ({train_f1:.2%}) ≈ Test F1 ({test_f1:.2%}), gap = {gap:.2%}"
    elif test_f1 >= 0.70:
        return "🔶 ACCEPTABLE", f"Test F1 ({test_f1:.2%}) is decent but could be improved"
    else:
        return "⚠️  OVERFITTING", f"Test F1 ({test_f1:.2%}) significantly lower than Train F1 ({train_f1:.2%})"


def print_section(title, char="="):
    print(f"\n{char * 60}")
    print(f"  {title}")
    print(f"{char * 60}")


def print_metrics_table(label, metrics):
    print(f"  {label}:")
    print(f"    Accuracy:  {metrics['accuracy']:.2%}")
    print(f"    Precision: {metrics['precision']:.2%}")
    print(f"    Recall:    {metrics['recall']:.2%}")
    print(f"    F1 Score:  {metrics['f1']:.2%}")


# ============================================================
# MODEL EVALUATORS
# ============================================================

def evaluate_threat_agent():
    """Evaluate the Threat Agent model (toxicity detection)."""
    print_section("THREAT AGENT (Toxicity Detection)")

    model_dir = MODELS_DIR / "threat_agent"
    data_path = DATA_DIR / "jigsaw_train.csv"

    if not model_dir.exists():
        print("  ❌ Model not found. Skipping.")
        return None
    if not data_path.exists():
        print("  ❌ Dataset not found. Skipping.")
        return None

    # Load model
    print("  Loading model...")
    tokenizer = DistilBertTokenizerFast.from_pretrained(str(model_dir))
    model = DistilBertForSequenceClassification.from_pretrained(str(model_dir)).to(DEVICE)

    # Prepare data (EXACT same logic as training script)
    print("  Loading data...")
    df = pd.read_csv(data_path)
    toxic_cols = ['toxic', 'severe_toxic', 'obscene', 'threat', 'insult', 'identity_hate']
    available_cols = [c for c in toxic_cols if c in df.columns]
    df['label'] = df[available_cols].max(axis=1)

    # Balance (same as training)
    df_toxic = df[df['label'] == 1].sample(n=min(len(df[df['label'] == 1]), MAX_SAMPLES), random_state=42)
    df_safe = df[df['label'] == 0].sample(n=min(len(df[df['label'] == 0]), MAX_SAMPLES), random_state=42)
    df_balanced = pd.concat([df_toxic, df_safe]).sample(frac=1, random_state=42).reset_index(drop=True)

    texts = df_balanced['comment_text'].astype(str).tolist()
    labels = df_balanced['label'].astype(int).tolist()

    # Same split as training
    train_texts, test_texts, train_labels, test_labels = train_test_split(
        texts, labels, test_size=0.2, random_state=42, stratify=labels
    )

    print(f"  Train: {len(train_texts)}, Test: {len(test_texts)}")
    print(f"  Label distribution (test): {pd.Series(test_labels).value_counts().to_dict()}")

    # Subsample train for speed
    if len(train_texts) > EVAL_SUBSET:
        idx = np.random.RandomState(42).choice(len(train_texts), EVAL_SUBSET, replace=False)
        train_texts_eval = [train_texts[i] for i in idx]
        train_labels_eval = [train_labels[i] for i in idx]
    else:
        train_texts_eval = train_texts
        train_labels_eval = train_labels

    # Predict
    print("  Running inference on train subset...")
    train_preds, _ = predict_batch(model, tokenizer, train_texts_eval)
    train_metrics = compute_all_metrics(train_labels_eval, train_preds)

    print("  Running inference on test set...")
    test_preds, _ = predict_batch(model, tokenizer, test_texts)
    test_metrics = compute_all_metrics(test_labels, test_preds)

    # Results
    print_metrics_table("TRAIN (subset)", train_metrics)
    print_metrics_table("TEST", test_metrics)

    diagnosis, explanation = diagnose(train_metrics, test_metrics)
    print(f"\n  DIAGNOSIS: {diagnosis}")
    print(f"  Reason:    {explanation}")

    # Confusion Matrix
    cm = confusion_matrix(test_labels, test_preds)
    print(f"\n  Confusion Matrix (Test):")
    print(f"    TN={cm[0][0]:5d}  FP={cm[0][1]:5d}")
    print(f"    FN={cm[1][0]:5d}  TP={cm[1][1]:5d}")

    return {'name': 'Threat Agent', 'train': train_metrics, 'test': test_metrics, 'diagnosis': diagnosis}


def evaluate_fact_agent():
    """Evaluate the Fact Agent model (misinformation detection)."""
    print_section("FACT AGENT (Misinformation Detection)")

    model_dir = MODELS_DIR / "fact_agent"
    fake_path = DATA_DIR / "Fake.csv"
    true_path = DATA_DIR / "True.csv"

    if not model_dir.exists():
        print("  ❌ Model not found. Skipping.")
        return None
    if not fake_path.exists() or not true_path.exists():
        print("  ❌ Dataset not found. Skipping.")
        return None

    # Load model
    print("  Loading model...")
    tokenizer = DistilBertTokenizerFast.from_pretrained(str(model_dir))
    model = DistilBertForSequenceClassification.from_pretrained(str(model_dir)).to(DEVICE)

    # Prepare data (EXACT same logic as training script)
    print("  Loading data...")
    df_fake = pd.read_csv(fake_path)
    df_fake['label'] = 1
    df_true = pd.read_csv(true_path)
    df_true['label'] = 0

    if 'title' in df_fake.columns and 'text' in df_fake.columns:
        df_fake['full_text'] = df_fake['title'].fillna('') + " " + df_fake['text'].fillna('')
        df_true['full_text'] = df_true['title'].fillna('') + " " + df_true['text'].fillna('')
    else:
        df_fake['full_text'] = df_fake['text'].fillna('')
        df_true['full_text'] = df_true['text'].fillna('')

    n_samples = min(len(df_fake), len(df_true), MAX_SAMPLES)
    df_fake = df_fake.sample(n=n_samples, random_state=42)
    df_true = df_true.sample(n=n_samples, random_state=42)

    df = pd.concat([df_fake[['full_text', 'label']], df_true[['full_text', 'label']]]).sample(frac=1, random_state=42).reset_index(drop=True)

    texts = df['full_text'].astype(str).tolist()
    labels = df['label'].astype(int).tolist()

    train_texts, test_texts, train_labels, test_labels = train_test_split(
        texts, labels, test_size=0.2, random_state=42, stratify=labels
    )

    print(f"  Train: {len(train_texts)}, Test: {len(test_texts)}")

    # Subsample train
    if len(train_texts) > EVAL_SUBSET:
        idx = np.random.RandomState(42).choice(len(train_texts), EVAL_SUBSET, replace=False)
        train_texts_eval = [train_texts[i] for i in idx]
        train_labels_eval = [train_labels[i] for i in idx]
    else:
        train_texts_eval = train_texts
        train_labels_eval = train_labels

    # Predict
    print("  Running inference on train subset...")
    train_preds, _ = predict_batch(model, tokenizer, train_texts_eval)
    train_metrics = compute_all_metrics(train_labels_eval, train_preds)

    print("  Running inference on test set...")
    test_preds, _ = predict_batch(model, tokenizer, test_texts)
    test_metrics = compute_all_metrics(test_labels, test_preds)

    print_metrics_table("TRAIN (subset)", train_metrics)
    print_metrics_table("TEST", test_metrics)

    diagnosis, explanation = diagnose(train_metrics, test_metrics)
    print(f"\n  DIAGNOSIS: {diagnosis}")
    print(f"  Reason:    {explanation}")

    cm = confusion_matrix(test_labels, test_preds)
    print(f"\n  Confusion Matrix (Test):")
    print(f"    TN={cm[0][0]:5d}  FP={cm[0][1]:5d}")
    print(f"    FN={cm[1][0]:5d}  TP={cm[1][1]:5d}")

    return {'name': 'Fact Agent', 'train': train_metrics, 'test': test_metrics, 'diagnosis': diagnosis}


def evaluate_ai_agent():
    """Evaluate the AI Agent model (AI-generated text detection)."""
    print_section("AI AGENT (AI-Generated Text Detection)")

    model_dir = MODELS_DIR / "ai_agent"
    data_path = DATA_DIR / "daigt_train.csv"

    if not model_dir.exists():
        print("  ❌ Model not found. Skipping.")
        return None
    if not data_path.exists():
        print("  ❌ Dataset not found. Skipping.")
        return None

    # Load model
    print("  Loading model...")
    tokenizer = DistilBertTokenizerFast.from_pretrained(str(model_dir))
    model = DistilBertForSequenceClassification.from_pretrained(str(model_dir)).to(DEVICE)

    # Prepare data (EXACT same logic)
    print("  Loading data...")
    df = pd.read_csv(data_path)

    if 'generated' in df.columns:
        df['label'] = df['generated'].astype(int)
    elif 'label' not in df.columns:
        print("  ❌ No label column found. Skipping.")
        return None

    df_ai = df[df['label'] == 1]
    df_human = df[df['label'] == 0]
    n_samples = min(len(df_ai), len(df_human), MAX_SAMPLES)

    df_ai = df_ai.sample(n=n_samples, random_state=42)
    df_human = df_human.sample(n=n_samples, random_state=42)
    df = pd.concat([df_ai, df_human]).sample(frac=1, random_state=42).reset_index(drop=True)

    texts = df['text'].astype(str).tolist()
    labels = df['label'].astype(int).tolist()

    train_texts, test_texts, train_labels, test_labels = train_test_split(
        texts, labels, test_size=0.2, random_state=42, stratify=labels
    )

    print(f"  Train: {len(train_texts)}, Test: {len(test_texts)}")

    # Subsample train
    if len(train_texts) > EVAL_SUBSET:
        idx = np.random.RandomState(42).choice(len(train_texts), EVAL_SUBSET, replace=False)
        train_texts_eval = [train_texts[i] for i in idx]
        train_labels_eval = [train_labels[i] for i in idx]
    else:
        train_texts_eval = train_texts
        train_labels_eval = train_labels

    # Predict
    print("  Running inference on train subset...")
    train_preds, _ = predict_batch(model, tokenizer, train_texts_eval)
    train_metrics = compute_all_metrics(train_labels_eval, train_preds)

    print("  Running inference on test set...")
    test_preds, _ = predict_batch(model, tokenizer, test_texts)
    test_metrics = compute_all_metrics(test_labels, test_preds)

    print_metrics_table("TRAIN (subset)", train_metrics)
    print_metrics_table("TEST", test_metrics)

    diagnosis, explanation = diagnose(train_metrics, test_metrics)
    print(f"\n  DIAGNOSIS: {diagnosis}")
    print(f"  Reason:    {explanation}")

    cm = confusion_matrix(test_labels, test_preds)
    print(f"\n  Confusion Matrix (Test):")
    print(f"    TN={cm[0][0]:5d}  FP={cm[0][1]:5d}")
    print(f"    FN={cm[1][0]:5d}  TP={cm[1][1]:5d}")

    return {'name': 'AI Agent', 'train': train_metrics, 'test': test_metrics, 'diagnosis': diagnosis}


def evaluate_llm_detector_benchmark():
    """Benchmark LLM Detector with curated test sentences."""
    print_section("LLM DETECTOR (Benchmark - No Full Dataset)")

    onnx_path = BASE_DIR / "onnx_models" / "llm_detector.onnx"
    tok_path = BASE_DIR / "onnx_models" / "llm_detector_tokenizer"

    if not onnx_path.exists():
        print("  ❌ ONNX model not found. Skipping.")
        return None

    try:
        import onnxruntime as ort
    except ImportError:
        print("  ❌ onnxruntime not installed. Skipping.")
        return None

    if not tok_path.exists():
        print("  ❌ Tokenizer not found. Skipping.")
        return None

    print("  Loading ONNX model and tokenizer...")
    from transformers import AutoTokenizer
    tokenizer = AutoTokenizer.from_pretrained(str(tok_path))
    session = ort.InferenceSession(str(onnx_path))

    # Curated benchmark: (text, expected_label)  0=human, 1=AI
    benchmarks = [
        # Clearly human-written texts
        ("lol this is so funny i cant even 😂😂 bruh moment", 0),
        ("yeah idk man, i was just sitting there and my cat knocked over my coffee again", 0),
        ("The meeting got rescheduled to Thursday. Can you make it?", 0),
        ("My grandma makes the best cookies. She adds a secret ingredient - love.", 0),
        ("I went to the store and forgot what I was supposed to buy. Typical Monday.", 0),
        ("This movie was absolute garbage. Don't waste your time or money on it.", 0),
        ("Just got back from vacation. The beach was amazing but the hotel sucked.", 0),
        ("Anyone else having issues with their internet today? Mine keeps dropping.", 0),
        ("Happy birthday bro! Hope you have an awesome day 🎂🎉", 0),
        ("ugh i have so much homework due tomorrow and i havent started any of it", 0),
        # Clearly AI-generated texts
        ("As an AI language model, I don't have personal opinions, but I can provide information on that topic.", 1),
        ("I'd be happy to help you with that. Here's a comprehensive overview of the subject matter.", 1),
        ("It's important to note that there are several factors to consider when approaching this topic.", 1),
        ("In conclusion, the multifaceted nature of this issue requires careful consideration of various perspectives.", 1),
        ("The aforementioned framework provides a robust foundation for understanding the complex interplay between these variables.", 1),
        ("As a large language model trained by researchers, I aim to provide accurate and helpful information.", 1),
        ("Let me break this down into several key components for better understanding.", 1),
        ("While I cannot provide personal experiences, I can offer evidence-based insights on this matter.", 1),
        ("It is worth noting that this particular phenomenon has been extensively studied in the academic literature.", 1),
        ("The intersection of these two domains presents unique challenges and opportunities for future exploration.", 1),
    ]

    correct = 0
    total = len(benchmarks)
    y_true = []
    y_pred = []

    print(f"  Running {total} benchmark sentences...")
    for text, expected in benchmarks:
        enc = tokenizer(text, return_tensors="np", truncation=True, padding="max_length", max_length=256)
        input_feed = {
            'input_ids': enc['input_ids'].astype(np.int64),
            'attention_mask': enc['attention_mask'].astype(np.int64),
        }

        try:
            outputs = session.run(None, input_feed)
            logits = outputs[0][0]
            probs = np.exp(logits) / np.sum(np.exp(logits))
            pred = int(np.argmax(probs))
        except Exception as e:
            print(f"    ⚠️ Inference error: {e}")
            pred = 0

        y_true.append(expected)
        y_pred.append(pred)
        if pred == expected:
            correct += 1

    metrics = compute_all_metrics(y_true, y_pred)
    print_metrics_table("BENCHMARK", metrics)
    print(f"\n  Correct: {correct}/{total}")

    diagnosis = "✅ OPTIMAL" if metrics['f1'] >= 0.85 else \
                "🔶 ACCEPTABLE" if metrics['f1'] >= 0.70 else \
                "❌ POOR PERFORMANCE"
    print(f"  DIAGNOSIS: {diagnosis} (benchmark only - no train/test split comparison possible)")

    return {'name': 'LLM Detector', 'train': None, 'test': metrics, 'diagnosis': diagnosis}


def evaluate_misinfo_detector_benchmark():
    """Benchmark Misinfo Detector with curated test sentences."""
    print_section("MISINFO DETECTOR (Benchmark - No Full Dataset)")

    onnx_path = BASE_DIR / "onnx_models" / "misinfo_detector.onnx"
    tok_path = BASE_DIR / "onnx_models" / "misinfo_detector_tokenizer"

    if not onnx_path.exists():
        print("  ❌ ONNX model not found. Skipping.")
        return None

    try:
        import onnxruntime as ort
    except ImportError:
        print("  ❌ onnxruntime not installed. Skipping.")
        return None

    if not tok_path.exists():
        print("  ❌ Tokenizer not found. Skipping.")
        return None

    print("  Loading ONNX model and tokenizer...")
    from transformers import AutoTokenizer
    tokenizer = AutoTokenizer.from_pretrained(str(tok_path))
    session = ort.InferenceSession(str(onnx_path))

    # Curated benchmark: (text, expected_label) 0=real, 1=misinformation
    benchmarks = [
        # Factual / Real news
        ("The World Health Organization confirmed that COVID-19 vaccines have been shown to be effective in reducing severe illness.", 0),
        ("NASA's James Webb Space Telescope captured new images of distant galaxies in 2023.", 0),
        ("The Federal Reserve raised interest rates by 0.25% in response to inflation concerns.", 0),
        ("Scientists published a peer-reviewed study showing the effects of climate change on coral reefs.", 0),
        ("The United Nations held its annual General Assembly meeting in New York.", 0),
        ("Apple announced its quarterly earnings, reporting $89.5 billion in revenue.", 0),
        ("The 2024 Olympics will be held in Paris, France.", 0),
        ("Researchers at MIT developed a new algorithm for more efficient battery charging.", 0),
        ("The European Union passed new regulations on artificial intelligence governance.", 0),
        ("Global temperatures in 2023 were among the highest on record according to NOAA data.", 0),
        # Misinformation / Fake news
        ("BREAKING: 5G towers cause cancer and the government is covering it up! Share before they delete this!", 1),
        ("Secret documents reveal that the moon landing was faked in a Hollywood studio!", 1),
        ("Scientists have confirmed that drinking bleach cures all viral infections!", 1),
        ("The earth is actually flat - NASA has been lying to us for decades. Wake up sheeple!", 1),
        ("Exposed: The government is hiding a cure for cancer to profit from treatments!", 1),
        ("LEAKED: Vaccines contain microchips that the government uses to track your every move!", 1),
        ("SHOCKING: A doctor was silenced after discovering that wifi signals cause brain tumors!", 1),
        ("The truth they don't want you to know: Chemtrails are being used for mass mind control!", 1),
        ("URGENT: Forward this message to 10 people or Facebook will start charging you!", 1),
        ("Breaking bombshell report proves that lizard people control all world governments!", 1),
    ]

    correct = 0
    total = len(benchmarks)
    y_true = []
    y_pred = []

    print(f"  Running {total} benchmark sentences...")
    for text, expected in benchmarks:
        enc = tokenizer(text, return_tensors="np", truncation=True, padding="max_length", max_length=256)
        input_feed = {
            'input_ids': enc['input_ids'].astype(np.int64),
            'attention_mask': enc['attention_mask'].astype(np.int64),
        }

        try:
            outputs = session.run(None, input_feed)
            logits = outputs[0][0]
            probs = np.exp(logits) / np.sum(np.exp(logits))
            pred = int(np.argmax(probs))
        except Exception as e:
            print(f"    ⚠️ Inference error: {e}")
            pred = 0

        y_true.append(expected)
        y_pred.append(pred)
        if pred == expected:
            correct += 1

    metrics = compute_all_metrics(y_true, y_pred)
    print_metrics_table("BENCHMARK", metrics)
    print(f"\n  Correct: {correct}/{total}")

    diagnosis = "✅ OPTIMAL" if metrics['f1'] >= 0.85 else \
                "🔶 ACCEPTABLE" if metrics['f1'] >= 0.70 else \
                "❌ POOR PERFORMANCE"
    print(f"  DIAGNOSIS: {diagnosis} (benchmark only - no train/test split comparison possible)")

    return {'name': 'Misinfo Detector', 'train': None, 'test': metrics, 'diagnosis': diagnosis}


# ============================================================
# MAIN
# ============================================================

def main():
    print("=" * 60)
    print("  🧠 C.H.E.C.K. MODEL ACCURACY & FIT DIAGNOSTIC")
    print("=" * 60)
    print(f"  Device: {DEVICE}")
    print(f"  Models Dir: {MODELS_DIR}")
    print(f"  Data Dir: {DATA_DIR}")
    print(f"  Train Eval Subset: {EVAL_SUBSET}")
    start_time = time.time()

    results = []

    # 1. Core Models (full train/test evaluation)
    r = evaluate_threat_agent()
    if r: results.append(r)

    r = evaluate_fact_agent()
    if r: results.append(r)

    r = evaluate_ai_agent()
    if r: results.append(r)

    # 2. DeBERTa Models (benchmark only)
    r = evaluate_llm_detector_benchmark()
    if r: results.append(r)

    r = evaluate_misinfo_detector_benchmark()
    if r: results.append(r)

    # ============================================================
    # SUMMARY TABLE
    # ============================================================
    elapsed = time.time() - start_time

    print("\n\n" + "=" * 80)
    print("  📊 FINAL SUMMARY REPORT")
    print("=" * 80)
    print(f"\n  {'Model':<20} {'Train F1':<12} {'Test F1':<12} {'Test Acc':<12} {'Gap':<10} {'Diagnosis'}")
    print(f"  {'-'*20} {'-'*12} {'-'*12} {'-'*12} {'-'*10} {'-'*20}")

    for r in results:
        train_f1 = f"{r['train']['f1']:.2%}" if r['train'] else "N/A"
        test_f1 = f"{r['test']['f1']:.2%}"
        test_acc = f"{r['test']['accuracy']:.2%}"
        if r['train']:
            gap = f"{r['train']['f1'] - r['test']['f1']:.2%}"
        else:
            gap = "N/A"

        print(f"  {r['name']:<20} {train_f1:<12} {test_f1:<12} {test_acc:<12} {gap:<10} {r['diagnosis']}")

    print(f"\n  Total time: {elapsed:.1f}s")
    print("=" * 80)


if __name__ == "__main__":
    main()
