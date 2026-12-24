"""Transcreve um áudio em português e marca o segundo de cada palavra. Uso: transcreve.py AUDIO MODELO"""
import json, subprocess, sys

import numpy as np
from faster_whisper import WhisperModel

audio, modelo = sys.argv[1], sys.argv[2]
m = WhisperModel(modelo, device="cpu", compute_type="int8", cpu_threads=8)
# o FFmpeg decodifica: o decodificador interno da biblioteca quebra conforme a versão do PyAV
som = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", audio, "-ar", "16000", "-ac", "1", "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32)
partes, info = m.transcribe(som, language="pt", word_timestamps=True, condition_on_previous_text=False)  # sem dica do roteiro: com ela, o modelo pula o começo de áudio longo
palavras = [{"t": w.word.strip(), "a": round(w.start, 3), "b": round(w.end, 3)} for p in partes for w in (p.words or []) if w.word.strip()]
print(json.dumps({"duracao": info.duration, "palavras": palavras}, ensure_ascii=False))
