import { useEffect, useState, useSyncExternalStore } from "react";

// ============== Types ==============
export type CustomerStatus = "Lead" | "Enquiry" | "Active" | "Inactive";
export type CustomerSource = "Walk-in" | "Phone Call" | "Referral" | "WhatsApp";
export type BookingStatus = "Created" | "Assigned" | "In Progress" | "Completed" | "Closed";
export type BookingType = "One-way" | "Round-trip" | "Package";
export type BusType = "AC Seater" | "Sleeper" | "Mini" | "Tempo Traveller";
export type BusAvailability = "Available" | "Booked" | "In Maintenance";
export type PaymentMode = "Cash" | "UPI" | "Bank Transfer";
export type FuelPaymentMode = "Cash" | "UPI" | "Credit" | "Company Account";
export type AvailabilityStatus = "Reserved" | "Running" | "Completed" | "Cancelled";

export interface Customer {
  id: string;
  name: string;
  mobile: string;
  email: string;
  status: CustomerStatus;
  source: CustomerSource;
  lastContactedDate?: string;
  followUpDate?: string;
  followUpNote?: string;
  followUpDone?: boolean;
  createdAt: string;
}

export interface EnquiryLog {
  id: string;
  customerId: string;
  date: string;
  routeFrom: string;
  routeTo: string;
  passengers: number;
  travelDate: string;
  notes: string;
}

export interface Vendor {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  createdAt: string;
}

export interface VehicleDocument {
  id: string;
  category: string;          // RC Book, Insurance, etc.
  label?: string;            // optional custom label
  name: string;              // file name
  type: string;              // mime
  dataUrl: string;
  uploadedAt: string;
  expiryDate?: string;
  reminderDays?: number;     // remind X days before expiry
}

export interface Bus {
  id: string;
  busNumber: string;
  type: BusType;
  capacity: number;
  vendorId: string;
  driverId?: string;
  availability: BusAvailability;
  maintenance: string;
  // Expiry tracking
  rcExpiry?: string;
  insuranceExpiry?: string;
  fitnessExpiry?: string;
  permitExpiry?: string;
  pollutionExpiry?: string;
  nextServiceDate?: string;
  // Misc
  tags?: string[];
  category?: string;
  images?: VehicleDocument[];
  documents?: VehicleDocument[];
  notes?: string;
}

export interface ExpenseItem {
  label: string;
  amount: number;
}

export interface Booking {
  id: string;
  customerId: string;
  tripDate: string;
  routeFrom: string;
  routeTo: string;
  busId: string;
  vendorId: string;
  type: BookingType;
  status: BookingStatus;
  notes: string;
  customerTotal: number;
  advance: number;
  paymentMode: PaymentMode;
  vendorCost: number;
  vendorPaid: number;
  diesel: number;
  driver: number;
  toll: number;
  others: ExpenseItem[];
  createdAt: string;
}

export interface DriverDocument {
  name: string;
  type: string;
  dataUrl: string;
  uploadedAt: string;
}

export interface Driver {
  id: string;
  name: string;
  mobile: string;
  altMobile?: string;
  address: string;
  dob?: string;
  joinedDate?: string;
  licenseNumber: string;
  licenseExpiry?: string;
  aadhaarNumber: string;
  emergencyContact?: string;
  notes: string;
  licenseDoc?: DriverDocument;
  aadhaarDoc?: DriverDocument;
  createdAt: string;
}

export interface RepairEntry {
  id: string;
  date: string;
  productName: string;
  productCode?: string;
  sparePartNumber?: string;
  quantity: number;
  cost: number;
  vendor?: string;
  mechanic?: string;
  notes?: string;
}

