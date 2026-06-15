import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { Plus, Printer, Trash2, FileText, Receipt, FileSignature, Search } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  useDB, store,
  type AccountDoc, type AccountDocType, type AccountLineItem,
  type VoucherKind, type PaymentMode,
} from "@/lib/store";
import { formatINR } from "@/lib/format";

export const Route = createFileRoute("/accounts")({
  head: () => ({ meta: [{ title: "Accounts — TripDesk" }] }),
  component: AccountsPage,
});

function blankItem(): AccountLineItem {
  return { description: "", qty: 1, rate: 0, amount: 0 };
}

function blankDoc(docType: AccountDocType): Omit<AccountDoc, "id" | "createdAt"> {
  const today = new Date().toISOString().slice(0, 10);
  return {
    docType,
    number: "",
    date: today,
    validTill: docType === "Quotation" ? new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10) : undefined,
    partyName: "",
    partyAddress: "",
    partyMobile: "",
    partyGstin: "",
    partyEmail: "",
    bookingId: undefined,
    busId: undefined,
    pickup: "",
    drop: "",
    tripFrom: today,
    tripTo: today,
    items: [blankItem()],
    subtotal: 0,
    discount: 0,
    taxRate: 5,
    taxAmount: 0,
    total: 0,
    advance: 0,
    balance: 0,
    voucherKind: docType === "Voucher" ? "Receipt" : undefined,
    paymentMode: docType === "Voucher" ? "Cash" : undefined,
    notes: "",
    terms: docType === "Quotation"
      ? "Quote valid for 7 days. 50% advance required to confirm booking. Diesel, toll & parking included."
      : docType === "Invoice"
      ? "Payment due within 7 days. Cheque/UPI/Bank transfer accepted."
      : "",
    status: "Draft",
  };
}

