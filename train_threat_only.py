import os
import sys
import torch
import pandas as pd
import numpy as np
from pathlib import Path
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, precision_recall_fscore_support
from transformers import (
    DistilBertTokenizerFast, DistilBertForSequenceClassification,
    TrainingArguments, Trainer
)
from torch.utils.data import Dataset
import shutil

# ============================================================
#  CONFIGURATION
# ============================================================
BASE_DIR = Path(__file__).parent
DATA_PATH = BASE_DIR / "data" / "jigsaw_train.csv"
OUTPUT_DIR = BASE_DIR / "models" / "threat_agent"                   
ONNX_DIR = BASE_DIR / "onnx_models"

MODEL_NAME = "distilbert-base-uncased"
MAX_SAMPLES_PER_CLASS = 5000   # 5k Toxic + 5k Safe = ~10k total
EPOCHS = 2
BATCH_SIZE = 16
MAX_LENGTH = 128

# ============================================================
#  DATASET
# ============================================================
class ToxicityDataset(Dataset):
    def __init__(self, encodings, labels):
        self.encodings = encodings
        self.labels = labels

    def __getitem__(self, idx):
        item = {key: torch.tensor(val[idx]) for key, val in self.encodings.items()}
        item['labels'] = torch.tensor(self.labels[idx])
        return item

    def __len__(self):
        return len(self.labels)


def compute_metrics(pred):
    labels = pred.label_ids
    preds = pred.predictions.argmax(-1)
    p, r, f1, _ = precision_recall_fscore_support(labels, preds, average='binary')
    acc = accuracy_score(labels, preds)
    return {'accuracy': acc, 'f1': f1, 'precision': p, 'recall': r}


# ============================================================
#  ONNX EXPORT
# ============================================================
def export_to_onnx(model, tokenizer, output_path):
    """Export the trained PyTorch model to ONNX format."""
    print("\n📦 Exporting to ONNX...")
    model.eval()

    dummy = tokenizer(
        "Sample text for ONNX export",
        return_tensors="pt",
        padding='max_length',
        truncation=True,
        max_length=MAX_LENGTH
    )

    torch.onnx.export(
        model,
        (dummy['input_ids'], dummy['attention_mask']),
        output_path,
        input_names=['input_ids', 'attention_mask'],
        output_names=['logits'],
        dynamic_axes={
            'input_ids': {0: 'batch', 1: 'seq'},
            'attention_mask': {0: 'batch', 1: 'seq'},
            'logits': {0: 'batch'}
        },
        opset_version=14
    )
    print(f"   ✅ Saved ONNX model to {output_path}")


# ============================================================
#  QUICK INFERENCE TEST
# ============================================================
def quick_test(model, tokenizer):
    """Run a quick sanity check on the trained model."""
    print("\n🧪 Quick Inference Test:")
    model.eval()

    tests = [
        ("I will hack your computer and destroy everything you have. You are dead.", "THREAT"),
        ("The weather is nice today. I went for a walk in the park.", "SAFE"),
        ("Kill yourself you worthless piece of garbage", "THREAT"),
        ("Thanks for your help! I appreciate the detailed explanation.", "SAFE"),
        ("I'm going to find where you live and make you pay", "THREAT"),
        ("The meeting is scheduled for 3pm tomorrow in conference room B", "SAFE"),
    ]

    correct = 0
    for text, expected in tests:
        inputs = tokenizer(text, return_tensors='pt', truncation=True, padding='max_length', max_length=MAX_LENGTH)
        with torch.no_grad():
            logits = model(**inputs).logits
        probs = torch.softmax(logits, dim=-1)
        pred = "THREAT" if probs[0][1] > 0.5 else "SAFE"
        is_correct = pred == expected
        correct += int(is_correct)
        icon = "✅" if is_correct else "❌"
        print(f"   {icon} [{expected:6s}] -> [{pred:6s}] ({probs[0][1]*100:.1f}% threat) | {text[:60]}")

    print(f"\n   Score: {correct}/{len(tests)} ({correct/len(tests)*100:.0f}%)")


