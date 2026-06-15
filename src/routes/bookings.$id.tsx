import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, FileText, Plus, Trash2, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { BookingStatusBadge } from "@/components/StatusBadge";
import {
  useDB, store, bookingProfit, bookingTotalExpenses, customerBalance, vendorPending,
  type BookingStatus,
} from "@/lib/store";
import { formatINR } from "@/lib/format";

export const Route = createFileRoute("/bookings/$id")({
  component: BookingDetail,
});

const STATUSES: BookingStatus[] = ["Created", "Assigned", "In Progress", "Completed", "Closed"];

function BookingDetail() {
  const { id } = Route.useParams();
  const db = useDB();
  const b = db.bookings.find((x) => x.id === id);
  const [otherLabel, setOtherLabel] = useState("");
  const [otherAmount, setOtherAmount] = useState(0);

  if (!b) {
    return (
      <div className="p-8 text-center">
        <p className="text-muted-foreground">Booking not found.</p>
        <Button asChild className="mt-4"><Link to="/bookings">Back</Link></Button>
      </div>
    );
  }

  const cust = db.customers.find((c) => c.id === b.customerId);
  const bus = db.buses.find((x) => x.id === b.busId);
  const ven = db.vendors.find((v) => v.id === b.vendorId);

  const profit = bookingProfit(b);
  const balance = customerBalance(b);
  const venDue = vendorPending(b);
  const totalExp = bookingTotalExpenses(b);

  const setStatus = (s: BookingStatus) => { store.updateBooking(b.id, { status: s }); toast.success("Status updated"); };
  const markCustomerPaid = () => { store.updateBooking(b.id, { advance: b.customerTotal }); toast.success("Customer marked fully paid"); };
  const markVendorPaid = () => { store.updateBooking(b.id, { vendorPaid: b.vendorCost }); toast.success("Vendor marked fully paid"); };

  const addOther = () => {
    if (!otherLabel || !otherAmount) return toast.error("Label and amount required");
    store.updateBooking(b.id, { others: [...b.others, { label: otherLabel, amount: Number(otherAmount) }] });
    setOtherLabel(""); setOtherAmount(0);
    toast.success("Expense added");
  };
  const removeOther = (i: number) => {
    store.updateBooking(b.id, { others: b.others.filter((_, idx) => idx !== i) });
  };

  return (
    <>
      <PageHeader
        title={b.id}
        description={`${b.routeFrom} → ${b.routeTo} · ${b.tripDate}`}
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link to="/bookings"><ArrowLeft className="h-4 w-4 mr-1" /> Back</Link>
            </Button>
            <Button size="sm" variant="outline" disabled title="Coming Soon">
              <FileText className="h-4 w-4 mr-1" /> Generate Invoice
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card>
          <CardHeader><CardTitle className="text-base">Trip Info</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Row label="Customer" value={cust ? <Link to="/customers/$id" params={{ id: cust.id }} className="text-primary hover:underline">{cust.name}</Link> : "—"} />
            <Row label="Mobile" value={cust?.mobile || "—"} />
            <Row label="Bus" value={bus?.busNumber || "—"} />
            <Row label="Vendor" value={ven?.name || "—"} />
            <Row label="Type" value={b.type} />
            <Row label="Status" value={<BookingStatusBadge status={b.status} />} />
            {b.notes && <p className="pt-2 text-xs text-muted-foreground border-t">{b.notes}</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Status Update</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            <Select value={b.status} onValueChange={(v) => setStatus(v as BookingStatus)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {STATUSES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
            <div className="flex flex-wrap gap-1.5 pt-2">
              {STATUSES.map(s => (
                <Button key={s} size="sm" variant={s === b.status ? "default" : "outline"} onClick={() => setStatus(s)}>
                  {s}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className={profit >= 0 ? "border-success/40 bg-success/5" : "border-destructive/40 bg-destructive/5"}>
          <CardHeader><CardTitle className="text-base">Profit Summary</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Row label="Customer Total" value={formatINR(b.customerTotal)} />
            <Row label="Vendor Cost" value={formatINR(b.vendorCost)} />
            <Row label="Total Expenses" value={formatINR(totalExp)} />
            <div className="border-t pt-2 flex justify-between">
              <span className="font-semibold">Profit</span>
              <span className={`font-bold text-lg ${profit >= 0 ? "text-success" : "text-destructive"}`}>{formatINR(profit)}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader><CardTitle className="text-base">Customer Payment</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5"><Label>Total (₹)</Label><Input type="number" value={b.customerTotal} onChange={(e) => store.updateBooking(b.id, { customerTotal: Number(e.target.value) })} /></div>
              <div className="grid gap-1.5"><Label>Advance Paid (₹)</Label><Input type="number" value={b.advance} onChange={(e) => store.updateBooking(b.id, { advance: Number(e.target.value) })} /></div>
            </div>
            <div className="flex justify-between items-center text-sm">
              <span className="text-muted-foreground">Balance Due</span>
              <span className={`font-semibold ${balance > 0 ? "text-warning-foreground" : "text-success"}`}>{formatINR(balance)}</span>
            </div>
            <div className="flex gap-2">
              <Select value={b.paymentMode} onValueChange={(v) => store.updateBooking(b.id, { paymentMode: v as any })}>
                <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Cash">Cash</SelectItem>
                  <SelectItem value="UPI">UPI</SelectItem>
                  <SelectItem value="Bank Transfer">Bank Transfer</SelectItem>
                </SelectContent>
              </Select>
              <Button size="sm" onClick={markCustomerPaid} disabled={balance <= 0}>
                <CheckCircle2 className="h-4 w-4 mr-1" /> Mark fully paid
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Vendor Payment</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5"><Label>Vendor Cost (₹)</Label><Input type="number" value={b.vendorCost} onChange={(e) => store.updateBooking(b.id, { vendorCost: Number(e.target.value) })} /></div>
              <div className="grid gap-1.5"><Label>Paid (₹)</Label><Input type="number" value={b.vendorPaid} onChange={(e) => store.updateBooking(b.id, { vendorPaid: Number(e.target.value) })} /></div>
            </div>
            <div className="flex justify-between items-center text-sm">
              <span className="text-muted-foreground">Pending Due</span>
              <span className={`font-semibold ${venDue > 0 ? "text-warning-foreground" : "text-success"}`}>{formatINR(venDue)}</span>
            </div>
            <Button size="sm" onClick={markVendorPaid} disabled={venDue <= 0}>
              <CheckCircle2 className="h-4 w-4 mr-1" /> Mark vendor paid
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Expenses</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-3 gap-3">
            <div className="grid gap-1.5"><Label>Diesel (₹)</Label><Input type="number" value={b.diesel} onChange={(e) => store.updateBooking(b.id, { diesel: Number(e.target.value) })} /></div>
            <div className="grid gap-1.5"><Label>Driver (₹)</Label><Input type="number" value={b.driver} onChange={(e) => store.updateBooking(b.id, { driver: Number(e.target.value) })} /></div>
            <div className="grid gap-1.5"><Label>Toll (₹)</Label><Input type="number" value={b.toll} onChange={(e) => store.updateBooking(b.id, { toll: Number(e.target.value) })} /></div>
          </div>
          <div className="border-t pt-3">
            <Label className="text-sm font-medium">Other expenses</Label>
            <ul className="space-y-1 mt-2">
              {b.others.map((o, i) => (
                <li key={i} className="flex justify-between items-center text-sm rounded border border-border p-2">
                  <span>{o.label}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{formatINR(o.amount)}</span>
                    <Button variant="ghost" size="icon" onClick={() => removeOther(i)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
            <div className="grid grid-cols-[1fr_140px_auto] gap-2 mt-2">
              <Input placeholder="Label (e.g. Parking)" value={otherLabel} onChange={(e) => setOtherLabel(e.target.value)} />
              <Input type="number" placeholder="Amount" value={otherAmount || ""} onChange={(e) => setOtherAmount(Number(e.target.value))} />
              <Button size="sm" onClick={addOther}><Plus className="h-4 w-4" /></Button>
            </div>
          </div>
          <div className="border-t pt-3 flex justify-between font-semibold">
            <span>Total Expenses</span>
            <span>{formatINR(totalExp)}</span>
          </div>
        </CardContent>
      </Card>
    </>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-2">
      <span className="text-muted-foreground">{label}</span>
      <span>{value}</span>
    </div>
  );
}
