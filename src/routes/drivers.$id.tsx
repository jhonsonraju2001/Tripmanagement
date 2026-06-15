import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useState, useRef } from "react";
import { ArrowLeft, Upload, Trash2, FileText, Pencil, Save, X, Download } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useDB, store, type Driver, type DriverDocument } from "@/lib/store";

export const Route = createFileRoute("/drivers/$id")({
  head: () => ({ meta: [{ title: "Driver — TripDesk" }] }),
  component: DriverDetail,
});

const MAX_BYTES = 1_500_000;

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [meta, b64] = dataUrl.split(",");
  const mime = /data:(.*?);base64/.exec(meta)?.[1] ?? "application/octet-stream";
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

function downloadDoc(doc: { name: string; dataUrl: string }) {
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

function openDocInNewTab(doc: { name: string; dataUrl: string }) {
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


function DriverDetail() {
  const { id } = Route.useParams();
  const router = useRouter();
  const db = useDB();
  const driver = db.drivers.find((d) => d.id === id);

  const [edit, setEdit] = useState(false);
  const [form, setForm] = useState<Driver | null>(driver ?? null);
  const [viewing, setViewing] = useState<DriverDocument | null>(null);

  if (!driver) {
    return (
      <div className="py-12 text-center">
        <p className="text-sm text-muted-foreground">Driver not found.</p>
        <Button asChild className="mt-4"><Link to="/drivers">Back to drivers</Link></Button>
      </div>
    );
  }

  const startEdit = () => { setForm(driver); setEdit(true); };
  const save = () => {
    if (!form) return;
    if (!form.name.trim()) return toast.error("Name required");
    store.updateDriver(driver.id, form);
    toast.success("Driver updated");
    setEdit(false);
  };

  const uploadDoc = async (kind: "licenseDoc" | "aadhaarDoc", file: File | undefined) => {
    if (!file) return;
    if (!/^image\//.test(file.type) && file.type !== "application/pdf") {
      return toast.error("Only image or PDF files");
    }
    if (file.size > MAX_BYTES) return toast.error("File too large (max 1.5 MB)");
    try {
      const dataUrl = await fileToDataUrl(file);
      const doc: DriverDocument = {
        name: file.name,
        type: file.type,
        dataUrl,
        uploadedAt: new Date().toISOString(),
      };
      store.updateDriver(driver.id, { [kind]: doc } as Partial<Driver>);
      toast.success("Document uploaded");
    } catch {
      toast.error("Failed to read file");
    }
  };

  const removeDoc = (kind: "licenseDoc" | "aadhaarDoc") => {
    if (!confirm("Remove this document?")) return;
    store.updateDriver(driver.id, { [kind]: undefined } as Partial<Driver>);
    toast.success("Document removed");
  };

  return (
    <>
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" onClick={() => router.history.back()}>
          <ArrowLeft className="h-4 w-4 mr-1" /> Back
        </Button>
      </div>
      <PageHeader
        title={driver.name}
        description={`Mobile: ${driver.mobile}`}
        actions={
          edit ? (
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setEdit(false)}><X className="h-4 w-4 mr-1" />Cancel</Button>
              <Button size="sm" onClick={save}><Save className="h-4 w-4 mr-1" />Save</Button>
            </div>
          ) : (
            <Button size="sm" variant="outline" onClick={startEdit}><Pencil className="h-4 w-4 mr-1" />Edit</Button>
          )
        }
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Personal Details</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {edit && form ? (
              <>
                <Field label="Name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Mobile"><Input value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} /></Field>
                  <Field label="Alt Mobile"><Input value={form.altMobile ?? ""} onChange={(e) => setForm({ ...form, altMobile: e.target.value })} /></Field>
                </div>
                <Field label="Address"><Textarea rows={2} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="DOB"><Input type="date" value={form.dob ?? ""} onChange={(e) => setForm({ ...form, dob: e.target.value })} /></Field>
                  <Field label="Joined"><Input type="date" value={form.joinedDate ?? ""} onChange={(e) => setForm({ ...form, joinedDate: e.target.value })} /></Field>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="License Number"><Input value={form.licenseNumber} onChange={(e) => setForm({ ...form, licenseNumber: e.target.value })} /></Field>
                  <Field label="License Expiry"><Input type="date" value={form.licenseExpiry ?? ""} onChange={(e) => setForm({ ...form, licenseExpiry: e.target.value })} /></Field>
                </div>
                <Field label="Aadhaar Number"><Input value={form.aadhaarNumber} onChange={(e) => setForm({ ...form, aadhaarNumber: e.target.value })} /></Field>
                <Field label="Notes"><Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
              </>
            ) : (
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                <Info label="Mobile" value={driver.mobile} />
                <Info label="Alt Mobile" value={driver.altMobile} />
                <Info label="DOB" value={driver.dob} />
                <Info label="Joined" value={driver.joinedDate} />
                <Info label="License #" value={driver.licenseNumber} />
                <Info label="License Expiry" value={driver.licenseExpiry} />
                <Info label="Aadhaar #" value={driver.aadhaarNumber} />
                <Info label="Address" value={driver.address} span />
                <Info label="Notes" value={driver.notes} span />
              </dl>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Documents</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <DocBlock
              title="Driving License"
              doc={driver.licenseDoc}
              onUpload={(f) => uploadDoc("licenseDoc", f)}
              onRemove={() => removeDoc("licenseDoc")}
              onView={(d) => setViewing(d)}
            />
            <DocBlock
              title="Aadhaar Card"
              doc={driver.aadhaarDoc}
              onUpload={(f) => uploadDoc("aadhaarDoc", f)}
              onRemove={() => removeDoc("aadhaarDoc")}
              onView={(d) => setViewing(d)}
            />
            <p className="text-[11px] text-muted-foreground">
              Accepted: image or PDF, up to 1.5 MB. Stored locally on this device.
            </p>
          </CardContent>
        </Card>
      </div>

      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader><DialogTitle className="truncate">{viewing?.name}</DialogTitle></DialogHeader>
          {viewing && (
            viewing.type === "application/pdf" ? (
              <iframe src={viewing.dataUrl} className="w-full h-[70vh] rounded border" title={viewing.name} />
            ) : (
              <img src={viewing.dataUrl} alt={viewing.name} className="w-full max-h-[70vh] object-contain rounded border" />
            )
          )}
          {viewing && (
            <div className="flex gap-2 self-start">
              <Button size="sm" variant="outline" onClick={() => openDocInNewTab(viewing)}>
                Open in new tab
              </Button>
              <Button size="sm" onClick={() => downloadDoc(viewing)}>
                Download
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="grid gap-1.5"><Label className="text-xs">{label}</Label>{children}</div>;
}

function Info({ label, value, span }: { label: string; value?: string; span?: boolean }) {
  return (
    <div className={span ? "col-span-2" : ""}>
      <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="font-medium text-foreground break-words">{value || "—"}</dd>
    </div>
  );
}

function DocBlock({
  title, doc, onUpload, onRemove, onView,
}: {
  title: string;
  doc?: DriverDocument;
  onUpload: (file: File | undefined) => void;
  onRemove: () => void;
  onView: (d: DriverDocument) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="rounded-md border p-3">
      <div className="flex items-center justify-between mb-2">
        <div className="text-sm font-medium">{title}</div>
        <input
          ref={inputRef}
          type="file"
          accept="image/*,application/pdf"
          className="hidden"
          onChange={(e) => { onUpload(e.target.files?.[0]); e.target.value = ""; }}
        />
        <Button variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
          <Upload className="h-4 w-4 mr-1" /> {doc ? "Replace" : "Upload"}
        </Button>
      </div>
      {doc ? (
        <div className="flex items-center gap-3">
          {doc.type.startsWith("image/") ? (
            <button
              onClick={() => onView(doc)}
              className="h-20 w-28 rounded overflow-hidden border hover:opacity-90"
            >
              <img src={doc.dataUrl} alt={doc.name} className="h-full w-full object-cover" />
            </button>
          ) : (
            <button
              onClick={() => onView(doc)}
              className="h-20 w-28 rounded border flex items-center justify-center bg-muted hover:bg-muted/70"
            >
              <FileText className="h-7 w-7 text-muted-foreground" />
            </button>
          )}
          <div className="flex-1 min-w-0">
            <div className="text-sm truncate">{doc.name}</div>
            <div className="text-[11px] text-muted-foreground">
              Uploaded {new Date(doc.uploadedAt).toLocaleDateString()}
            </div>
            <div className="mt-1 flex gap-1 flex-wrap">
              <Button variant="ghost" size="sm" className="h-7 px-2" onClick={() => onView(doc)}>View</Button>
              <Button variant="ghost" size="sm" className="h-7 px-2" onClick={() => downloadDoc(doc)}>
                <Download className="h-3.5 w-3.5 mr-1" />Download
              </Button>
              <Button variant="ghost" size="sm" className="h-7 px-2 text-destructive" onClick={onRemove}>
                <Trash2 className="h-3.5 w-3.5 mr-1" />Remove
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">No document uploaded yet.</p>
      )}
    </div>
  );
}
