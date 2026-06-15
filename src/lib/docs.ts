import { toast } from "sonner";
import type { VehicleDocument } from "@/lib/store";

export const MAX_DOC_BYTES = 1_500_000;

export const VEHICLE_DOC_CATEGORIES = [
  "RC Book",
  "Insurance",
  "Fitness Certificate",
  "Pollution Certificate",
  "National Permit",
  "State Permit",
  "Tax Receipt",
  "Road Tax",
  "Registration Documents",
  "Loan Documents",
  "Purchase Invoice",
  "Driver License",
  "Driver Aadhaar",
  "Vehicle Image",
  "Other",
] as const;

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const [meta, b64] = dataUrl.split(",");
  const mime = /data:(.*?);base64/.exec(meta)?.[1] ?? "application/octet-stream";
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

export function downloadDoc(doc: { name: string; dataUrl: string }) {
  try {
    const blob = dataUrlToBlob(doc.dataUrl);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = doc.name || "document";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    toast.error("Download failed");
  }
}

export function openDocInNewTab(doc: { name: string; dataUrl: string }) {
  try {
    const blob = dataUrlToBlob(doc.dataUrl);
    const url = URL.createObjectURL(blob);
    const w = window.open(url, "_blank", "noopener,noreferrer");
    if (!w) toast.error("Pop-up blocked");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch {
    toast.error("Could not open file");
  }
}

export async function readAsVehicleDocument(
  file: File,
  category: string,
  opts?: { expiryDate?: string; reminderDays?: number; label?: string },
): Promise<VehicleDocument | null> {
  if (!/^image\//.test(file.type) && file.type !== "application/pdf") {
    toast.error("Only image or PDF files");
    return null;
  }
  if (file.size > MAX_DOC_BYTES) {
    toast.error("File too large (max 1.5 MB)");
    return null;
  }
  try {
    const dataUrl = await fileToDataUrl(file);
    return {
      id: Math.random().toString(36).slice(2, 10),
      category,
      label: opts?.label,
      name: file.name,
      type: file.type,
      dataUrl,
      uploadedAt: new Date().toISOString(),
      expiryDate: opts?.expiryDate,
      reminderDays: opts?.reminderDays,
    };
  } catch {
    toast.error("Failed to read file");
    return null;
  }
}
