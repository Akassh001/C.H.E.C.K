
import logging
import sqlite3
import pandas as pd
import torch
import os
from transformers import AutoTokenizer, AutoModelForSequenceClassification, Trainer, TrainingArguments
from torch.utils.data import Dataset
from database import DB_PATH

# Setup Logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)

MODEL_PATH = "./models/threat_agent/"
OUTPUT_DIR = "./models/threat_agent_v2/"

class FeedbackDataset(Dataset):
    def __init__(self, encodings, labels):
        self.encodings = encodings
        self.labels = labels

    def __getitem__(self, idx):
        item = {key: torch.tensor(val[idx]) for key, val in self.encodings.items()}
        item['labels'] = torch.tensor(self.labels[idx])
        return item

    def __len__(self):
        return len(self.labels)

def get_training_data():
    """Fetch verified feedback from DB"""
    try:
        conn = sqlite3.connect(DB_PATH)
        # Join feedback with messages to get text + label
        query = """
        SELECT m.message, f.actual_label 
        FROM feedback f
        JOIN messages m ON f.message_id = m.id
        """
        df = pd.read_sql(query, conn)
        conn.close()
        return df
    except Exception as e:
        logger.error(f"DB Error: {e}")
        return pd.DataFrame()

def train():
    logger.info("🚀 Starting Active Learning Cycle...")
    
    # 1. Load Data
    df = get_training_data()
    if df.empty or len(df) < 5:
        logger.warning(f"⚠️ Not enough feedback data to retrain (Found {len(df)} samples). Need 5+.")
        return

    logger.info(f"✅ Loaded {len(df)} verified samples.")

    # 2. Preprocess Labels
    # Convert labels to Binary (0=Safe, 1=Malign)
    # Map: "Safe"->0, Others->1
    df['label'] = df['actual_label'].apply(lambda x: 0 if x == 'Safe' else 1)
    
    texts = df['message'].tolist()
    labels = df['label'].tolist()

    # 3. Load Model
    try:
        tokenizer = AutoTokenizer.from_pretrained(MODEL_PATH)
        model = AutoModelForSequenceClassification.from_pretrained(MODEL_PATH, num_labels=2)
    except Exception as e:
        logger.error(f"❌ Failed to load base model: {e}")
        return

    # 4. Tokenize
    encodings = tokenizer(texts, truncation=True, padding=True, max_length=128)
    dataset = FeedbackDataset(encodings, labels)

    # 5. Train
    training_args = TrainingArguments(
        output_dir=OUTPUT_DIR,
        num_train_epochs=3,
        per_device_train_batch_size=4,
        warmup_steps=10,
        weight_decay=0.01,
        logging_dir='./logs',
        logging_steps=5,
        save_total_limit=1,
    )

    trainer = Trainer(
        model=model,
        args=training_args,
        train_dataset=dataset,
    )

    logger.info("🏋️ Training started...")
    trainer.train()
    
    # 6. Save
    logger.info(f"💾 Saving new model to {OUTPUT_DIR}")
    model.save_pretrained(OUTPUT_DIR)
    tokenizer.save_pretrained(OUTPUT_DIR)
    
    logger.info("✅ Training Complete. New model ready for deployment.")

if __name__ == "__main__":
    train()
