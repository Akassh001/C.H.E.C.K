# C.H.E.C.K. Model Training - Google Colab Notebook

This notebook trains LLM Detection and Misinformation Detection models using free GPU on Google Colab.

## Setup Instructions:
1. Open this file in Google Colab: https://colab.research.google.com/
2. Go to Runtime → Change runtime type → Select "T4 GPU"
3. Run all cells in order

---

## Cell 1: Install Dependencies

```python
!pip install -q torch transformers datasets pandas scikit-learn accelerate onnx onnxruntime huggingface_hub
```

---

## Cell 2: Mount Google Drive (to save models)

```python
from google.colab import drive
drive.mount('/content/drive')

# Create output directory
import os
OUTPUT_DIR = '/content/drive/MyDrive/CHECK_Models'
os.makedirs(OUTPUT_DIR, exist_ok=True)
print(f"✅ Models will be saved to: {OUTPUT_DIR}")
```

---

## Cell 3: Download Datasets

```python
import pandas as pd
from datasets import load_dataset
from pathlib import Path

DATASET_DIR = Path('/content/datasets')
DATASET_DIR.mkdir(exist_ok=True)

# Download HC3 (Human vs ChatGPT)
print("📥 Downloading HC3...")
try:
    dataset = load_dataset("Hello-SimpleAI/HC3", "all")
    records = []
    for split in dataset:
        for item in dataset[split]:
            for answer in item.get('human_answers', []):
                records.append({'text': answer, 'label': 0, 'source': 'hc3'})
            for answer in item.get('chatgpt_answers', []):
                records.append({'text': answer, 'label': 1, 'source': 'hc3'})
    df_hc3 = pd.DataFrame(records)
    print(f"✅ HC3: {len(df_hc3)} samples")
except Exception as e:
    print(f"❌ HC3 failed: {e}")
    df_hc3 = pd.DataFrame()

# Download M4 (Multi-generator)
print("📥 Downloading M4...")
try:
    dataset = load_dataset("SemEval2024Task8/M4", "monolingual", split="train")
    df_m4 = pd.DataFrame([{'text': item['text'], 'label': item['label'], 'source': 'm4'} for item in dataset])
    print(f"✅ M4: {len(df_m4)} samples")
except:
    try:
        dataset = load_dataset("yaful/M4Corpus", split="train[:50000]")
        df_m4 = pd.DataFrame([{'text': item['text'], 'label': item['label'], 'source': 'm4'} for item in dataset])
        print(f"✅ M4 (alt): {len(df_m4)} samples")
    except Exception as e:
        print(f"❌ M4 failed: {e}")
        df_m4 = pd.DataFrame()

# Combine LLM detection data
df_llm = pd.concat([df_hc3, df_m4], ignore_index=True)
df_llm = df_llm[['text', 'label', 'source']].dropna()
df_llm = df_llm[df_llm['text'].str.len() > 20]
df_llm.to_csv(DATASET_DIR / 'llm_detection.csv', index=False)
print(f"✅ Combined LLM Detection: {len(df_llm)} samples")

# Download LIAR (Misinformation)
print("📥 Downloading LIAR...")
try:
    dataset = load_dataset("liar")
    label_map = {'pants-fire': 1, 'false': 1, 'barely-true': 1, 'half-true': 0, 'mostly-true': 0, 'true': 0}
    records = []
    for split in ['train', 'validation', 'test']:
        for item in dataset[split]:
            records.append({'text': item['statement'], 'label': label_map.get(item['label'], 0), 'source': 'liar'})
    df_liar = pd.DataFrame(records)
    print(f"✅ LIAR: {len(df_liar)} samples")
except Exception as e:
    print(f"❌ LIAR failed: {e}")
    df_liar = pd.DataFrame()

# Download Fake News
print("📥 Downloading Fake News...")
try:
    dataset = load_dataset("GonzaloA/fake_news", split="train")
    df_fn = pd.DataFrame([{'text': item.get('text', item.get('title', '')), 'label': item['label'], 'source': 'fake_news'} for item in dataset])
    print(f"✅ Fake News: {len(df_fn)} samples")
except Exception as e:
    print(f"❌ Fake News failed: {e}")
    df_fn = pd.DataFrame()

# Combine Misinformation data
df_misinfo = pd.concat([df_liar, df_fn], ignore_index=True)
df_misinfo = df_misinfo[['text', 'label', 'source']].dropna()
df_misinfo = df_misinfo[df_misinfo['text'].str.len() > 20]
df_misinfo.to_csv(DATASET_DIR / 'misinfo_detection.csv', index=False)
print(f"✅ Combined Misinformation: {len(df_misinfo)} samples")

print("\n🎉 Datasets ready!")
```

