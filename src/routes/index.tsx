import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Calendar, Bus, IndianRupee, Wallet, Users, AlertCircle, Plus, Search, MapPin, ArrowRight, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  useDB,
  useHydrated,
  bookingProfit,
  customerBalance,
  vendorPending,
  isBusBookedInRange,
} from "@/lib/store";
import { BookingStatusBadge } from "@/components/StatusBadge";
import { PageHeader } from "@/components/PageHeader";
import { format } from "date-fns";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [{ title: "Dashboard — TripDesk" }],
  }),
  component: Dashboard,
});

function Dashboard() {
  const db = useDB();
  const hydrated = useHydrated();
  const today = new Date().toISOString().slice(0, 10);

  const todayBookings = db.bookings.filter((b) => b.tripDate === today);
  const availableBuses = db.buses.filter((b) => b.availability === "Available");
  const dailyProfit = todayBookings.reduce((s, b) => s + bookingProfit(b), 0);
  const pendingCustomer = db.bookings.reduce((s, b) => s + Math.max(0, customerBalance(b)), 0);
  const pendingVendor = db.bookings.reduce((s, b) => s + Math.max(0, vendorPending(b)), 0);
  const activeLeads = db.customers.filter((c) => c.status === "Lead" || c.status === "Enquiry").length;

  const recentBookings = [...db.bookings]
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    .slice(0, 5);

  const followUps = db.customers
    .filter((c) => c.followUpDate && !c.followUpDone)
    .sort((a, b) => (a.followUpDate! < b.followUpDate! ? -1 : 1));

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Today's operations at a glance"
        actions={
          <>
            <Button asChild size="sm">
              <Link to="/bookings"><Plus className="h-4 w-4 mr-1" /> New Booking</Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link to="/customers"><Plus className="h-4 w-4 mr-1" /> Add Customer</Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link to="/vendors"><Plus className="h-4 w-4 mr-1" /> Add Vendor</Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link to="/buses"><Plus className="h-4 w-4 mr-1" /> Add Bus</Link>
            </Button>
          </>
        }
      />

      <VehicleSearchWidget />



      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard icon={Calendar} label="Today's Bookings" value={hydrated ? String(todayBookings.length) : "—"} />
        <StatCard icon={Bus} label="Available Buses" value={hydrated ? String(availableBuses.length) : "—"} />
        <StatCard
          icon={IndianRupee}
          label="Daily Profit"
          value={hydrated ? formatINR(dailyProfit) : "—"}
          tone={dailyProfit >= 0 ? "success" : "destructive"}
        />
        <StatCard icon={Wallet} label="Customer Pending" value={hydrated ? formatINR(pendingCustomer) : "—"} tone="warning" />
        <StatCard icon={Wallet} label="Vendor Pending" value={hydrated ? formatINR(pendingVendor) : "—"} tone="warning" />
        <StatCard icon={Users} label="Active Leads" value={hydrated ? String(activeLeads) : "—"} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Recent Bookings</CardTitle>
          </CardHeader>
          <CardContent>
            {recentBookings.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">No bookings yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ID</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Route</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentBookings.map((b) => {
                    const cust = db.customers.find((c) => c.id === b.customerId);
                    return (
                      <TableRow key={b.id} className="cursor-pointer">
                        <TableCell>
                          <Link to="/bookings/$id" params={{ id: b.id }} className="font-medium text-primary hover:underline">
                            {b.id}
                          </Link>
                        </TableCell>
                        <TableCell>{cust?.name || "—"}</TableCell>
                        <TableCell className="text-xs">{b.routeFrom} → {b.routeTo}</TableCell>
                        <TableCell className="text-xs">{b.tripDate}</TableCell>
                        <TableCell><BookingStatusBadge status={b.status} /></TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <AlertCircle className="h-4 w-4" /> Upcoming Follow-ups
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {followUps.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">All caught up.</p>
            ) : (
              followUps.slice(0, 6).map((c) => {
                const overdue = c.followUpDate! < today;
                return (
                  <Link
                    key={c.id}
                    to="/customers/$id"
                    params={{ id: c.id }}
                    className={`block rounded-md border p-3 text-sm hover:bg-muted/50 transition ${
                      overdue ? "border-destructive/40 bg-destructive/5" : "border-border"
                    }`}
                  >
                    <div className="flex justify-between gap-2">
                      <span className="font-medium">{c.name}</span>
                      <span className={`text-xs ${overdue ? "text-destructive font-semibold" : "text-muted-foreground"}`}>
                        {hydrated ? format(new Date(c.followUpDate!), "MMM d") : ""}
                      </span>
                    </div>
                    {c.followUpNote && (
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{c.followUpNote}</p>
                    )}
                  </Link>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  tone = "default",
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  tone?: "default" | "success" | "warning" | "destructive";
}) {
  const toneClass = {
    default: "text-foreground",
    success: "text-success",
    warning: "text-warning-foreground",
    destructive: "text-destructive",
  }[tone];
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{label}</p>
          <Icon className="h-4 w-4 text-muted-foreground" />
        </div>
        <p className={`mt-2 text-2xl font-bold ${toneClass}`}>{value}</p>
      </CardContent>
    </Card>
  );
}

function VehicleSearchWidget() {
  const db = useDB();
  const navigate = useNavigate();
  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const [pickup, setPickup] = useState("");
  const [drop, setDrop] = useState("");
  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState(tomorrow);
  const [pax, setPax] = useState(1);
  const [searched, setSearched] = useState(false);

  const results = useMemo(() => {
    if (!searched) return [];
    return db.buses.filter(
      (b) =>
        b.capacity >= pax &&
        b.availability !== "In Maintenance" &&
        !isBusBookedInRange(db, b.id, fromDate, toDate),
    );
  }, [db, searched, pax, fromDate, toDate]);

  return (
    <Card className="border-primary/20 bg-gradient-to-br from-primary/5 via-background to-accent/5">
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <Search className="h-4 w-4 text-primary" /> Find Available Vehicle
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 items-end">
          <div className="grid gap-1.5 col-span-2 lg:col-span-2">
            <Label className="text-xs flex items-center gap-1"><MapPin className="h-3 w-3" /> Pickup</Label>
            <Input placeholder="From city" value={pickup} onChange={(e) => setPickup(e.target.value)} />
          </div>
          <div className="grid gap-1.5 col-span-2 lg:col-span-2">
            <Label className="text-xs flex items-center gap-1"><MapPin className="h-3 w-3" /> Drop</Label>
            <Input placeholder="To city" value={drop} onChange={(e) => setDrop(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label className="text-xs">Journey</Label>
            <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label className="text-xs">Return</Label>
            <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label className="text-xs">Passengers</Label>
            <Input type="number" min={1} max={100} value={pax} onChange={(e) => setPax(Number(e.target.value) || 1)} />
          </div>
          <Button className="lg:col-span-1 h-10" onClick={() => setSearched(true)}>
            <Search className="h-4 w-4 mr-1" /> Search
          </Button>
        </div>

        {searched && (
          <div className="border-t pt-3">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-medium">
                {results.length} vehicle{results.length === 1 ? "" : "s"} available
                {pickup && drop && <span className="text-muted-foreground"> · {pickup} <ArrowRight className="inline h-3 w-3" /> {drop}</span>}
              </p>
              <Button size="sm" variant="ghost" onClick={() => setSearched(false)}>Clear</Button>
            </div>
            {results.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">No vehicles match. Try a different date or capacity.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {results.slice(0, 6).map((b) => {
                  const vendor = db.vendors.find((v) => v.id === b.vendorId);
                  return (
                    <div key={b.id} className="rounded-md border p-3 bg-card flex flex-col gap-2">
                      <div className="flex items-center gap-2">
                        <div className="h-9 w-9 rounded-md bg-success/15 text-success flex items-center justify-center">
                          <Bus className="h-4 w-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold truncate">{b.busNumber}</div>
                          <div className="text-xs text-muted-foreground truncate">{b.type} · {b.capacity} seats · {vendor?.name || "—"}</div>
                        </div>
                        <Badge variant="outline" className="bg-success/15 text-success border-success/30">
                          <CheckCircle2 className="h-3 w-3 mr-1" />Free
                        </Badge>
                      </div>
                      <Button size="sm" onClick={() => navigate({ to: "/availability" })}>
                        Reserve
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}


export function formatINR(n: number): string {
  return "₹" + (n || 0).toLocaleString("en-IN");
}
