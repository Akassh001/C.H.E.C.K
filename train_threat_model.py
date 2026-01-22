
import pandas as pd
import torch
import os
import numpy as np
from sklearn.model_selection import train_test_split
from transformers import DistilBertTokenizerFast, DistilBertForSequenceClassification, Trainer, TrainingArguments
from torch.utils.data import Dataset

# --- Configuration ---
DATA_PATH = "data/jigsaw_train.csv"
OUTPUT_DIR = "./models/threat_agent/"
MODEL_NAME = "distilbert-base-uncased"
MAX_SAMPLES_PER_CLASS = 3000  # 3k Toxic + 3k Safe = 6k Total
EPOCHS = 1
BATCH_SIZE = 16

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

def train_threat_model():
    print("⚡ Starting Threat Agent Training...")

    # 1. Load Data
    if not os.path.exists(DATA_PATH):
        print(f"❌ ERROR: File not found at {DATA_PATH}")
        return

    try:
        df = pd.read_csv(DATA_PATH)
        print(f"✅ Loaded data. Shape: {df.shape}")
        print(f"   Columns: {list(df.columns)}")
    except Exception as e:
        print(f"❌ ERROR reading CSV: {e}")
        return

    # 2. Prepare Target 'label'
    # Columns that indicate toxicity
    toxic_cols = ['toxic', 'severe_toxic', 'obscene', 'threat', 'insult', 'identity_hate']
    
    # Check if columns exist
    missing_cols = [c for c in toxic_cols if c not in df.columns]
    if missing_cols:
        print(f"⚠️ Warning: Missing columns {missing_cols}. Attempting to use available ones.")
        toxic_cols = [c for c in toxic_cols if c in df.columns]
    
    if not toxic_cols:
        print("❌ ERROR: No toxicity columns found.")
        return

    # Create binary label: 1 if ANY toxic column is 1, else 0
    df['label'] = df[toxic_cols].max(axis=1)
    
    # 3. Balance Data (Undersample usage)
    df_toxic = df[df['label'] == 1]
    df_safe = df[df['label'] == 0]

    print(f"   Original Counts -> Toxic: {len(df_toxic)}, Safe: {len(df_safe)}")

    # Sample strictly to MAX_SAMPLES_PER_CLASS
    n_toxic = min(len(df_toxic), MAX_SAMPLES_PER_CLASS)
    n_safe = min(len(df_safe), MAX_SAMPLES_PER_CLASS)

    df_toxic = df_toxic.sample(n=n_toxic, random_state=42)
    # Undersample safe to match toxic (or max limit)
    df_safe = df_safe.sample(n=n_safe, random_state=42) # Ensure we don't carry over massive safe set

    print(f"   Balanced Counts -> Toxic: {len(df_toxic)}, Safe: {len(df_safe)}")
    
    # Combine and Shuffle
    df_balanced = pd.concat([df_toxic, df_safe]).sample(frac=1, random_state=42).reset_index(drop=True)
    print(f"   Total Training Samples: {len(df_balanced)}")

    # 4. Preparing Text
    if 'comment_text' in df_balanced.columns:
        texts = df_balanced['comment_text'].astype(str).tolist()
    else:
        print("❌ ERROR: 'comment_text' column not found.")
        return
        
    labels = df_balanced['label'].astype(int).tolist()

    # 5. Split Train/Val
    train_texts, val_texts, train_labels, val_labels = train_test_split(texts, labels, test_size=0.2, random_state=42)

    # 6. Tokenize
    print("⏳ Tokenizing...")
    tokenizer = DistilBertTokenizerFast.from_pretrained(MODEL_NAME)
    train_encodings = tokenizer(train_texts, truncation=True, padding=True, max_length=128)
    val_encodings = tokenizer(val_texts, truncation=True, padding=True, max_length=128)

    train_dataset = ToxicityDataset(train_encodings, train_labels)
    val_dataset = ToxicityDataset(val_encodings, val_labels)

    # 7. Model Setup
    print("Initializing Model...")
    model = DistilBertForSequenceClassification.from_pretrained(MODEL_NAME, num_labels=2)
    
    training_args = TrainingArguments(
        output_dir='./results_threat',
        num_train_epochs=EPOCHS,
        per_device_train_batch_size=BATCH_SIZE,
        per_device_eval_batch_size=BATCH_SIZE,
        warmup_steps=100,
        weight_decay=0.01,
        logging_dir='./logs_threat',
        logging_steps=50,
        eval_strategy="epoch",
        save_strategy="epoch",
        no_cuda=not torch.cuda.is_available(),
    )

    trainer = Trainer(
        model=model,
        args=training_args,
        train_dataset=train_dataset,
        eval_dataset=val_dataset,
    )

    # 8. Train
    print(f"🚀 Starting Training on {'GPU' if torch.cuda.is_available() else 'CPU'}...")
    trainer.train()

    # 9. Save
    print(f"💾 Saving model to {OUTPUT_DIR}...")
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    model.save_pretrained(OUTPUT_DIR)
    tokenizer.save_pretrained(OUTPUT_DIR)
    
    print("✅ DONE! Threat Agent is ready.")

if __name__ == "__main__":
    train_threat_model()
