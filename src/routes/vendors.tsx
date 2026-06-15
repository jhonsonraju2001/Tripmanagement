import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Plus, Search, Pencil, Trash2, Phone, Mail, Bus as BusIcon, FileText, TrendingUp, Wallet } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { useDB, store, vendorPending, bookingProfit, type Vendor } from "@/lib/store";
import { formatINR } from "@/lib/format";

export const Route = createFileRoute("/vendors")({
  head: () => ({ meta: [{ title: "Vendors — TripDesk" }] }),
  component: VendorsPage,
});

const schema = z.object({
  name: z.string().trim().min(2, "Name required").max(100),
  phone: z.string().trim().min(7, "Phone required").max(20),
  email: z.string().trim().max(255).optional(),
  address: z.string().trim().max(300).optional(),
  notes: z.string().trim().max(500).optional(),
});

const empty = { name: "", phone: "", email: "", address: "", notes: "" };

function VendorsPage() {
  const db = useDB();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Vendor | null>(null);
  const [form, setForm] = useState(empty);

  const stats = useMemo(() => {
    const map = new Map<string, { buses: number; bookings: number; billed: number; paid: number; due: number; profit: number }>();
    for (const v of db.vendors) map.set(v.id, { buses: 0, bookings: 0, billed: 0, paid: 0, due: 0, profit: 0 });
    for (const b of db.buses) {
      const s = map.get(b.vendorId); if (s) s.buses++;
    }
    for (const bk of db.bookings) {
      const s = map.get(bk.vendorId); if (!s) continue;
      s.bookings++;
      s.billed += Number(bk.vendorCost) || 0;
      s.paid += Number(bk.vendorPaid) || 0;
      s.due += Math.max(0, vendorPending(bk));
      s.profit += bookingProfit(bk);
    }
    return map;
  }, [db.vendors, db.buses, db.bookings]);

  const filtered = db.vendors.filter((v) =>
    (v.name + v.phone + v.email).toLowerCase().includes(q.toLowerCase()),
  );

  const submit = () => {
    const r = schema.safeParse(form);
    if (!r.success) return toast.error(r.error.issues[0].message);
    const data = {
      name: r.data.name, phone: r.data.phone,
      email: r.data.email || "", address: r.data.address || "", notes: r.data.notes || "",
    };
    if (editing) { store.updateVendor(editing.id, data); toast.success("Vendor updated"); }
    else { store.addVendor(data); toast.success("Vendor added"); }
    setOpen(false);
  };

  const openEdit = (v: Vendor, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setEditing(v);
    setForm({ name: v.name, phone: v.phone, email: v.email, address: v.address, notes: v.notes });
    setOpen(true);
  };
  const remove = (v: Vendor, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!confirm(`Delete ${v.name}?`)) return;
    store.deleteVendor(v.id);
    toast.success("Vendor deleted");
  };

  return (
    <>
      <PageHeader
        title="Vendors"
        description="Tap a vendor card to see bookings, invoices, payments and profit"
        actions={<Button size="sm" onClick={() => { setEditing(null); setForm(empty); setOpen(true); }}><Plus className="h-4 w-4 mr-1" /> Add Vendor</Button>}
      />

      <Card>
        <CardContent className="p-4">
          <div className="relative">
            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search vendors by name, phone, email…" className="pl-8" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">No vendors yet. Add your first vendor to get started.</CardContent></Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((v) => {
            const s = stats.get(v.id)!;
            return (
              <Card
                key={v.id}
                role="button"
                tabIndex={0}
                onClick={() => navigate({ to: "/vendors/$id", params: { id: v.id } })}
                onKeyDown={(e) => { if (e.key === "Enter") navigate({ to: "/vendors/$id", params: { id: v.id } }); }}
                className="cursor-pointer overflow-hidden hover:shadow-md hover:border-primary/40 transition-all flex flex-col"
              >
                <div className="bg-gradient-to-br from-primary to-primary/80 text-primary-foreground p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="h-10 w-10 rounded-full bg-white/15 grid place-items-center text-base font-bold mb-2">
                        {v.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="font-semibold truncate text-base">{v.name}</div>
                      <div className="text-xs opacity-80 flex items-center gap-1 mt-0.5">
                        <Phone className="h-3 w-3" /> {v.phone}
                      </div>
                    </div>
                    <div className="flex flex-col gap-1 shrink-0">
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-primary-foreground hover:bg-white/15 hover:text-primary-foreground" onClick={(e) => openEdit(v, e)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-primary-foreground hover:bg-white/15 hover:text-primary-foreground" onClick={(e) => remove(v, e)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>

                <CardContent className="p-4 flex-1 flex flex-col gap-3">
                  {v.email && (
                    <div className="text-xs text-muted-foreground flex items-center gap-1.5 truncate">
                      <Mail className="h-3 w-3 shrink-0" /> <span className="truncate">{v.email}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <Stat icon={<BusIcon className="h-3.5 w-3.5" />} label="Buses" value={String(s.buses)} />
                    <Stat icon={<FileText className="h-3.5 w-3.5" />} label="Bookings" value={String(s.bookings)} />
                  </div>

                  <div className="rounded-md border bg-muted/30 p-2.5 space-y-1.5 text-xs">
                    <Row label="Total Billed" value={formatINR(s.billed)} />
                    <Row label="Paid" value={formatINR(s.paid)} tone="text-success" />
                    <Row label="Balance" value={formatINR(s.due)} tone={s.due > 0 ? "text-warning-foreground font-semibold" : "text-success"} />
                    <div className="flex justify-between pt-1 border-t">
                      <span className="flex items-center gap-1 text-muted-foreground">
                        <TrendingUp className="h-3 w-3" /> Profit
                      </span>
                      <span className={`font-bold ${s.profit >= 0 ? "text-success" : "text-destructive"}`}>
                        {formatINR(s.profit)}
                      </span>
                    </div>
                  </div>

                  <Link
                    to="/vendors/$id"
                    params={{ id: v.id }}
                    onClick={(e) => e.stopPropagation()}
                    className="mt-auto text-xs font-medium text-primary hover:underline flex items-center gap-1"
                  >
                    <Wallet className="h-3 w-3" /> View bookings & invoices →
                  </Link>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Edit Vendor" : "Add Vendor"}</DialogTitle></DialogHeader>
          <div className="grid gap-3">
            <div className="grid gap-1.5"><Label>Name *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={100} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5"><Label>Phone *</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} maxLength={20} /></div>
              <div className="grid gap-1.5"><Label>Email</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} maxLength={255} /></div>
            </div>
            <div className="grid gap-1.5"><Label>Address</Label><Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} maxLength={300} /></div>
            <div className="grid gap-1.5"><Label>Notes</Label><Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} maxLength={500} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={submit}>{editing ? "Save changes" : "Add Vendor"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-md border bg-card p-2">
      <div className="text-muted-foreground flex items-center gap-1 text-[11px]">{icon} {label}</div>
      <div className="font-semibold text-sm mt-0.5">{value}</div>
    </div>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className={tone || ""}>{value}</span>
    </div>
  );
}