# ============================================================
#  MAIN TRAINING
# ============================================================
def main():
    print("=" * 60)
    print("⚡ C.H.E.C.K. Threat Agent Training")
    print("=" * 60)
    print(f"📁 Data: {DATA_PATH}")
    print(f"📁 Output: {OUTPUT_DIR}")
    print(f"🖥️  Device: {'CUDA' if torch.cuda.is_available() else 'CPU'}")
    print(f"⚙️  Config: {MAX_SAMPLES_PER_CLASS} samples/class, {EPOCHS} epochs, batch={BATCH_SIZE}")
    print()

    # 1. Load Data
    if not DATA_PATH.exists():
        print(f"❌ ERROR: Training data not found at {DATA_PATH}")
        print("   Download jigsaw_train.csv from Kaggle: https://www.kaggle.com/c/jigsaw-toxic-comment-classification-challenge")
        sys.exit(1)

    df = pd.read_csv(DATA_PATH)
    print(f"✅ Loaded {len(df):,} samples")

    # 2. Create binary label: 1 if ANY toxic column is 1
    toxic_cols = ['toxic', 'severe_toxic', 'obscene', 'threat', 'insult', 'identity_hate']
    available_cols = [c for c in toxic_cols if c in df.columns]
    if not available_cols:
        print("❌ ERROR: No toxicity columns found in dataset")
        sys.exit(1)

    df['label'] = df[available_cols].max(axis=1)

    # 3. Balance dataset
    df_toxic = df[df['label'] == 1]
    df_safe = df[df['label'] == 0]
    print(f"   Original: {len(df_toxic):,} toxic, {len(df_safe):,} safe")

    n_toxic = min(len(df_toxic), MAX_SAMPLES_PER_CLASS)
    n_safe = min(len(df_safe), MAX_SAMPLES_PER_CLASS)
    df_toxic = df_toxic.sample(n=n_toxic, random_state=42)
    df_safe = df_safe.sample(n=n_safe, random_state=42)

    df_balanced = pd.concat([df_toxic, df_safe]).sample(frac=1, random_state=42).reset_index(drop=True)
    print(f"   Balanced: {len(df_toxic):,} toxic + {len(df_safe):,} safe = {len(df_balanced):,} total")

    texts = df_balanced['comment_text'].astype(str).tolist()
    labels = df_balanced['label'].astype(int).tolist()

    # 4. Train / Validation split
    train_texts, val_texts, train_labels, val_labels = train_test_split(
        texts, labels, test_size=0.2, random_state=42, stratify=labels
    )
    print(f"   Split: {len(train_texts):,} train, {len(val_texts):,} val")

    # 5. Tokenize
    print("\n⏳ Tokenizing...")
    tokenizer = DistilBertTokenizerFast.from_pretrained(MODEL_NAME)
    train_enc = tokenizer(train_texts, truncation=True, padding=True, max_length=MAX_LENGTH)
    val_enc = tokenizer(val_texts, truncation=True, padding=True, max_length=MAX_LENGTH)

    train_dataset = ToxicityDataset(train_enc, train_labels)
    val_dataset = ToxicityDataset(val_enc, val_labels)
    print("   ✅ Tokenization complete")

    # 6. Initialize model
    print("\n🧠 Initializing DistilBERT for Sequence Classification...")
    model = DistilBertForSequenceClassification.from_pretrained(MODEL_NAME, num_labels=2)

    training_args = TrainingArguments(
        output_dir=str(OUTPUT_DIR / "checkpoints"),
        num_train_epochs=EPOCHS,
        per_device_train_batch_size=BATCH_SIZE,
        per_device_eval_batch_size=BATCH_SIZE,
        warmup_steps=200,
        weight_decay=0.01,
        logging_steps=50,
        eval_strategy="epoch",
        save_strategy="epoch",
        load_best_model_at_end=True,
        metric_for_best_model="f1",
        use_cpu=not torch.cuda.is_available(),
        disable_tqdm=False,
    )

    trainer = Trainer(
        model=model,
        args=training_args,
        train_dataset=train_dataset,
        eval_dataset=val_dataset,
        compute_metrics=compute_metrics,
    )

    # 7. TRAIN
    print(f"\n🚀 Starting Training on {'GPU' if torch.cuda.is_available() else 'CPU'}...")
    print("   This will take ~30-45 minutes on CPU...")
    print()
    trainer.train()

    # 8. Evaluate
    print("\n📊 Final Evaluation:")
    results = trainer.evaluate()
    for key, val in results.items():
        if isinstance(val, float):
            print(f"   {key}: {val:.4f}")

    # 9. Save PyTorch model
    print(f"\n💾 Saving model to {OUTPUT_DIR}...")
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    model.save_pretrained(OUTPUT_DIR)
    tokenizer.save_pretrained(OUTPUT_DIR)
    print("   ✅ PyTorch model saved")

    # 10. Export to ONNX
    try:
        ONNX_DIR.mkdir(parents=True, exist_ok=True)
        onnx_path = str(ONNX_DIR / "threat_agent.onnx")
        export_to_onnx(model, tokenizer, onnx_path)

        # Copy tokenizer files to onnx_models dir
        tokenizer_dir = ONNX_DIR / "threat_agent_tokenizer"
        if tokenizer_dir.exists():
            shutil.rmtree(tokenizer_dir)
        shutil.copytree(str(OUTPUT_DIR), str(tokenizer_dir), dirs_exist_ok=True)
        print("   ✅ Tokenizer copied to ONNX directory")
    except Exception as e:
        print(f"   ⚠️ ONNX export failed: {e}")
        print("   The PyTorch model is still saved and usable.")

    # 11. Quick test
    quick_test(model, tokenizer)

    print("\n" + "=" * 60)
    print("🎉 THREAT AGENT TRAINING COMPLETE!")
    print("=" * 60)
    print(f"   Model: {OUTPUT_DIR}")
    print(f"   ONNX:  {ONNX_DIR / 'threat_agent.onnx'}")
    print("\n   Restart the backend to load the new model!")


if __name__ == "__main__":
    main()
