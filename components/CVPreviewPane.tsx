"use client";

import { api } from "@/lib/paths";
import { useState } from "react";
import type { CVData } from "@/lib/cv-schema";
import { CVDocument } from "./CVDocument";

interface Props {
  cvId: string;
  data: CVData;
  status: string;
  pdfPath: string | null;
  onPdfPath: (p: string | null) => void;
  onChange?: (next: CVData) => void;
}

export function CVPreviewPane({
  cvId,
  data,
  pdfPath,
  onPdfPath,
  onChange,
}: Props) {
  const [generating, setGenerating] = useState(false);
  const [generatingDocx, setGeneratingDocx] = useState(false);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);

  async function generatePDF() {
    setGenerating(true);
    setSignedUrl(null);
    try {
      const res = await fetch(api(`/api/cv/${cvId}/render`), { method: "POST" });
      if (!res.ok) throw new Error(await res.text());
      const { signedUrl, path } = await res.json();
      setSignedUrl(signedUrl);
      onPdfPath(path);
    } catch (err) {
      alert("שגיאה ביצירת PDF: " + (err instanceof Error ? err.message : err));
    } finally {
      setGenerating(false);
    }
  }

  async function generateDOCX() {
    setGeneratingDocx(true);
    try {
      const res = await fetch(api(`/api/cv/${cvId}/render-docx`), { method: "POST" });
      if (!res.ok) throw new Error(await res.text());
      const blob = await res.blob();
      const disposition = res.headers.get("Content-Disposition") ?? "";
      const match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
      const filename = match ? decodeURIComponent(match[1]) : "cv.docx";
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert("שגיאה ביצירת DOCX: " + (err instanceof Error ? err.message : err));
    } finally {
      setGeneratingDocx(false);
    }
  }

  // Export is available at any stage, as soon as there is something to export.
  // (It used to wait for status "complete", which only mark_complete sets, so
  // imported CVs and anyone who skipped a section could never export.)
  const ready = hasContent(data);
  const notReadyTitle = "אין עדיין תוכן בקורות החיים";

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-700">תצוגה חיה</h2>
        <div className="flex items-center gap-2">
          {signedUrl && (
            <a
              href={signedUrl}
              target="_blank"
              rel="noreferrer"
              className="text-sm text-blue-600 underline"
            >
              הורד PDF
            </a>
          )}
          <button
            onClick={generatePDF}
            disabled={!ready || generating}
            title={
              ready
                ? "הפק PDF מוכן להורדה"
                : notReadyTitle
            }
            className="rounded-lg bg-ink text-white px-3 py-1.5 text-sm font-medium disabled:opacity-50 hover:bg-ink/90 transition"
          >
            {generating ? "מפיק…" : pdfPath ? "הפק מחדש" : "צור PDF"}
          </button>
          <button
            onClick={generateDOCX}
            disabled={!ready || generatingDocx}
            title={
              ready
                ? "הורד קובץ Word לעריכה"
                : notReadyTitle
            }
            className="rounded-lg border border-ink text-ink px-3 py-1.5 text-sm font-medium disabled:opacity-50 hover:bg-ink/5 transition"
          >
            {generatingDocx ? "מפיק…" : "צור DOCX"}
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto bg-slate-100 p-3 sm:p-6">
        {/* A4 sheet — horizontally scrolls only if smaller than 210mm,
            otherwise centers and clamps to the page width. */}
        <div className="mx-auto bg-white shadow-md w-full max-w-[210mm] min-h-[297mm] p-[14mm]">
          <CVDocument data={data} onChange={onChange} />
        </div>
      </div>
    </div>
  );
}

function hasContent(cv: CVData): boolean {
  return (
    Object.values(cv.personal ?? {}).some((v) => typeof v === "string" && v.trim() !== "") ||
    !!cv.summary?.trim() ||
    cv.education.length > 0 ||
    cv.experience.length > 0 ||
    !!(cv.military?.role || cv.military?.unit) ||
    cv.volunteering.length > 0 ||
    (cv.skills?.technical?.length ?? 0) > 0 ||
    (cv.skills?.languages?.length ?? 0) > 0 ||
    (cv.skills?.soft?.length ?? 0) > 0
  );
}
