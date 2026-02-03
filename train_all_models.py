"""
C.H.E.C.K. - Complete Model Training Script
Trains all ML models and exports to ONNX format for deployment.
"""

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
    AutoTokenizer, AutoModelForSequenceClassification,
    TrainingArguments, Trainer
)
from torch.utils.data import Dataset
import shutil

# Configuration
BASE_DIR = Path(__file__).parent
DATA_DIR = BASE_DIR / "data"
MODELS_DIR = BASE_DIR / "models"
ONNX_DIR = BASE_DIR / "onnx_models"

# Training config - more epochs for better accuracy
EPOCHS = 3
BATCH_SIZE = 16
MAX_LENGTH = 128
MAX_SAMPLES = 15000  # Per class for balanced training

print("="*60)
print("🧠 C.H.E.C.K. Model Training Suite")
print("="*60)


class TextDataset(Dataset):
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


def export_to_onnx(model, tokenizer, output_path, model_name):
    """Export PyTorch model to ONNX format"""
    print(f"   📦 Exporting {model_name} to ONNX...")
    
    model.eval()
    
    # Create dummy input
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
    print(f"   ✅ Exported to {output_path}")


def train_threat_model():
    """Train threat/toxicity detection model"""
    print("\n" + "="*60)
    print("⚡ Training THREAT AGENT")
    print("="*60)
    
    data_path = DATA_DIR / "jigsaw_train.csv"
    if not data_path.exists():
        print(f"❌ Data not found: {data_path}")
        return None, None
    
    df = pd.read_csv(data_path)
    print(f"✅ Loaded {len(df)} samples")
    
    # Create binary label
    toxic_cols = ['toxic', 'severe_toxic', 'obscene', 'threat', 'insult', 'identity_hate']
    available_cols = [c for c in toxic_cols if c in df.columns]
    df['label'] = df[available_cols].max(axis=1)
    
    # Balance dataset
    df_toxic = df[df['label'] == 1].sample(n=min(len(df[df['label'] == 1]), MAX_SAMPLES), random_state=42)
    df_safe = df[df['label'] == 0].sample(n=min(len(df[df['label'] == 0]), MAX_SAMPLES), random_state=42)
    df_balanced = pd.concat([df_toxic, df_safe]).sample(frac=1, random_state=42).reset_index(drop=True)
    
    print(f"   Balanced: {len(df_toxic)} toxic + {len(df_safe)} safe = {len(df_balanced)} total")
    
    texts = df_balanced['comment_text'].astype(str).tolist()
    labels = df_balanced['label'].astype(int).tolist()
    
    train_texts, val_texts, train_labels, val_labels = train_test_split(
        texts, labels, test_size=0.2, random_state=42, stratify=labels
    )
    
    # Tokenize
    model_name = "distilbert-base-uncased"
    tokenizer = DistilBertTokenizerFast.from_pretrained(model_name)
    
    train_enc = tokenizer(train_texts, truncation=True, padding=True, max_length=MAX_LENGTH)
    val_enc = tokenizer(val_texts, truncation=True, padding=True, max_length=MAX_LENGTH)
    
    train_dataset = TextDataset(train_enc, train_labels)
    val_dataset = TextDataset(val_enc, val_labels)
    
    # Model
    model = DistilBertForSequenceClassification.from_pretrained(model_name, num_labels=2)
    
    output_dir = MODELS_DIR / "threat_agent"
    training_args = TrainingArguments(
        output_dir=str(output_dir / "checkpoints"),
        num_train_epochs=EPOCHS,
        per_device_train_batch_size=BATCH_SIZE,
        per_device_eval_batch_size=BATCH_SIZE,
        warmup_steps=200,
        weight_decay=0.01,
        logging_steps=100,
        eval_strategy="epoch",
        save_strategy="epoch",
        load_best_model_at_end=True,
        metric_for_best_model="f1",
        no_cuda=not torch.cuda.is_available(),
    )
    
    trainer = Trainer(
        model=model,
        args=training_args,
        train_dataset=train_dataset,
        eval_dataset=val_dataset,
        compute_metrics=compute_metrics,
    )
    
    print(f"🚀 Training on {'GPU' if torch.cuda.is_available() else 'CPU'}...")
    trainer.train()
    
    # Evaluate
    results = trainer.evaluate()
    print(f"📊 Results: {results}")
    
    # Save
    output_dir.mkdir(parents=True, exist_ok=True)
    model.save_pretrained(output_dir)
    tokenizer.save_pretrained(output_dir)
    
    # Export to ONNX
    onnx_path = ONNX_DIR / "threat_agent.onnx"
    export_to_onnx(model, tokenizer, str(onnx_path), "Threat Agent")
    
    # Copy tokenizer to ONNX dir
    tokenizer_dir = ONNX_DIR / "threat_agent_tokenizer"
    if tokenizer_dir.exists():
        shutil.rmtree(tokenizer_dir)
    shutil.copytree(output_dir, tokenizer_dir, dirs_exist_ok=True)
    
    print("✅ THREAT AGENT trained successfully!")
    return model, tokenizer


