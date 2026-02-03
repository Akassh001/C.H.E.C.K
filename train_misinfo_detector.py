"""
Misinformation Detector Training Script
Fine-tunes a RoBERTa model to detect fake news and misinformation.

Model: microsoft/deberta-v3-small
Output: ONNX model for C.H.E.C.K. integration
"""

import os
import sys
from pathlib import Path

# Install dependencies if needed
def install_deps():
    deps = [
        "torch", "transformers", "datasets", "pandas", "scikit-learn",
        "accelerate", "onnx", "onnxruntime"
    ]
    for dep in deps:
        try:
            __import__(dep.replace("-", "_"))
        except ImportError:
            print(f"Installing {dep}...")
            os.system(f"{sys.executable} -m pip install {dep}")

install_deps()

import torch
import pandas as pd
import numpy as np
from pathlib import Path
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, precision_recall_fscore_support, classification_report
from transformers import (
    AutoTokenizer, 
    AutoModelForSequenceClassification,
    TrainingArguments,
    Trainer,
    EarlyStoppingCallback
)
from datasets import Dataset

# ============== CONFIGURATION ==============
MODEL_NAME = "microsoft/deberta-v3-small"
OUTPUT_DIR = Path("./models/misinfo_detector")
ONNX_OUTPUT = Path("./onnx_models/misinfo_detector.onnx")
DATASET_PATH = Path("./ml_datasets/combined_misinfo.csv")

MAX_LENGTH = 256
BATCH_SIZE = 16
EPOCHS = 3
LEARNING_RATE = 2e-5

# ============== DATA LOADING ==============
def load_data():
    """Load and prepare the misinformation dataset"""
    print("\n📊 Loading misinformation dataset...")
    
    if not DATASET_PATH.exists():
        print(f"❌ Dataset not found: {DATASET_PATH}")
        print("   Run 'python download_datasets.py' first!")
        sys.exit(1)
    
    df = pd.read_csv(DATASET_PATH)
    print(f"   Total samples: {len(df)}")
    print(f"   Label distribution:\n{df['label'].value_counts()}")
    
    # Ensure labels are 0 (real) and 1 (fake/misinfo)
    df['label'] = df['label'].astype(int)
    
    # Balance dataset
    min_class = df['label'].value_counts().min()
    max_samples = min(min_class * 2, 50000)  # Cap at 50k per class
    
    df_balanced = df.groupby('label').apply(
        lambda x: x.sample(min(len(x), max_samples), random_state=42)
    ).reset_index(drop=True)
    
    print(f"   Balanced samples: {len(df_balanced)}")
    
    # Split
    train_df, test_df = train_test_split(
        df_balanced, test_size=0.15, stratify=df_balanced['label'], random_state=42
    )
    train_df, val_df = train_test_split(
        train_df, test_size=0.1, stratify=train_df['label'], random_state=42
    )
    
    print(f"   Train: {len(train_df)}, Val: {len(val_df)}, Test: {len(test_df)}")
    
    return train_df, val_df, test_df

# ============== TOKENIZATION ==============
def tokenize_data(tokenizer, df):
    """Tokenize the dataset"""
    dataset = Dataset.from_pandas(df[['text', 'label']])
    
    def tokenize_fn(examples):
        return tokenizer(
            examples['text'],
            padding='max_length',
            truncation=True,
            max_length=MAX_LENGTH
        )
    
    return dataset.map(tokenize_fn, batched=True, remove_columns=['text'])

# ============== METRICS ==============
def compute_metrics(pred):
    """Compute evaluation metrics"""
    labels = pred.label_ids
    preds = pred.predictions.argmax(-1)
    
    precision, recall, f1, _ = precision_recall_fscore_support(
        labels, preds, average='binary'
    )
    acc = accuracy_score(labels, preds)
    
    return {
        'accuracy': acc,
        'f1': f1,
        'precision': precision,
        'recall': recall
    }

