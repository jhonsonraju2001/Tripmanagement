import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { ArrowLeft, Upload, Trash2, FileText, Download, Wrench, Fuel as FuelIcon, Calendar } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BusStatusBadge } from "@/components/StatusBadge";
import {
  useDB, store, daysUntil, type VehicleDocument,
} from "@/lib/store";
import {
  VEHICLE_DOC_CATEGORIES, readAsVehicleDocument, downloadDoc, openDocInNewTab,
} from "@/lib/docs";
import { formatINR } from "@/lib/format";

export const Route = createFileRoute("/buses/$id")({
  head: () => ({ meta: [{ title: "Vehicle — TripDesk" }] }),
  component: VehicleDetail,
});

function VehicleDetail() {
  const { id } = Route.useParams();
  const router = useRouter();
  const db = useDB();
  const bus = db.buses.find((b) => b.id === id);

  const [viewing, setViewing] = useState<VehicleDocument | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);

  if (!bus) {
    return (
      <div className="py-12 text-center">
        <p className="text-sm text-muted-foreground">Vehicle not found.</p>
        <Button asChild className="mt-4"><Link to="/buses">Back to fleet</Link></Button>
      </div>
    );
  }

  const vendor = db.vendors.find((v) => v.id === bus.vendorId);
  const driver = bus.driverId ? db.drivers.find((d) => d.id === bus.driverId) : undefined;
  const docs = bus.documents || [];
  const images = bus.images || [];

  const maintenance = db.maintenance.filter((m) => m.busId === bus.id);
  const fuel = db.fuel.filter((f) => f.busId === bus.id);
  const trips = db.availability.filter((a) => a.busId === bus.id);

  const removeDoc = (docId: string) => {
    if (!confirm("Remove this document?")) return;
    store.updateBus(bus.id, { documents: docs.filter((d) => d.id !== docId) });
    toast.success("Document removed");
  };
  const removeImage = (docId: string) => {
    if (!confirm("Remove this image?")) return;
    store.updateBus(bus.id, { images: images.filter((d) => d.id !== docId) });
    toast.success("Image removed");
  };

  const totalFuelCost = fuel.reduce((s, f) => s + f.totalAmount, 0);
  const totalMaintCost = maintenance.reduce((s, m) => s + m.totalAmount, 0);

  return (
    <>
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" onClick={() => router.history.back()}>
          <ArrowLeft className="h-4 w-4 mr-1" /> Back
        </Button>
      </div>
      <PageHeader
        title={bus.busNumber}
        description={`${bus.type} · ${bus.capacity} seats · Vendor: ${vendor?.name || "—"}`}
        actions={
          <div className="flex items-center gap-2">
            <BusStatusBadge status={bus.availability} />
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-4">
        <Card><CardContent className="p-4">
          <p className="text-xs text-muted-foreground uppercase">Documents</p>
          <p className="text-2xl font-bold mt-1">{docs.length}</p>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <p className="text-xs text-muted-foreground uppercase">Driver</p>
          <p className="text-base font-semibold mt-1 truncate">{driver?.name || "Unassigned"}</p>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <p className="text-xs text-muted-foreground uppercase">Fuel Total</p>
          <p className="text-2xl font-bold mt-1">{formatINR(totalFuelCost)}</p>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <p className="text-xs text-muted-foreground uppercase">Maintenance</p>
          <p className="text-2xl font-bold mt-1">{formatINR(totalMaintCost)}</p>
        </CardContent></Card>
      </div>

      <Tabs defaultValue="docs">
        <TabsList>
          <TabsTrigger value="docs"><FileText className="h-4 w-4 mr-1" />Documents</TabsTrigger>
          <TabsTrigger value="expiry"><Calendar className="h-4 w-4 mr-1" />Expiry</TabsTrigger>
          <TabsTrigger value="images">Gallery</TabsTrigger>
          <TabsTrigger value="maintenance"><Wrench className="h-4 w-4 mr-1" />Maintenance</TabsTrigger>
          <TabsTrigger value="fuel"><FuelIcon className="h-4 w-4 mr-1" />Fuel</TabsTrigger>
          <TabsTrigger value="trips">Trips</TabsTrigger>
        </TabsList>

        <TabsContent value="docs" className="space-y-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-base">Vehicle Documents</CardTitle>
              <Button size="sm" onClick={() => setUploadOpen(true)}><Upload className="h-4 w-4 mr-1" />Upload Document</Button>
            </CardHeader>
            <CardContent>
              {docs.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No documents uploaded yet.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {docs.map((d) => (
                    <DocTile key={d.id} doc={d} onView={() => setViewing(d)} onDelete={() => removeDoc(d.id)} />
                  ))}
                </div>
              )}
              <p className="text-[11px] text-muted-foreground mt-3">
                Accepted: image or PDF, up to 1.5 MB. Stored locally on this device.
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="expiry">
          <Card>
            <CardHeader><CardTitle className="text-base">Compliance & Expiry Dates</CardTitle></CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <ExpiryRow label="RC Book" date={bus.rcExpiry} />
                <ExpiryRow label="Insurance" date={bus.insuranceExpiry} />
                <ExpiryRow label="Fitness Certificate" date={bus.fitnessExpiry} />
                <ExpiryRow label="National/State Permit" date={bus.permitExpiry} />
                <ExpiryRow label="Pollution Certificate" date={bus.pollutionExpiry} />
                <ExpiryRow label="Next Service Due" date={bus.nextServiceDate} />
                {docs
                  .filter((d) => d.expiryDate)
                  .map((d) => <ExpiryRow key={d.id} label={d.label || d.category} date={d.expiryDate} />)}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="images">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-base">Vehicle Image Gallery</CardTitle>
              <ImageUploader busId={bus.id} existing={images} />
            </CardHeader>
            <CardContent>
              {images.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No images yet.</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {images.map((img) => (
                    <div key={img.id} className="relative group">
                      <button onClick={() => setViewing(img)} className="block w-full aspect-square rounded-md overflow-hidden border">
                        <img src={img.dataUrl} alt={img.name} className="h-full w-full object-cover" />
                      </button>
                      <Button
                        size="icon" variant="destructive"
                        className="h-6 w-6 absolute top-1 right-1 opacity-0 group-hover:opacity-100"
                        onClick={() => removeImage(img.id)}
                      ><Trash2 className="h-3 w-3" /></Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="maintenance">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-base">Maintenance History</CardTitle>
              <Button size="sm" asChild><Link to="/maintenance">+ Add Record</Link></Button>
            </CardHeader>
            <CardContent>
              {maintenance.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">No maintenance records yet.</p>
              ) : (
                <ul className="divide-y">
                  {maintenance.map((m) => (
                    <li key={m.id} className="py-3 flex items-start justify-between gap-3 text-sm">
                      <div>
                        <div className="font-medium">{m.serviceType} · {m.date}</div>
                        <div className="text-xs text-muted-foreground">{m.garageName || "—"} · Odo: {m.odometer || "—"}</div>
                      </div>
                      <div className="font-semibold">{formatINR(m.totalAmount)}</div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="fuel">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-base">Fuel Log</CardTitle>
              <Button size="sm" asChild><Link to="/fuel">+ Add Entry</Link></Button>
            </CardHeader>
            <CardContent>
              {fuel.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">No fuel entries yet.</p>
              ) : (
                <ul className="divide-y text-sm">
                  {fuel.map((f) => (
                    <li key={f.id} className="py-3 flex items-start justify-between gap-3">
                      <div>
                        <div className="font-medium">{f.date} · {f.litres}L @ {formatINR(f.pricePerLitre)}/L</div>
                        <div className="text-xs text-muted-foreground">{f.stationName || "—"} · Odo: {f.odometer || "—"} · {f.paymentMode}</div>
                      </div>
                      <div className="font-semibold">{formatINR(f.totalAmount)}</div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="trips">
          <Card>
            <CardHeader><CardTitle className="text-base">Trip History</CardTitle></CardHeader>
            <CardContent>
              {trips.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">No trips assigned.</p>
              ) : (
                <ul className="divide-y text-sm">
                  {trips.map((t) => (
                    <li key={t.id} className="py-3 flex items-start justify-between gap-3">
                      <div>
                        <div className="font-medium">{t.pickup} → {t.drop}</div>
                        <div className="text-xs text-muted-foreground">{t.fromDate} → {t.toDate} · {t.customerName}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold">{formatINR(t.amount)}</div>
                        <div className="text-xs text-muted-foreground">{t.status}</div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <UploadDialog open={uploadOpen} onClose={() => setUploadOpen(false)} busId={bus.id} existing={docs} />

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
              <Button size="sm" variant="outline" onClick={() => openDocInNewTab(viewing)}>Open in new tab</Button>
              <Button size="sm" onClick={() => downloadDoc(viewing)}>Download</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function ExpiryRow({ label, date }: { label: string; date?: string }) {
  const d = daysUntil(date);
  let tone = "bg-muted text-muted-foreground border-border";
  let msg = "Not set";
  if (date && d !== null) {
    if (d < 0) { tone = "bg-destructive/15 text-destructive border-destructive/40"; msg = `Expired ${Math.abs(d)}d ago`; }
    else if (d <= 15) { tone = "bg-destructive/10 text-destructive border-destructive/30"; msg = `In ${d}d (critical)`; }
    else if (d <= 30) { tone = "bg-warning/15 text-warning-foreground border-warning/30"; msg = `In ${d}d`; }
    else { tone = "bg-success/10 text-success border-success/30"; msg = `In ${d}d`; }
  }
  return (
    <div className={`rounded-md border p-3 ${tone}`}>
      <div className="text-[11px] uppercase tracking-wide opacity-80">{label}</div>
      <div className="text-sm font-semibold mt-1">{date || "—"}</div>
      <div className="text-xs">{msg}</div>
    </div>
  );
}

function DocTile({ doc, onView, onDelete }: { doc: VehicleDocument; onView: () => void; onDelete: () => void }) {
  const d = daysUntil(doc.expiryDate);
  return (
    <div className="rounded-md border p-3 flex flex-col gap-2">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs uppercase tracking-wide text-muted-foreground">{doc.category}</div>
          <div className="text-sm font-medium truncate">{doc.label || doc.name}</div>
        </div>
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onDelete}>
          <Trash2 className="h-3.5 w-3.5 text-destructive" />
        </Button>
      </div>
      <button onClick={onView} className="h-24 rounded border bg-muted/30 overflow-hidden flex items-center justify-center hover:bg-muted/50">
        {doc.type.startsWith("image/")
          ? <img src={doc.dataUrl} alt={doc.name} className="h-full w-full object-cover" />
          : <FileText className="h-8 w-8 text-muted-foreground" />}
      </button>
      <div className="text-[11px] text-muted-foreground">
        Uploaded {new Date(doc.uploadedAt).toLocaleDateString()}
      </div>
      {doc.expiryDate && (
        <div className={`text-[11px] font-medium ${
          d !== null && d < 0 ? "text-destructive"
          : d !== null && d <= 30 ? "text-warning-foreground"
          : "text-success"
        }`}>
          Expires {doc.expiryDate}{d !== null ? ` (${d < 0 ? `${Math.abs(d)}d ago` : `${d}d`})` : ""}
        </div>
      )}
      <div className="flex gap-1 flex-wrap mt-auto">
        <Button variant="ghost" size="sm" className="h-7 px-2" onClick={onView}>View</Button>
        <Button variant="ghost" size="sm" className="h-7 px-2" onClick={() => downloadDoc(doc)}>
          <Download className="h-3.5 w-3.5 mr-1" />Download
        </Button>
      </div>
    </div>
  );
}

function UploadDialog({ open, onClose, busId, existing }: {
  open: boolean; onClose: () => void; busId: string; existing: VehicleDocument[];
}) {
  const [category, setCategory] = useState<string>(VEHICLE_DOC_CATEGORIES[0]);
  const [label, setLabel] = useState("");
  const [expiry, setExpiry] = useState("");
  const [reminder, setReminder] = useState(30);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file?: File) => {
    if (!file) return;
    const doc = await readAsVehicleDocument(file, category, {
      expiryDate: expiry || undefined,
      reminderDays: reminder,
      label: label || undefined,
    });
    if (!doc) return;
    store.updateBus(busId, { documents: [...existing, doc] });
    toast.success("Document uploaded");
    setLabel(""); setExpiry("");
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Upload Vehicle Document</DialogTitle></DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label className="text-xs">Category *</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {VEHICLE_DOC_CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label className="text-xs">Custom Label (optional)</Label>
            <Input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={60} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label className="text-xs">Expiry Date</Label>
              <Input type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label className="text-xs">Remind Before (days)</Label>
              <Input type="number" min={1} max={365} value={reminder} onChange={(e) => setReminder(Number(e.target.value))} />
            </div>
          </div>
          <input ref={inputRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => { handleFile(e.target.files?.[0]); e.target.value = ""; }} />
          <p className="text-[11px] text-muted-foreground">Image or PDF, up to 1.5 MB.</p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => inputRef.current?.click()}><Upload className="h-4 w-4 mr-1" />Choose File & Upload</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ImageUploader({ busId, existing }: { busId: string; existing: VehicleDocument[] }) {
  const ref = useRef<HTMLInputElement>(null);
  const handle = async (file?: File) => {
    if (!file) return;
    const doc = await readAsVehicleDocument(file, "Vehicle Image");
    if (!doc) return;
    store.updateBus(busId, { images: [...existing, doc] });
    toast.success("Image added");
  };
  return (
    <>
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={(e) => { handle(e.target.files?.[0]); e.target.value = ""; }} />
      <Button size="sm" variant="outline" onClick={() => ref.current?.click()}><Upload className="h-4 w-4 mr-1" />Add Image</Button>
    </>
  );
}