def train_fact_model():
    """Train misinformation/fact detection model"""
    print("\n" + "="*60)
    print("📰 Training FACT AGENT (Misinformation Detector)")
    print("="*60)
    
    fake_path = DATA_DIR / "Fake.csv"
    true_path = DATA_DIR / "True.csv"
    
    if not fake_path.exists() or not true_path.exists():
        print(f"❌ Data not found: {fake_path} or {true_path}")
        return None, None
    
    # Load and combine
    df_fake = pd.read_csv(fake_path)
    df_fake['label'] = 1  # 1 = misinformation
    df_true = pd.read_csv(true_path)
    df_true['label'] = 0  # 0 = factual
    
    print(f"   Fake: {len(df_fake)}, True: {len(df_true)}")
    
    # Use 'text' column (combine title + text if available)
    if 'title' in df_fake.columns and 'text' in df_fake.columns:
        df_fake['full_text'] = df_fake['title'].fillna('') + " " + df_fake['text'].fillna('')
        df_true['full_text'] = df_true['title'].fillna('') + " " + df_true['text'].fillna('')
    else:
        df_fake['full_text'] = df_fake['text'].fillna('')
        df_true['full_text'] = df_true['text'].fillna('')
    
    # Balance and combine
    n_samples = min(len(df_fake), len(df_true), MAX_SAMPLES)
    df_fake = df_fake.sample(n=n_samples, random_state=42)
    df_true = df_true.sample(n=n_samples, random_state=42)
    
    df = pd.concat([df_fake[['full_text', 'label']], df_true[['full_text', 'label']]]).sample(frac=1, random_state=42).reset_index(drop=True)
    print(f"   Balanced total: {len(df)}")
    
    texts = df['full_text'].astype(str).tolist()
    labels = df['label'].astype(int).tolist()
    
    train_texts, val_texts, train_labels, val_labels = train_test_split(
        texts, labels, test_size=0.2, random_state=42, stratify=labels
    )
    
    # Tokenize
    model_name = "distilbert-base-uncased"
    tokenizer = DistilBertTokenizerFast.from_pretrained(model_name)
    
    train_enc = tokenizer(train_texts, truncation=True, padding=True, max_length=MAX_LENGTH)
    val_enc = tokenizer(val_texts, truncation=True, padding=True, max_length=MAX_LENGTH)
    
    train_dataset = TextDataset(train_enc, train_labels)
    val_dataset = TextDataset(val_enc, val_labels)
    
    # Model
    model = DistilBertForSequenceClassification.from_pretrained(model_name, num_labels=2)
    
    output_dir = MODELS_DIR / "fact_agent"
    training_args = TrainingArguments(
        output_dir=str(output_dir / "checkpoints"),
        num_train_epochs=EPOCHS,
        per_device_train_batch_size=BATCH_SIZE,
        per_device_eval_batch_size=BATCH_SIZE,
        warmup_steps=200,
        weight_decay=0.01,
        logging_steps=100,
        eval_strategy="epoch",
        save_strategy="epoch",
        load_best_model_at_end=True,
        metric_for_best_model="f1",
        no_cuda=not torch.cuda.is_available(),
    )
    
    trainer = Trainer(
        model=model,
        args=training_args,
        train_dataset=train_dataset,
        eval_dataset=val_dataset,
        compute_metrics=compute_metrics,
    )
    
    print(f"🚀 Training on {'GPU' if torch.cuda.is_available() else 'CPU'}...")
    trainer.train()
    
    results = trainer.evaluate()
    print(f"📊 Results: {results}")
    
    # Save
    output_dir.mkdir(parents=True, exist_ok=True)
    model.save_pretrained(output_dir)
    tokenizer.save_pretrained(output_dir)
    
    # Export to ONNX
    onnx_path = ONNX_DIR / "fact_agent.onnx"
    export_to_onnx(model, tokenizer, str(onnx_path), "Fact Agent")
    
    # Copy tokenizer
    tokenizer_dir = ONNX_DIR / "fact_agent_tokenizer"
    if tokenizer_dir.exists():
        shutil.rmtree(tokenizer_dir)
    shutil.copytree(output_dir, tokenizer_dir, dirs_exist_ok=True)
    
    print("✅ FACT AGENT trained successfully!")
    return model, tokenizer


