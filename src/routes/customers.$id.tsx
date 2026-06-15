import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, Plus, MessageCircle, CheckCircle2, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CustomerStatusBadge, BookingStatusBadge } from "@/components/StatusBadge";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useDB, store } from "@/lib/store";

export const Route = createFileRoute("/customers/$id")({
  component: CustomerDetail,
  notFoundComponent: () => <div className="p-8 text-center">Customer not found.</div>,
});

function CustomerDetail() {
  const { id } = Route.useParams();
  const db = useDB();
  const customer = db.customers.find((c) => c.id === id);

  const [enqOpen, setEnqOpen] = useState(false);
  const [enq, setEnq] = useState({
    date: new Date().toISOString().slice(0, 10),
    routeFrom: "",
    routeTo: "",
    passengers: 1,
    travelDate: "",
    notes: "",
  });

  const [followDate, setFollowDate] = useState(customer?.followUpDate || "");
  const [followNote, setFollowNote] = useState(customer?.followUpNote || "");

  if (!customer) {
    return (
      <div className="p-8 text-center">
        <p className="text-muted-foreground">Customer not found.</p>
        <Button asChild className="mt-4"><Link to="/customers">Back</Link></Button>
      </div>
    );
  }

  const enquiries = db.enquiries.filter((e) => e.customerId === id);
  const bookings = db.bookings.filter((b) => b.customerId === id);

  const today = new Date().toISOString().slice(0, 10);
  const overdue = customer.followUpDate && !customer.followUpDone && customer.followUpDate < today;

  const addEnquiry = () => {
    if (!enq.routeFrom || !enq.routeTo) {
      toast.error("Route From/To required");
      return;
    }
    store.addEnquiry({ ...enq, customerId: id, passengers: Number(enq.passengers) || 1 });
    setEnqOpen(false);
    setEnq({ date: new Date().toISOString().slice(0, 10), routeFrom: "", routeTo: "", passengers: 1, travelDate: "", notes: "" });
    toast.success("Enquiry logged");
  };

  const saveFollowUp = () => {
    store.updateCustomer(id, { followUpDate: followDate, followUpNote: followNote, followUpDone: false });
    toast.success("Follow-up saved");
  };

  const markFollowUpDone = () => {
    store.updateCustomer(id, { followUpDone: true });
    toast.success("Follow-up marked done");
  };

  return (
    <>
      <PageHeader
        title={customer.name}
        description={`${customer.mobile} · ${customer.email || "no email"}`}
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link to="/customers"><ArrowLeft className="h-4 w-4 mr-1" /> Back</Link>
            </Button>
            <Button size="sm" variant="outline" disabled title="WhatsApp integration coming soon">
              <MessageCircle className="h-4 w-4 mr-1" /> WhatsApp
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card>
          <CardHeader><CardTitle className="text-base">Profile</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Status</span><CustomerStatusBadge status={customer.status} /></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Source</span><span>{customer.source}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Last Contact</span><span>{customer.lastContactedDate || "—"}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Total Bookings</span><span>{bookings.length}</span></div>
          </CardContent>
        </Card>

        <Card className={overdue ? "border-destructive/40" : ""}>
          <CardHeader>
            <CardTitle className="text-base flex items-center justify-between">
              Follow-up
              {overdue && <span className="text-xs text-destructive font-semibold">OVERDUE</span>}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-1.5">
              <Label>Follow-up date</Label>
              <Input type="date" value={followDate} onChange={(e) => setFollowDate(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label>Note</Label>
              <Textarea rows={2} value={followNote} onChange={(e) => setFollowNote(e.target.value)} maxLength={300} />
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={saveFollowUp}>Save</Button>
              {customer.followUpDate && !customer.followUpDone && (
                <Button size="sm" variant="outline" onClick={markFollowUpDone}>
                  <CheckCircle2 className="h-4 w-4 mr-1" /> Mark Done
                </Button>
              )}
            </div>
            {customer.followUpDone && <p className="text-xs text-success">✓ Follow-up completed</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Quick Actions</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            <Button size="sm" className="w-full" onClick={() => setEnqOpen(true)}>
              <Plus className="h-4 w-4 mr-1" /> Log Enquiry
            </Button>
            <Button size="sm" variant="outline" className="w-full" asChild>
              <Link to="/bookings">New Booking</Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Enquiry Log</CardTitle></CardHeader>
        <CardContent>
          {enquiries.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">No enquiries logged yet.</p>
          ) : (
            <ul className="space-y-3">
              {enquiries.sort((a, b) => (a.date < b.date ? 1 : -1)).map((e) => (
                <li key={e.id} className="rounded-md border border-border p-3 text-sm">
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <div className="font-medium">{e.routeFrom} → {e.routeTo}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {e.date} · {e.passengers} pax · travel {e.travelDate || "TBD"}
                      </div>
                      {e.notes && <p className="text-xs mt-1">{e.notes}</p>}
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => { store.deleteEnquiry(e.id); toast.success("Enquiry removed"); }}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Booking History</CardTitle></CardHeader>
        <CardContent>
          {bookings.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">No bookings yet.</p>
          ) : (
            <ul className="space-y-2">
              {bookings.map((b) => (
                <li key={b.id} className="flex items-center justify-between rounded-md border border-border p-3 text-sm">
                  <div>
                    <Link to="/bookings/$id" params={{ id: b.id }} className="font-medium text-primary hover:underline">
                      {b.id}
                    </Link>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      {b.routeFrom} → {b.routeTo} · {b.tripDate}
                    </div>
                  </div>
                  <BookingStatusBadge status={b.status} />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Dialog open={enqOpen} onOpenChange={setEnqOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Log Enquiry</DialogTitle></DialogHeader>
          <div className="grid gap-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5"><Label>Date</Label><Input type="date" value={enq.date} onChange={(e) => setEnq({ ...enq, date: e.target.value })} /></div>
              <div className="grid gap-1.5"><Label>Travel date</Label><Input type="date" value={enq.travelDate} onChange={(e) => setEnq({ ...enq, travelDate: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5"><Label>From *</Label><Input value={enq.routeFrom} onChange={(e) => setEnq({ ...enq, routeFrom: e.target.value })} /></div>
              <div className="grid gap-1.5"><Label>To *</Label><Input value={enq.routeTo} onChange={(e) => setEnq({ ...enq, routeTo: e.target.value })} /></div>
            </div>
            <div className="grid gap-1.5"><Label>Passengers</Label><Input type="number" min={1} value={enq.passengers} onChange={(e) => setEnq({ ...enq, passengers: Number(e.target.value) })} /></div>
            <div className="grid gap-1.5"><Label>Notes</Label><Textarea rows={2} value={enq.notes} onChange={(e) => setEnq({ ...enq, notes: e.target.value })} maxLength={500} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEnqOpen(false)}>Cancel</Button>
            <Button onClick={addEnquiry}>Save Enquiry</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
