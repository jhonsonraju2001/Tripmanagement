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
import { useDB, store, type MaintenanceRecord, type RepairEntry, type PaymentMode, uid } from "@/lib/store";
import { formatINR, exportCSV } from "@/lib/format";

export const Route = createFileRoute("/maintenance")({
  head: () => ({ meta: [{ title: "Maintenance — TripDesk" }] }),
  component: MaintenancePage,
});

const empty: Omit<MaintenanceRecord, "id" | "createdAt"> = {
  busId: "",
  date: new Date().toISOString().slice(0, 10),
  odometer: 0,
  serviceType: "Routine",
  garageName: "",
  garageAddress: "",
  mechanic: "",
  contact: "",
  oilChanged: false, oilBrand: "", oilCost: 0, nextOilChangeDate: "",
  tyreChanged: false, tyreBrand: "", tyreQty: 0, tyreCost: 0, nextTyreDate: "",
  batteryChanged: false, batteryBrand: "", batteryWarranty: "", batteryCost: 0,
  repairs: [],
  totalAmount: 0,
  paidBy: "Company",
  paymentMode: "Cash",
  notes: "",
};

type Range = "today" | "week" | "month" | "quarter" | "year" | "all";

function MaintenancePage() {
  const db = useDB();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<MaintenanceRecord | null>(null);
  const [form, setForm] = useState(empty);
  const [busFilter, setBusFilter] = useState<string>("all");
  const [range, setRange] = useState<Range>("month");

  const cutoff = useMemo(() => rangeStart(range), [range]);
  const filtered = useMemo(() => db.maintenance.filter((m) => {
    if (busFilter !== "all" && m.busId !== busFilter) return false;
    if (cutoff && m.date < cutoff) return false;
    return true;
  }), [db.maintenance, busFilter, cutoff]);

  const totals = filtered.reduce((acc, m) => {
    acc.total += m.totalAmount;
    acc.oil += m.oilCost || 0;
    acc.tyre += m.tyreCost || 0;
    acc.battery += m.batteryCost || 0;
    acc.repairs += m.repairs.reduce((s, r) => s + r.cost * r.quantity, 0);
    return acc;
  }, { total: 0, oil: 0, tyre: 0, battery: 0, repairs: 0 });

  const byBus = db.buses.map((b) => ({
    bus: b.busNumber,
    cost: filtered.filter((m) => m.busId === b.id).reduce((s, m) => s + m.totalAmount, 0),
    count: filtered.filter((m) => m.busId === b.id).length,
  })).sort((a, b) => b.cost - a.cost);

  const submit = () => {
    if (!form.busId) return toast.error("Select vehicle");
    if (!form.date) return toast.error("Date required");
    if (editing) { store.updateMaintenance(editing.id, form); toast.success("Record updated"); }
    else { store.addMaintenance(form); toast.success("Record added"); }
    setOpen(false);
  };

  const exportData = () => exportCSV("maintenance.csv", filtered.map((m) => ({
    date: m.date,
    vehicle: db.buses.find((b) => b.id === m.busId)?.busNumber || "",
    type: m.serviceType,
    garage: m.garageName || "",
    odometer: m.odometer || 0,
    oil_cost: m.oilCost || 0,
    tyre_cost: m.tyreCost || 0,
    battery_cost: m.batteryCost || 0,
    repair_cost: m.repairs.reduce((s, r) => s + r.cost * r.quantity, 0),
    total: m.totalAmount,
    paid_by: m.paidBy || "",
    payment_mode: m.paymentMode || "",
  })));

  return (
    <>
      <PageHeader
        title="Maintenance"
        description="Service, oil, tyres, battery, and repairs across the fleet"
        actions={
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={exportData}>Export CSV</Button>
            <Button size="sm" onClick={() => { setEditing(null); setForm(empty); setOpen(true); }}>
              <Plus className="h-4 w-4 mr-1" /> Add Record
            </Button>
          </div>
        }
      />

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
          <div className="grid gap-1.5">
            <Label className="text-xs">Range</Label>
            <Select value={range} onValueChange={(v) => setRange(v as Range)}>
              <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="today">Today</SelectItem>
                <SelectItem value="week">Weekly</SelectItem>
                <SelectItem value="month">Monthly</SelectItem>
                <SelectItem value="quarter">Quarterly</SelectItem>
                <SelectItem value="year">Yearly</SelectItem>
                <SelectItem value="all">All time</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <Stat label="Total" value={formatINR(totals.total)} />
        <Stat label="Oil" value={formatINR(totals.oil)} />
        <Stat label="Tyres" value={formatINR(totals.tyre)} />
        <Stat label="Battery" value={formatINR(totals.battery)} />
        <Stat label="Repairs" value={formatINR(totals.repairs)} />
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="text-base">Records</CardTitle></CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader><TableRow>
                  <TableHead>Date</TableHead><TableHead>Vehicle</TableHead><TableHead>Type</TableHead>
                  <TableHead>Garage</TableHead><TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {filtered.length === 0 ? (
                    <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">No records.</TableCell></TableRow>
                  ) : filtered.map((m) => {
                    const bus = db.buses.find((b) => b.id === m.busId);
                    return (
                      <TableRow key={m.id}>
                        <TableCell>{m.date}</TableCell>
                        <TableCell className="font-medium">{bus?.busNumber || "—"}</TableCell>
                        <TableCell>{m.serviceType}</TableCell>
                        <TableCell className="text-xs">{m.garageName || "—"}</TableCell>
                        <TableCell className="text-right font-medium">{formatINR(m.totalAmount)}</TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="icon" onClick={() => { setEditing(m); setForm(m); setOpen(true); }}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => {
                            if (confirm("Delete this record?")) { store.deleteMaintenance(m.id); toast.success("Deleted"); }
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
          <CardHeader><CardTitle className="text-base">Cost by Vehicle</CardTitle></CardHeader>
          <CardContent>
            {byBus.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">No data.</p>
            ) : (
              <ul className="space-y-2">
                {byBus.map((r) => (
                  <li key={r.bus} className="flex items-center justify-between text-sm">
                    <span>{r.bus} <span className="text-xs text-muted-foreground">({r.count})</span></span>
                    <span className="font-semibold">{formatINR(r.cost)}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <MaintenanceDialog
        open={open} onOpenChange={setOpen} form={form} setForm={setForm}
        submit={submit} editing={editing}
      />
    </>
  );
}

function rangeStart(r: Range): string | null {
  if (r === "all") return null;
  const d = new Date();
  if (r === "today") return d.toISOString().slice(0, 10);
  if (r === "week") d.setDate(d.getDate() - 7);
  else if (r === "month") d.setMonth(d.getMonth() - 1);
  else if (r === "quarter") d.setMonth(d.getMonth() - 3);
  else if (r === "year") d.setFullYear(d.getFullYear() - 1);
  return d.toISOString().slice(0, 10);
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card><CardContent className="p-4">
      <p className="text-xs text-muted-foreground uppercase">{label}</p>
      <p className="text-xl font-bold mt-1 tabular-nums">{value}</p>
    </CardContent></Card>
  );
}

function MaintenanceDialog({ open, onOpenChange, form, setForm, submit, editing }: {
  open: boolean; onOpenChange: (b: boolean) => void;
  form: Omit<MaintenanceRecord, "id" | "createdAt">;
  setForm: (f: Omit<MaintenanceRecord, "id" | "createdAt">) => void;
  submit: () => void; editing: MaintenanceRecord | null;
}) {
  const db = useDB();

  const addRepair = () => setForm({ ...form, repairs: [...form.repairs, {
    id: uid(), date: form.date, productName: "", quantity: 1, cost: 0,
  }]});
  const updateRepair = (i: number, patch: Partial<RepairEntry>) =>
    setForm({ ...form, repairs: form.repairs.map((r, idx) => idx === i ? { ...r, ...patch } : r) });
  const removeRepair = (i: number) =>
    setForm({ ...form, repairs: form.repairs.filter((_, idx) => idx !== i) });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{editing ? "Edit Record" : "Add Maintenance Record"}</DialogTitle></DialogHeader>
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
            <F label="Date *"><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></F>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <F label="Service Type">
              <Select value={form.serviceType} onValueChange={(v) => setForm({ ...form, serviceType: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["Routine","Engine","Tyre","Battery","Repair","Bodywork","Other"].map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </F>
            <F label="Odometer"><Input type="number" value={form.odometer || 0} onChange={(e) => setForm({ ...form, odometer: Number(e.target.value) })} /></F>
            <F label="Mechanic"><Input value={form.mechanic || ""} onChange={(e) => setForm({ ...form, mechanic: e.target.value })} /></F>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <F label="Garage Name"><Input value={form.garageName || ""} onChange={(e) => setForm({ ...form, garageName: e.target.value })} /></F>
            <F label="Garage Address"><Input value={form.garageAddress || ""} onChange={(e) => setForm({ ...form, garageAddress: e.target.value })} /></F>
            <F label="Contact"><Input value={form.contact || ""} onChange={(e) => setForm({ ...form, contact: e.target.value })} /></F>
          </div>

          <div className="border-t pt-3 text-sm font-semibold">Engine Oil</div>
          <div className="grid grid-cols-4 gap-3">
            <F label="Brand"><Input value={form.oilBrand || ""} onChange={(e) => setForm({ ...form, oilBrand: e.target.value })} /></F>
            <F label="Cost"><Input type="number" value={form.oilCost || 0} onChange={(e) => setForm({ ...form, oilCost: Number(e.target.value) })} /></F>
            <F label="Next Change"><Input type="date" value={form.nextOilChangeDate || ""} onChange={(e) => setForm({ ...form, nextOilChangeDate: e.target.value })} /></F>
            <F label="Changed?">
              <Select value={form.oilChanged ? "yes" : "no"} onValueChange={(v) => setForm({ ...form, oilChanged: v === "yes" })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="no">No</SelectItem><SelectItem value="yes">Yes</SelectItem></SelectContent>
              </Select>
            </F>
          </div>

          <div className="border-t pt-3 text-sm font-semibold">Tyres</div>
          <div className="grid grid-cols-4 gap-3">
            <F label="Brand"><Input value={form.tyreBrand || ""} onChange={(e) => setForm({ ...form, tyreBrand: e.target.value })} /></F>
            <F label="Qty"><Input type="number" value={form.tyreQty || 0} onChange={(e) => setForm({ ...form, tyreQty: Number(e.target.value) })} /></F>
            <F label="Cost"><Input type="number" value={form.tyreCost || 0} onChange={(e) => setForm({ ...form, tyreCost: Number(e.target.value) })} /></F>
            <F label="Next Replacement"><Input type="date" value={form.nextTyreDate || ""} onChange={(e) => setForm({ ...form, nextTyreDate: e.target.value })} /></F>
          </div>

          <div className="border-t pt-3 text-sm font-semibold">Battery</div>
          <div className="grid grid-cols-3 gap-3">
            <F label="Brand"><Input value={form.batteryBrand || ""} onChange={(e) => setForm({ ...form, batteryBrand: e.target.value })} /></F>
            <F label="Warranty"><Input value={form.batteryWarranty || ""} onChange={(e) => setForm({ ...form, batteryWarranty: e.target.value })} /></F>
            <F label="Cost"><Input type="number" value={form.batteryCost || 0} onChange={(e) => setForm({ ...form, batteryCost: Number(e.target.value) })} /></F>
          </div>

          <div className="border-t pt-3 flex items-center justify-between">
            <div className="text-sm font-semibold">Repairs</div>
            <Button size="sm" variant="outline" onClick={addRepair}><Plus className="h-3 w-3 mr-1" />Add Repair</Button>
          </div>
          {form.repairs.length === 0 ? (
            <p className="text-xs text-muted-foreground">No repair entries.</p>
          ) : (
            <div className="space-y-2">
              {form.repairs.map((r, i) => (
                <div key={r.id} className="grid grid-cols-12 gap-2 items-end border rounded-md p-2">
                  <div className="col-span-3"><F label="Product"><Input value={r.productName} onChange={(e) => updateRepair(i, { productName: e.target.value })} /></F></div>
                  <div className="col-span-2"><F label="Part #"><Input value={r.sparePartNumber || ""} onChange={(e) => updateRepair(i, { sparePartNumber: e.target.value })} /></F></div>
                  <div className="col-span-1"><F label="Qty"><Input type="number" value={r.quantity} onChange={(e) => updateRepair(i, { quantity: Number(e.target.value) })} /></F></div>
                  <div className="col-span-2"><F label="Cost"><Input type="number" value={r.cost} onChange={(e) => updateRepair(i, { cost: Number(e.target.value) })} /></F></div>
                  <div className="col-span-2"><F label="Vendor"><Input value={r.vendor || ""} onChange={(e) => updateRepair(i, { vendor: e.target.value })} /></F></div>
                  <div className="col-span-2 flex justify-end">
                    <Button size="icon" variant="ghost" onClick={() => removeRepair(i)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="border-t pt-3 text-sm font-semibold">Expense</div>
          <div className="grid grid-cols-3 gap-3">
            <F label="Total Amount *"><Input type="number" value={form.totalAmount} onChange={(e) => setForm({ ...form, totalAmount: Number(e.target.value) })} /></F>
            <F label="Paid By">
              <Select value={form.paidBy || "Company"} onValueChange={(v) => setForm({ ...form, paidBy: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["Driver","Vendor","Company","Owner"].map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                </SelectContent>
              </Select>
            </F>
            <F label="Payment Mode">
              <Select value={form.paymentMode || "Cash"} onValueChange={(v) => setForm({ ...form, paymentMode: v as PaymentMode })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(["Cash","UPI","Bank Transfer"] as PaymentMode[]).map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                </SelectContent>
              </Select>
            </F>
          </div>

          <F label="Notes"><Textarea rows={2} value={form.notes || ""} onChange={(e) => setForm({ ...form, notes: e.target.value })} maxLength={500} /></F>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit}>{editing ? "Save changes" : "Add Record"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function F({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="grid gap-1.5"><Label className="text-xs">{label}</Label>{children}</div>;
}
