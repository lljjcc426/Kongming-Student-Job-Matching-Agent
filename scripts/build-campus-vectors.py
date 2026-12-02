"""Build one normalized title and JD embedding per posting in a staged index."""
import argparse
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "server"))
from onnx_job_search import Encoder
from job_knowledge_worker import _load_records, _rerank_text

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("jobs", type=Path)
parser.add_argument("embedding_model", type=Path)
parser.add_argument("destination", type=Path)
args = parser.parse_args()
model = Encoder(args.embedding_model, "model.onnx", 128)
ids = []
args.destination.mkdir(parents=True, exist_ok=True)
with (args.destination / "sections.f32").open("wb") as vectors:
    for job in _load_records(args.jobs):
        vector = model.encode(_rerank_text(job))[0, 0]
        (vector / np.linalg.norm(vector)).astype("<f4").tofile(vectors)
        ids.append(job["id"])
(args.destination / "sections.json").write_text(json.dumps(ids), encoding="utf-8")
print(f"Indexed {len(ids)} postings")
