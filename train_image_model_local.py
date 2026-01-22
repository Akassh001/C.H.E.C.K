import sys
import os

# HACK: Prevent local 'datasets' folder from shadowing the 'datasets' python library
current_dir = os.path.dirname(os.path.abspath(__file__))
if current_dir in sys.path:
    sys.path.remove(current_dir)
# Also remove CWD if it's there (often sys.path[0])
if os.getcwd() in sys.path:
    try:
        sys.path.remove(os.getcwd())
    except ValueError:
        pass

print("⏳ Initializing Python environment... (This may take a moment)", flush=True)

print("   Importing torch...", flush=True)
import torch
print("   Importing numpy & PIL...", flush=True)
import numpy as np
from PIL import Image
from pathlib import Path

print("   Importing Transformers...", flush=True)
from transformers import ViTImageProcessor, ViTForImageClassification, TrainingArguments, Trainer

print("   Importing Datasets & Metrics...", flush=True)
from datasets import Dataset, DatasetDict
from sklearn.metrics import accuracy_score, precision_recall_fscore_support

print("   Importing ONNX tools...", flush=True)
import onnx
from onnxruntime.quantization import quantize_dynamic, QuantType

# --- CONFIGURATION ---
# Paths are relative to the project root where this script should be run
DATASET_PATH = "D:/image datasets"
OUTPUT_DIR = "./models/image_detector"
ONNX_OUTPUT_DIR = "./onnx_models"
ONNX_MODEL_NAME = "image_detector.onnx"
QUANTIZED_MODEL_NAME = "image_detector_quantized.onnx"

# Hyperparameters
MODEL_NAME = "google/vit-base-patch16-224"
NUM_EPOCHS = 3 
BATCH_SIZE = 8 
LEARNING_RATE = 2e-5
WARMUP_RATIO = 0.1
WEIGHT_DECAY = 0.01

# Dataset uses 'nature' (Real) and 'ai' (Fake) folders
LABELS = ["nature", "ai"]
LABEL2ID = {"nature": 0, "ai": 1}
ID2LABEL = {0: "nature", 1: "ai"}

