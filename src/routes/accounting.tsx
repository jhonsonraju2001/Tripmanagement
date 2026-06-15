import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";

import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { useDB, customerBalance, vendorPending } from "@/lib/store";
import { formatINR } from "@/lib/format";

export const Route = createFileRoute("/accounting")({
  head: () => ({ meta: [{ title: "Accounting — TripDesk" }] }),
  component: AccountingPage,
});

function AccountingPage() {
  const db = useDB();
  const [from, setFrom] = useState(() => {
    const d = new Date(); d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  });
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10));

  const inRange = useMemo(() =>
    db.bookings.filter((b) => b.tripDate >= from && b.tripDate <= to),
    [db.bookings, from, to]
  );

  const cashAdvance = inRange.filter(b => b.paymentMode === "Cash").reduce((s, b) => s + b.advance, 0);
  const upiAdvance = inRange.filter(b => b.paymentMode === "UPI").reduce((s, b) => s + b.advance, 0);
  const bankAdvance = inRange.filter(b => b.paymentMode === "Bank Transfer").reduce((s, b) => s + b.advance, 0);
  const totalAdvance = cashAdvance + upiAdvance + bankAdvance;
  const pendingCustomer = db.bookings.reduce((s, b) => s + Math.max(0, customerBalance(b)), 0);
  const pendingVendor = db.bookings.reduce((s, b) => s + Math.max(0, vendorPending(b)), 0);

  return (
    <>
      <PageHeader title="Accounting" description="Cash flow, dues, and balances" />
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap gap-3 items-end">
            <div className="grid gap-1.5"><Label>From</Label><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
            <div className="grid gap-1.5"><Label>To</Label><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
            <p className="text-xs text-muted-foreground ml-auto">{inRange.length} bookings in range</p>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Cash Collected" value={formatINR(cashAdvance)} />
        <StatCard label="UPI Collected" value={formatINR(upiAdvance)} />
        <StatCard label="Bank Transfer" value={formatINR(bankAdvance)} />
        <StatCard label="Total Advance" value={formatINR(totalAdvance)} accent />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader><CardTitle className="text-base">Pending Customer Balances</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Booking</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead className="text-right">Balance</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {db.bookings.filter(b => customerBalance(b) > 0).map(b => {
                  const c = db.customers.find(c => c.id === b.customerId);
                  return (
                    <TableRow key={b.id}>
                      <TableCell>{b.id}</TableCell>
                      <TableCell>{c?.name || "—"}</TableCell>
                      <TableCell className="text-right font-medium text-warning-foreground">{formatINR(customerBalance(b))}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <div className="border-t pt-3 mt-3 flex justify-between font-semibold">
              <span>Total Pending</span><span>{formatINR(pendingCustomer)}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Vendor Dues</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Booking</TableHead>
                  <TableHead>Vendor</TableHead>
                  <TableHead className="text-right">Pending</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {db.bookings.filter(b => vendorPending(b) > 0).map(b => {
                  const v = db.vendors.find(v => v.id === b.vendorId);
                  return (
                    <TableRow key={b.id}>
                      <TableCell>{b.id}</TableCell>
                      <TableCell>{v?.name || "—"}</TableCell>
                      <TableCell className="text-right font-medium text-warning-foreground">{formatINR(vendorPending(b))}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <div className="border-t pt-3 mt-3 flex justify-between font-semibold">
              <span>Total Pending</span><span>{formatINR(pendingVendor)}</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function StatCard({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <Card className={accent ? "border-accent bg-accent/5" : ""}>
      <CardContent className="p-4">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="mt-2 text-2xl font-bold">{value}</p>
      </CardContent>
    </Card>
  );
}
