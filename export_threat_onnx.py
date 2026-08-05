"""Export trained Threat Agent to ONNX format."""
import torch
from transformers import DistilBertTokenizerFast, DistilBertForSequenceClassification

print("Loading trained model...")
model = DistilBertForSequenceClassification.from_pretrained('./models/threat_agent')
tokenizer = DistilBertTokenizerFast.from_pretrained('./models/threat_agent')
model.eval()

print("Exporting to ONNX...")
dummy = tokenizer('Sample text', return_tensors='pt', padding='max_length', truncation=True, max_length=128)
torch.onnx.export(
    model,
    (dummy['input_ids'], dummy['attention_mask']),
    './onnx_models/threat_agent.onnx',
    input_names=['input_ids', 'attention_mask'],
    output_names=['logits'],
    dynamic_axes={
        'input_ids': {0: 'batch', 1: 'seq'},
        'attention_mask': {0: 'batch', 1: 'seq'},
        'logits': {0: 'batch'}
    },
    opset_version=14,
    dynamo=False
)
print("✅ Done! ONNX exported to onnx_models/threat_agent.onnx")
