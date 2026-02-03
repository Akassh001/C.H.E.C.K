import os
import shutil

src_model_dir = r"d:\ccp-phase-1\models\threat_agent"
src_onnx_dir = r"d:\ccp-phase-1\onnx_models"
dest_dir = r"d:\ccp-phase-1\backend-js\models\custom\threat_agent"

files_to_copy = [
    (os.path.join(src_model_dir, "config.json"), os.path.join(dest_dir, "config.json")),
    (os.path.join(src_model_dir, "tokenizer.json"), os.path.join(dest_dir, "tokenizer.json")),
    (os.path.join(src_model_dir, "tokenizer_config.json"), os.path.join(dest_dir, "tokenizer_config.json")),
    (os.path.join(src_model_dir, "special_tokens_map.json"), os.path.join(dest_dir, "special_tokens_map.json")),
    (os.path.join(src_model_dir, "vocab.txt"), os.path.join(dest_dir, "vocab.txt")),
    (os.path.join(src_onnx_dir, "threat_agent.onnx"), os.path.join(dest_dir, "model.onnx")),
    (os.path.join(src_onnx_dir, "threat_agent.onnx.data"), os.path.join(dest_dir, "model.onnx.data")),
]

try:
    os.makedirs(dest_dir, exist_ok=True)
    print(f"Created directory: {dest_dir}")

    for src, dest in files_to_copy:
        if os.path.exists(src):
            print(f"Copying {src} -> {dest}")
            shutil.copy2(src, dest)
        else:
            print(f"MISSING: {src}")
    print("ALL DONE")
except Exception as e:
    print(f"ERROR: {e}")
