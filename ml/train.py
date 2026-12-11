"""Train an on-device MediaPipe text classifier from a labeled CSV (text,label).

Uses the average-word-embedding model (trained from scratch, no pretrained download), which
exports a small .tflite plus vocab/labels files that the app runs with the LiteRT interpreter.

    python ml/train.py ml/data/sms_category.csv sms_category      # category model
    python ml/train.py ml/data/reply_intent.csv reply_intent      # smart-reply intent model

Needs Python 3.11 with: mediapipe-model-maker==0.2.1.4 mediapipe==0.10.21 "setuptools<70"
"""
import json
import os
import shutil
import zipfile
import sys
import tempfile
from pathlib import Path

import pandas as pd
from mediapipe_model_maker import text_classifier

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "android/app/src/main/assets"


def main(csv_path: str, name: str) -> None:
    df = pd.read_csv(csv_path)
    labels = sorted(df["label"].unique())
    cfg = text_classifier.CSVParams(text_column="text", label_column="label")
    data = text_classifier.Dataset.from_csv(filename=csv_path, csv_params=cfg)
    train, rest = data.split(0.8)
    val, test = rest.split(0.5)

    work = Path(tempfile.mkdtemp())
    options = text_classifier.TextClassifierOptions(
        supported_model=text_classifier.SupportedModels.AVERAGE_WORD_EMBEDDING_CLASSIFIER,
        hparams=text_classifier.AverageWordEmbeddingHParams(epochs=int(os.environ.get("EPOCHS", "15")), batch_size=32, learning_rate=0.01, shuffle=True, export_dir=str(work)),
        model_options=text_classifier.AverageWordEmbeddingModelOptions(seq_len=48, wordvec_dim=16, vocab_size=6000),
    )
    model = text_classifier.TextClassifier.create(train, val, options)
    metrics = model.evaluate(test)  # [loss, accuracy, ...]
    loss, acc = metrics[0], metrics[1]
    model.export_model(f"{name}.tflite")

    ASSETS.mkdir(parents=True, exist_ok=True)
    out = ASSETS / f"{name}.tflite"
    shutil.copy(work / f"{name}.tflite", out)
    # The app tokenizes in Kotlin, so ship the vocab and labels the model packs as associated files.
    with zipfile.ZipFile(out) as z:
        for f in ("vocab.txt", "labels.txt"):
            (ASSETS / f"{name}.{f}").write_bytes(z.read(f))
    report = {"model": name, "labels": labels, "test_accuracy": round(float(acc), 4), "test_loss": round(float(loss), 4),
              "train_rows": len(train), "test_rows": len(test), "size_kb": out.stat().st_size // 1024}
    (ROOT / "ml" / f"{name}.metrics.json").write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
