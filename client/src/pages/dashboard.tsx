import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  Clock,
  Users,
  Briefcase,
  DollarSign,
  FileText,
  TrendingUp,
  AlertCircle,
} from "lucide-react";
import type { Client, Case, TimeEntry, Invoice } from "@shared/schema";
import { format } from "date-fns";

export default function DashboardPage() {
  const { data: clients, isLoading: clientsLoading } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  const { data: cases, isLoading: casesLoading } = useQuery<Case[]>({
    queryKey: ["/api/cases"],
  });

  const { data: timeEntries, isLoading: timeLoading } = useQuery<TimeEntry[]>({
    queryKey: ["/api/time-entries"],
  });

  const { data: invoices, isLoading: invoicesLoading } = useQuery<Invoice[]>({
    queryKey: ["/api/invoices"],
  });

  const isLoading = clientsLoading || casesLoading || timeLoading || invoicesLoading;

  const totalHours = timeEntries?.reduce(
    (sum, entry) => sum + parseFloat(entry.hours || "0"),
    0
  ) || 0;

  const totalRevenue = invoices
    ?.filter((inv) => inv.status === "paid")
    .reduce((sum, inv) => sum + parseFloat(inv.totalAmount || "0"), 0) || 0;

  const pendingInvoices = invoices?.filter(
    (inv) => inv.status === "sent" || inv.status === "overdue"
  ).length || 0;

  const activeCases = cases?.filter((c) => c.status === "active").length || 0;

  const stats = [
    {
      title: "Total Clients",
      value: clients?.length || 0,
      icon: Users,
      color: "text-blue-500",
      bgColor: "bg-blue-500/10",
    },
    {
      title: "Active Cases",
      value: activeCases,
      icon: Briefcase,
      color: "text-emerald-500",
      bgColor: "bg-emerald-500/10",
    },
    {
      title: "Hours This Month",
      value: totalHours.toFixed(1),
      icon: Clock,
      color: "text-amber-500",
      bgColor: "bg-amber-500/10",
    },
    {
      title: "Revenue",
      value: `$${totalRevenue.toLocaleString()}`,
      icon: DollarSign,
      color: "text-green-500",
      bgColor: "bg-green-500/10",
    },
  ];

  const recentTimeEntries = timeEntries?.slice(0, 5) || [];
  const overdueInvoices = invoices?.filter((inv) => inv.status === "overdue") || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="text-muted-foreground">
          Welcome back. Here's an overview of your practice.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat, index) => (
          <Card key={index} data-testid={`stat-card-${index}`}>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">{stat.title}</p>
                  {isLoading ? (
                    <Skeleton className="h-8 w-20 mt-1" />
                  ) : (
                    <p className="text-2xl font-bold mt-1">{stat.value}</p>
                  )}
                </div>
                <div className={`h-12 w-12 rounded-lg ${stat.bgColor} flex items-center justify-center`}>
                  <stat.icon className={`h-6 w-6 ${stat.color}`} />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card data-testid="card-recent-time">
          <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4">
            <CardTitle className="text-lg">Recent Time Entries</CardTitle>
            <Clock className="h-5 w-5 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-3">
                {[...Array(5)].map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : recentTimeEntries.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Clock className="h-10 w-10 mx-auto mb-3 opacity-50" />
                <p>No time entries yet</p>
                <p className="text-sm">Start tracking time on your cases</p>
              </div>
            ) : (
              <div className="space-y-3">
                {recentTimeEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                    data-testid={`time-entry-${entry.id}`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-medium truncate">{entry.description}</p>
                      <p className="text-sm text-muted-foreground">
                        {format(new Date(entry.date), "MMM d, yyyy")}
                      </p>
                    </div>
                    <Badge variant="secondary">{entry.hours}h</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card data-testid="card-pending-invoices">
          <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4">
            <CardTitle className="text-lg">Pending Invoices</CardTitle>
            <FileText className="h-5 w-5 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-3">
                {[...Array(5)].map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : pendingInvoices === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <FileText className="h-10 w-10 mx-auto mb-3 opacity-50" />
                <p>No pending invoices</p>
                <p className="text-sm">All invoices are up to date</p>
              </div>
            ) : (
              <div className="space-y-3">
                {invoices
                  ?.filter((inv) => inv.status === "sent" || inv.status === "overdue")
                  .slice(0, 5)
                  .map((invoice) => (
                    <div
                      key={invoice.id}
                      className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                      data-testid={`invoice-item-${invoice.id}`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">#{invoice.invoiceNumber}</p>
                        <p className="text-sm text-muted-foreground">
                          ${parseFloat(invoice.totalAmount || "0").toLocaleString()}
                        </p>
                      </div>
                      <Badge
                        variant={invoice.status === "overdue" ? "destructive" : "secondary"}
                      >
                        {invoice.status}
                      </Badge>
                    </div>
                  ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {overdueInvoices.length > 0 && (
        <Card className="border-destructive/50 bg-destructive/5" data-testid="card-overdue-alert">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <AlertCircle className="h-5 w-5 text-destructive" />
              <div>
                <p className="font-medium">
                  {overdueInvoices.length} Overdue Invoice{overdueInvoices.length > 1 ? "s" : ""}
                </p>
                <p className="text-sm text-muted-foreground">
                  Total outstanding: $
                  {overdueInvoices
                    .reduce((sum, inv) => sum + parseFloat(inv.totalAmount || "0"), 0)
                    .toLocaleString()}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