# ============== EXPORT TO ONNX ==============
def export_to_onnx(model, tokenizer):
    """Export trained model to ONNX format"""
    print("\n📦 Exporting to ONNX...")
    
    ONNX_OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    
    model.eval()
    model.cpu()
    
    # Dummy input
    dummy_input = tokenizer(
        "This is a sample text for export.",
        return_tensors="pt",
        padding='max_length',
        truncation=True,
        max_length=MAX_LENGTH
    )
    
    # Export
    torch.onnx.export(
        model,
        (dummy_input['input_ids'], dummy_input['attention_mask']),
        str(ONNX_OUTPUT),
        input_names=['input_ids', 'attention_mask'],
        output_names=['logits'],
        dynamic_axes={
            'input_ids': {0: 'batch_size', 1: 'sequence'},
            'attention_mask': {0: 'batch_size', 1: 'sequence'},
            'logits': {0: 'batch_size'}
        },
        opset_version=14
    )
    
    print(f"✅ ONNX model saved: {ONNX_OUTPUT}")
    
    # Also save tokenizer
    tokenizer_path = ONNX_OUTPUT.parent / "misinfo_detector_tokenizer"
    tokenizer.save_pretrained(tokenizer_path)
    print(f"✅ Tokenizer saved: {tokenizer_path}")

# ============== MAIN TRAINING ==============
def main():
    print("="*60)
    print("📰 Misinformation Detector Training")
    print("="*60)
    print(f"Model: {MODEL_NAME}")
    print(f"Output: {OUTPUT_DIR}")
    
    # Check for GPU
    device = "cuda" if torch.cuda.is_available() else "cpu"
    print(f"Device: {device}")
    
    if device == "cpu":
        print("⚠️  WARNING: Training on CPU will be slow!")
        print("   Consider using Google Colab with GPU for faster training.")
    
    # Load data
    train_df, val_df, test_df = load_data()
    
    # Load tokenizer and model
    print(f"\n🔧 Loading model: {MODEL_NAME}")
    tokenizer = AutoTokenizer.from_pretrained(MODEL_NAME)
    model = AutoModelForSequenceClassification.from_pretrained(
        MODEL_NAME,
        num_labels=2,
        id2label={0: "real", 1: "misinformation"},
        label2id={"real": 0, "misinformation": 1}
    )
    
    # Tokenize
    print("\n🔄 Tokenizing datasets...")
    train_dataset = tokenize_data(tokenizer, train_df)
    val_dataset = tokenize_data(tokenizer, val_df)
    test_dataset = tokenize_data(tokenizer, test_df)
    
    # Training arguments
    training_args = TrainingArguments(
        output_dir=str(OUTPUT_DIR),
        num_train_epochs=EPOCHS,
        per_device_train_batch_size=BATCH_SIZE,
        per_device_eval_batch_size=BATCH_SIZE * 2,
        learning_rate=LEARNING_RATE,
        weight_decay=0.01,
        eval_strategy="steps",
        eval_steps=500,
        save_strategy="steps",
        save_steps=500,
        load_best_model_at_end=True,
        metric_for_best_model="f1",
        greater_is_better=True,
        logging_steps=100,
        warmup_ratio=0.1,
        fp16=device == "cuda",
        report_to="none",
        push_to_hub=False,
    )
    
    # Trainer
    trainer = Trainer(
        model=model,
        args=training_args,
        train_dataset=train_dataset,
        eval_dataset=val_dataset,
        compute_metrics=compute_metrics,
        callbacks=[EarlyStoppingCallback(early_stopping_patience=3)]
    )
    
    # Train
    print("\n🚀 Starting training...")
    trainer.train()
    
    # Evaluate on test set
    print("\n📊 Evaluating on test set...")
    results = trainer.evaluate(test_dataset)
    print(f"\n{'='*40}")
    print("TEST RESULTS:")
    for key, value in results.items():
        print(f"  {key}: {value:.4f}")
    print(f"{'='*40}")
    
    # Detailed classification report
    print("\n📋 Detailed Classification Report:")
    test_preds = trainer.predict(test_dataset)
    preds = test_preds.predictions.argmax(-1)
    print(classification_report(
        test_df['label'].values, 
        preds, 
        target_names=['Real', 'Misinformation']
    ))
    
    # Save model
    print("\n💾 Saving model...")
    trainer.save_model(str(OUTPUT_DIR / "final"))
    tokenizer.save_pretrained(str(OUTPUT_DIR / "final"))
    
    # Export to ONNX
    export_to_onnx(model, tokenizer)
    
    print("\n" + "="*60)
    print("✅ Misinformation Detector Training Complete!")
    print("="*60)
    print(f"\nModel saved to: {OUTPUT_DIR / 'final'}")
    print(f"ONNX model: {ONNX_OUTPUT}")
    print("\nYour models are ready for C.H.E.C.K. integration!")

if __name__ == "__main__":
    main()
