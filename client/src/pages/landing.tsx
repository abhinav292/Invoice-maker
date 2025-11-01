import { FileText, DollarSign, FileCode, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <FileText className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight">InvoiceHub</h1>
                <p className="text-xs text-muted-foreground">Professional Invoicing</p>
              </div>
            </div>
            <Button asChild data-testid="button-login">
              <a href="/api/login">Log In</a>
            </Button>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-4xl font-bold tracking-tight sm:text-5xl md:text-6xl">
              Professional Invoicing
              <span className="block text-primary">Made Simple</span>
            </h2>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground leading-relaxed">
              Create, manage, and customize professional invoices with advanced tax calculation,
              customizable letterhead templates, and comprehensive financial reporting.
            </p>
            <div className="mt-8">
              <Button asChild size="lg" data-testid="button-get-started">
                <a href="/api/login">
                  Get Started
                </a>
              </Button>
            </div>
          </div>

          <div className="mt-20 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader>
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <FileText className="h-6 w-6" />
                </div>
                <CardTitle className="mt-4">Custom Templates</CardTitle>
                <CardDescription>
                  Upload and manage HTML letterhead templates for branded invoices
                </CardDescription>
              </CardHeader>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <DollarSign className="h-6 w-6" />
                </div>
                <CardTitle className="mt-4">Smart Tax Calculation</CardTitle>
                <CardDescription>
                  Automatic GST, TDS, and custom tax calculations with dual input modes
                </CardDescription>
              </CardHeader>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <FileCode className="h-6 w-6" />
                </div>
                <CardTitle className="mt-4">Sequential Numbering</CardTitle>
                <CardDescription>
                  Automated invoice numbering with customizable prefixes
                </CardDescription>
              </CardHeader>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Zap className="h-6 w-6" />
                </div>
                <CardTitle className="mt-4">PDF Export</CardTitle>
                <CardDescription>
                  Export professional PDFs with your custom letterhead styling
                </CardDescription>
              </CardHeader>
            </Card>
          </div>
        </section>
      </main>
    </div>
  );
}
