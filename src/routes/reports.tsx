import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Download } from "lucide-react";

import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  useDB, bookingProfit, bookingTotalExpenses, customerBalance, vendorPending,
} from "@/lib/store";
import { formatINR, exportCSV } from "@/lib/format";
import { CustomerStatusBadge } from "@/components/StatusBadge";

export const Route = createFileRoute("/reports")({
  head: () => ({ meta: [{ title: "Reports — TripDesk" }] }),
  component: ReportsPage,
});

function ReportsPage() {
  const db = useDB();
  const [from, setFrom] = useState(() => { const d = new Date(); d.setDate(d.getDate() - 30); return d.toISOString().slice(0, 10); });
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10));

  const inRange = useMemo(() => db.bookings.filter(b => b.tripDate >= from && b.tripDate <= to), [db.bookings, from, to]);

  // Trips per day
  const tripsPerDay = useMemo(() => {
    const map = new Map<string, number>();
    inRange.forEach(b => map.set(b.tripDate, (map.get(b.tripDate) || 0) + 1));
    return Array.from(map.entries()).sort();
  }, [inRange]);

  // Bus usage
  const busUsage = db.buses.map(bus => ({
    bus: bus.busNumber,
    type: bus.type,
    trips: inRange.filter(b => b.busId === bus.id).length,
  }));

  // Vendor usage
  const vendorUsage = db.vendors.map(v => {
    const trips = inRange.filter(b => b.vendorId === v.id);
    return {
      vendor: v.name,
      trips: trips.length,
      due: db.bookings.filter(b => b.vendorId === v.id).reduce((s, b) => s + Math.max(0, vendorPending(b)), 0),
    };
  });

  const totalProfit = inRange.reduce((s, b) => s + bookingProfit(b), 0);
  const totalRevenue = inRange.reduce((s, b) => s + b.customerTotal, 0);
  const expenseTotals = inRange.reduce((acc, b) => {
    acc.diesel += b.diesel;
    acc.driver += b.driver;
    acc.toll += b.toll;
    acc.others += (b.others || []).reduce((s, o) => s + o.amount, 0);
    return acc;
  }, { diesel: 0, driver: 0, toll: 0, others: 0 });

  const today = new Date().toISOString().slice(0, 10);
  const weekAhead = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  const dueThisWeek = db.customers.filter(c => c.followUpDate && !c.followUpDone && c.followUpDate >= today && c.followUpDate <= weekAhead);
  const activeLeads = db.customers.filter(c => c.status === "Lead" || c.status === "Enquiry");

  return (
    <>
      <PageHeader title="Reports" description="Operational and financial reports" />
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap gap-3 items-end">
            <div className="grid gap-1.5"><Label>From</Label><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
            <div className="grid gap-1.5"><Label>To</Label><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
            <p className="text-xs text-muted-foreground ml-auto">{inRange.length} bookings in range</p>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card><CardContent className="p-4"><p className="text-xs uppercase tracking-wide text-muted-foreground">Total Trips</p><p className="text-2xl font-bold mt-2">{inRange.length}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs uppercase tracking-wide text-muted-foreground">Revenue</p><p className="text-2xl font-bold mt-2">{formatINR(totalRevenue)}</p></CardContent></Card>
        <Card className={totalProfit >= 0 ? "border-success/40" : "border-destructive/40"}>
          <CardContent className="p-4"><p className="text-xs uppercase tracking-wide text-muted-foreground">Total Profit</p>
            <p className={`text-2xl font-bold mt-2 ${totalProfit >= 0 ? "text-success" : "text-destructive"}`}>{formatINR(totalProfit)}</p>
          </CardContent>
        </Card>
      </div>

      <ReportCard
        title="Trips per Day"
        onExport={() => exportCSV("trips-per-day.csv", tripsPerDay.map(([d, n]) => ({ date: d, trips: n })))}
      >
        <Table>
          <TableHeader><TableRow><TableHead>Date</TableHead><TableHead className="text-right">Trips</TableHead></TableRow></TableHeader>
          <TableBody>
            {tripsPerDay.length === 0 ? <TableRow><TableCell colSpan={2} className="text-center text-muted-foreground py-4">No data</TableCell></TableRow>
              : tripsPerDay.map(([d, n]) => <TableRow key={d}><TableCell>{d}</TableCell><TableCell className="text-right">{n}</TableCell></TableRow>)}
          </TableBody>
        </Table>
      </ReportCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ReportCard
          title="Bus Usage"
          onExport={() => exportCSV("bus-usage.csv", busUsage)}
        >
          <Table>
            <TableHeader><TableRow><TableHead>Bus</TableHead><TableHead>Type</TableHead><TableHead className="text-right">Trips</TableHead></TableRow></TableHeader>
            <TableBody>
              {busUsage.map(r => <TableRow key={r.bus}><TableCell>{r.bus}</TableCell><TableCell>{r.type}</TableCell><TableCell className="text-right">{r.trips}</TableCell></TableRow>)}
            </TableBody>
          </Table>
        </ReportCard>

        <ReportCard
          title="Vendor Usage"
          onExport={() => exportCSV("vendor-usage.csv", vendorUsage.map(v => ({ vendor: v.vendor, trips: v.trips, pending_due: v.due })))}
        >
          <Table>
            <TableHeader><TableRow><TableHead>Vendor</TableHead><TableHead className="text-right">Trips</TableHead><TableHead className="text-right">Pending</TableHead></TableRow></TableHeader>
            <TableBody>
              {vendorUsage.map(v => <TableRow key={v.vendor}><TableCell>{v.vendor}</TableCell><TableCell className="text-right">{v.trips}</TableCell><TableCell className="text-right">{formatINR(v.due)}</TableCell></TableRow>)}
            </TableBody>
          </Table>
        </ReportCard>
      </div>

      <ReportCard
        title="Expense Breakdown"
        onExport={() => exportCSV("expense-breakdown.csv", [expenseTotals])}
      >
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Stat label="Diesel" value={formatINR(expenseTotals.diesel)} />
          <Stat label="Driver" value={formatINR(expenseTotals.driver)} />
          <Stat label="Toll" value={formatINR(expenseTotals.toll)} />
          <Stat label="Others" value={formatINR(expenseTotals.others)} />
        </div>
      </ReportCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ReportCard
          title="Outstanding Customer Payments"
          onExport={() => exportCSV("outstanding-customers.csv", db.bookings.filter(b => customerBalance(b) > 0).map(b => ({ booking: b.id, customer: db.customers.find(c => c.id === b.customerId)?.name || "", balance: customerBalance(b) })))}
        >
          <Table>
            <TableHeader><TableRow><TableHead>Booking</TableHead><TableHead>Customer</TableHead><TableHead className="text-right">Balance</TableHead></TableRow></TableHeader>
            <TableBody>
              {db.bookings.filter(b => customerBalance(b) > 0).map(b => {
                const c = db.customers.find(c => c.id === b.customerId);
                return <TableRow key={b.id}><TableCell>{b.id}</TableCell><TableCell>{c?.name || "—"}</TableCell><TableCell className="text-right">{formatINR(customerBalance(b))}</TableCell></TableRow>;
              })}
            </TableBody>
          </Table>
        </ReportCard>

        <ReportCard
          title="Outstanding Vendor Payments"
          onExport={() => exportCSV("outstanding-vendors.csv", db.bookings.filter(b => vendorPending(b) > 0).map(b => ({ booking: b.id, vendor: db.vendors.find(v => v.id === b.vendorId)?.name || "", pending: vendorPending(b) })))}
        >
          <Table>
            <TableHeader><TableRow><TableHead>Booking</TableHead><TableHead>Vendor</TableHead><TableHead className="text-right">Pending</TableHead></TableRow></TableHeader>
            <TableBody>
              {db.bookings.filter(b => vendorPending(b) > 0).map(b => {
                const v = db.vendors.find(v => v.id === b.vendorId);
                return <TableRow key={b.id}><TableCell>{b.id}</TableCell><TableCell>{v?.name || "—"}</TableCell><TableCell className="text-right">{formatINR(vendorPending(b))}</TableCell></TableRow>;
              })}
            </TableBody>
          </Table>
        </ReportCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ReportCard
          title="Active Leads & Enquiries"
          onExport={() => exportCSV("active-leads.csv", activeLeads.map(c => ({ name: c.name, mobile: c.mobile, status: c.status, source: c.source })))}
        >
          <Table>
            <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Mobile</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
            <TableBody>
              {activeLeads.map(c => <TableRow key={c.id}><TableCell>{c.name}</TableCell><TableCell>{c.mobile}</TableCell><TableCell><CustomerStatusBadge status={c.status} /></TableCell></TableRow>)}
            </TableBody>
          </Table>
        </ReportCard>

        <ReportCard
          title="Follow-ups Due This Week"
          onExport={() => exportCSV("followups.csv", dueThisWeek.map(c => ({ name: c.name, mobile: c.mobile, date: c.followUpDate || "", note: c.followUpNote || "" })))}
        >
          <Table>
            <TableHeader><TableRow><TableHead>Customer</TableHead><TableHead>Date</TableHead><TableHead>Note</TableHead></TableRow></TableHeader>
            <TableBody>
              {dueThisWeek.map(c => <TableRow key={c.id}><TableCell>{c.name}</TableCell><TableCell>{c.followUpDate}</TableCell><TableCell className="text-xs">{c.followUpNote}</TableCell></TableRow>)}
            </TableBody>
          </Table>
        </ReportCard>
      </div>
    </>
  );
}

function ReportCard({ title, onExport, children }: { title: string; onExport: () => void; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">{title}</CardTitle>
        <Button size="sm" variant="outline" onClick={onExport}><Download className="h-4 w-4 mr-1" /> CSV</Button>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-lg font-bold mt-1">{value}</p>
    </div>
  );
}
