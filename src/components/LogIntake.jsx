import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { analyzeLogBatch } from "@/lib/server-fns";
import { SAMPLE_TRACE } from "@/lib/sampleTrace";
import { inputClass } from "./Field";

const MAX_BYTES = 2 * 1024 * 1024;

export default function LogIntake({ onAnalyzed }) {
  const [name, setName] = useState("");
  const [content, setContent] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);
  const analyze = useServerFn(analyzeLogBatch);

  const onFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_BYTES) {
      toast.error("That file is over 2 MB. Trim it or split the batch.");
      return;
    }
    const text = await file.text();
    setContent(text);
    setName((current) => current || file.name.replace(/\.[^.]+$/, ""));
  };

  const loadSample = () => {
    setContent(JSON.stringify(SAMPLE_TRACE, null, 2));
    setName("Sample trace · django-11099");
  };

  const onAnalyze = async () => {
    if (!content.trim()) {
      toast.error("Paste a trace or pick a file first.");
      return;
    }
    setBusy(true);
    try {
      const response = await analyze({
        data: { name: name.trim() || "Untitled batch", content },
      });
      if (!response.ok) {
        toast.error(response.error || "Nothing parseable in that file.");
        return;
      }
      toast.success(`Parsed ${response.report.tasks_parsed} task runs`);
      onAnalyzed(response.report);
    } catch (error) {
      toast.error(error?.message || "Analysis failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <label className="block">
          <span className="label-mono mb-1.5 block">Batch name</span>
          <input
            className={inputClass}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="swe-bench-lite · run 3"
          />
        </label>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="rounded-lg border border-border bg-card px-3 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:text-foreground"
          >
            choose file
          </button>
          <button
            type="button"
            onClick={loadSample}
            className="rounded-lg border border-border bg-card px-3 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:text-foreground"
          >
            sample trace
          </button>
        </div>
      </div>

      <input ref={fileRef} type="file" accept=".json,.jsonl,.csv,.txt" onChange={onFile} className="hidden" />

      <textarea
        value={content}
        onChange={(event) => setContent(event.target.value)}
        spellCheck={false}
        placeholder='Paste JSON, JSONL or CSV. Each run needs a "messages" array and optionally a "tools" array.'
        className={`${inputClass} h-40 resize-y leading-relaxed placeholder:font-sans`}
      />

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onAnalyze}
          disabled={busy}
          className="rounded-lg bg-primary px-3.5 py-2 text-[12px] font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {busy ? "Parsing…" : "Estimate exposure"}
        </button>
        <p className="text-[10.5px] text-muted-foreground/70">
          Parsed in memory. Nothing is uploaded to a third party.
        </p>
      </div>
    </div>
  );
}