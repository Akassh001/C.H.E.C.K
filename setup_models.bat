@echo off
mkdir "d:\ccp-phase-1\backend-js\models"
mkdir "d:\ccp-phase-1\backend-js\models\custom"
mkdir "d:\ccp-phase-1\backend-js\models\custom\threat_agent"
copy "d:\ccp-phase-1\models\threat_agent\config.json" "d:\ccp-phase-1\backend-js\models\custom\threat_agent\"
copy "d:\ccp-phase-1\models\threat_agent\tokenizer.json" "d:\ccp-phase-1\backend-js\models\custom\threat_agent\"
copy "d:\ccp-phase-1\models\threat_agent\tokenizer_config.json" "d:\ccp-phase-1\backend-js\models\custom\threat_agent\"
copy "d:\ccp-phase-1\models\threat_agent\special_tokens_map.json" "d:\ccp-phase-1\backend-js\models\custom\threat_agent\"
copy "d:\ccp-phase-1\models\threat_agent\vocab.txt" "d:\ccp-phase-1\backend-js\models\custom\threat_agent\"
copy "d:\ccp-phase-1\onnx_models\threat_agent.onnx" "d:\ccp-phase-1\backend-js\models\custom\threat_agent\model.onnx"
copy "d:\ccp-phase-1\onnx_models\threat_agent.onnx.data" "d:\ccp-phase-1\backend-js\models\custom\threat_agent\model.onnx.data"
echo DONE
