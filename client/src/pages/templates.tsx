import { useEffect, useState, useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plus, Trash2, Star, AlertCircle } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/authUtils";
import type { Template } from "@shared/schema";

// Sample data for preview
const sampleInvoiceData = {
  invoiceNumber: "INV-2024-001",
  invoiceDate: new Date().toLocaleDateString(),
  dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toLocaleDateString(),
  customerName: "Acme Corporation",
  customerEmail: "billing@acme.com",
  customerAddress: "123 Business Park, Sector 18, Gurugram",
  customerPhone: "+91-9876543210",
  items: [
    { description: "Web Development Services", quantity: 40, rate: 12500, amount: 500000 },
    { description: "UI/UX Design", quantity: 20, rate: 10000, amount: 200000 },
  ],
  subtotal: 700000,
  taxAmount: 126000,
  total: 826000,
  status: "sent",
};

// Helper to validate HTML
const validateHTML = (html: string): { isValid: boolean; errors: string[] } => {
  const errors: string[] = [];
  
  if (!html.trim()) {
    return { isValid: true, errors: [] };
  }

  // Check for basic HTML structure issues
  const openTags = html.match(/<([a-z][a-z0-9]*)\b[^>]*>/gi) || [];
  const closeTags = html.match(/<\/([a-z][a-z0-9]*)>/gi) || [];
  
  if (openTags.length > closeTags.length + 5) {
    errors.push("Possible unclosed tags detected");
  }

  // Check for script tags (security)
  if (/<script/i.test(html)) {
    errors.push("Script tags are not allowed for security reasons");
  }

  // Check for potentially dangerous attributes
  if (/on\w+\s*=/i.test(html)) {
    errors.push("Event handlers (onclick, onload, etc.) are not allowed");
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
};

export default function Templates() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading: authLoading, isAdmin } = useAuth();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    htmlContent: "",
  });

  // HTML validation
  const htmlValidation = useMemo(() => validateHTML(formData.htmlContent), [formData.htmlContent]);

  // Generate preview HTML with sample data
  const previewHTML = useMemo(() => {
    if (!formData.htmlContent.trim()) {
      return "<div style='padding: 20px; text-align: center; color: #999;'>Enter HTML content to see preview</div>";
    }
    
    let html = formData.htmlContent;
    
    // Generate line items table HTML
    const itemsTableHTML = `
      <table style="width: 100%; border-collapse: collapse;">
        <thead>
          <tr style="border-bottom: 2px solid #333;">
            <th style="text-align: left; padding: 8px;">Description</th>
            <th style="text-align: right; padding: 8px;">Qty</th>
            <th style="text-align: right; padding: 8px;">Rate</th>
            <th style="text-align: right; padding: 8px;">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${sampleInvoiceData.items.map(item => `
            <tr style="border-bottom: 1px solid #ddd;">
              <td style="padding: 8px;">${item.description}</td>
              <td style="text-align: right; padding: 8px;">${item.quantity}</td>
              <td style="text-align: right; padding: 8px;">₹${item.rate.toFixed(2)}</td>
              <td style="text-align: right; padding: 8px;">₹${item.amount.toFixed(2)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
    
    // Replace template variables with sample data
    html = html.replace(/\{\{invoiceNumber\}\}/g, sampleInvoiceData.invoiceNumber);
    html = html.replace(/\{\{invoiceDate\}\}/g, sampleInvoiceData.invoiceDate);
    html = html.replace(/\{\{dueDate\}\}/g, sampleInvoiceData.dueDate);
    html = html.replace(/\{\{customerName\}\}/g, sampleInvoiceData.customerName);
    html = html.replace(/\{\{customerEmail\}\}/g, sampleInvoiceData.customerEmail);
    html = html.replace(/\{\{customerAddress\}\}/g, sampleInvoiceData.customerAddress);
    html = html.replace(/\{\{customerPhone\}\}/g, sampleInvoiceData.customerPhone);
    html = html.replace(/\{\{subtotal\}\}/g, `₹${sampleInvoiceData.subtotal.toFixed(2)}`);
    html = html.replace(/\{\{taxAmount\}\}/g, `₹${sampleInvoiceData.taxAmount.toFixed(2)}`);
    html = html.replace(/\{\{total\}\}/g, `₹${sampleInvoiceData.total.toFixed(2)}`);
    html = html.replace(/\{\{status\}\}/g, sampleInvoiceData.status);
    html = html.replace(/\{\{itemsTable\}\}/g, itemsTableHTML);

    return html;
  }, [formData.htmlContent]);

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

  const { data: templates, isLoading } = useQuery<Template[]>({
    queryKey: ["/api/templates"],
    enabled: isAuthenticated && isAdmin,
  });

  const createMutation = useMutation({
    mutationFn: async (data: { name: string; htmlContent: string }) => {
      await apiRequest("POST", "/api/templates", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/templates"] });
      toast({
        title: "Success",
        description: "Template created successfully",
      });
      setIsCreateOpen(false);
      setFormData({ name: "", htmlContent: "" });
    },
    onError: (error: Error) => {
      if (isUnauthorizedError(error)) {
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
      toast({
        title: "Error",
        description: "Failed to create template",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/templates/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/templates"] });
      toast({
        title: "Success",
        description: "Template deleted successfully",
      });
      setDeleteId(null);
    },
    onError: (error: Error) => {
      if (isUnauthorizedError(error)) {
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
      toast({
        title: "Error",
        description: "Failed to delete template",
        variant: "destructive",
      });
    },
  });

  const setDefaultMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("PUT", `/api/templates/${id}/set-default`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/templates"] });
      toast({
        title: "Success",
        description: "Default template updated",
      });
    },
    onError: (error: Error) => {
      if (isUnauthorizedError(error)) {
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
      toast({
        title: "Error",
        description: "Failed to set default template",
        variant: "destructive",
      });
    },
  });

  if (authLoading || !isAuthenticated) {
    return null;
  }

  if (!isAdmin) {
    return (
      <div className="text-center py-12">
        <h2 className="text-2xl font-semibold">Access Denied</h2>
        <p className="text-muted-foreground mt-2">You need admin privileges to access this page</p>
      </div>
    );
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate(formData);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Letterhead Templates</h1>
          <p className="text-muted-foreground">Manage HTML templates for your invoices</p>
        </div>
        <Button onClick={() => setIsCreateOpen(true)} data-testid="button-create-template">
          <Plus className="mr-2 h-4 w-4" />
          Create Template
        </Button>
      </div>

      {isLoading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-48 w-full" />
          ))}
        </div>
      ) : templates && templates.length === 0 ? (
        <Card>
          <CardContent className="text-center py-12">
            <h3 className="text-lg font-semibold">No templates yet</h3>
            <p className="text-sm text-muted-foreground mt-2">
              Create your first letterhead template to get started
            </p>
            <Button onClick={() => setIsCreateOpen(true)} className="mt-4" data-testid="button-create-first-template">
              <Plus className="mr-2 h-4 w-4" />
              Create Template
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {templates?.map((template) => (
            <Card key={template.id} className="relative" data-testid={`template-card-${template.id}`}>
              {template.isDefault && (
                <div className="absolute top-4 right-4">
                  <Star className="h-5 w-5 fill-primary text-primary" />
                </div>
              )}
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  {template.name}
                  {template.isDefault && (
                    <span className="text-xs font-normal text-muted-foreground">(Default)</span>
                  )}
                </CardTitle>
                <CardDescription>
                  Created {new Date(template.createdAt!).toLocaleDateString()}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {!template.isDefault && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDefaultMutation.mutate(template.id)}
                      data-testid={`button-set-default-${template.id}`}
                    >
                      <Star className="mr-2 h-3 w-3" />
                      Set as Default
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setDeleteId(template.id)}
                    data-testid={`button-delete-${template.id}`}
                  >
                    <Trash2 className="mr-2 h-3 w-3" />
                    Delete
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="max-w-[95vw] h-[90vh] flex flex-col">
          <form onSubmit={handleSubmit} className="flex flex-col h-full">
            <DialogHeader>
              <DialogTitle>Create Letterhead Template</DialogTitle>
              <DialogDescription>
                Add a new HTML letterhead template for your invoices. Use template variables like {`{{invoiceNumber}}`}, {`{{customerName}}`}, {`{{total}}`}, etc.
              </DialogDescription>
            </DialogHeader>
            <div className="flex-1 overflow-hidden py-4">
              <div className="h-full flex flex-col gap-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Template Name *</Label>
                  <Input
                    id="name"
                    placeholder="Company Letterhead"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                    data-testid="input-template-name"
                  />
                </div>
                
                {!htmlValidation.isValid && htmlValidation.errors.length > 0 && (
                  <Alert variant="destructive" data-testid="alert-html-errors">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>
                      <ul className="list-disc list-inside">
                        {htmlValidation.errors.map((error, index) => (
                          <li key={index}>{error}</li>
                        ))}
                      </ul>
                    </AlertDescription>
                  </Alert>
                )}

                <div className="flex-1 grid grid-cols-2 gap-4 overflow-hidden">
                  <div className="flex flex-col space-y-2 overflow-hidden">
                    <Label htmlFor="htmlContent">HTML Editor *</Label>
                    <Textarea
                      id="htmlContent"
                      placeholder="<div>Your HTML content here...</div>"
                      value={formData.htmlContent}
                      onChange={(e) => setFormData({ ...formData, htmlContent: e.target.value })}
                      className="flex-1 font-mono text-sm resize-none"
                      required
                      data-testid="input-template-html"
                    />
                  </div>

                  <div className="flex flex-col space-y-2 overflow-hidden">
                    <Label>Live Preview</Label>
                    <div 
                      className="flex-1 border rounded-md p-4 overflow-auto bg-white"
                      data-testid="preview-panel"
                      dangerouslySetInnerHTML={{ __html: previewHTML }}
                    />
                  </div>
                </div>

                <div className="text-xs text-muted-foreground space-y-1">
                  <p className="font-semibold">Available template variables:</p>
                  <div className="grid grid-cols-2 gap-x-4">
                    <code>{`{{invoiceNumber}}`}</code>
                    <code>{`{{customerName}}`}</code>
                    <code>{`{{invoiceDate}}`}</code>
                    <code>{`{{customerEmail}}`}</code>
                    <code>{`{{dueDate}}`}</code>
                    <code>{`{{customerAddress}}`}</code>
                    <code>{`{{subtotal}}`}</code>
                    <code>{`{{customerPhone}}`}</code>
                    <code>{`{{taxAmount}}`}</code>
                    <code>{`{{status}}`}</code>
                    <code>{`{{total}}`}</code>
                    <code className="col-span-2">{`{{itemsTable}}`} - Renders invoice line items table</code>
                  </div>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)} data-testid="button-cancel-create">
                Cancel
              </Button>
              <Button 
                type="submit" 
                disabled={createMutation.isPending || !htmlValidation.isValid} 
                data-testid="button-submit-template"
              >
                {createMutation.isPending ? "Creating..." : "Create Template"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Template</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this template? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteId && deleteMutation.mutate(deleteId)}
              data-testid="button-confirm-delete"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
