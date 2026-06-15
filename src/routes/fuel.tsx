import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Plus, Trash2, Pencil } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useDB, store, type FuelEntry, type FuelPaymentMode } from "@/lib/store";
import { formatINR, exportCSV } from "@/lib/format";

export const Route = createFileRoute("/fuel")({
  head: () => ({ meta: [{ title: "Fuel Management — TripDesk" }] }),
  component: FuelPage,
});

const empty: Omit<FuelEntry, "id" | "createdAt"> = {
  busId: "",
  driverId: undefined,
  date: new Date().toISOString().slice(0, 10),
  time: "",
  odometer: 0,
  litres: 0,
  pricePerLitre: 0,
  totalAmount: 0,
  stationName: "",
  stationAddress: "",
  paymentMode: "Cash",
  notes: "",
};

function FuelPage() {
  const db = useDB();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<FuelEntry | null>(null);
  const [form, setForm] = useState(empty);
  const [busFilter, setBusFilter] = useState<string>("all");

  const filtered = useMemo(() =>
    db.fuel.filter((f) => busFilter === "all" || f.busId === busFilter)
      .sort((a, b) => (a.date < b.date ? 1 : -1)),
    [db.fuel, busFilter],
  );

  // Mileage per vehicle (between consecutive entries)
  const mileageByBus = useMemo(() => {
    const map = new Map<string, { km: number; litres: number; cost: number }>();
    for (const b of db.buses) {
      const entries = db.fuel
        .filter((f) => f.busId === b.id && f.odometer)
        .sort((a, b) => (a.date < b.date ? -1 : 1));
      let km = 0, litres = 0, cost = 0;
      for (let i = 1; i < entries.length; i++) {
        const dist = (entries[i].odometer || 0) - (entries[i - 1].odometer || 0);
        if (dist > 0) { km += dist; litres += entries[i].litres; }
      }
      cost = db.fuel.filter((f) => f.busId === b.id).reduce((s, f) => s + f.totalAmount, 0);
      map.set(b.id, { km, litres, cost });
    }
    return map;
  }, [db.buses, db.fuel]);

  const monthCost = useMemo(() => {
    const start = new Date(); start.setDate(1);
    const s = start.toISOString().slice(0, 10);
    return db.fuel.filter((f) => f.date >= s).reduce((sum, f) => sum + f.totalAmount, 0);
  }, [db.fuel]);

  const submit = () => {
    if (!form.busId) return toast.error("Select vehicle");
    if (!form.litres || !form.pricePerLitre) return toast.error("Litres and price required");
    const data = { ...form, totalAmount: form.totalAmount || +(form.litres * form.pricePerLitre).toFixed(2) };
    if (editing) { store.updateFuel(editing.id, data); toast.success("Entry updated"); }
    else { store.addFuel(data); toast.success("Entry added"); }
    setOpen(false);
  };

  const exportData = () => exportCSV("fuel.csv", filtered.map((f) => ({
    date: f.date, vehicle: db.buses.find((b) => b.id === f.busId)?.busNumber || "",
    driver: db.drivers.find((d) => d.id === f.driverId)?.name || "",
    odometer: f.odometer || 0, litres: f.litres, price_per_litre: f.pricePerLitre,
    total: f.totalAmount, station: f.stationName || "", mode: f.paymentMode,
  })));

  return (
    <>
      <PageHeader
        title="Fuel Management"
        description="Diesel entries, mileage and per-vehicle fuel analysis"
        actions={
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={exportData}>Export CSV</Button>
            <Button size="sm" onClick={() => { setEditing(null); setForm(empty); setOpen(true); }}>
              <Plus className="h-4 w-4 mr-1" /> Add Entry
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Stat label="Entries" value={String(filtered.length)} />
        <Stat label="Total Fuel Cost" value={formatINR(filtered.reduce((s, f) => s + f.totalAmount, 0))} />
        <Stat label="This Month" value={formatINR(monthCost)} />
        <Stat label="Litres" value={`${filtered.reduce((s, f) => s + f.litres, 0).toFixed(1)} L`} />
      </div>

      <Card>
        <CardContent className="p-4 flex flex-wrap gap-3 items-end">
          <div className="grid gap-1.5">
            <Label className="text-xs">Vehicle</Label>
            <Select value={busFilter} onValueChange={setBusFilter}>
              <SelectTrigger className="w-[200px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All vehicles</SelectItem>
                {db.buses.map((b) => <SelectItem key={b.id} value={b.id}>{b.busNumber}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <div className="grid lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="text-base">Fuel Entries</CardTitle></CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader><TableRow>
                  <TableHead>Date</TableHead><TableHead>Vehicle</TableHead><TableHead>Odo</TableHead>
                  <TableHead>L</TableHead><TableHead>₹/L</TableHead>
                  <TableHead className="text-right">Total</TableHead><TableHead>Mode</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {filtered.length === 0 ? (
                    <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-8">No entries.</TableCell></TableRow>
                  ) : filtered.map((f) => {
                    const bus = db.buses.find((b) => b.id === f.busId);
                    return (
                      <TableRow key={f.id}>
                        <TableCell>{f.date}</TableCell>
                        <TableCell className="font-medium">{bus?.busNumber || "—"}</TableCell>
                        <TableCell className="text-xs tabular-nums">{f.odometer || "—"}</TableCell>
                        <TableCell className="tabular-nums">{f.litres}</TableCell>
                        <TableCell className="tabular-nums">{f.pricePerLitre}</TableCell>
                        <TableCell className="text-right font-medium">{formatINR(f.totalAmount)}</TableCell>
                        <TableCell className="text-xs">{f.paymentMode}</TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="icon" onClick={() => { setEditing(f); setForm(f); setOpen(true); }}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => {
                            if (confirm("Delete entry?")) { store.deleteFuel(f.id); toast.success("Deleted"); }
                          }}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Mileage by Vehicle</CardTitle></CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm">
              {db.buses.map((b) => {
                const m = mileageByBus.get(b.id);
                const kmpl = m && m.litres > 0 ? (m.km / m.litres) : 0;
                const cpk = m && m.km > 0 ? (m.cost / m.km) : 0;
                return (
                  <li key={b.id} className="flex flex-col rounded-md border p-2">
                    <div className="flex justify-between font-medium">
                      <span>{b.busNumber}</span>
                      <span>{kmpl > 0 ? `${kmpl.toFixed(1)} km/L` : "—"}</span>
                    </div>
                    <div className="text-xs text-muted-foreground flex justify-between">
                      <span>{m?.km || 0} km · {m?.litres.toFixed(1) || 0} L</span>
                      <span>{cpk > 0 ? `₹${cpk.toFixed(1)}/km` : ""}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing ? "Edit Fuel Entry" : "Add Fuel Entry"}</DialogTitle></DialogHeader>
          <div className="grid gap-3">
            <div className="grid grid-cols-2 gap-3">
              <F label="Vehicle *">
                <Select value={form.busId} onValueChange={(v) => setForm({ ...form, busId: v })}>
                  <SelectTrigger><SelectValue placeholder="Select vehicle" /></SelectTrigger>
                  <SelectContent>
                    {db.buses.map((b) => <SelectItem key={b.id} value={b.id}>{b.busNumber}</SelectItem>)}
                  </SelectContent>
                </Select>
              </F>
              <F label="Driver">
                <Select value={form.driverId ?? "none"} onValueChange={(v) => setForm({ ...form, driverId: v === "none" ? undefined : v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">—</SelectItem>
                    {db.drivers.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </F>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <F label="Date *"><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></F>
              <F label="Time"><Input type="time" value={form.time || ""} onChange={(e) => setForm({ ...form, time: e.target.value })} /></F>
              <F label="Odometer"><Input type="number" value={form.odometer || 0} onChange={(e) => setForm({ ...form, odometer: Number(e.target.value) })} /></F>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <F label="Litres *"><Input type="number" step="0.01" value={form.litres} onChange={(e) => {
                const litres = Number(e.target.value);
                setForm({ ...form, litres, totalAmount: +(litres * form.pricePerLitre).toFixed(2) });
              }} /></F>
              <F label="₹/Litre *"><Input type="number" step="0.01" value={form.pricePerLitre} onChange={(e) => {
                const p = Number(e.target.value);
                setForm({ ...form, pricePerLitre: p, totalAmount: +(form.litres * p).toFixed(2) });
              }} /></F>
              <F label="Total ₹"><Input type="number" value={form.totalAmount} onChange={(e) => setForm({ ...form, totalAmount: Number(e.target.value) })} /></F>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <F label="Station"><Input value={form.stationName || ""} onChange={(e) => setForm({ ...form, stationName: e.target.value })} /></F>
              <F label="Payment Mode">
                <Select value={form.paymentMode} onValueChange={(v) => setForm({ ...form, paymentMode: v as FuelPaymentMode })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(["Cash","UPI","Credit","Company Account"] as FuelPaymentMode[]).map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                  </SelectContent>
                </Select>
              </F>
            </div>
            <F label="Station Address"><Input value={form.stationAddress || ""} onChange={(e) => setForm({ ...form, stationAddress: e.target.value })} /></F>
            <F label="Notes"><Textarea rows={2} value={form.notes || ""} onChange={(e) => setForm({ ...form, notes: e.target.value })} maxLength={500} /></F>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={submit}>{editing ? "Save changes" : "Add Entry"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card><CardContent className="p-4">
      <p className="text-xs text-muted-foreground uppercase">{label}</p>
      <p className="text-xl font-bold mt-1 tabular-nums">{value}</p>
    </CardContent></Card>
  );
}

function F({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="grid gap-1.5"><Label className="text-xs">{label}</Label>{children}</div>;
}
