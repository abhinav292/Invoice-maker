import { useEffect, useRef } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useQuery } from "@tanstack/react-query";
import { useRoute, Link } from "wouter";
import { ArrowLeft, Edit, Download, Printer } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import type { Invoice, LineItem, Template } from "@shared/schema";
import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";

export default function InvoiceView() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [, params] = useRoute("/invoices/:id");
  const invoiceRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      toast({
        title: "Unauthorized",
        description: "You are logged out. Logging in again...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
      return;
    }
  }, [isAuthenticated, authLoading, toast]);

  const { data: invoice, isLoading } = useQuery<Invoice & { lineItems: LineItem[]; template?: Template }>({
    queryKey: ["/api/invoices", params?.id],
    enabled: isAuthenticated && !!params?.id,
  });

  const handleDownloadPDF = async () => {
    if (!invoiceRef.current || !invoice) return;

    try {
      const canvas = await html2canvas(invoiceRef.current, {
        scale: 2,
        logging: false,
        useCORS: true,
      });

      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });

      const imgWidth = 210;
      const pageHeight = 297;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      let heightLeft = imgHeight;
      let position = 0;

      pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;

      while (heightLeft >= 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      pdf.save(`invoice-${invoice.invoiceNumber}.pdf`);
      
      toast({
        title: "Success",
        description: "PDF downloaded successfully",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to generate PDF",
        variant: "destructive",
      });
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (authLoading || !isAuthenticated) {
    return null;
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-64" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="text-center py-12">
        <h2 className="text-2xl font-semibold">Invoice not found</h2>
        <Button asChild className="mt-4">
          <Link href="/invoices">Back to Invoices</Link>
        </Button>
      </div>
    );
  }

  const taxBreakdown = invoice.taxBreakdown as Record<string, number> || {};

  const getStatusBadge = (status: string) => {
    const variants = {
      draft: "secondary",
      sent: "default",
      paid: "default",
    } as const;

    return (
      <Badge variant={variants[status as keyof typeof variants] || "secondary"} className="capitalize">
        {status}
      </Badge>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between print:hidden">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild data-testid="button-back">
            <Link href="/invoices">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Invoice {invoice.invoiceNumber}</h1>
            <p className="text-muted-foreground">{getStatusBadge(invoice.status)}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handlePrint} data-testid="button-print">
            <Printer className="mr-2 h-4 w-4" />
            Print
          </Button>
          <Button variant="outline" onClick={handleDownloadPDF} data-testid="button-download-pdf">
            <Download className="mr-2 h-4 w-4" />
            Download PDF
          </Button>
          <Button asChild data-testid="button-edit">
            <Link href={`/invoices/${invoice.id}/edit`}>
              <Edit className="mr-2 h-4 w-4" />
              Edit
            </Link>
          </Button>
        </div>
      </div>

      <Card ref={invoiceRef} className="bg-white text-black">
        {invoice.template?.htmlContent && (
          <div
            className="p-6 border-b"
            dangerouslySetInnerHTML={{ __html: invoice.template.htmlContent }}
          />
        )}

        <CardContent className="p-8 space-y-8">
          <div className="grid gap-8 sm:grid-cols-2">
            <div>
              <h3 className="text-sm font-semibold text-gray-600 mb-2">Bill To:</h3>
              <div className="space-y-1">
                <p className="font-semibold text-lg">{invoice.customerName}</p>
                {invoice.customerEmail && <p className="text-sm text-gray-600">{invoice.customerEmail}</p>}
                {invoice.customerPhone && <p className="text-sm text-gray-600">{invoice.customerPhone}</p>}
                {invoice.customerAddress && (
                  <p className="text-sm text-gray-600 whitespace-pre-line">{invoice.customerAddress}</p>
                )}
              </div>
            </div>

            <div className="text-right">
              <h3 className="text-sm font-semibold text-gray-600 mb-2">Invoice Details:</h3>
              <div className="space-y-1 text-sm">
                <div className="flex justify-end gap-4">
                  <span className="text-gray-600">Invoice #:</span>
                  <span className="font-mono font-semibold">{invoice.invoiceNumber}</span>
                </div>
                <div className="flex justify-end gap-4">
                  <span className="text-gray-600">Date:</span>
                  <span className="font-mono">{new Date(invoice.invoiceDate).toLocaleDateString()}</span>
                </div>
                {invoice.dueDate && (
                  <div className="flex justify-end gap-4">
                    <span className="text-gray-600">Due Date:</span>
                    <span className="font-mono">{new Date(invoice.dueDate).toLocaleDateString()}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {invoice.lineItems && invoice.lineItems.length > 0 && (
            <div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="border-b-2 border-gray-300">
                    <tr className="text-left">
                      <th className="pb-3 text-sm font-semibold text-gray-600">Description</th>
                      <th className="pb-3 text-sm font-semibold text-gray-600 text-right">Quantity</th>
                      <th className="pb-3 text-sm font-semibold text-gray-600 text-right">Unit Price</th>
                      <th className="pb-3 text-sm font-semibold text-gray-600 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {invoice.lineItems.map((item) => (
                      <tr key={item.id}>
                        <td className="py-3">{item.description}</td>
                        <td className="py-3 text-right font-mono">{parseFloat(item.quantity)}</td>
                        <td className="py-3 text-right font-mono">₹{parseFloat(item.unitPrice).toFixed(2)}</td>
                        <td className="py-3 text-right font-mono font-semibold">₹{parseFloat(item.amount).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <div className="w-full max-w-sm space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Subtotal:</span>
                <span className="font-mono font-semibold">₹{parseFloat(invoice.subtotal).toFixed(2)}</span>
              </div>

              {Object.entries(taxBreakdown).map(([name, amount]) => (
                <div key={name} className="flex justify-between text-sm">
                  <span className="text-gray-600">{name}:</span>
                  <span className="font-mono">₹{amount.toFixed(2)}</span>
                </div>
              ))}

              <Separator className="bg-gray-300" />

              <div className="flex justify-between text-sm font-semibold">
                <span className="text-gray-600">Total Tax:</span>
                <span className="font-mono">₹{parseFloat(invoice.taxAmount).toFixed(2)}</span>
              </div>

              <Separator className="bg-gray-300" />

              <div className="flex justify-between text-lg font-bold">
                <span>Total:</span>
                <span className="font-mono">₹{parseFloat(invoice.total).toFixed(2)}</span>
              </div>
            </div>
          </div>

          {invoice.notes && (
            <div className="pt-6 border-t">
              <h3 className="text-sm font-semibold text-gray-600 mb-2">Notes:</h3>
              <p className="text-sm text-gray-700 whitespace-pre-line">{invoice.notes}</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
