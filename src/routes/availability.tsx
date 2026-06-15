import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Plus, Search, Trash2, Pencil, Bus as BusIcon, CheckCircle2 } from "lucide-react";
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
import { Badge } from "@/components/ui/badge";
import {
  useDB, store, isBusBookedInRange,
  type AvailabilityBooking, type AvailabilityStatus,
} from "@/lib/store";
import { formatINR } from "@/lib/format";

export const Route = createFileRoute("/availability")({
  head: () => ({ meta: [{ title: "Vehicle Availability — TripDesk" }] }),
  component: AvailabilityPage,
});

const empty: Omit<AvailabilityBooking, "id" | "createdAt"> = {
  busId: "",
  driverId: undefined,
  customerName: "",
  customerMobile: "",
  fromDate: new Date().toISOString().slice(0, 10),
  fromTime: "",
  toDate: new Date().toISOString().slice(0, 10),
  toTime: "",
  pickup: "",
  drop: "",
  destination: "",
  tripType: "One-way",
  days: 1,
  amount: 0,
  advance: 0,
  status: "Reserved",
  notes: "",
};

function AvailabilityPage() {
  const db = useDB();
  const today = new Date().toISOString().slice(0, 10);
  const [searchFrom, setSearchFrom] = useState(today);
  const [searchTo, setSearchTo] = useState(today);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<AvailabilityBooking | null>(null);
  const [form, setForm] = useState(empty);

  const available = useMemo(() =>
    db.buses.filter((b) => b.availability !== "In Maintenance" && !isBusBookedInRange(db, b.id, searchFrom, searchTo)),
    [db, searchFrom, searchTo],
  );

  const submit = () => {
    if (!form.busId) return toast.error("Select vehicle");
    if (!form.customerName.trim()) return toast.error("Customer name required");
    if (form.toDate < form.fromDate) return toast.error("End date before start");
    // collision check
    if (!editing && isBusBookedInRange(db, form.busId, form.fromDate, form.toDate)) {
      if (!confirm("Vehicle already booked in this period. Continue anyway?")) return;
    }
    if (editing) { store.updateAvailability(editing.id, form); toast.success("Booking updated"); }
    else { store.addAvailability(form); toast.success("Booking created"); }
    setOpen(false);
  };

  const bookings = [...db.availability].sort((a, b) => (a.fromDate < b.fromDate ? 1 : -1));

  return (
    <>
      <PageHeader
        title="Vehicle Availability"
        description="Search free vehicles like a hotel/flight booking"
        actions={
          <Button size="sm" onClick={() => { setEditing(null); setForm({ ...empty, fromDate: searchFrom, toDate: searchTo }); setOpen(true); }}>
            <Plus className="h-4 w-4 mr-1" /> New Reservation
          </Button>
        }
      />

      <Card>
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><Search className="h-4 w-4" /> Availability Search</CardTitle></CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3 items-end">
            <div className="grid gap-1.5">
              <Label className="text-xs">From Date</Label>
              <Input type="date" value={searchFrom} onChange={(e) => setSearchFrom(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label className="text-xs">To Date</Label>
              <Input type="date" value={searchTo} onChange={(e) => setSearchTo(e.target.value)} />
            </div>
            <Badge variant="outline" className="ml-auto">
              {available.length} of {db.buses.length} vehicles available
            </Badge>
          </div>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {available.length === 0 ? (
              <p className="text-sm text-muted-foreground col-span-full text-center py-6">No vehicles available in selected period.</p>
            ) : available.map((b) => {
              const driver = b.driverId ? db.drivers.find((d) => d.id === b.driverId) : null;
              return (
                <div key={b.id} className="rounded-md border p-3 flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <div className="h-9 w-9 rounded-md bg-success/15 text-success flex items-center justify-center">
                      <BusIcon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold truncate">{b.busNumber}</div>
                      <div className="text-xs text-muted-foreground">{b.type} · {b.capacity} seats</div>
                    </div>
                    <Badge variant="outline" className="bg-success/15 text-success border-success/30">
                      <CheckCircle2 className="h-3 w-3 mr-1" />Free
                    </Badge>
                  </div>
                  <div className="text-xs text-muted-foreground">Driver: {driver?.name || "Unassigned"}</div>
                  <Button size="sm" className="mt-1" onClick={() => {
                    setEditing(null);
                    setForm({ ...empty, busId: b.id, driverId: b.driverId, fromDate: searchFrom, toDate: searchTo });
                    setOpen(true);
                  }}>Reserve</Button>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">All Reservations</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader><TableRow>
                <TableHead>Vehicle</TableHead><TableHead>Customer</TableHead>
                <TableHead>From</TableHead><TableHead>To</TableHead>
                <TableHead>Route</TableHead><TableHead>Status</TableHead>
                <TableHead className="text-right">Amount</TableHead><TableHead className="text-right">Actions</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {bookings.length === 0 ? (
                  <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-8">No reservations.</TableCell></TableRow>
                ) : bookings.map((r) => {
                  const bus = db.buses.find((b) => b.id === r.busId);
                  return (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium">{bus?.busNumber || "—"}</TableCell>
                      <TableCell>{r.customerName}<div className="text-xs text-muted-foreground">{r.customerMobile}</div></TableCell>
                      <TableCell className="text-xs">{r.fromDate} {r.fromTime || ""}</TableCell>
                      <TableCell className="text-xs">{r.toDate} {r.toTime || ""}</TableCell>
                      <TableCell className="text-xs">{r.pickup} → {r.drop}</TableCell>
                      <TableCell><StatusBadge status={r.status} /></TableCell>
                      <TableCell className="text-right font-medium">{formatINR(r.amount)}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" onClick={() => { setEditing(r); setForm(r); setOpen(true); }}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => {
                          if (confirm("Delete reservation?")) { store.deleteAvailability(r.id); toast.success("Deleted"); }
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

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing ? "Edit Reservation" : "New Reservation"}</DialogTitle></DialogHeader>
          <div className="grid gap-3">
            <div className="grid grid-cols-2 gap-3">
              <F label="Vehicle *">
                <Select value={form.busId} onValueChange={(v) => setForm({ ...form, busId: v })}>
                  <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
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
            <div className="grid grid-cols-2 gap-3">
              <F label="Customer Name *"><Input value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} /></F>
              <F label="Customer Mobile"><Input value={form.customerMobile} onChange={(e) => setForm({ ...form, customerMobile: e.target.value })} /></F>
            </div>
            <div className="grid grid-cols-4 gap-3">
              <F label="From Date *"><Input type="date" value={form.fromDate} onChange={(e) => setForm({ ...form, fromDate: e.target.value })} /></F>
              <F label="From Time"><Input type="time" value={form.fromTime || ""} onChange={(e) => setForm({ ...form, fromTime: e.target.value })} /></F>
              <F label="To Date *"><Input type="date" value={form.toDate} onChange={(e) => setForm({ ...form, toDate: e.target.value })} /></F>
              <F label="To Time"><Input type="time" value={form.toTime || ""} onChange={(e) => setForm({ ...form, toTime: e.target.value })} /></F>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <F label="Pickup"><Input value={form.pickup} onChange={(e) => setForm({ ...form, pickup: e.target.value })} /></F>
              <F label="Drop"><Input value={form.drop} onChange={(e) => setForm({ ...form, drop: e.target.value })} /></F>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <F label="Trip Type">
                <Select value={form.tripType} onValueChange={(v) => setForm({ ...form, tripType: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["One-way","Round-trip","Package","Local"].map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </F>
              <F label="Days"><Input type="number" min={1} value={form.days || 1} onChange={(e) => setForm({ ...form, days: Number(e.target.value) })} /></F>
              <F label="Status">
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as AvailabilityStatus })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(["Reserved","Running","Completed","Cancelled"] as AvailabilityStatus[]).map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </F>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <F label="Booking Amount"><Input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} /></F>
              <F label="Advance"><Input type="number" value={form.advance} onChange={(e) => setForm({ ...form, advance: Number(e.target.value) })} /></F>
            </div>
            <F label="Notes"><Textarea rows={2} value={form.notes || ""} onChange={(e) => setForm({ ...form, notes: e.target.value })} maxLength={500} /></F>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={submit}>{editing ? "Save changes" : "Create Reservation"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function StatusBadge({ status }: { status: AvailabilityStatus }) {
  const tone: Record<AvailabilityStatus, string> = {
    Reserved: "bg-info/15 text-info border-info/30",
    Running: "bg-warning/15 text-warning-foreground border-warning/30",
    Completed: "bg-success/15 text-success border-success/30",
    Cancelled: "bg-muted text-muted-foreground border-border",
  };
  return <Badge variant="outline" className={tone[status]}>{status}</Badge>;
}

function F({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="grid gap-1.5"><Label className="text-xs">{label}</Label>{children}</div>;
}
