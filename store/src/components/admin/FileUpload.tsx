"use client";

import { FileUp, Loader2 } from "lucide-react";
import { useRef, useState } from "react";
import { createUploadUrl, inspectPdfAction } from "@/app/admin/actions";
import { createClient } from "@/lib/supabase/client";

/** Uploads straight to Supabase Storage with a one-time signed URL, then stores the path in a hidden input. */
export function FileUpload({ kind, name, initialPath, label, help, onUploaded }: { kind: "cover" | "pdf"; name: string; initialPath: string | null; label: string; help?: string; onUploaded?: (path: string) => void }) {
  const [path, setPath] = useState(initialPath ?? "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const accept = kind === "pdf" ? "application/pdf" : "image/webp,image/png,image/jpeg,image/avif";

  const onFile = async (file: File) => {
    setErr(null);
    setMsg(null);
    const max = 50 * 1024 * 1024;
    if (kind === "pdf" && file.type !== "application/pdf") return setErr("Please choose a PDF file.");
    if (kind === "cover" && !file.type.startsWith("image/")) return setErr("Please choose an image (WebP, PNG or JPG).");
    if (file.size > (kind === "cover" ? 10 * 1024 * 1024 : max)) return setErr(`That file is too large (max ${kind === "cover" ? "10" : "50"} MB).`);
    setBusy(true);
    try {
      const { bucket, path: p, token } = await createUploadUrl(kind, file.name);
      const { error } = await createClient().storage.from(bucket).uploadToSignedUrl(p, token, file, { contentType: file.type });
      if (error) throw error;
      setPath(p);
      onUploaded?.(p);
      if (kind === "pdf") {
        const info = await inspectPdfAction(p);
        if (info.error) setErr(info.error);
        else setMsg(`Uploaded ${file.name}${info.pages ? ` — ${info.pages} pages` : ""}. Save to build the free sample.`);
      } else setMsg(`Uploaded ${file.name}. Save to apply.`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <span className="label">{label}</span>
      <input type="hidden" name={name} value={path} />
      <div
        className="mt-2 flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line-strong px-4 py-6 text-center text-sm text-muted"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const f = e.dataTransfer.files?.[0];
          if (f) onFile(f);
        }}
      >
        {busy ? <Loader2 className="h-5 w-5 animate-spin text-gold" aria-hidden /> : <FileUp className="h-5 w-5 text-gold" aria-hidden />}
        <p>{path ? <span className="break-all text-xs text-faint">Current: {path.split("/").pop()}</span> : "No file yet"}</p>
        <button type="button" className="btn btn-ghost !py-2 text-sm" onClick={() => input.current?.click()} disabled={busy}>
          {busy ? "Uploading…" : path ? "Replace file" : "Choose file"}
        </button>
        <input ref={input} type="file" accept={accept} className="sr-only" tabIndex={-1} onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
        {help ? <p className="text-xs text-faint">{help}</p> : null}
      </div>
      {msg ? <p className="mt-2 text-xs text-success">{msg}</p> : null}
      {err ? (
        <p role="alert" className="mt-2 text-xs text-danger">
          {err}
        </p>
      ) : null}
    </div>
  );
}
