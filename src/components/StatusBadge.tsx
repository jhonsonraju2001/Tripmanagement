import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { BookingStatus, BusAvailability, CustomerStatus } from "@/lib/store";

const customerColors: Record<CustomerStatus, string> = {
  Lead: "bg-info/15 text-info border-info/30",
  Enquiry: "bg-warning/15 text-warning-foreground border-warning/30",
  Active: "bg-success/15 text-success border-success/30",
  Inactive: "bg-muted text-muted-foreground border-border",
};

const bookingColors: Record<BookingStatus, string> = {
  Created: "bg-muted text-muted-foreground border-border",
  Assigned: "bg-info/15 text-info border-info/30",
  "In Progress": "bg-warning/20 text-warning-foreground border-warning/30",
  Completed: "bg-success/15 text-success border-success/30",
  Closed: "bg-primary/10 text-primary border-primary/30",
};

const busColors: Record<BusAvailability, string> = {
  Available: "bg-success/15 text-success border-success/30",
  Booked: "bg-info/15 text-info border-info/30",
  "In Maintenance": "bg-destructive/15 text-destructive border-destructive/30",
};

export function CustomerStatusBadge({ status }: { status: CustomerStatus }) {
  return (
    <Badge variant="outline" className={cn("font-medium", customerColors[status])}>
      {status}
    </Badge>
  );
}
export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  return (
    <Badge variant="outline" className={cn("font-medium", bookingColors[status])}>
      {status}
    </Badge>
  );
}
export function BusStatusBadge({ status }: { status: BusAvailability }) {
  return (
    <Badge variant="outline" className={cn("font-medium", busColors[status])}>
      {status}
    </Badge>
  );
}