---

## Cell 4: Train LLM Detector

```python
import torch
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, precision_recall_fscore_support
from transformers import (
    AutoTokenizer, AutoModelForSequenceClassification,
    TrainingArguments, Trainer, EarlyStoppingCallback
)
from datasets import Dataset

# Config
MODEL_NAME = "microsoft/deberta-v3-small"
MAX_LENGTH = 256
BATCH_SIZE = 16
EPOCHS = 3

print("="*60)
print("🤖 Training LLM Detector")
print("="*60)

# Load data
df = pd.read_csv('/content/datasets/llm_detection.csv')
min_class = df['label'].value_counts().min()
df_balanced = df.groupby('label').apply(lambda x: x.sample(min(len(x), min_class), random_state=42)).reset_index(drop=True)

train_df, test_df = train_test_split(df_balanced, test_size=0.15, stratify=df_balanced['label'], random_state=42)
train_df, val_df = train_test_split(train_df, test_size=0.1, stratify=train_df['label'], random_state=42)
print(f"Train: {len(train_df)}, Val: {len(val_df)}, Test: {len(test_df)}")

# Tokenizer & Model
tokenizer = AutoTokenizer.from_pretrained(MODEL_NAME)
model = AutoModelForSequenceClassification.from_pretrained(MODEL_NAME, num_labels=2)

def tokenize(df):
    ds = Dataset.from_pandas(df[['text', 'label']])
    return ds.map(lambda x: tokenizer(x['text'], padding='max_length', truncation=True, max_length=MAX_LENGTH), batched=True, remove_columns=['text'])

train_ds = tokenize(train_df)
val_ds = tokenize(val_df)
test_ds = tokenize(test_df)

def compute_metrics(pred):
    labels = pred.label_ids
    preds = pred.predictions.argmax(-1)
    p, r, f1, _ = precision_recall_fscore_support(labels, preds, average='binary')
    return {'accuracy': accuracy_score(labels, preds), 'f1': f1, 'precision': p, 'recall': r}

# Train
args = TrainingArguments(
    output_dir='/content/llm_detector',
    num_train_epochs=EPOCHS,
    per_device_train_batch_size=BATCH_SIZE,
    per_device_eval_batch_size=BATCH_SIZE*2,
    learning_rate=2e-5,
    eval_strategy="steps",
    eval_steps=500,
    save_strategy="steps",
    save_steps=500,
    load_best_model_at_end=True,
    metric_for_best_model="f1",
    fp16=True,
    report_to="none",
)

trainer = Trainer(
    model=model, args=args,
    train_dataset=train_ds, eval_dataset=val_ds,
    compute_metrics=compute_metrics,
    callbacks=[EarlyStoppingCallback(early_stopping_patience=3)]
)

trainer.train()

# Evaluate
results = trainer.evaluate(test_ds)
print(f"\n✅ LLM Detector Results: {results}")

# Save
trainer.save_model(f'{OUTPUT_DIR}/llm_detector')
tokenizer.save_pretrained(f'{OUTPUT_DIR}/llm_detector')
print(f"✅ LLM Detector saved to: {OUTPUT_DIR}/llm_detector")
```