def train_ai_model():
    """Train AI/human text detection model"""
    print("\n" + "="*60)
    print("🤖 Training AI AGENT (AI-Generated Text Detector)")
    print("="*60)
    
    data_path = DATA_DIR / "daigt_train.csv"
    if not data_path.exists():
        print(f"❌ Data not found: {data_path}")
        return None, None
    
    df = pd.read_csv(data_path)
    print(f"✅ Loaded {len(df)} samples")
    
    # Assuming 'text' and 'label' columns (0 = human, 1 = AI)
    if 'generated' in df.columns:
        df['label'] = df['generated'].astype(int)
    elif 'label' not in df.columns:
        print("❌ No label column found")
        return None, None
    
    # Balance
    df_ai = df[df['label'] == 1]
    df_human = df[df['label'] == 0]
    n_samples = min(len(df_ai), len(df_human), MAX_SAMPLES)
    
    df_ai = df_ai.sample(n=n_samples, random_state=42)
    df_human = df_human.sample(n=n_samples, random_state=42)
    df = pd.concat([df_ai, df_human]).sample(frac=1, random_state=42).reset_index(drop=True)
    
    print(f"   Balanced: {len(df)} samples")
    
    texts = df['text'].astype(str).tolist()
    labels = df['label'].astype(int).tolist()
    
    train_texts, val_texts, train_labels, val_labels = train_test_split(
        texts, labels, test_size=0.2, random_state=42, stratify=labels
    )
    
    model_name = "distilbert-base-uncased"
    tokenizer = DistilBertTokenizerFast.from_pretrained(model_name)
    
    train_enc = tokenizer(train_texts, truncation=True, padding=True, max_length=MAX_LENGTH)
    val_enc = tokenizer(val_texts, truncation=True, padding=True, max_length=MAX_LENGTH)
    
    train_dataset = TextDataset(train_enc, train_labels)
    val_dataset = TextDataset(val_enc, val_labels)
    
    model = DistilBertForSequenceClassification.from_pretrained(model_name, num_labels=2)
    
    output_dir = MODELS_DIR / "ai_agent"
    training_args = TrainingArguments(
        output_dir=str(output_dir / "checkpoints"),
        num_train_epochs=EPOCHS,
        per_device_train_batch_size=BATCH_SIZE,
        per_device_eval_batch_size=BATCH_SIZE,
        warmup_steps=200,
        weight_decay=0.01,
        logging_steps=100,
        eval_strategy="epoch",
        save_strategy="epoch",
        load_best_model_at_end=True,
        metric_for_best_model="f1",
        no_cuda=not torch.cuda.is_available(),
    )
    
    trainer = Trainer(
        model=model,
        args=training_args,
        train_dataset=train_dataset,
        eval_dataset=val_dataset,
        compute_metrics=compute_metrics,
    )
    
    print(f"🚀 Training on {'GPU' if torch.cuda.is_available() else 'CPU'}...")
    trainer.train()
    
    results = trainer.evaluate()
    print(f"📊 Results: {results}")
    
    # Save
    output_dir.mkdir(parents=True, exist_ok=True)
    model.save_pretrained(output_dir)
    tokenizer.save_pretrained(output_dir)
    
    # Export to ONNX
    onnx_path = ONNX_DIR / "ai_agent.onnx"
    export_to_onnx(model, tokenizer, str(onnx_path), "AI Agent")
    
    # Copy tokenizer
    tokenizer_dir = ONNX_DIR / "ai_agent_tokenizer"
    if tokenizer_dir.exists():
        shutil.rmtree(tokenizer_dir)
    shutil.copytree(output_dir, tokenizer_dir, dirs_exist_ok=True)
    
    print("✅ AI AGENT trained successfully!")
    return model, tokenizer


def main():
    print(f"\n📁 Data Directory: {DATA_DIR}")
    print(f"📁 Models Directory: {MODELS_DIR}")
    print(f"📁 ONNX Directory: {ONNX_DIR}")
    print(f"🖥️ Device: {'CUDA' if torch.cuda.is_available() else 'CPU'}")
    
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    
    # Train all models
    threat_model, threat_tok = train_threat_model()
    fact_model, fact_tok = train_fact_model()
    ai_model, ai_tok = train_ai_model()
    
    print("\n" + "="*60)
    print("🎉 ALL MODELS TRAINED SUCCESSFULLY!")
    print("="*60)
    print("\nONNX models saved to:", ONNX_DIR)
    print("\nRestart the backend to load the new models!")


if __name__ == "__main__":
    main()
