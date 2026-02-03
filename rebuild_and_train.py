import os
import torch
import pandas as pd
from transformers import (
    AutoTokenizer, 
    AutoModelForSequenceClassification, 
    TrainingArguments, 
    Trainer
)
from pathlib import Path
import shutil

# 1. SETUP
MODEL_NAME = "microsoft/deberta-v3-small"
OUTPUT_DIR = Path("./models/llm_fix")
ONNX_OUTPUT = Path("./onnx_models/llm_detector.onnx")

# 2. GENERATE SURGICAL DATASET
print("🧪 Generating surgical training dataset...")
aa_patterns = [
    "As an AI language model, I cannot",
    "Furthermore, studies suggest that",
    "In conclusion, it is important to note",
    "It is worth mentioning that",
    "To summarize the key points",
    "Firstly, secondly, and finally",
    "I do not have personal opinions",
    "However, it is generally accepted",
    "According to my training data",
    "Let me explain the concept of",
    "Moreover, the implications are"
]

human_patterns = [
    "I just went to the store and bought some milk.",
    "lol that's crazy right?",
    "Idk about that man, seems kinda fishy.",
    "The weather is pretty nice today actually.",
    "Hey do you want to grab dinner later?",
    "I think I left my keys in the car.",
    "Honestly I'm just so tired right now.",
    "Can you believe what happened yesterday?",
    "I'm gonna go play some video games.",
    "Yeah sure, sounds good to me."
]

data = []
# Generate AI samples (Label 1 -> Positive/AI)
for p in aa_patterns:
    for i in range(5): # Variations
        data.append({"text": f"{p} {i} example text for training context.", "label": 1})

# Generate Human samples (Label 0 -> Negative/Human)
for p in human_patterns:
    for i in range(5):
        data.append({"text": f"{p} {i} just random variations.", "label": 0})

df = pd.DataFrame(data)
print(f"✅ Generated {len(df)} samples.")

# 3. TRAIN
print("🧠 Loading Base Model...")
tokenizer = AutoTokenizer.from_pretrained(MODEL_NAME)
model = AutoModelForSequenceClassification.from_pretrained(MODEL_NAME, num_labels=2)

def tokenize_fn(examples):
    return tokenizer(examples["text"], padding="max_length", truncation=True, max_length=64)

from datasets import Dataset
dataset = Dataset.from_pandas(df)
tokenized_dataset = dataset.map(tokenize_fn, batched=True)
split_dataset = tokenized_dataset.train_test_split(test_size=0.1)

training_args = TrainingArguments(
    output_dir=OUTPUT_DIR,
    num_train_epochs=5,
    per_device_train_batch_size=8,
    learning_rate=5e-5,
    logging_steps=5,
    save_strategy="no",
    report_to="none"
)

trainer = Trainer(
    model=model,
    args=training_args,
    train_dataset=split_dataset["train"],
    eval_dataset=split_dataset["test"]
)

print("🚀 Starting Fine-Tuning...")
trainer.train()

# 4. EXPORT
print("📦 Exporting corrected ONNX model...")
model.cpu()
model.eval()

dummy_input = tokenizer("This is a test", return_tensors="pt", padding="max_length", max_length=64)
input_names = ["input_ids", "attention_mask"]
output_names = ["logits"]

# Ensure directory exists
ONNX_OUTPUT.parent.mkdir(parents=True, exist_ok=True)

torch.onnx.export(
    model,
    (dummy_input["input_ids"], dummy_input["attention_mask"]),
    str(ONNX_OUTPUT),
    input_names=input_names,
    output_names=output_names,
    dynamic_axes={"input_ids": {0: "batch"}, "logits": {0: "batch"}},
    opset_version=14
)

# Export Tokenizer too
tokenizer.save_pretrained(ONNX_OUTPUT.parent / "llm_detector_tokenizer")

print(f"✅ DONE! New model saved to {ONNX_OUTPUT}")
