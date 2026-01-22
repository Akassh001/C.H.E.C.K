
import pandas as pd
import torch
import os
from sklearn.model_selection import train_test_split
from transformers import DistilBertTokenizerFast, DistilBertForSequenceClassification, Trainer, TrainingArguments
from torch.utils.data import Dataset

# --- CONFIGURATION ---
DATA_PATH = "data/daigt_train.csv"
OUTPUT_DIR = "./models/ai_agent/"
MODEL_NAME = "distilbert-base-uncased"
SAMPLE_SIZE = 4000  # As requested
EPOCHS = 1
BATCH_SIZE = 16

class AEDataset(Dataset):
    def __init__(self, encodings, labels):
        self.encodings = encodings
        self.labels = labels

    def __getitem__(self, idx):
        item = {key: torch.tensor(val[idx]) for key, val in self.encodings.items()}
        item['labels'] = torch.tensor(self.labels[idx])
        return item

    def __len__(self):
        return len(self.labels)

def train():
    print("⚡ Starting AI Agent Training...")

    # 1. Load Data
    if not os.path.exists(DATA_PATH):
        print(f"❌ ERROR: {DATA_PATH} not found.")
        return

    try:
        # Load specific columns to avoid memory/parsing issues with large files
        # USER SPECIFIED: columns are 'text' and 'label'
        df = pd.read_csv(DATA_PATH, usecols=['text', 'label'])
        print(f"✅ Data loaded. Total rows: {len(df)}")
    except ValueError:
         print("⚠️ Warning: Could not find exact columns 'text', 'label'. Loading full file to inspect...")
         try:
            df = pd.read_csv(DATA_PATH)
            if 'label' not in df.columns or 'text' not in df.columns:
                 print(f"❌ ERROR: Dataset missing 'text' or 'label' columns. Found: {list(df.columns)}")
                 return
         except Exception as e:
            print(f"❌ ERROR reading CSV: {e}")
            return
    except Exception as e:
        print(f"❌ ERROR reading CSV: {e}")
        return

    # 2. Sample
    if len(df) > SAMPLE_SIZE:
        print(f"   -> Sampling {SAMPLE_SIZE} rows...")
        df = df.sample(n=SAMPLE_SIZE, random_state=42).reset_index(drop=True)

    texts = df['text'].astype(str).tolist()
    labels = df['label'].astype(int).tolist()

    # 3. Split
    train_texts, val_texts, train_labels, val_labels = train_test_split(texts, labels, test_size=0.1, random_state=42)

    # 4. Tokenize
    print("⏳ Tokenizing...")
    tokenizer = DistilBertTokenizerFast.from_pretrained(MODEL_NAME)
    train_encodings = tokenizer(train_texts, truncation=True, padding=True, max_length=128)
    val_encodings = tokenizer(val_texts, truncation=True, padding=True, max_length=128)

    train_dataset = AEDataset(train_encodings, train_labels)
    val_dataset = AEDataset(val_encodings, val_labels)

    # 5. Model
    print("Initializing Model...")
    model = DistilBertForSequenceClassification.from_pretrained(MODEL_NAME, num_labels=2)

    training_args = TrainingArguments(
        output_dir='./results_ai',
        num_train_epochs=EPOCHS,
        per_device_train_batch_size=BATCH_SIZE,
        per_device_eval_batch_size=BATCH_SIZE,
        logging_dir='./logs_ai',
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

    # 6. Train
    print(f"🚀 Starting Training on {'GPU' if torch.cuda.is_available() else 'CPU'}...")
    trainer.train()

    # 7. Save
    print(f"💾 Saving model to {OUTPUT_DIR}...")
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    model.save_pretrained(OUTPUT_DIR)
    tokenizer.save_pretrained(OUTPUT_DIR)

    print("✅ DONE! AI Agent is ready.")

if __name__ == "__main__":
    train()