export interface MaintenanceRecord {
  id: string;
  busId: string;
  date: string;
  odometer?: number;
  serviceType: string;        // Routine, Engine, Tyre, Battery, Repair, Other
  serviceCenter?: string;
  mechanic?: string;
  garageName?: string;
  garageAddress?: string;
  contact?: string;
  // Engine oil
  oilChanged?: boolean;
  oilBrand?: string;
  oilCost?: number;
  nextOilChangeDate?: string;
  // Tyres
  tyreChanged?: boolean;
  tyreBrand?: string;
  tyreQty?: number;
  tyreCost?: number;
  nextTyreDate?: string;
  // Battery
  batteryChanged?: boolean;
  batteryBrand?: string;
  batteryWarranty?: string;
  batteryCost?: number;
  // Repairs
  repairs: RepairEntry[];
  // Expense
  totalAmount: number;
  paidBy?: string;            // Driver, Vendor, Company, Owner
  paymentMode?: PaymentMode;
  // Attachments
  attachments?: VehicleDocument[];
  notes?: string;
  createdAt: string;
}

export interface FuelEntry {
  id: string;
  busId: string;
  driverId?: string;
  date: string;
  time?: string;
  odometer?: number;
  litres: number;
  pricePerLitre: number;
  totalAmount: number;
  stationName?: string;
  stationAddress?: string;
  paymentMode: FuelPaymentMode;
  bill?: VehicleDocument;
  notes?: string;
  createdAt: string;
}

export type AccountDocType = "Invoice" | "Voucher" | "Quotation";
export type VoucherKind = "Payment" | "Receipt" | "Expense";

export interface AccountLineItem {
  description: string;
  hsn?: string;
  qty: number;
  rate: number;
  amount: number;
}

export interface AccountDoc {
  id: string;
  docType: AccountDocType;
  number: string;            // e.g. INV-2026-001
  date: string;              // ISO date
  validTill?: string;        // for quotations
  // Party
  partyName: string;
  partyAddress?: string;
  partyMobile?: string;
  partyGstin?: string;
  partyEmail?: string;
  // Trip ref
  bookingId?: string;
  busId?: string;
  pickup?: string;
  drop?: string;
  tripFrom?: string;
  tripTo?: string;
  // Money
  items: AccountLineItem[];
  subtotal: number;
  discount: number;
  taxRate: number;           // GST %
  taxAmount: number;
  total: number;
  advance: number;
  balance: number;
  // Voucher
  voucherKind?: VoucherKind;
  paymentMode?: PaymentMode;
  // Misc
  notes?: string;
  terms?: string;
  status: "Draft" | "Issued" | "Paid" | "Cancelled";
  createdAt: string;
}

export interface AvailabilityBooking {
  id: string;
  busId: string;
  driverId?: string;
  customerName: string;
  customerMobile: string;
  fromDate: string;     // ISO date
  fromTime?: string;
  toDate: string;
  toTime?: string;
  pickup: string;
  drop: string;
  destination?: string;
  tripType: string;
  days?: number;
  amount: number;
  advance: number;
  status: AvailabilityStatus;
  notes?: string;
  createdAt: string;
}

interface DB {
  customers: Customer[];
  enquiries: EnquiryLog[];
  vendors: Vendor[];
  buses: Bus[];
  bookings: Booking[];
  drivers: Driver[];
  maintenance: MaintenanceRecord[];
  fuel: FuelEntry[];
  availability: AvailabilityBooking[];
  accountDocs: AccountDoc[];
  bookingSeq: number;
  invoiceSeq: number;
  voucherSeq: number;
  quotationSeq: number;
}

const STORAGE_KEY = "tripcrm.db.v3";

const emptyDB: DB = {
  customers: [],
  enquiries: [],
  vendors: [],
  buses: [],
  bookings: [],
  drivers: [],
  maintenance: [],
  fuel: [],
  availability: [],
  accountDocs: [],
  bookingSeq: 0,
  invoiceSeq: 0,
  voucherSeq: 0,
  quotationSeq: 0,
};

let db: DB = emptyDB;
let loaded = false;
const listeners = new Set<() => void>();

function load(): DB {
  if (typeof window === "undefined") return emptyDB;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return seedData();
    return { ...emptyDB, ...JSON.parse(raw) };
  } catch {
    return emptyDB;
  }
}

function persist() {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch (e) {
    console.error("Storage write failed", e);
  }
  listeners.forEach((l) => l());
}

