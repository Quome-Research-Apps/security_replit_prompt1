import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  Clock,
  FileText,
  BarChart3,
  Shield,
  Users,
  Zap,
  CheckCircle,
} from "lucide-react";

const features = [
  {
    icon: Clock,
    title: "Real-Time Time Tracking",
    description:
      "Track billable hours with precision using multiple simultaneous timers. Never miss a minute of work.",
  },
  {
    icon: FileText,
    title: "Professional Invoicing",
    description:
      "Generate professional invoices instantly from tracked time entries with complete audit trails.",
  },
  {
    icon: BarChart3,
    title: "Analytics Dashboard",
    description:
      "Gain insights into firm performance with comprehensive revenue and profitability analytics.",
  },
  {
    icon: Shield,
    title: "Role-Based Access",
    description:
      "Secure access control with Admin, Attorney, and Paralegal roles for complete data protection.",
  },
  {
    icon: Users,
    title: "Client Management",
    description:
      "Manage all your clients and their cases in one centralized, easy-to-navigate system.",
  },
  {
    icon: Zap,
    title: "Fast & Efficient",
    description:
      "Built for speed and reliability so your team can focus on practicing law, not fighting software.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      <header className="fixed top-0 left-0 right-0 z-50 backdrop-blur-sm bg-background/80 border-b">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary">
              <FileText className="h-5 w-5 text-primary-foreground" />
            </div>
            <span className="font-semibold text-lg">LegalFlow</span>
          </div>
          <div className="flex items-center gap-4">
            <ThemeToggle />
            <a href="/api/login">
              <Button data-testid="button-login">Sign In</Button>
            </a>
          </div>
        </div>
      </header>

      <main className="pt-16">
        <section className="py-20 md:py-32">
          <div className="container mx-auto px-4">
            <div className="max-w-4xl mx-auto text-center">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary text-sm font-medium mb-8">
                <CheckCircle className="h-4 w-4" />
                Trusted by leading law firms
              </div>
              <h1 className="font-serif text-4xl md:text-6xl font-bold tracking-tight mb-6">
                Legal Practice Management,{" "}
                <span className="text-primary">Simplified</span>
              </h1>
              <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
                Streamline your law firm's operations with comprehensive time
                tracking, client billing, and insightful analytics. Focus on
                what matters—practicing law.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <a href="/api/login">
                  <Button size="lg" className="w-full sm:w-auto" data-testid="button-get-started">
                    Get Started Free
                  </Button>
                </a>
              </div>
              <p className="mt-4 text-sm text-muted-foreground">
                Free forever plan available. No credit card required.
              </p>
            </div>
          </div>
        </section>

        <section className="py-20 bg-card/50">
          <div className="container mx-auto px-4">
            <div className="text-center mb-16">
              <h2 className="font-serif text-3xl md:text-4xl font-bold mb-4">
                Everything Your Firm Needs
              </h2>
              <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
                A complete suite of tools designed specifically for legal
                professionals to manage their practice efficiently.
              </p>
            </div>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
              {features.map((feature, index) => (
                <Card
                  key={index}
                  className="hover-elevate border-0 bg-card shadow-sm"
                  data-testid={`card-feature-${index}`}
                >
                  <CardContent className="p-6">
                    <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                      <feature.icon className="h-6 w-6 text-primary" />
                    </div>
                    <h3 className="font-semibold text-lg mb-2">
                      {feature.title}
                    </h3>
                    <p className="text-muted-foreground text-sm">
                      {feature.description}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section className="py-20">
          <div className="container mx-auto px-4">
            <div className="max-w-3xl mx-auto text-center">
              <h2 className="font-serif text-3xl md:text-4xl font-bold mb-6">
                Ready to Transform Your Practice?
              </h2>
              <p className="text-muted-foreground text-lg mb-8">
                Join thousands of legal professionals who have streamlined their
                practice with LegalFlow.
              </p>
              <a href="/api/login">
                <Button size="lg" data-testid="button-start-now">
                  Start Now — It's Free
                </Button>
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t py-8">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary">
                <FileText className="h-4 w-4 text-primary-foreground" />
              </div>
              <span className="font-medium">LegalFlow</span>
            </div>
            <p className="text-sm text-muted-foreground">
              &copy; {new Date().getFullYear()} LegalFlow. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
