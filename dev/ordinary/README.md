# Ordinary issue action

The manifest points to index.handler. Only discoverRelated runs matching. Recent, Older,
built-ins, reopen and reveal never load the encoder. The three earlier preview commands
remain isolated developer checks and share the repaired continuation gate.

## Offline inputs

Use Node 24.24.0 and npm 11.21.3. Supply the inventoried runtime directory containing
runtime.json, pkg, node_modules and notice. The preparation script takes this directory
as its sole argument. It neither downloads dependencies nor uses a runtime environment
variable. The directory must have the approved runtime manifest SHA-256
ab7187af187fd3ca5ececb98c4de810dbd7d5c68ef9b854c0b7e8d3366a8ad04.
Use a clean working directory with a populated npm cache.

    npm ci --offline --ignore-scripts --no-audit --no-fund
    npm run prepare:encoder -- <offline-runtime-directory>
    npm run typecheck
    npm test
    npm run build
    npm test -- tests/hybrid.test.ts tests/continuation.test.ts tests/continuation-access.test.ts

The encoder is a backend build input. Preparation verifies the unchanged quantized
Xenova/all-MiniLM-L6-v2 conversion at 751bff37182d3f1213fa05d7196b954e230abad9,
its tokenizer and vocabulary, @huggingface/tokenizers 0.2.0 (Apache 2.0), ONNX Runtime
Web and Common 1.31.1 (MIT), and the included notices. It regenerates a pinned table
of the 63 catalog vectors under ignored build/encoder. The manifest enumerates each
required file. Keep these private build outputs out of Git and the UI resource.
The encoder checks the normalized 384-float probe, table and runtime at startup.
Missing or invalid assets return RETRY before search. There is no alternate scan.

The synthetic tests exercise the real registration and require actual inference.
Query terms come only from the catalog. At most three 100-row pages contribute to
BM25. For more than eight hits, cosine reranks up to 16 distinct titles (12 for long
titles). Seven leaders plus a spare return to original order. The final comparison
uses only the sanitized request and each frozen prefix. Conflicting actions, direction
and material constraints veto a candidate. No history outcome is an answer key.

Verification here is local. Hosted packaging, invocation cost and useful supply
on a permitted site still need separate validation.