function ensureLoaded() {
  if (!loaded && typeof window !== "undefined") {
    db = load();
    loaded = true;
  }
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function getSnapshot(): DB {
  ensureLoaded();
  return db;
}

function getServerSnapshot(): DB {
  return emptyDB;
}

export function useDB(): DB {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function useHydrated() {
  const [h, setH] = useState(false);
  useEffect(() => setH(true), []);
  return h;
}

export function uid() {
  return Math.random().toString(36).slice(2, 10);
}

function nextBookingId(): string {
  db.bookingSeq = (db.bookingSeq || 0) + 1;
  const year = new Date().getFullYear();
  return `TRP-${year}-${String(db.bookingSeq).padStart(3, "0")}`;
}

// ============== CRUD ==============
export const store = {
  // Customers
  addCustomer(data: Omit<Customer, "id" | "createdAt">) {
    ensureLoaded();
    const c: Customer = { ...data, id: uid(), createdAt: new Date().toISOString() };
    db.customers.push(c); persist(); return c;
  },
  updateCustomer(id: string, patch: Partial<Customer>) {
    ensureLoaded();
    db.customers = db.customers.map((c) => (c.id === id ? { ...c, ...patch } : c));
    persist();
  },
  deleteCustomer(id: string) {
    ensureLoaded();
    db.customers = db.customers.filter((c) => c.id !== id);
    db.enquiries = db.enquiries.filter((e) => e.customerId !== id);
    persist();
  },

  addEnquiry(data: Omit<EnquiryLog, "id">) {
    ensureLoaded();
    const e: EnquiryLog = { ...data, id: uid() };
    db.enquiries.push(e);
    db.customers = db.customers.map((c) =>
      c.id === data.customerId ? { ...c, lastContactedDate: data.date } : c,
    );
    persist(); return e;
  },
  deleteEnquiry(id: string) {
    ensureLoaded();
    db.enquiries = db.enquiries.filter((e) => e.id !== id);
    persist();
  },

  addVendor(data: Omit<Vendor, "id" | "createdAt">) {
    ensureLoaded();
    const v: Vendor = { ...data, id: uid(), createdAt: new Date().toISOString() };
    db.vendors.push(v); persist(); return v;
  },
  updateVendor(id: string, patch: Partial<Vendor>) {
    ensureLoaded();
    db.vendors = db.vendors.map((v) => (v.id === id ? { ...v, ...patch } : v));
    persist();
  },
  deleteVendor(id: string) {
    ensureLoaded();
    db.vendors = db.vendors.filter((v) => v.id !== id);
    persist();
  },

  addBus(data: Omit<Bus, "id">) {
    ensureLoaded();
    const b: Bus = { ...data, id: uid() };
    db.buses.push(b); persist(); return b;
  },
  updateBus(id: string, patch: Partial<Bus>) {
    ensureLoaded();
    db.buses = db.buses.map((b) => (b.id === id ? { ...b, ...patch } : b));
    persist();
  },
  deleteBus(id: string) {
    ensureLoaded();
    db.buses = db.buses.filter((b) => b.id !== id);
    db.maintenance = db.maintenance.filter((m) => m.busId !== id);
    db.fuel = db.fuel.filter((f) => f.busId !== id);
    db.availability = db.availability.filter((a) => a.busId !== id);
    persist();
  },

  addBooking(data: Omit<Booking, "id" | "createdAt">) {
    ensureLoaded();
    const id = nextBookingId();
    const b: Booking = { ...data, id, createdAt: new Date().toISOString() };
    db.bookings.push(b); persist(); return b;
  },
  updateBooking(id: string, patch: Partial<Booking>) {
    ensureLoaded();
    db.bookings = db.bookings.map((b) => (b.id === id ? { ...b, ...patch } : b));
    persist();
  },
  deleteBooking(id: string) {
    ensureLoaded();
    db.bookings = db.bookings.filter((b) => b.id !== id);
    persist();
  },

  addDriver(data: Omit<Driver, "id" | "createdAt">) {
    ensureLoaded();
    const d: Driver = { ...data, id: uid(), createdAt: new Date().toISOString() };
    db.drivers.push(d); persist(); return d;
  },
  updateDriver(id: string, patch: Partial<Driver>) {
    ensureLoaded();
    db.drivers = db.drivers.map((d) => (d.id === id ? { ...d, ...patch } : d));
    persist();
  },
  deleteDriver(id: string) {
    ensureLoaded();
    db.drivers = db.drivers.filter((d) => d.id !== id);
    db.buses = db.buses.map((b) => (b.driverId === id ? { ...b, driverId: undefined } : b));
    persist();
  },

  // Maintenance
  addMaintenance(data: Omit<MaintenanceRecord, "id" | "createdAt">) {
    ensureLoaded();
    const m: MaintenanceRecord = { ...data, id: uid(), createdAt: new Date().toISOString() };
    db.maintenance.push(m); persist(); return m;
  },
  updateMaintenance(id: string, patch: Partial<MaintenanceRecord>) {
    ensureLoaded();
    db.maintenance = db.maintenance.map((m) => (m.id === id ? { ...m, ...patch } : m));
    persist();
  },
  deleteMaintenance(id: string) {
    ensureLoaded();
    db.maintenance = db.maintenance.filter((m) => m.id !== id);
    persist();
  },

  // Fuel
  addFuel(data: Omit<FuelEntry, "id" | "createdAt">) {
    ensureLoaded();
    const f: FuelEntry = { ...data, id: uid(), createdAt: new Date().toISOString() };
    db.fuel.push(f); persist(); return f;
  },
  updateFuel(id: string, patch: Partial<FuelEntry>) {
    ensureLoaded();
    db.fuel = db.fuel.map((f) => (f.id === id ? { ...f, ...patch } : f));
    persist();
  },
  deleteFuel(id: string) {
    ensureLoaded();
    db.fuel = db.fuel.filter((f) => f.id !== id);
    persist();
  },

  // Availability
  addAvailability(data: Omit<AvailabilityBooking, "id" | "createdAt">) {
    ensureLoaded();
    const a: AvailabilityBooking = { ...data, id: uid(), createdAt: new Date().toISOString() };
    db.availability.push(a); persist(); return a;
  },
  updateAvailability(id: string, patch: Partial<AvailabilityBooking>) {
    ensureLoaded();
    db.availability = db.availability.map((a) => (a.id === id ? { ...a, ...patch } : a));
    persist();
  },
  deleteAvailability(id: string) {
    ensureLoaded();
    db.availability = db.availability.filter((a) => a.id !== id);
    persist();
  },

  // Accounts (invoice / voucher / quotation)
  nextDocNumber(docType: AccountDocType): string {
    ensureLoaded();
    const year = new Date().getFullYear();
    const prefix = docType === "Invoice" ? "INV" : docType === "Voucher" ? "VCH" : "QTN";
    const key = docType === "Invoice" ? "invoiceSeq" : docType === "Voucher" ? "voucherSeq" : "quotationSeq";
    db[key] = (db[key] || 0) + 1;
    persist();
    return `${prefix}-${year}-${String(db[key]).padStart(3, "0")}`;
  },
  addAccountDoc(data: Omit<AccountDoc, "id" | "createdAt">) {
    ensureLoaded();
    const doc: AccountDoc = { ...data, id: uid(), createdAt: new Date().toISOString() };
    db.accountDocs.push(doc); persist(); return doc;
  },
  updateAccountDoc(id: string, patch: Partial<AccountDoc>) {
    ensureLoaded();
    db.accountDocs = db.accountDocs.map((d) => (d.id === id ? { ...d, ...patch } : d));
    persist();
  },
  deleteAccountDoc(id: string) {
    ensureLoaded();
    db.accountDocs = db.accountDocs.filter((d) => d.id !== id);
    persist();
  },

  resetAll() {
    db = { ...emptyDB };
    persist();
  },
};

// ============== Derived helpers ==============
export function bookingTotalExpenses(b: Booking): number {
  const others = (b.others || []).reduce((s, x) => s + (Number(x.amount) || 0), 0);
  return (Number(b.diesel) || 0) + (Number(b.driver) || 0) + (Number(b.toll) || 0) + others;
}
export function bookingProfit(b: Booking): number {
  return Number(b.customerTotal || 0) - (Number(b.vendorCost || 0) + bookingTotalExpenses(b));
}
export function customerBalance(b: Booking): number {
  return Number(b.customerTotal || 0) - Number(b.advance || 0);
}
export function vendorPending(b: Booking): number {
  return Number(b.vendorCost || 0) - Number(b.vendorPaid || 0);
}

// Days until a date (negative if past). Returns null if missing.
export function daysUntil(dateStr?: string): number | null {
  if (!dateStr) return null;
  const d = new Date(dateStr + "T00:00:00").getTime();
  if (Number.isNaN(d)) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((d - today.getTime()) / 86400000);
}

export type ExpiryAlert = {
  id: string;
  kind: string;
  refType: "Vehicle" | "Driver" | "Document";
  refId: string;
  refLabel: string;
  date: string;
  daysLeft: number;
};

const ALERT_WINDOW_DAYS = 90;

export function collectExpiryAlerts(d: DB): ExpiryAlert[] {
  const out: ExpiryAlert[] = [];
  const push = (kind: string, refType: ExpiryAlert["refType"], refId: string, refLabel: string, date?: string) => {
    const days = daysUntil(date);
    if (date && days !== null && days <= ALERT_WINDOW_DAYS) {
      out.push({ id: `${refType}-${refId}-${kind}`, kind, refType, refId, refLabel, date: date!, daysLeft: days });
    }
  };
  for (const b of d.buses) {
    push("RC", "Vehicle", b.id, b.busNumber, b.rcExpiry);
    push("Insurance", "Vehicle", b.id, b.busNumber, b.insuranceExpiry);
    push("Fitness", "Vehicle", b.id, b.busNumber, b.fitnessExpiry);
    push("Permit", "Vehicle", b.id, b.busNumber, b.permitExpiry);
    push("Pollution", "Vehicle", b.id, b.busNumber, b.pollutionExpiry);
    push("Service Due", "Vehicle", b.id, b.busNumber, b.nextServiceDate);
    for (const doc of b.documents || []) {
      push(doc.category, "Document", `${b.id}-${doc.id}`, `${b.busNumber} · ${doc.category}`, doc.expiryDate);
    }
  }
  for (const dr of d.drivers) {
    push("License", "Driver", dr.id, dr.name, dr.licenseExpiry);
  }
  return out.sort((a, b) => a.daysLeft - b.daysLeft);
}

// Check if bus is booked in a date range (inclusive)
export function isBusBookedInRange(d: DB, busId: string, fromDate: string, toDate: string): boolean {
  return d.availability.some((a) => {
    if (a.busId !== busId) return false;
    if (a.status === "Cancelled" || a.status === "Completed") return false;
    return !(a.toDate < fromDate || a.fromDate > toDate);
  });
}

// ============== Seed data ==============
function seedData(): DB {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const addDays = (n: number) => new Date(now.getTime() + n * 86400000).toISOString().slice(0, 10);
  const tomorrow = addDays(1);
  const yesterday = addDays(-1);

  const fresh: DB = {
    customers: [
      { id: "c1", name: "Ramesh Kumar", mobile: "9876543210", email: "ramesh@example.com",
        status: "Active", source: "Referral", lastContactedDate: yesterday,
        followUpDate: today, followUpNote: "Confirm Hyderabad trip", followUpDone: false,
        createdAt: now.toISOString() },
      { id: "c2", name: "Priya Sharma", mobile: "9123456780", email: "priya@example.com",
        status: "Lead", source: "WhatsApp", followUpDate: tomorrow,
        followUpNote: "Send package quote", followUpDone: false, createdAt: now.toISOString() },
      { id: "c3", name: "Anil Travels", mobile: "9988776655", email: "anil@travels.com",
        status: "Enquiry", source: "Phone Call", createdAt: now.toISOString() },
    ],
    enquiries: [
      { id: "e1", customerId: "c1", date: yesterday, routeFrom: "Bangalore", routeTo: "Hyderabad",
        passengers: 35, travelDate: tomorrow, notes: "Weekend trip, AC Sleeper preferred" },
    ],
    vendors: [
      { id: "v1", name: "SR Travels", phone: "9001112233", email: "sr@travels.com",
        address: "Bangalore", notes: "", createdAt: now.toISOString() },
      { id: "v2", name: "Speed Coach", phone: "9002223344", email: "speed@coach.com",
        address: "Hyderabad", notes: "", createdAt: now.toISOString() },
    ],
    buses: [
      { id: "b1", busNumber: "KA-01-AB-1234", type: "AC Seater", capacity: 40, vendorId: "v1",
        driverId: "d1", availability: "Available", maintenance: "",
        rcExpiry: addDays(180), insuranceExpiry: addDays(25), fitnessExpiry: addDays(60),
        permitExpiry: addDays(200), pollutionExpiry: addDays(10), nextServiceDate: addDays(15),
        documents: [], images: [] },
      { id: "b2", busNumber: "KA-02-CD-5678", type: "Sleeper", capacity: 32, vendorId: "v1",
        driverId: "d2", availability: "Booked", maintenance: "",
        rcExpiry: addDays(400), insuranceExpiry: addDays(120), fitnessExpiry: addDays(45),
        permitExpiry: addDays(80), documents: [], images: [] },
      { id: "b3", busNumber: "TS-09-EF-9012", type: "Tempo Traveller", capacity: 14, vendorId: "v2",
        availability: "In Maintenance", maintenance: "Engine service due",
        rcExpiry: addDays(-5), insuranceExpiry: addDays(40), documents: [], images: [] },
    ],
    bookings: [
      { id: "TRP-2026-001", customerId: "c1", tripDate: today, routeFrom: "Bangalore", routeTo: "Hyderabad",
        busId: "b2", vendorId: "v1", type: "Round-trip", status: "In Progress", notes: "Group of 30",
        customerTotal: 45000, advance: 20000, paymentMode: "UPI",
        vendorCost: 30000, vendorPaid: 15000,
        diesel: 6000, driver: 1500, toll: 800, others: [], createdAt: now.toISOString() },
    ],
    drivers: [
      { id: "d1", name: "Suresh Naik", mobile: "9845012345", address: "Yelahanka, Bangalore",
        joinedDate: "2024-02-10", licenseNumber: "KA0120230012345", licenseExpiry: addDays(120),
        aadhaarNumber: "1234 5678 9012", emergencyContact: "9845099999",
        notes: "Heavy vehicle, 8+ yrs experience", createdAt: now.toISOString() },
      { id: "d2", name: "Mahesh Reddy", mobile: "9900112233", address: "Madhapur, Hyderabad",
        joinedDate: "2023-06-01", licenseNumber: "TS0920220098765", licenseExpiry: addDays(20),
        aadhaarNumber: "9876 5432 1098", notes: "", createdAt: now.toISOString() },
    ],
    maintenance: [
      { id: "m1", busId: "b1", date: addDays(-12), odometer: 84500,
        serviceType: "Routine", garageName: "Sai Auto Works", mechanic: "Ravi",
        oilChanged: true, oilBrand: "Castrol CRB", oilCost: 3200, nextOilChangeDate: addDays(75),
        repairs: [], totalAmount: 4800, paidBy: "Company", paymentMode: "UPI",
        createdAt: now.toISOString() },
    ],
    fuel: [
      { id: "f1", busId: "b1", driverId: "d1", date: addDays(-3), odometer: 84800,
        litres: 60, pricePerLitre: 92, totalAmount: 5520,
        stationName: "HP Pump · Hebbal", paymentMode: "Company Account",
        createdAt: now.toISOString() },
      { id: "f2", busId: "b1", driverId: "d1", date: today, odometer: 85200,
        litres: 55, pricePerLitre: 93, totalAmount: 5115,
        stationName: "IOC · Yeshwantpur", paymentMode: "Cash",
        createdAt: now.toISOString() },
    ],
    availability: [
      { id: "a1", busId: "b2", driverId: "d2", customerName: "Ramesh Kumar", customerMobile: "9876543210",
        fromDate: today, toDate: addDays(1), pickup: "Bangalore", drop: "Hyderabad",
        tripType: "Round-trip", days: 2, amount: 45000, advance: 20000, status: "Running",
        createdAt: now.toISOString() },
    ],
    accountDocs: [],
    bookingSeq: 1,
    invoiceSeq: 0,
    voucherSeq: 0,
    quotationSeq: 0,
  };
  db = fresh;
  if (typeof window !== "undefined") localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
  return fresh;
}