---

## Cell 5: Train Misinformation Detector

```python
print("="*60)
print("📰 Training Misinformation Detector")
print("="*60)

# Load data
df = pd.read_csv('/content/datasets/misinfo_detection.csv')
df['label'] = df['label'].astype(int)
min_class = df['label'].value_counts().min()
df_balanced = df.groupby('label').apply(lambda x: x.sample(min(len(x), min_class), random_state=42)).reset_index(drop=True)

train_df, test_df = train_test_split(df_balanced, test_size=0.15, stratify=df_balanced['label'], random_state=42)
train_df, val_df = train_test_split(train_df, test_size=0.1, stratify=train_df['label'], random_state=42)
print(f"Train: {len(train_df)}, Val: {len(val_df)}, Test: {len(test_df)}")

# Fresh model
model2 = AutoModelForSequenceClassification.from_pretrained(MODEL_NAME, num_labels=2)

train_ds = tokenize(train_df)
val_ds = tokenize(val_df)
test_ds = tokenize(test_df)

args2 = TrainingArguments(
    output_dir='/content/misinfo_detector',
    num_train_epochs=EPOCHS,
    per_device_train_batch_size=BATCH_SIZE,
    per_device_eval_batch_size=BATCH_SIZE*2,
    learning_rate=2e-5,
    eval_strategy="steps",
    eval_steps=500,
    save_strategy="steps",
    save_steps=500,
    load_best_model_at_end=True,
    metric_for_best_model="f1",
    fp16=True,
    report_to="none",
)

trainer2 = Trainer(
    model=model2, args=args2,
    train_dataset=train_ds, eval_dataset=val_ds,
    compute_metrics=compute_metrics,
    callbacks=[EarlyStoppingCallback(early_stopping_patience=3)]
)

trainer2.train()

results = trainer2.evaluate(test_ds)
print(f"\n✅ Misinformation Detector Results: {results}")

trainer2.save_model(f'{OUTPUT_DIR}/misinfo_detector')
tokenizer.save_pretrained(f'{OUTPUT_DIR}/misinfo_detector')
print(f"✅ Misinformation Detector saved to: {OUTPUT_DIR}/misinfo_detector")
```

---

## Cell 6: Export to ONNX

```python
import torch.onnx

print("📦 Exporting models to ONNX...")

for name, mdl_path in [('llm_detector', f'{OUTPUT_DIR}/llm_detector'), ('misinfo_detector', f'{OUTPUT_DIR}/misinfo_detector')]:
    print(f"\nExporting {name}...")
    model = AutoModelForSequenceClassification.from_pretrained(mdl_path)
    model.eval()
    
    dummy = tokenizer("Sample text", return_tensors="pt", padding='max_length', truncation=True, max_length=256)
    
    torch.onnx.export(
        model,
        (dummy['input_ids'], dummy['attention_mask']),
        f'{OUTPUT_DIR}/{name}.onnx',
        input_names=['input_ids', 'attention_mask'],
        output_names=['logits'],
        dynamic_axes={'input_ids': {0: 'batch', 1: 'seq'}, 'attention_mask': {0: 'batch', 1: 'seq'}, 'logits': {0: 'batch'}},
        opset_version=14
    )
    print(f"✅ {name}.onnx saved!")

print(f"\n🎉 All models exported to: {OUTPUT_DIR}")
print("Download the .onnx files and place them in your onnx_models/ folder!")
```

---

## Done! 🎉

After training, download these files from Google Drive:
- `CHECK_Models/llm_detector.onnx`
- `CHECK_Models/misinfo_detector.onnx`
- `CHECK_Models/llm_detector/` (tokenizer files)
- `CHECK_Models/misinfo_detector/` (tokenizer files)

Place them in your `onnx_models/` folder in your C.H.E.C.K. project.
