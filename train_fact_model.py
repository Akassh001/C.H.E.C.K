
import pandas as pd
import re
import torch
import shutil
from pathlib import Path
from sklearn.model_selection import train_test_split
from transformers import DistilBertTokenizer, DistilBertForSequenceClassification, Trainer, TrainingArguments
from torch.utils.data import Dataset

# --- Configuration ---
MODEL_NAME = "distilbert-base-uncased"
OUTPUT_DIR = "./models/fact_agent/"
MAX_SAMPLES_PER_CLASS = 5000  # 5k True + 5k Fake = 10k Total
EPOCHS = 1
BATCH_SIZE = 16

class NewsDataset(Dataset):
    def __init__(self, encodings, labels):
        self.encodings = encodings
        self.labels = labels

    def __getitem__(self, idx):
        item = {key: torch.tensor(val[idx]) for key, val in self.encodings.items()}
        item['labels'] = torch.tensor(self.labels[idx])
        return item

    def __len__(self):
        return len(self.labels)

def clean_text(text):
    if not isinstance(text, str):
        return ""
    # Remove "Reuters" prefix which is common in the dataset
    text = re.sub(r"^.*?\(Reuters\)\s*-\s*", "", text)
    # Remove URLs
    text = re.sub(r"http\S+", "", text)
    return text.strip()

def main():
    print("Loading data...")
    try:
        true_df = pd.read_csv("data/True.csv")
        fake_df = pd.read_csv("data/Fake.csv")
    except FileNotFoundError as e:
        print(f"Error: {e}")
        print("Please ensure 'data/True.csv' and 'data/Fake.csv' exist.")
        return

    # Add labels: 0 = Real, 1 = Fake
    true_df['label'] = 0
    fake_df['label'] = 1

    print(f"Original counts - True: {len(true_df)}, Fake: {len(fake_df)}")

    # Sample to limit size
    true_df = true_df.sample(n=min(len(true_df), MAX_SAMPLES_PER_CLASS), random_state=42)
    fake_df = fake_df.sample(n=min(len(fake_df), MAX_SAMPLES_PER_CLASS), random_state=42)

    print(f"Sampled counts - True: {len(true_df)}, Fake: {len(fake_df)}")

    # Concatenate and Shuffle
    df = pd.concat([true_df, fake_df]).sample(frac=1, random_state=42).reset_index(drop=True)
    
    # Preprocessing
    print("Cleaning text...")
    df['text'] = df['text'].apply(clean_text)
    
    # Split text and labels
    texts = df['text'].tolist()
    labels = df['label'].tolist()

    # Train/Val Split
    train_texts, val_texts, train_labels, val_labels = train_test_split(texts, labels, test_size=0.1, random_state=42)

    print("Tokenizing...")
    tokenizer = DistilBertTokenizer.from_pretrained(MODEL_NAME)
    train_encodings = tokenizer(train_texts, truncation=True, padding=True, max_length=128)
    val_encodings = tokenizer(val_texts, truncation=True, padding=True, max_length=128)

    train_dataset = NewsDataset(train_encodings, train_labels)
    val_dataset = NewsDataset(val_encodings, val_labels)

    # Model Setup
    print("Initializing Model...")
    model = DistilBertForSequenceClassification.from_pretrained(MODEL_NAME, num_labels=2)

    training_args = TrainingArguments(
        output_dir='./results',
        num_train_epochs=EPOCHS,
        per_device_train_batch_size=BATCH_SIZE,
        per_device_eval_batch_size=BATCH_SIZE,
        warmup_steps=100,
        weight_decay=0.01,
        logging_dir='./logs',
        logging_steps=50,
        eval_strategy="epoch",  # Updated from evaluation_strategy
        save_strategy="epoch",
        no_cuda=not torch.cuda.is_available(), # Force CPU if no GPU
    )

    trainer = Trainer(
        model=model,
        args=training_args,
        train_dataset=train_dataset,
        eval_dataset=val_dataset,
    )

    print(f"Starting Training on {'GPU' if torch.cuda.is_available() else 'CPU'}...")
    trainer.train()

    print(f"Saving model to {OUTPUT_DIR}...")
    model.save_pretrained(OUTPUT_DIR)
    tokenizer.save_pretrained(OUTPUT_DIR)

    # --- Test on custom sentence ---
    print("\n--- Testing Custom Sentence ---")
    custom_text = "Breaking: Aliens have landed in New York City and are distributing free pizza!"
    print(f"Input: {custom_text}")
    
    inputs = tokenizer(custom_text, return_tensors="pt", truncation=True, max_length=128)
    if torch.cuda.is_available():
        inputs = {k: v.cuda() for k, v in inputs.items()}
        model.cuda()
    
    with torch.no_grad():
        outputs = model(**inputs)
        probs = torch.nn.functional.softmax(outputs.logits, dim=-1)
        # Class 1 is Fake
        fake_prob = probs[0][1].item()
    
    print(f"Fake Probability: {fake_prob:.4f}")
    if fake_prob > 0.5:
        print("Verdict: FAKE NEWS detected!")
    else:
        print("Verdict: Seems REAL.")

if __name__ == "__main__":
    main()