function AccountsPage() {
  const db = useDB();
  const [tab, setTab] = useState<AccountDocType>("Invoice");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<AccountDoc | null>(null);
  const [form, setForm] = useState(blankDoc("Invoice"));
  const [printing, setPrinting] = useState<AccountDoc | null>(null);
  const [q, setQ] = useState("");

  const list = useMemo(
    () =>
      db.accountDocs
        .filter((d) => d.docType === tab)
        .filter((d) => {
          const t = (d.number + " " + d.partyName).toLowerCase();
          return q === "" || t.includes(q.toLowerCase());
        })
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
    [db.accountDocs, tab, q],
  );

  const openNew = (t: AccountDocType) => {
    setEditing(null);
    setForm(blankDoc(t));
    setOpen(true);
  };
  const openEdit = (d: AccountDoc) => {
    setEditing(d);
    setForm(d);
    setOpen(true);
  };

  const recompute = (items: AccountLineItem[], discount: number, taxRate: number, advance: number) => {
    const computed = items.map((i) => ({ ...i, amount: Number((i.qty || 0) * (i.rate || 0)) || 0 }));
    const subtotal = computed.reduce((s, i) => s + i.amount, 0);
    const taxable = Math.max(0, subtotal - (discount || 0));
    const taxAmount = Math.round((taxable * (taxRate || 0)) / 100);
    const total = taxable + taxAmount;
    const balance = total - (advance || 0);
    return { items: computed, subtotal, taxAmount, total, balance };
  };

  const setItems = (items: AccountLineItem[]) => {
    const r = recompute(items, form.discount, form.taxRate, form.advance);
    setForm({ ...form, ...r });
  };

  const submit = () => {
    if (!form.partyName.trim()) return toast.error("Party name required");
    if (form.items.length === 0 || form.items.every((i) => !i.description.trim()))
      return toast.error("Add at least one line item");

    const r = recompute(form.items, form.discount, form.taxRate, form.advance);
    const payload = { ...form, ...r };

    if (editing) {
      store.updateAccountDoc(editing.id, payload);
      toast.success(`${form.docType} updated`);
    } else {
      const number = form.number.trim() || store.nextDocNumber(form.docType);
      const saved = store.addAccountDoc({ ...payload, number, status: "Issued" });
      toast.success(`${form.docType} created: ${saved.number}`);
    }
    setOpen(false);
  };

  return (
    <>
      <PageHeader
        title="Accounts"
        description="Create invoices, vouchers and vehicle quotations"
      />

      <Tabs value={tab} onValueChange={(v) => setTab(v as AccountDocType)}>
        <TabsList>
          <TabsTrigger value="Invoice"><FileText className="h-4 w-4 mr-1" />Invoices</TabsTrigger>
          <TabsTrigger value="Voucher"><Receipt className="h-4 w-4 mr-1" />Vouchers</TabsTrigger>
          <TabsTrigger value="Quotation"><FileSignature className="h-4 w-4 mr-1" />Quotations</TabsTrigger>
        </TabsList>

        {(["Invoice", "Voucher", "Quotation"] as AccountDocType[]).map((t) => (
          <TabsContent key={t} value={t} className="space-y-3">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-3">
                <CardTitle className="text-base">{t}s</CardTitle>
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input className="pl-8 w-[220px]" placeholder={`Search ${t.toLowerCase()}s…`} value={q} onChange={(e) => setQ(e.target.value)} />
                  </div>
                  <Button size="sm" onClick={() => openNew(t)}><Plus className="h-4 w-4 mr-1" />New {t}</Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Number</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead>Party</TableHead>
                        <TableHead>Route</TableHead>
                        {t === "Voucher" && <TableHead>Kind</TableHead>}
                        <TableHead className="text-right">Total</TableHead>
                        <TableHead className="text-right">Balance</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {list.length === 0 ? (
                        <TableRow><TableCell colSpan={9} className="text-center text-muted-foreground py-10">No {t.toLowerCase()}s yet.</TableCell></TableRow>
                      ) : list.map((d) => (
                        <TableRow key={d.id}>
                          <TableCell className="font-medium">{d.number}</TableCell>
                          <TableCell>{d.date}</TableCell>
                          <TableCell>
                            {d.partyName}
                            {d.partyMobile && <div className="text-xs text-muted-foreground">{d.partyMobile}</div>}
                          </TableCell>
                          <TableCell className="text-xs">{d.pickup || "—"} → {d.drop || "—"}</TableCell>
                          {t === "Voucher" && <TableCell>{d.voucherKind}</TableCell>}
                          <TableCell className="text-right font-medium">{formatINR(d.total)}</TableCell>
                          <TableCell className="text-right">{formatINR(d.balance)}</TableCell>
                          <TableCell><Badge variant="outline">{d.status}</Badge></TableCell>
                          <TableCell className="text-right">
                            <Button variant="ghost" size="icon" onClick={() => setPrinting(d)} title="Print"><Printer className="h-4 w-4" /></Button>
                            <Button variant="ghost" size="icon" onClick={() => openEdit(d)} title="Edit"><FileSignature className="h-4 w-4" /></Button>
                            <Button variant="ghost" size="icon" onClick={() => {
                              if (confirm(`Delete ${d.number}?`)) { store.deleteAccountDoc(d.id); toast.success("Deleted"); }
                            }}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        ))}
      </Tabs>

      {/* Form Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing ? `Edit ${form.docType}` : `New ${form.docType}`}</DialogTitle></DialogHeader>
          <div className="grid gap-3">
            <div className="grid grid-cols-3 gap-3">
              <F label="Number"><Input placeholder="Auto if blank" value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value })} /></F>
              <F label="Date"><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></F>
              {form.docType === "Quotation" && (
                <F label="Valid Till"><Input type="date" value={form.validTill || ""} onChange={(e) => setForm({ ...form, validTill: e.target.value })} /></F>
              )}
              {form.docType === "Voucher" && (
                <>
                  <F label="Kind">
                    <Select value={form.voucherKind || "Receipt"} onValueChange={(v) => setForm({ ...form, voucherKind: v as VoucherKind })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {(["Receipt", "Payment", "Expense"] as VoucherKind[]).map((k) => <SelectItem key={k} value={k}>{k}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </F>
                  <F label="Payment Mode">
                    <Select value={form.paymentMode || "Cash"} onValueChange={(v) => setForm({ ...form, paymentMode: v as PaymentMode })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {(["Cash", "UPI", "Bank Transfer"] as PaymentMode[]).map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </F>
                </>
              )}
            </div>

            <div className="border-t pt-3 text-sm font-semibold">Party Details</div>
            <div className="grid grid-cols-2 gap-3">
              <F label="Party Name *">
                <div className="flex gap-2">
                  <Input className="flex-1" value={form.partyName} onChange={(e) => setForm({ ...form, partyName: e.target.value })} />
                  <Select onValueChange={(id) => {
                    const c = db.customers.find((x) => x.id === id);
                    if (c) setForm({ ...form, partyName: c.name, partyMobile: c.mobile, partyEmail: c.email });
                  }}>
                    <SelectTrigger className="w-[140px]"><SelectValue placeholder="From CRM" /></SelectTrigger>
                    <SelectContent>
                      {db.customers.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </F>
              <F label="Mobile"><Input value={form.partyMobile || ""} onChange={(e) => setForm({ ...form, partyMobile: e.target.value })} /></F>
              <F label="Email"><Input value={form.partyEmail || ""} onChange={(e) => setForm({ ...form, partyEmail: e.target.value })} /></F>
              <F label="GSTIN"><Input value={form.partyGstin || ""} onChange={(e) => setForm({ ...form, partyGstin: e.target.value })} maxLength={15} /></F>
              <F label="Address" className="col-span-2"><Textarea rows={2} value={form.partyAddress || ""} onChange={(e) => setForm({ ...form, partyAddress: e.target.value })} /></F>
            </div>

            <div className="border-t pt-3 text-sm font-semibold">Trip Details</div>
            <div className="grid grid-cols-4 gap-3">
              <F label="Pickup"><Input value={form.pickup || ""} onChange={(e) => setForm({ ...form, pickup: e.target.value })} /></F>
              <F label="Drop"><Input value={form.drop || ""} onChange={(e) => setForm({ ...form, drop: e.target.value })} /></F>
              <F label="From"><Input type="date" value={form.tripFrom || ""} onChange={(e) => setForm({ ...form, tripFrom: e.target.value })} /></F>
              <F label="To"><Input type="date" value={form.tripTo || ""} onChange={(e) => setForm({ ...form, tripTo: e.target.value })} /></F>
              <F label="Vehicle">
                <Select value={form.busId || "none"} onValueChange={(v) => setForm({ ...form, busId: v === "none" ? undefined : v })}>
                  <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">—</SelectItem>
                    {db.buses.map((b) => <SelectItem key={b.id} value={b.id}>{b.busNumber} ({b.type})</SelectItem>)}
                  </SelectContent>
                </Select>
              </F>
              <F label="Linked Booking">
                <Select value={form.bookingId || "none"} onValueChange={(v) => setForm({ ...form, bookingId: v === "none" ? undefined : v })}>
                  <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">—</SelectItem>
                    {db.bookings.map((b) => <SelectItem key={b.id} value={b.id}>{b.id}</SelectItem>)}
                  </SelectContent>
                </Select>
              </F>
            </div>

            <div className="border-t pt-3 text-sm font-semibold flex items-center justify-between">
              <span>Line Items</span>
              <Button size="sm" variant="outline" onClick={() => setItems([...form.items, blankItem()])}>
                <Plus className="h-4 w-4 mr-1" />Add Row
              </Button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-xs text-muted-foreground">
                  <tr><th className="text-left p-1">Description</th><th className="p-1">HSN</th><th className="p-1 w-20">Qty</th><th className="p-1 w-28">Rate</th><th className="p-1 w-28 text-right">Amount</th><th></th></tr>
                </thead>
                <tbody>
                  {form.items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="p-1"><Input value={it.description} onChange={(e) => { const x = [...form.items]; x[idx] = { ...it, description: e.target.value }; setItems(x); }} /></td>
                      <td className="p-1"><Input value={it.hsn || ""} maxLength={8} onChange={(e) => { const x = [...form.items]; x[idx] = { ...it, hsn: e.target.value }; setItems(x); }} /></td>
                      <td className="p-1"><Input type="number" min={0} value={it.qty} onChange={(e) => { const x = [...form.items]; x[idx] = { ...it, qty: Number(e.target.value) }; setItems(x); }} /></td>
                      <td className="p-1"><Input type="number" min={0} value={it.rate} onChange={(e) => { const x = [...form.items]; x[idx] = { ...it, rate: Number(e.target.value) }; setItems(x); }} /></td>
                      <td className="p-1 text-right font-medium tabular-nums">{formatINR(it.amount)}</td>
                      <td className="p-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setItems(form.items.filter((_, i) => i !== idx))}>
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-2 gap-3 border-t pt-3">
              <div className="grid gap-3">
                <F label="Notes"><Textarea rows={2} value={form.notes || ""} onChange={(e) => setForm({ ...form, notes: e.target.value })} maxLength={500} /></F>
                <F label="Terms & Conditions"><Textarea rows={3} value={form.terms || ""} onChange={(e) => setForm({ ...form, terms: e.target.value })} maxLength={800} /></F>
              </div>
              <div className="rounded-md border bg-muted/30 p-3 space-y-2 text-sm">
                <Row label="Subtotal" value={formatINR(form.subtotal)} />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Discount</span>
                  <Input className="w-28 h-8" type="number" value={form.discount} onChange={(e) => {
                    const v = Number(e.target.value);
                    const r = recompute(form.items, v, form.taxRate, form.advance);
                    setForm({ ...form, discount: v, ...r });
                  }} />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Tax / GST %</span>
                  <Input className="w-28 h-8" type="number" value={form.taxRate} onChange={(e) => {
                    const v = Number(e.target.value);
                    const r = recompute(form.items, form.discount, v, form.advance);
                    setForm({ ...form, taxRate: v, ...r });
                  }} />
                </div>
                <Row label="Tax Amount" value={formatINR(form.taxAmount)} />
                <Row label="Total" value={formatINR(form.total)} bold />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Advance</span>
                  <Input className="w-28 h-8" type="number" value={form.advance} onChange={(e) => {
                    const v = Number(e.target.value);
                    const r = recompute(form.items, form.discount, form.taxRate, v);
                    setForm({ ...form, advance: v, ...r });
                  }} />
                </div>
                <Row label="Balance Due" value={formatINR(form.balance)} bold />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={submit}>{editing ? "Save changes" : `Create ${form.docType}`}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Printable preview */}
      <PrintDialog doc={printing} onClose={() => setPrinting(null)} />
    </>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className={`flex items-center justify-between ${bold ? "font-semibold text-base border-t pt-1" : ""}`}>
      <span className={bold ? "" : "text-muted-foreground"}>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}

function F({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return <div className={`grid gap-1.5 ${className || ""}`}><Label className="text-xs">{label}</Label>{children}</div>;
}

function PrintDialog({ doc, onClose }: { doc: AccountDoc | null; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const handlePrint = () => {
    if (!ref.current) return;
    const w = window.open("", "_blank", "width=900,height=1100");
    if (!w) return;
    w.document.write(`<!doctype html><html><head><title>${doc?.number || "Document"}</title>
      <style>
        *{box-sizing:border-box;font-family:ui-sans-serif,system-ui,Arial,sans-serif;color:#0f172a}
        body{margin:0;padding:32px;background:#fff}
        .head{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #0f172a;padding-bottom:16px}
        .brand{font-size:22px;font-weight:800;letter-spacing:.5px;color:#0f172a}
        .brand small{display:block;font-weight:500;color:#64748b;font-size:12px;letter-spacing:.2px}
        .doctitle{text-align:right}
        .doctitle h1{margin:0;font-size:28px;color:#f59e0b;letter-spacing:1px}
        .meta{font-size:12px;color:#475569;margin-top:4px}
        .parties{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin:20px 0}
        .parties h3{margin:0 0 6px;font-size:11px;text-transform:uppercase;color:#64748b;letter-spacing:.6px}
        .parties .name{font-weight:700;font-size:15px}
        .trip{border:1px solid #e2e8f0;background:#f8fafc;border-radius:6px;padding:10px 14px;font-size:13px;display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:16px}
        .trip b{display:block;font-size:10px;color:#64748b;text-transform:uppercase;letter-spacing:.5px;font-weight:600}
        table{width:100%;border-collapse:collapse;margin-top:8px;font-size:13px}
        th{background:#0f172a;color:#fff;text-align:left;padding:8px 10px;font-weight:600;font-size:12px}
        td{padding:8px 10px;border-bottom:1px solid #e2e8f0}
        td.r,th.r{text-align:right}
        .totals{margin-top:14px;display:flex;justify-content:flex-end}
        .totals table{width:340px}
        .totals td{border-bottom:1px dashed #e2e8f0;padding:5px 8px}
        .totals .grand td{border-top:2px solid #0f172a;border-bottom:none;font-weight:800;font-size:15px;color:#0f172a;background:#fef3c7}
        .terms{margin-top:24px;font-size:11px;color:#475569;border-top:1px solid #e2e8f0;padding-top:12px;white-space:pre-line}
        .foot{margin-top:36px;display:flex;justify-content:space-between;font-size:11px;color:#475569}
        .sign{text-align:center}.sign hr{border:none;border-top:1px solid #0f172a;width:160px;margin:36px auto 4px}
        .stamp{display:inline-block;border:2px solid #16a34a;color:#16a34a;padding:4px 10px;border-radius:6px;font-weight:700;font-size:12px;letter-spacing:1px}
      </style></head><body>${ref.current.innerHTML}</body></html>`);
    w.document.close();
    setTimeout(() => { w.focus(); w.print(); }, 250);
  };

  if (!doc) return null;
  const title = doc.docType === "Voucher" ? `${doc.voucherKind || ""} Voucher` : doc.docType;

  return (
    <Dialog open={!!doc} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            <span>{title} — {doc.number}</span>
            <Button size="sm" onClick={handlePrint}><Printer className="h-4 w-4 mr-1" />Print / Save PDF</Button>
          </DialogTitle>
        </DialogHeader>
        <div ref={ref} className="bg-white text-slate-900 p-6 rounded-md border">
          <div className="head" style={{ display: "flex", justifyContent: "space-between", borderBottom: "3px solid #0f172a", paddingBottom: 12, marginBottom: 16 }}>
            <div>
              <div className="brand" style={{ fontSize: 22, fontWeight: 800 }}>TripDesk Travels</div>
              <small style={{ color: "#64748b", fontSize: 12 }}>Bus rental · Tours · Vehicle hire</small>
              <small style={{ color: "#64748b", fontSize: 12 }}>contact@tripdesk.in · +91 99999 00000</small>
            </div>
            <div style={{ textAlign: "right" }}>
              <h1 style={{ margin: 0, fontSize: 28, color: "#f59e0b" }}>{title.toUpperCase()}</h1>
              <div style={{ fontSize: 12, color: "#475569", marginTop: 4 }}>
                <div><b>No:</b> {doc.number}</div>
                <div><b>Date:</b> {doc.date}</div>
                {doc.validTill && <div><b>Valid till:</b> {doc.validTill}</div>}
              </div>
            </div>
          </div>

          <div className="parties" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24, margin: "16px 0" }}>
            <div>
              <h3 style={{ fontSize: 11, textTransform: "uppercase", color: "#64748b", margin: "0 0 4px" }}>Bill To</h3>
              <div className="name" style={{ fontWeight: 700, fontSize: 15 }}>{doc.partyName}</div>
              {doc.partyAddress && <div style={{ fontSize: 12, whiteSpace: "pre-line" }}>{doc.partyAddress}</div>}
              {doc.partyMobile && <div style={{ fontSize: 12 }}>📞 {doc.partyMobile}</div>}
              {doc.partyEmail && <div style={{ fontSize: 12 }}>✉ {doc.partyEmail}</div>}
              {doc.partyGstin && <div style={{ fontSize: 12 }}>GSTIN: {doc.partyGstin}</div>}
            </div>
            <div style={{ textAlign: "right" }}>
              <h3 style={{ fontSize: 11, textTransform: "uppercase", color: "#64748b", margin: "0 0 4px" }}>Status</h3>
              <div><span className="stamp" style={{ border: "2px solid #16a34a", color: "#16a34a", padding: "4px 10px", borderRadius: 6, fontWeight: 700, fontSize: 12 }}>{doc.status.toUpperCase()}</span></div>
              {doc.voucherKind && <div style={{ marginTop: 6, fontSize: 12 }}>{doc.voucherKind} · {doc.paymentMode}</div>}
            </div>
          </div>

          <div className="trip" style={{ border: "1px solid #e2e8f0", background: "#f8fafc", borderRadius: 6, padding: 10, fontSize: 13, display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 10, marginBottom: 12 }}>
            <div><b style={{ fontSize: 10, color: "#64748b", textTransform: "uppercase" }}>Pickup</b>{doc.pickup || "—"}</div>
            <div><b style={{ fontSize: 10, color: "#64748b", textTransform: "uppercase" }}>Drop</b>{doc.drop || "—"}</div>
            <div><b style={{ fontSize: 10, color: "#64748b", textTransform: "uppercase" }}>Trip From</b>{doc.tripFrom || "—"}</div>
            <div><b style={{ fontSize: 10, color: "#64748b", textTransform: "uppercase" }}>Trip To</b>{doc.tripTo || "—"}</div>
          </div>

          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr>
                <th style={{ background: "#0f172a", color: "#fff", padding: "8px 10px", textAlign: "left" }}>#</th>
                <th style={{ background: "#0f172a", color: "#fff", padding: "8px 10px", textAlign: "left" }}>Description</th>
                <th style={{ background: "#0f172a", color: "#fff", padding: "8px 10px", textAlign: "left" }}>HSN</th>
                <th style={{ background: "#0f172a", color: "#fff", padding: "8px 10px", textAlign: "right" }}>Qty</th>
                <th style={{ background: "#0f172a", color: "#fff", padding: "8px 10px", textAlign: "right" }}>Rate</th>
                <th style={{ background: "#0f172a", color: "#fff", padding: "8px 10px", textAlign: "right" }}>Amount</th>
              </tr>
            </thead>
            <tbody>
              {doc.items.map((i, idx) => (
                <tr key={idx}>
                  <td style={{ padding: "8px 10px", borderBottom: "1px solid #e2e8f0" }}>{idx + 1}</td>
                  <td style={{ padding: "8px 10px", borderBottom: "1px solid #e2e8f0" }}>{i.description}</td>
                  <td style={{ padding: "8px 10px", borderBottom: "1px solid #e2e8f0" }}>{i.hsn || "—"}</td>
                  <td style={{ padding: "8px 10px", borderBottom: "1px solid #e2e8f0", textAlign: "right" }}>{i.qty}</td>
                  <td style={{ padding: "8px 10px", borderBottom: "1px solid #e2e8f0", textAlign: "right" }}>{formatINR(i.rate)}</td>
                  <td style={{ padding: "8px 10px", borderBottom: "1px solid #e2e8f0", textAlign: "right" }}>{formatINR(i.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="totals" style={{ marginTop: 14, display: "flex", justifyContent: "flex-end" }}>
            <table style={{ width: 340 }}>
              <tbody>
                <tr><td style={{ padding: "5px 8px", color: "#475569" }}>Subtotal</td><td style={{ padding: "5px 8px", textAlign: "right" }}>{formatINR(doc.subtotal)}</td></tr>
                {doc.discount > 0 && <tr><td style={{ padding: "5px 8px", color: "#475569" }}>Discount</td><td style={{ padding: "5px 8px", textAlign: "right" }}>− {formatINR(doc.discount)}</td></tr>}
                <tr><td style={{ padding: "5px 8px", color: "#475569" }}>GST @ {doc.taxRate}%</td><td style={{ padding: "5px 8px", textAlign: "right" }}>{formatINR(doc.taxAmount)}</td></tr>
                <tr className="grand"><td style={{ padding: "8px", borderTop: "2px solid #0f172a", fontWeight: 800, background: "#fef3c7" }}>Grand Total</td><td style={{ padding: "8px", textAlign: "right", borderTop: "2px solid #0f172a", fontWeight: 800, background: "#fef3c7" }}>{formatINR(doc.total)}</td></tr>
                {doc.advance > 0 && <tr><td style={{ padding: "5px 8px", color: "#475569" }}>Advance Received</td><td style={{ padding: "5px 8px", textAlign: "right" }}>{formatINR(doc.advance)}</td></tr>}
                {doc.advance > 0 && <tr><td style={{ padding: "5px 8px", fontWeight: 700 }}>Balance Due</td><td style={{ padding: "5px 8px", textAlign: "right", fontWeight: 700 }}>{formatINR(doc.balance)}</td></tr>}
              </tbody>
            </table>
          </div>

          {doc.notes && <div style={{ marginTop: 16, fontSize: 12 }}><b>Notes:</b> {doc.notes}</div>}
          {doc.terms && <div className="terms" style={{ marginTop: 20, fontSize: 11, color: "#475569", borderTop: "1px solid #e2e8f0", paddingTop: 10, whiteSpace: "pre-line" }}><b>Terms & Conditions:</b><br />{doc.terms}</div>}

          <div className="foot" style={{ marginTop: 32, display: "flex", justifyContent: "space-between", fontSize: 11, color: "#475569" }}>
            <div>This is a computer-generated {doc.docType.toLowerCase()}.</div>
            <div className="sign" style={{ textAlign: "center" }}>
              <hr style={{ border: "none", borderTop: "1px solid #0f172a", width: 160, margin: "32px auto 4px" }} />
              Authorised Signatory
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
