import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { useDB, vendorPending } from "@/lib/store";
import { formatINR } from "@/lib/format";
import { BookingStatusBadge, BusStatusBadge } from "@/components/StatusBadge";

export const Route = createFileRoute("/vendors/$id")({
  component: VendorDetail,
});

function VendorDetail() {
  const { id } = Route.useParams();
  const db = useDB();
  const v = db.vendors.find((x) => x.id === id);

  if (!v) {
    return (
      <div className="p-8 text-center">
        <p className="text-muted-foreground">Vendor not found.</p>
        <Button asChild className="mt-4"><Link to="/vendors">Back</Link></Button>
      </div>
    );
  }

  const buses = db.buses.filter((b) => b.vendorId === id);
  const bookings = db.bookings.filter((b) => b.vendorId === id);
  const totalCost = bookings.reduce((s, b) => s + b.vendorCost, 0);
  const totalPaid = bookings.reduce((s, b) => s + b.vendorPaid, 0);
  const totalDue = totalCost - totalPaid;

  return (
    <>
      <PageHeader
        title={v.name}
        description={`${v.phone} · ${v.email || "no email"}`}
        actions={<Button asChild variant="outline" size="sm"><Link to="/vendors"><ArrowLeft className="h-4 w-4 mr-1" /> Back</Link></Button>}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card>
          <CardHeader><CardTitle className="text-base">Profile</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Phone</span><span>{v.phone}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Email</span><span>{v.email || "—"}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Address</span><span className="text-right">{v.address || "—"}</span></div>
            {v.notes && <p className="pt-2 text-xs border-t">{v.notes}</p>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">Financials</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Total Cost</span><span>{formatINR(totalCost)}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Total Paid</span><span>{formatINR(totalPaid)}</span></div>
            <div className="flex justify-between border-t pt-2"><span className="font-semibold">Pending</span><span className={`font-bold ${totalDue > 0 ? "text-warning-foreground" : "text-success"}`}>{formatINR(totalDue)}</span></div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">Buses ({buses.length})</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {buses.length === 0 ? <p className="text-muted-foreground">No buses linked.</p> : buses.map(b => (
              <div key={b.id} className="flex justify-between items-center border border-border rounded p-2">
                <div>
                  <div className="font-medium">{b.busNumber}</div>
                  <div className="text-xs text-muted-foreground">{b.type} · {b.capacity} seats</div>
                </div>
                <BusStatusBadge status={b.availability} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Payment History</CardTitle></CardHeader>
        <CardContent>
          {bookings.length === 0 ? <p className="text-sm text-muted-foreground py-4 text-center">No bookings.</p> : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Booking</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Cost</TableHead>
                  <TableHead className="text-right">Paid</TableHead>
                  <TableHead className="text-right">Pending</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bookings.map(b => (
                  <TableRow key={b.id}>
                    <TableCell><Link to="/bookings/$id" params={{ id: b.id }} className="text-primary hover:underline">{b.id}</Link></TableCell>
                    <TableCell className="text-xs">{b.tripDate}</TableCell>
                    <TableCell><BookingStatusBadge status={b.status} /></TableCell>
                    <TableCell className="text-right">{formatINR(b.vendorCost)}</TableCell>
                    <TableCell className="text-right">{formatINR(b.vendorPaid)}</TableCell>
                    <TableCell className="text-right font-medium">{formatINR(vendorPending(b))}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  );
}
