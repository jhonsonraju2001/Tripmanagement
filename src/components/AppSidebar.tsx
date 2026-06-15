import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Users,
  Calendar,
  Building2,
  Bus,
  Wallet,
  BarChart3,
  UserCog,
  Wrench,
  Fuel,
  CalendarSearch,
  FileText,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
} from "@/components/ui/sidebar";

const mainItems = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard },
  { title: "Customers (CRM)", url: "/customers", icon: Users },
  { title: "Bookings", url: "/bookings", icon: Calendar },
  { title: "Vehicle Availability", url: "/availability", icon: CalendarSearch },
  { title: "Vendors", url: "/vendors", icon: Building2 },
  { title: "Fleet", url: "/buses", icon: Bus },
  { title: "Drivers", url: "/drivers", icon: UserCog },
  { title: "Maintenance", url: "/maintenance", icon: Wrench },
  { title: "Fuel", url: "/fuel", icon: Fuel },
  { title: "Accounting", url: "/accounting", icon: Wallet },
  { title: "Accounts (Invoice/Voucher)", url: "/accounts", icon: FileText },
  { title: "Reports", url: "/reports", icon: BarChart3 },
];

export function AppSidebar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isActive = (url: string) =>
    url === "/" ? pathname === "/" : pathname === url || pathname.startsWith(url + "/");

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border">
        <div className="flex items-center gap-2 px-2 py-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-accent text-accent-foreground font-bold">
            T
          </div>
          <div className="flex flex-col group-data-[collapsible=icon]:hidden">
            <span className="text-sm font-semibold text-sidebar-foreground">TripDesk</span>
            <span className="text-xs text-sidebar-foreground/60">Trip & Vendor CRM</span>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Main</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {mainItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild isActive={isActive(item.url)} tooltip={item.title}>
                    <Link to={item.url} className="flex items-center gap-2">
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border">
        <div className="px-2 py-2 text-xs text-sidebar-foreground/60 group-data-[collapsible=icon]:hidden">
          v1.0 · Internal
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
