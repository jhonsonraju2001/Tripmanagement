import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Plus, Pencil, Trash2, Search, Bus as BusIcon, User, AlertTriangle, FolderOpen } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useDB, store, daysUntil, type Bus, type BusType, type BusAvailability } from "@/lib/store";

export const Route = createFileRoute("/buses")({
  head: () => ({ meta: [{ title: "Fleet — TripDesk" }] }),
  component: BusesPage,
});

const empty: Omit<Bus, "id"> = {
  busNumber: "",
  type: "AC Seater",
  capacity: 40,
  vendorId: "",
  driverId: undefined,
  availability: "Available",
  maintenance: "",
  rcExpiry: "",
  insuranceExpiry: "",
  fitnessExpiry: "",
  permitExpiry: "",
  pollutionExpiry: "",
  nextServiceDate: "",
  documents: [],
  images: [],
};

function BusesPage() {
  const db = useDB();
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Bus | null>(null);
  const [form, setForm] = useState<Omit<Bus, "id">>(empty);

  const filtered = useMemo(() => db.buses.filter((b) => {
    const text = (b.busNumber + b.type + (b.tags || []).join(" ")).toLowerCase();
    return (
      (q === "" || text.includes(q.toLowerCase())) &&
      (statusFilter === "all" || b.availability === statusFilter)
    );
  }), [db.buses, q, statusFilter]);

  const openNew = () => { setEditing(null); setForm(empty); setOpen(true); };
  const openEdit = (b: Bus) => { setEditing(b); setForm(b); setOpen(true); };

  const submit = () => {
    if (!form.busNumber.trim()) return toast.error("Bus number required");
    if (!form.vendorId) return toast.error("Select vendor");
    if (editing) { store.updateBus(editing.id, form); toast.success("Vehicle updated"); }
    else { store.addBus(form); toast.success("Vehicle added"); }
    setOpen(false);
  };

  return (
    <>
      <PageHeader
        title="Fleet"
        description="Vehicle inventory with documents, expiry and assignments"
        actions={<Button size="sm" onClick={openNew}><Plus className="h-4 w-4 mr-1" /> Add Vehicle</Button>}
      />

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search by number, type, tag…" className="pl-8" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {(["Available","Booked","In Maintenance"] as BusAvailability[]).map(s => (
                  <SelectItem key={s} value={s}>{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">No vehicles match your search.</CardContent></Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((b) => (
            <VehicleCard key={b.id} bus={b} onEdit={() => openEdit(b)} onDelete={() => {
              if (confirm(`Delete ${b.busNumber}?`)) { store.deleteBus(b.id); toast.success("Vehicle deleted"); }
            }} />
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing ? "Edit Vehicle" : "Add Vehicle"}</DialogTitle></DialogHeader>
          <div className="grid gap-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Vehicle Number *"><Input value={form.busNumber} onChange={(e) => setForm({ ...form, busNumber: e.target.value })} maxLength={20} /></Field>
              <Field label="Capacity"><Input type="number" min={1} value={form.capacity} onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })} /></Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Type">
                <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v as BusType })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(["AC Seater","Sleeper","Mini","Tempo Traveller"] as BusType[]).map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Availability">
                <Select value={form.availability} onValueChange={(v) => setForm({ ...form, availability: v as BusAvailability })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(["Available","Booked","In Maintenance"] as BusAvailability[]).map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Vendor *">
                <Select value={form.vendorId} onValueChange={(v) => setForm({ ...form, vendorId: v })}>
                  <SelectTrigger><SelectValue placeholder="Select vendor" /></SelectTrigger>
                  <SelectContent>
                    {db.vendors.map(v => <SelectItem key={v.id} value={v.id}>{v.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Driver Assigned">
                <Select value={form.driverId ?? "none"} onValueChange={(v) => setForm({ ...form, driverId: v === "none" ? undefined : v })}>
                  <SelectTrigger><SelectValue placeholder="Unassigned" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Unassigned</SelectItem>
                    {db.drivers.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
            </div>

            <div className="border-t pt-3 text-sm font-semibold">Expiry Dates</div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="RC Expiry"><Input type="date" value={form.rcExpiry ?? ""} onChange={(e) => setForm({ ...form, rcExpiry: e.target.value })} /></Field>
              <Field label="Insurance Expiry"><Input type="date" value={form.insuranceExpiry ?? ""} onChange={(e) => setForm({ ...form, insuranceExpiry: e.target.value })} /></Field>
              <Field label="Fitness Expiry"><Input type="date" value={form.fitnessExpiry ?? ""} onChange={(e) => setForm({ ...form, fitnessExpiry: e.target.value })} /></Field>
              <Field label="Permit Expiry"><Input type="date" value={form.permitExpiry ?? ""} onChange={(e) => setForm({ ...form, permitExpiry: e.target.value })} /></Field>
              <Field label="Pollution Expiry"><Input type="date" value={form.pollutionExpiry ?? ""} onChange={(e) => setForm({ ...form, pollutionExpiry: e.target.value })} /></Field>
              <Field label="Next Service Date"><Input type="date" value={form.nextServiceDate ?? ""} onChange={(e) => setForm({ ...form, nextServiceDate: e.target.value })} /></Field>
            </div>

            <Field label="Maintenance Notes">
              <Textarea rows={2} value={form.maintenance} onChange={(e) => setForm({ ...form, maintenance: e.target.value })} maxLength={300} />
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={submit}>{editing ? "Save changes" : "Add Vehicle"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="grid gap-1.5"><Label className="text-xs">{label}</Label>{children}</div>;
}

function VehicleCard({ bus, onEdit, onDelete }: { bus: Bus; onEdit: () => void; onDelete: () => void }) {
  const db = useDB();
  const vendor = db.vendors.find((v) => v.id === bus.vendorId);
  const driver = bus.driverId ? db.drivers.find((d) => d.id === bus.driverId) : undefined;

  const expiries: { label: string; date?: string }[] = [
    { label: "RC", date: bus.rcExpiry },
    { label: "Insurance", date: bus.insuranceExpiry },
    { label: "Fitness", date: bus.fitnessExpiry },
    { label: "Permit", date: bus.permitExpiry },
    { label: "Pollution", date: bus.pollutionExpiry },
    { label: "Service", date: bus.nextServiceDate },
  ];
  const alertCount = expiries.filter((e) => {
    const d = daysUntil(e.date);
    return d !== null && d <= 30;
  }).length;

  const statusTone =
    bus.availability === "Available"
      ? "bg-success/15 text-success border-success/30"
      : bus.availability === "Booked"
      ? "bg-warning/15 text-warning-foreground border-warning/30"
      : "bg-destructive/15 text-destructive border-destructive/30";

  return (
    <Card className="group hover:shadow-lg hover:-translate-y-0.5 transition-all flex flex-col overflow-hidden border-border/70">
      <div className="relative bg-gradient-to-br from-primary via-primary to-primary/85 text-primary-foreground px-4 py-3.5">
        <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ backgroundImage: "radial-gradient(circle at 90% 20%, white 0, transparent 50%)" }} />
        <div className="relative flex items-start justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-11 w-11 shrink-0 rounded-lg bg-white/15 backdrop-blur grid place-items-center ring-1 ring-white/20">
              <BusIcon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <Link to="/buses/$id" params={{ id: bus.id }} className="block font-bold text-base leading-tight truncate hover:underline">
                {bus.busNumber}
              </Link>
              <div className="text-[11px] uppercase tracking-wide opacity-80 mt-0.5">
                {bus.type} · {bus.capacity} seats
              </div>
            </div>
          </div>
          <span className={`shrink-0 inline-flex items-center text-[10px] font-semibold px-2 py-0.5 rounded-full border bg-background ${statusTone}`}>
            {bus.availability}
          </span>
        </div>
      </div>

      <CardContent className="p-4 flex-1 flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-md bg-muted/40 border px-2.5 py-1.5 min-w-0">
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Vendor</div>
            <div className="font-medium truncate">{vendor?.name || "—"}</div>
          </div>
          <div className="rounded-md bg-muted/40 border px-2.5 py-1.5 min-w-0">
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground flex items-center gap-1">
              <User className="h-3 w-3" /> Driver
            </div>
            <div className="font-medium truncate">{driver?.name || "Unassigned"}</div>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Compliance</span>
            {alertCount > 0 && (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-destructive">
                <AlertTriangle className="h-3 w-3" /> {alertCount} expiring
              </span>
            )}
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {expiries.map((e) => <ExpiryPill key={e.label} {...e} />)}
          </div>
        </div>

        <div className="mt-auto flex items-center justify-between pt-3 border-t gap-2">
          <Button asChild variant="default" size="sm" className="h-8 px-3 text-xs flex-1">
            <Link to="/buses/$id" params={{ id: bus.id }}>
              <FolderOpen className="h-3.5 w-3.5 mr-1" />
              View Details {bus.documents && bus.documents.length > 0 ? `· ${bus.documents.length}` : ""}
            </Link>
          </Button>
          <Button variant="outline" size="icon" className="h-8 w-8 shrink-0" onClick={onEdit} title="Edit">
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button variant="outline" size="icon" className="h-8 w-8 shrink-0" onClick={onDelete} title="Delete">
            <Trash2 className="h-3.5 w-3.5 text-destructive" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function ExpiryPill({ label, date }: { label: string; date?: string }) {
  const d = daysUntil(date);
  let tone = "bg-muted/60 text-muted-foreground border-border";
  let dot = "bg-muted-foreground/40";
  if (d !== null) {
    if (d < 0 || d <= 15) { tone = "bg-destructive/10 text-destructive border-destructive/30"; dot = "bg-destructive"; }
    else if (d <= 30) { tone = "bg-warning/15 text-warning-foreground border-warning/30"; dot = "bg-warning"; }
    else { tone = "bg-success/10 text-success border-success/30"; dot = "bg-success"; }
  }
  return (
    <div className={`rounded border px-1.5 py-1 text-[10px] flex items-center gap-1 ${tone}`}>
      <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${dot}`} />
      <span className="truncate">{label}</span>
      <span className="ml-auto font-semibold tabular-nums">
        {date ? (d! < 0 ? `${Math.abs(d!)}d↓` : `${d}d`) : "—"}
      </span>
    </div>
  );
}
