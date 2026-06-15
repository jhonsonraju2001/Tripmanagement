import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, Search, Pencil, Trash2, Share2, Copy, MessageCircle } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { BookingStatusBadge } from "@/components/StatusBadge";
import { useDB, store, bookingProfit, type Booking, type BookingStatus, type BookingType, type PaymentMode } from "@/lib/store";
import { formatINR } from "@/lib/format";

export const Route = createFileRoute("/bookings")({
  head: () => ({ meta: [{ title: "Bookings — TripDesk" }] }),
  component: BookingsPage,
});

const empty: Omit<Booking, "id" | "createdAt"> = {
  customerId: "",
  tripDate: new Date().toISOString().slice(0, 10),
  routeFrom: "",
  routeTo: "",
  busId: "",
  vendorId: "",
  type: "One-way",
  status: "Created",
  notes: "",
  customerTotal: 0,
  advance: 0,
  paymentMode: "Cash",
  vendorCost: 0,
  vendorPaid: 0,
  diesel: 0,
  driver: 0,
  toll: 0,
  others: [],
};

function BookingsPage() {
  const db = useDB();
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Booking | null>(null);
  const [form, setForm] = useState(empty);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareText, setShareText] = useState("");
  const [shareMobile, setShareMobile] = useState("");

  const filtered = db.bookings.filter((b) => {
    const cust = db.customers.find((c) => c.id === b.customerId);
    const text = (b.id + (cust?.name || "") + b.routeFrom + b.routeTo).toLowerCase();
    const matchesQ = q === "" || text.includes(q.toLowerCase());
    const matchesS = statusFilter === "all" || b.status === statusFilter;
    return matchesQ && matchesS;
  });

  const openNew = () => {
    if (db.customers.length === 0) { toast.error("Add a customer first"); return; }
    setEditing(null); setForm(empty); setOpen(true);
  };
  const openEdit = (b: Booking) => { setEditing(b); setForm(b); setOpen(true); };

  const validate = () => {
    if (!form.customerId) { toast.error("Select customer"); return false; }
    if (!form.routeFrom || !form.routeTo) { toast.error("Route required"); return false; }
    return true;
  };

  const submit = () => {
    if (!validate()) return;
    if (editing) { store.updateBooking(editing.id, form); toast.success("Booking updated"); }
    else { const b = store.addBooking(form); toast.success(`Booking ${b.id} created`); }
    setOpen(false);
  };

  const buildQuotationText = (bookingId: string) => {
    const cust = db.customers.find((c) => c.id === form.customerId);
    const bus = db.buses.find((x) => x.id === form.busId);
    const lines = [
      `*Vehicle Quotation — ${bookingId}*`,
      ``,
      `Customer: ${cust?.name || "—"}`,
      `Trip: ${form.routeFrom} → ${form.routeTo}`,
      `Date: ${form.tripDate}`,
      `Type: ${form.type}`,
      bus ? `Vehicle: ${bus.busNumber} (${bus.type}, ${bus.capacity} seats)` : `Vehicle: To be assigned`,
      ``,
      `Total Fare: ₹${(Number(form.customerTotal) || 0).toLocaleString("en-IN")}`,
      Number(form.advance) > 0 ? `Advance: ₹${Number(form.advance).toLocaleString("en-IN")}` : "",
      Number(form.advance) > 0
        ? `Balance: ₹${(Number(form.customerTotal) - Number(form.advance)).toLocaleString("en-IN")}`
        : "",
      `Mode: ${form.paymentMode}`,
      form.notes ? `\nNotes: ${form.notes}` : "",
    ].filter(Boolean);
    return lines.join("\n");
  };

  const submitAndShare = () => {
    if (!validate()) return;
    let bookingId = editing?.id || "";
    if (editing) {
      store.updateBooking(editing.id, form);
    } else {
      const b = store.addBooking(form);
      bookingId = b.id;
    }
    const cust = db.customers.find((c) => c.id === form.customerId);
    setShareText(buildQuotationText(bookingId));
    setShareMobile(cust?.mobile || "");
    setOpen(false);
    setShareOpen(true);
  };

  const copyShare = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      toast.success("Quotation copied to clipboard");
    } catch {
      toast.error("Copy failed");
    }
  };

  const whatsappShare = () => {
    const num = shareMobile.replace(/[^\d]/g, "");
    const url = `https://wa.me/${num}?text=${encodeURIComponent(shareText)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const remove = (b: Booking) => {
    if (!confirm(`Delete booking ${b.id}?`)) return;
    store.deleteBooking(b.id); toast.success("Booking deleted");
  };

  return (
    <>
      <PageHeader
        title="Bookings"
        description="All trips across vendors and buses"
        actions={<Button size="sm" onClick={openNew}><Plus className="h-4 w-4 mr-1" /> New Booking</Button>}
      />
      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search by ID, customer, route…" className="pl-8" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {(["Created","Assigned","In Progress","Completed","Closed"] as BookingStatus[]).map(s => (
                  <SelectItem key={s} value={s}>{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Route</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Bus</TableHead>
                  <TableHead>Vendor</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Profit</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow><TableCell colSpan={9} className="text-center text-muted-foreground py-8">No bookings.</TableCell></TableRow>
                ) : filtered.map((b) => {
                  const cust = db.customers.find((c) => c.id === b.customerId);
                  const bus = db.buses.find((x) => x.id === b.busId);
                  const ven = db.vendors.find((v) => v.id === b.vendorId);
                  const profit = bookingProfit(b);
                  return (
                    <TableRow key={b.id}>
                      <TableCell><Link to="/bookings/$id" params={{ id: b.id }} className="font-medium text-primary hover:underline">{b.id}</Link></TableCell>
                      <TableCell>{cust?.name || "—"}</TableCell>
                      <TableCell className="text-xs">{b.routeFrom} → {b.routeTo}</TableCell>
                      <TableCell className="text-xs">{b.tripDate}</TableCell>
                      <TableCell className="text-xs">{bus?.busNumber || "—"}</TableCell>
                      <TableCell className="text-xs">{ven?.name || "—"}</TableCell>
                      <TableCell><BookingStatusBadge status={b.status} /></TableCell>
                      <TableCell className={`text-right font-medium ${profit >= 0 ? "text-success" : "text-destructive"}`}>{formatINR(profit)}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" onClick={() => openEdit(b)}><Pencil className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="icon" onClick={() => remove(b)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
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
          <DialogHeader><DialogTitle>{editing ? `Edit ${editing.id}` : "New Booking"}</DialogTitle></DialogHeader>
          <div className="grid gap-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>Customer *</Label>
                <Select value={form.customerId} onValueChange={(v) => setForm({ ...form, customerId: v })}>
                  <SelectTrigger><SelectValue placeholder="Select customer" /></SelectTrigger>
                  <SelectContent>
                    {db.customers.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5"><Label>Trip Date</Label><Input type="date" value={form.tripDate} onChange={(e) => setForm({ ...form, tripDate: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5"><Label>From *</Label><Input value={form.routeFrom} onChange={(e) => setForm({ ...form, routeFrom: e.target.value })} /></div>
              <div className="grid gap-1.5"><Label>To *</Label><Input value={form.routeTo} onChange={(e) => setForm({ ...form, routeTo: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>Bus</Label>
                <Select value={form.busId} onValueChange={(v) => setForm({ ...form, busId: v })}>
                  <SelectTrigger><SelectValue placeholder="Select bus" /></SelectTrigger>
                  <SelectContent>
                    {db.buses.map(b => <SelectItem key={b.id} value={b.id}>{b.busNumber} ({b.type})</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label>Vendor</Label>
                <Select value={form.vendorId} onValueChange={(v) => setForm({ ...form, vendorId: v })}>
                  <SelectTrigger><SelectValue placeholder="Select vendor" /></SelectTrigger>
                  <SelectContent>
                    {db.vendors.map(v => <SelectItem key={v.id} value={v.id}>{v.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>Type</Label>
                <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v as BookingType })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(["One-way","Round-trip","Package"] as BookingType[]).map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label>Status</Label>
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as BookingStatus })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(["Created","Assigned","In Progress","Completed","Closed"] as BookingStatus[]).map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-1.5"><Label>Notes</Label><Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} maxLength={500} /></div>

            <div className="border-t pt-3 text-sm font-semibold">Customer Payment</div>
            <div className="grid grid-cols-3 gap-3">
              <div className="grid gap-1.5"><Label>Total (₹)</Label><Input type="number" value={form.customerTotal} onChange={(e) => setForm({ ...form, customerTotal: Number(e.target.value) })} /></div>
              <div className="grid gap-1.5"><Label>Advance (₹)</Label><Input type="number" value={form.advance} onChange={(e) => setForm({ ...form, advance: Number(e.target.value) })} /></div>
              <div className="grid gap-1.5">
                <Label>Mode</Label>
                <Select value={form.paymentMode} onValueChange={(v) => setForm({ ...form, paymentMode: v as PaymentMode })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(["Cash","UPI","Bank Transfer"] as PaymentMode[]).map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>


            <p className="text-[11px] text-muted-foreground border-t pt-2">
              Vendor payment and trip expenses can be added later from the booking detail page.
            </p>
          </div>
          <DialogFooter className="gap-2 sm:gap-2 flex-wrap">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="secondary" onClick={submitAndShare}>
              <Share2 className="h-4 w-4 mr-1" /> {editing ? "Save & Share Quotation" : "Create & Share Quotation"}
            </Button>
            <Button onClick={submit}>{editing ? "Save changes" : "Create Booking"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={shareOpen} onOpenChange={setShareOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Share Vehicle Quotation</DialogTitle></DialogHeader>
          <div className="grid gap-3">
            <div className="grid gap-1.5">
              <Label>Customer WhatsApp number</Label>
              <Input value={shareMobile} onChange={(e) => setShareMobile(e.target.value)} placeholder="e.g. 919876543210" />
            </div>
            <div className="grid gap-1.5">
              <Label>Quotation message</Label>
              <Textarea rows={10} value={shareText} onChange={(e) => setShareText(e.target.value)} className="font-mono text-xs" />
            </div>
          </div>
          <DialogFooter className="gap-2 flex-wrap">
            <Button variant="outline" onClick={() => setShareOpen(false)}>Close</Button>
            <Button variant="secondary" onClick={copyShare}>
              <Copy className="h-4 w-4 mr-1" /> Copy
            </Button>
            <Button onClick={whatsappShare} disabled={!shareMobile.replace(/[^\d]/g, "")}>
              <MessageCircle className="h-4 w-4 mr-1" /> Send via WhatsApp
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
