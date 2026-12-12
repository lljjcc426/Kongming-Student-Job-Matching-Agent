"""CPU inference over normalized BGE section vectors from the published job index."""
import json
import os
import time
from pathlib import Path

import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer
from job_knowledge_worker import (
    LexicalJobKnowledgeBase, SearchResultCache, QUERY_INSTRUCTION, _matches_filters, _normalize_filters,
    _normalize_search_queries, _public_job, _read_json, _rerank_text,
)


class Encoder:
    def __init__(self, directory, graph, max_length):
        self.tokens = Tokenizer.from_file(str(directory / "tokenizer.json"))
        self.tokens.enable_truncation(max_length=max_length)
        options = ort.SessionOptions()
        options.intra_op_num_threads = 1
        options.enable_cpu_mem_arena = False
        options.graph_optimization_level = ort.GraphOptimizationLevel.ORT_DISABLE_ALL
        options.add_session_config_entry("session.disable_prepacking", "1")
        self.session = ort.InferenceSession(str(directory / graph), options, providers=["CPUExecutionProvider"])

    def encode(self, text, pair=None):
        tokens = self.tokens.encode(text, pair)
        data = {"input_ids": tokens.ids, "attention_mask": tokens.attention_mask, "token_type_ids": tokens.type_ids}
        feed = {item.name: np.asarray([data[item.name]], dtype=np.int64) for item in self.session.get_inputs()}
        return self.session.run(None, feed)[0]


class NeuralJobSearch(LexicalJobKnowledgeBase):
    def __init__(self):
        super().__init__()
        root = Path(os.environ["JOB_RAG_ONNX_ROOT"])
        self.model_root = root
        self.cache = SearchResultCache()
        index = Path(os.environ.get("JOB_RAG_VECTOR_DIR", root))
        self.sections = _read_json(index / "sections.json")
        self.vectors = np.memmap(index / "sections.f32", dtype="<f4", mode="r", shape=(len(self.sections), 512))

    def status(self):
        return {"ready": True, "loaded": True, "manifest": {
            "version_id": self.version, "record_count": len(self.jobs), "node_count": len(self.sections),
            "embedding_model": "BAAI/bge-small-zh-v1.5", "vector_backend": "exact-cosine"},
            "database": {"ready": True, "pointsCount": len(self.sections)},
            "reranker": {"configured": True, "loaded": False, "model": "BAAI/bge-reranker-v2-m3",
                         "localModelAvailable": True, "device": "cpu", "maxLength": 64, "topN": 2}}

    warmup = status

    def search(self, body):
        start = time.perf_counter()
        query, variants = _normalize_search_queries(body)
        filters = _normalize_filters(body.get("filters"))
        top_k = max(1, min(30, int(body.get("topK", 10))))
        rerank = body.get("rerank") is not False
        cache_key = json.dumps([variants, filters, top_k, rerank], ensure_ascii=False)
        bypass = body.get("bypassCache") is True
        if not bypass:
            cached, age = self.cache._cache_get(cache_key)
            if cached is not None:
                cached["elapsedMs"] = round((time.perf_counter() - start) * 1000, 2)
                cached["retrievalDiagnostics"].update(cacheHit=True, cacheAgeMs=age, rerankElapsedMs=0)
                return cached
        eligible = {k for k, job in self.jobs.items() if _matches_filters(job, filters)}
        dense = {}
        embedding = Encoder(self.model_root / "embed", "model.onnx", 128)
        for variant in variants:
            vector = embedding.encode(QUERY_INSTRUCTION + variant)[0, 0]
            similarities = self.vectors @ (vector / np.linalg.norm(vector))
            for key, score in zip(self.sections, similarities.tolist()):
                if key in eligible:
                    dense[key] = max(dense.get(key, -1), score)
        del embedding
        dense_order = sorted(dense, key=dense.get, reverse=True)
        lex = super().search({**body, "rerank": False, "topK": 30})
        lexical = {job["id"]: job["retrieval"] for job in lex["results"]}
        dense_rank = {key: pos for pos, key in enumerate(dense_order, 1)}
        fusion = {key: 1/(60+dense_rank[key]) for key in dense_order}
        for key, hit in lexical.items():
            fusion[key] = fusion.get(key, 0) + 1/(60+hit["lexicalRank"])
        order = sorted(fusion, key=fusion.get, reverse=True)
        scores = {}
        rank_start = time.perf_counter()
        if order and body.get("rerank") is not False:
            ranker = Encoder(self.model_root / "rank", "external.onnx", 64)
            for key in order[:2]:
                scores[key] = float(ranker.encode(query, _rerank_text(self.jobs[key])).item())
            order[:len(scores)] = sorted(scores, key=scores.get, reverse=True)
        results = []
        for pos, key in enumerate(order[:top_k], 1):
            hit = lexical.get(key, {})
            results.append({**_public_job(self.jobs[key]), "retrieval": {
                "denseScore": dense.get(key, 0), "denseRank": dense_rank.get(key), "score": fusion[key],
                "confidence": max(0, min(1, dense.get(key, 0))), "lexicalScore": hit.get("lexicalScore", 0),
                "lexicalRank": hit.get("lexicalRank"), "matchedTerms": hit.get("matchedTerms", []),
                "matchedSections": [], "rerankScore": scores.get(key), "rerankRank": pos if key in scores else None}})
        response = {**lex, "topK": top_k, "results": results, "elapsedMs": round((time.perf_counter()-start)*1000, 1),
                "retrievalDiagnostics": {"backend": "bm25+exact-cosine", "denseNodesRetrieved": len(self.sections),
                "denseCandidatesRetrieved": len(dense), "rerankerEnabled": body.get("rerank") is not False,
                "rerankerApplied": bool(scores), "rerankerModel": "BAAI/bge-reranker-v2-m3", "rerankCandidates": len(scores),
                "rerankElapsedMs": round((time.perf_counter()-rank_start)*1000, 1), "cacheHit": False,
                "cacheBypassed": bypass}}
        if not bypass:
            self.cache._cache_put(cache_key, response)
        return response
