import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, Phone, IdCard, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { useDB, store, type Driver } from "@/lib/store";

export const Route = createFileRoute("/drivers")({
  head: () => ({ meta: [{ title: "Drivers — TripDesk" }] }),
  component: DriversPage,
});

const empty: Omit<Driver, "id" | "createdAt"> = {
  name: "",
  mobile: "",
  altMobile: "",
  address: "",
  dob: "",
  joinedDate: "",
  licenseNumber: "",
  licenseExpiry: "",
  aadhaarNumber: "",
  notes: "",
};

function DriversPage() {
  const db = useDB();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);

  const submit = () => {
    if (!form.name.trim()) return toast.error("Driver name required");
    if (!form.mobile.trim()) return toast.error("Mobile required");
    store.addDriver(form);
    toast.success("Driver added");
    setForm(empty);
    setOpen(false);
  };

  return (
    <>
      <PageHeader
        title="Drivers"
        description="Manage drivers and their documents"
        actions={
          <Button size="sm" onClick={() => { setForm(empty); setOpen(true); }}>
            <Plus className="h-4 w-4 mr-1" /> Add Driver
          </Button>
        }
      />

      {db.drivers.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-muted-foreground text-sm">
          No drivers yet. Click "Add Driver" to create one.
        </CardContent></Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {db.drivers.map((d) => (
            <Card key={d.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-4 space-y-3">
                <Link to="/drivers/$id" params={{ id: d.id }} className="block">
                  <div className="flex items-start gap-3">
                    <div className="h-11 w-11 shrink-0 rounded-full bg-primary/10 text-primary flex items-center justify-center font-semibold">
                      {d.name.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold truncate">{d.name}</div>
                      <div className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                        <Phone className="h-3 w-3" /> {d.mobile}
                      </div>
                      <div className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                        <IdCard className="h-3 w-3" /> {d.licenseNumber || "No license on file"}
                      </div>
                    </div>
                  </div>
                </Link>
                <div className="flex items-center justify-between pt-2 border-t">
                  <div className="flex gap-1.5 text-[10px]">
                    <span className={`px-2 py-0.5 rounded ${d.licenseDoc ? "bg-emerald-100 text-emerald-700" : "bg-muted text-muted-foreground"}`}>
                      License {d.licenseDoc ? "✓" : "—"}
                    </span>
                    <span className={`px-2 py-0.5 rounded ${d.aadhaarDoc ? "bg-emerald-100 text-emerald-700" : "bg-muted text-muted-foreground"}`}>
                      Aadhaar {d.aadhaarDoc ? "✓" : "—"}
                    </span>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={(e) => {
                      e.preventDefault();
                      if (confirm(`Delete ${d.name}?`)) {
                        store.deleteDriver(d.id);
                        toast.success("Driver deleted");
                      }
                    }}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Add Driver</DialogTitle></DialogHeader>
          <div className="grid gap-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5"><Label>Name *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={80} /></div>
              <div className="grid gap-1.5"><Label>Mobile *</Label><Input value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} maxLength={15} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5"><Label>Alt Mobile</Label><Input value={form.altMobile} onChange={(e) => setForm({ ...form, altMobile: e.target.value })} maxLength={15} /></div>
              <div className="grid gap-1.5"><Label>DOB</Label><Input type="date" value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} /></div>
            </div>
            <div className="grid gap-1.5"><Label>Address</Label><Textarea rows={2} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} maxLength={200} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5"><Label>License Number</Label><Input value={form.licenseNumber} onChange={(e) => setForm({ ...form, licenseNumber: e.target.value })} maxLength={30} /></div>
              <div className="grid gap-1.5"><Label>License Expiry</Label><Input type="date" value={form.licenseExpiry} onChange={(e) => setForm({ ...form, licenseExpiry: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5"><Label>Aadhaar Number</Label><Input value={form.aadhaarNumber} onChange={(e) => setForm({ ...form, aadhaarNumber: e.target.value })} maxLength={20} /></div>
              <div className="grid gap-1.5"><Label>Joined Date</Label><Input type="date" value={form.joinedDate} onChange={(e) => setForm({ ...form, joinedDate: e.target.value })} /></div>
            </div>
            <div className="grid gap-1.5"><Label>Notes</Label><Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} maxLength={300} /></div>
            <p className="text-xs text-muted-foreground">Upload document images after creating the driver from their profile page.</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={submit}>Add Driver</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
