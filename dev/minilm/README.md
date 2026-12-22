# Offline MiniLM preview

From the checkout root with the existing locked packages installed, use Node 24.24.0. Set `FIVE_CASES_ML4` to the absolute path of a **trusted local** ML4 runtime directory. This setting points to executable code. Use the verified offline copy with `runtime.json`, `head.json`, `pkg/`, `notice/` and the pinned runtime dependencies under `node_modules/`. No download or network fallback is provided.

```powershell
node .\dev\minilm\preview.mjs
```

The command uses fictional threads. It fails if MiniLM did not run, a required recovery disappears or a guarded near-miss passes. For a separate forced-startup failure check use `node .\dev\minilm\preview.mjs --fallback`. Run each in a fresh process.

The runner builds the real resolver in memory with mocked Jira and KVS. Only the opt-in assembly changes standalone discovery and rechecks. Its active scan stops at one search. Ordinary D2 keeps its own search and fallback rules. The saved policy digest separates candidate sessions from baseline sessions. No normal app entry imports these files.

B is the D2 compiler. V tries every admitted extra prefix. N uses the frozen head to filter those prefixes before the same validator. The validator recognizes a narrow set of deadline conflicts and direct alternatives with exact subject links. Its additions require a matching displayed event. Inherited B pauses still have the original continuation limitation. An earlier new pause can also withhold a later B offer. These synthetic checks establish integration only. They do not establish a coverage improvement from the model or clear production use.

The external Xenova/all-MiniLM-L6-v2 quantized ONNX revision is `751bff37182d3f1213fa05d7196b954e230abad9`. The upstream model and tokenizer use Apache-2.0. ONNX Runtime Web 1.31.1 uses MIT. Keep the original notices with the assets. No runtime assets, weights or fitted head are distributed here.