def main():
    print("⚡ Starting Local Image Detector Training...")

    # 0. Setup Directories
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    os.makedirs(ONNX_OUTPUT_DIR, exist_ok=True)

    # 1. Check Device
    device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
    print(f"✅ Using device: {device}")
    if torch.cuda.is_available():
        print(f"   GPU: {torch.cuda.get_device_name(0)}")

    # 2. Check Dataset Root
    if not os.path.exists(DATASET_PATH):
        print(f"❌ ERROR: Dataset path not found at {os.path.abspath(DATASET_PATH)}")
        return

    # 3. Load Data
    print("\n📂 Loading datasets from sub-folders...")
    
    def load_images_from_folder(folder_path, label):
        images = []
        labels = []
        folder = Path(folder_path)
        valid_extensions = {'.jpg', '.jpeg', '.png', '.webp', '.bmp'}
        
        if not folder.exists():
            return [], []

        for i, img_path in enumerate(folder.iterdir()):
            # DEBUG: Print first 10 files to verify speed
            if i < 10:
                print(f"   [{i}] Processing: {img_path.name}...", flush=True)

            # Simple progress indicator every 50 images
            if i > 0 and i % 50 == 0:
                print(".", end="", flush=True)
            if i > 0 and i % 2000 == 0:
                print(f" ({i} images)", flush=True)

            if img_path.suffix.lower() in valid_extensions:
                try:
                    # Verify we can open it
                    with Image.open(img_path) as img:
                        img.verify()
                    # Re-open for usage
                    img = Image.open(img_path).convert('RGB')
                    images.append(img)
                    labels.append(LABEL2ID[label])
                except Exception as e:
                    # print(f"   ⚠️ Error loading {img_path.name}: {e}")
                    pass
        print(f" -> Loaded {len(images)} images from {folder.name}")
        return images, labels

    def load_dataset_split(split_name):
        # We need to aggregate from all subfolders in DATASET_PATH
        # structure: DATASET_PATH / <sub_dataset> / split_name / <label>
        
        all_images = []
        all_labels = []
        
        root_path = Path(DATASET_PATH)
        # Iterate over all sub-datasets (e.g. imagenet_ai_0419_biggan)
        sub_datasets = [f for f in root_path.iterdir() if f.is_dir()]
        
        print(f"   Found {len(sub_datasets)} sub-datasets to scan for '{split_name}' data...")

        for sub_dataset in sub_datasets:
            split_folder = sub_dataset / split_name
            if not split_folder.exists():
                continue
            
            for label in LABELS:
                label_folder = split_folder / label
                if not label_folder.exists():
                    continue
                
                imgs, lbls = load_images_from_folder(label_folder, label)
                all_images.extend(imgs)
                all_labels.extend(lbls)
        
        print(f"   -> Total {split_name} images: {len(all_images)}")
        return Dataset.from_dict({"image": all_images, "label": all_labels})

    try:
        train_dataset = load_dataset_split("train")
        val_dataset = load_dataset_split("val")
    except Exception as e:
        print(f"❌ Error loading dataset: {e}")
        return

    if len(train_dataset) == 0:
        print("❌ No training images found. Check your dataset structure.")
        return

    dataset = DatasetDict({"train": train_dataset, "validation": val_dataset})
    print(f"✅ Dataset loaded successfully.")

    # 4. Initialize Model & Processor
    print(f"\n🧠 Initializing {MODEL_NAME}...")
    processor = ViTImageProcessor.from_pretrained(MODEL_NAME)
    model = ViTForImageClassification.from_pretrained(
        MODEL_NAME,
        num_labels=len(LABELS),
        id2label=ID2LABEL,
        label2id=LABEL2ID,
        ignore_mismatched_sizes=True
    )
    model = model.to(device)

    # 5. Preprocess
    print("⚙️  Preprocessing images...")
    def preprocess_function(examples):
        images = examples["image"]
        inputs = processor(images, return_tensors="pt")
        inputs["labels"] = examples["label"]
        return inputs

    processed_dataset = dataset.map(preprocess_function, batched=True, remove_columns=["image"])
    processed_dataset.set_format("torch")

    # 6. Metrics
    def compute_metrics(pred):
        labels = pred.label_ids
        preds = pred.predictions.argmax(-1)
        precision, recall, f1, _ = precision_recall_fscore_support(labels, preds, average='binary')
        acc = accuracy_score(labels, preds)
        return {'accuracy': acc, 'precision': precision, 'recall': recall, 'f1': f1}

    # 7. Training Config
    training_args = TrainingArguments(
        output_dir=OUTPUT_DIR,
        num_train_epochs=NUM_EPOCHS,
        per_device_train_batch_size=BATCH_SIZE,
        per_device_eval_batch_size=BATCH_SIZE,
        learning_rate=LEARNING_RATE,
        warmup_ratio=WARMUP_RATIO,
        weight_decay=WEIGHT_DECAY,
        evaluation_strategy="epoch",
        save_strategy="epoch",
        load_best_model_at_end=True,
        metric_for_best_model="f1",
        logging_steps=10,
        fp16=torch.cuda.is_available(),
        report_to="none"
    )

    trainer = Trainer(
        model=model,
        args=training_args,
        train_dataset=processed_dataset["train"],
        eval_dataset=processed_dataset["validation"],
        compute_metrics=compute_metrics,
    )

    # 8. Train
    print("\n🚀 Starting Training...")
    trainer.train()
    print("✅ Training Complete!")

    # 9. Evaluate
    print("\n📊 Evaluating...")
    eval_results = trainer.evaluate()
    print(f"   Accuracy:  {eval_results['eval_accuracy']:.4f}")
    print(f"   F1 Score:  {eval_results['eval_f1']:.4f}")

    # 10. Save & Export
    print("\n💾 Saving Model...")
    trainer.save_model(OUTPUT_DIR)
    processor.save_pretrained(OUTPUT_DIR)

    # 11. ONNX Export
    print("\n🔄 Exporting to ONNX...")
    onnx_path = os.path.join(ONNX_OUTPUT_DIR, ONNX_MODEL_NAME)
    
    dummy_input = torch.randn(1, 3, 224, 224).to(device)
    model.eval()
    
    torch.onnx.export(
        model,
        dummy_input,
        onnx_path,
        export_params=True,
        opset_version=14,
        do_constant_folding=True,
        input_names=['pixel_values'],
        output_names=['logits'],
        dynamic_axes={'pixel_values': {0: 'batch_size'}, 'logits': {0: 'batch_size'}}
    )
    print(f"✅ Saved to: {onnx_path}")

    # 12. Quantization
    print("📦 Quantizing Model (INT8)...")
    quantized_path = os.path.join(ONNX_OUTPUT_DIR, QUANTIZED_MODEL_NAME)
    quantize_dynamic(
        onnx_path,
        quantized_path,
        weight_type=QuantType.QUInt8
    )
    print(f"✅ Quantized model saved to: {quantized_path}")
    print("\n🎉 DONE! The image detector is ready for the backend.")

if __name__ == "__main__":
    main()
