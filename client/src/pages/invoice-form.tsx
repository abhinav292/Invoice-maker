import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation, useRoute, useRouter } from "wouter";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, Trash2, ArrowLeft } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/authUtils";
import { calculatePreTaxMode, calculateInclusiveMode } from "@/lib/taxCalculations";
import type { Invoice, TaxConfig, Template, LineItem } from "@shared/schema";

const lineItemSchema = z.object({
  description: z.string().min(1, "Description is required"),
  quantity: z.coerce.number().min(0.01, "Quantity must be greater than 0"),
  unitPrice: z.coerce.number().min(0, "Unit price must be non-negative"),
});

const invoiceFormSchema = z.object({
  customerName: z.string().min(1, "Customer name is required"),
  customerEmail: z.string().email("Invalid email").optional().or(z.literal("")),
  customerAddress: z.string().optional(),
  customerPhone: z.string().optional(),
  invoiceDate: z.string().min(1, "Invoice date is required"),
  dueDate: z.string().optional(),
  templateId: z.string().optional(),
  calculationMode: z.enum(["pre_tax", "inclusive"]),
  totalInclusive: z.coerce.number().optional(),
  lineItems: z.array(lineItemSchema).min(1, "At least one line item is required"),
  notes: z.string().optional(),
  status: z.enum(["draft", "sent", "paid"]),
});

type InvoiceFormValues = z.infer<typeof invoiceFormSchema>;

export default function InvoiceForm() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading: authLoading, user } = useAuth();
  const [, setLocation] = useLocation();
  const [, params] = useRoute("/invoices/:id/edit");
  const isEdit = !!params?.id;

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

  const { data: invoice, isLoading: invoiceLoading } = useQuery<Invoice & { lineItems: LineItem[] }>({
    queryKey: ["/api/invoices", params?.id],
    enabled: isAuthenticated && isEdit,
  });

  const { data: templates } = useQuery<Template[]>({
    queryKey: ["/api/templates"],
    enabled: isAuthenticated,
  });

  const { data: taxConfigs } = useQuery<TaxConfig[]>({
    queryKey: ["/api/tax-configs"],
    enabled: isAuthenticated,
  });

  const form = useForm<InvoiceFormValues>({
    resolver: zodResolver(invoiceFormSchema),
    defaultValues: {
      customerName: "",
      customerEmail: "",
      customerAddress: "",
      customerPhone: "",
      invoiceDate: new Date().toISOString().split("T")[0],
      dueDate: "",
      templateId: "",
      calculationMode: "pre_tax",
      totalInclusive: 0,
      lineItems: [{ description: "", quantity: 1, unitPrice: 0 }],
      notes: "",
      status: "draft",
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "lineItems",
  });

  useEffect(() => {
    if (invoice && !invoiceLoading) {
      const defaultTemplate = templates?.find((t) => t.isDefault)?.id || templates?.[0]?.id || "";
      
      form.reset({
        customerName: invoice.customerName,
        customerEmail: invoice.customerEmail || "",
        customerAddress: invoice.customerAddress || "",
        customerPhone: invoice.customerPhone || "",
        invoiceDate: new Date(invoice.invoiceDate).toISOString().split("T")[0],
        dueDate: invoice.dueDate ? new Date(invoice.dueDate).toISOString().split("T")[0] : "",
        templateId: invoice.templateId || defaultTemplate,
        calculationMode: invoice.calculationMode as "pre_tax" | "inclusive",
        totalInclusive: invoice.calculationMode === "inclusive" ? parseFloat(invoice.total) : 0,
        lineItems: invoice.lineItems?.map((item) => ({
          description: item.description,
          quantity: parseFloat(item.quantity),
          unitPrice: parseFloat(item.unitPrice),
        })) || [{ description: "", quantity: 1, unitPrice: 0 }],
        notes: invoice.notes || "",
        status: invoice.status as "draft" | "sent" | "paid",
      });
    }
  }, [invoice, invoiceLoading, form, templates]);

  const saveMutation = useMutation({
    mutationFn: async (data: InvoiceFormValues) => {
      const enabledTaxes = taxConfigs?.filter((tax) => tax.isEnabled) || [];
      
      let calculation;
      if (data.calculationMode === "pre_tax") {
        calculation = calculatePreTaxMode(data.lineItems, enabledTaxes);
      } else {
        calculation = calculateInclusiveMode(data.totalInclusive || 0, enabledTaxes);
      }

      const invoiceData = {
        customerName: data.customerName,
        customerEmail: data.customerEmail || null,
        customerAddress: data.customerAddress || null,
        customerPhone: data.customerPhone || null,
        invoiceDate: data.invoiceDate,
        dueDate: data.dueDate || null,
        templateId: data.templateId || null,
        calculationMode: data.calculationMode,
        subtotal: calculation.subtotal.toString(),
        taxAmount: calculation.taxAmount.toString(),
        total: calculation.total.toString(),
        taxBreakdown: calculation.taxBreakdown,
        notes: data.notes || null,
        status: data.status,
        lineItems: data.lineItems.map((item, index) => ({
          description: item.description,
          quantity: item.quantity.toString(),
          unitPrice: item.unitPrice.toString(),
          amount: (item.quantity * item.unitPrice).toString(),
          order: index,
        })),
      };

      const response = isEdit
        ? await apiRequest("PUT", `/api/invoices/${params?.id}`, invoiceData)
        : await apiRequest("POST", "/api/invoices", invoiceData);
      
      return await response.json();
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      toast({
        title: "Success",
        description: isEdit ? "Invoice updated successfully" : "Invoice created successfully",
      });
      setLocation(`/invoices/${data.id}`);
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
        description: isEdit ? "Failed to update invoice" : "Failed to create invoice",
        variant: "destructive",
      });
    },
  });

  if (authLoading || !isAuthenticated || (isEdit && invoiceLoading)) {
    return null;
  }

  const watchedLineItems = form.watch("lineItems");
  const watchedMode = form.watch("calculationMode");
  const watchedTotal = form.watch("totalInclusive");

  let calculationPreview = {
    subtotal: 0,
    taxAmount: 0,
    total: 0,
    taxBreakdown: {} as Record<string, number>,
  };

  if (taxConfigs) {
    const enabledTaxes = taxConfigs.filter((tax) => tax.isEnabled);
    
    if (watchedMode === "pre_tax") {
      calculationPreview = calculatePreTaxMode(watchedLineItems, enabledTaxes);
    } else if (watchedTotal) {
      calculationPreview = calculateInclusiveMode(watchedTotal, enabledTaxes);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => setLocation("/invoices")} data-testid="button-back">
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            {isEdit ? "Edit Invoice" : "Create Invoice"}
          </h1>
          <p className="text-muted-foreground">
            {isEdit ? "Update invoice details" : "Fill in the details to create a new invoice"}
          </p>
        </div>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit((data) => saveMutation.mutate(data))} className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2 space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Customer Information</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormField
                    control={form.control}
                    name="customerName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Customer Name *</FormLabel>
                        <FormControl>
                          <Input placeholder="Enter customer name" {...field} data-testid="input-customer-name" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormField
                      control={form.control}
                      name="customerEmail"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Email</FormLabel>
                          <FormControl>
                            <Input type="email" placeholder="email@example.com" {...field} data-testid="input-customer-email" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="customerPhone"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Phone</FormLabel>
                          <FormControl>
                            <Input placeholder="+1 234 567 8900" {...field} data-testid="input-customer-phone" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="customerAddress"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Address</FormLabel>
                        <FormControl>
                          <Textarea placeholder="Enter customer address" {...field} data-testid="input-customer-address" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Invoice Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormField
                      control={form.control}
                      name="invoiceDate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Invoice Date *</FormLabel>
                          <FormControl>
                            <Input type="date" {...field} data-testid="input-invoice-date" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="dueDate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Due Date</FormLabel>
                          <FormControl>
                            <Input type="date" {...field} data-testid="input-due-date" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="templateId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Letterhead Template</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-template">
                              <SelectValue placeholder="Select a template" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {templates?.map((template) => (
                              <SelectItem key={template.id} value={template.id}>
                                {template.name} {template.isDefault && "(Default)"}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="status"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Status</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-status">
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="draft">Draft</SelectItem>
                            <SelectItem value="sent">Sent</SelectItem>
                            <SelectItem value="paid">Paid</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Tax Calculation Mode</CardTitle>
                </CardHeader>
                <CardContent>
                  <FormField
                    control={form.control}
                    name="calculationMode"
                    render={({ field }) => (
                      <FormItem className="space-y-3">
                        <FormControl>
                          <RadioGroup
                            onValueChange={field.onChange}
                            value={field.value}
                            className="flex flex-col space-y-2"
                          >
                            <FormItem className="flex items-start space-x-3 space-y-0 rounded-lg border p-4 hover-elevate">
                              <FormControl>
                                <RadioGroupItem value="pre_tax" data-testid="radio-pre-tax" />
                              </FormControl>
                              <div className="space-y-1">
                                <FormLabel className="font-medium cursor-pointer">
                                  Pre-Tax Amount
                                </FormLabel>
                                <FormDescription>
                                  Enter item prices before tax. Tax will be calculated and added to the total.
                                </FormDescription>
                              </div>
                            </FormItem>
                            <FormItem className="flex items-start space-x-3 space-y-0 rounded-lg border p-4 hover-elevate">
                              <FormControl>
                                <RadioGroupItem value="inclusive" data-testid="radio-inclusive" />
                              </FormControl>
                              <div className="space-y-1">
                                <FormLabel className="font-medium cursor-pointer">
                                  Tax-Inclusive Total
                                </FormLabel>
                                <FormDescription>
                                  Enter the final total including tax. Tax breakdown will be calculated.
                                </FormDescription>
                              </div>
                            </FormItem>
                          </RadioGroup>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>

              {watchedMode === "pre_tax" ? (
                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle>Line Items</CardTitle>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => append({ description: "", quantity: 1, unitPrice: 0 })}
                        data-testid="button-add-line-item"
                      >
                        <Plus className="mr-2 h-4 w-4" />
                        Add Item
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {fields.map((field, index) => (
                      <div key={field.id} className="rounded-lg border p-4 space-y-4">
                        <div className="flex items-center justify-between">
                          <h4 className="text-sm font-medium">Item {index + 1}</h4>
                          {fields.length > 1 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => remove(index)}
                              data-testid={`button-remove-item-${index}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>

                        <FormField
                          control={form.control}
                          name={`lineItems.${index}.description`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Description *</FormLabel>
                              <FormControl>
                                <Input placeholder="Item description" {...field} data-testid={`input-description-${index}`} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <div className="grid gap-4 sm:grid-cols-3">
                          <FormField
                            control={form.control}
                            name={`lineItems.${index}.quantity`}
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Quantity *</FormLabel>
                                <FormControl>
                                  <Input type="number" step="0.01" placeholder="1" {...field} data-testid={`input-quantity-${index}`} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <FormField
                            control={form.control}
                            name={`lineItems.${index}.unitPrice`}
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Unit Price *</FormLabel>
                                <FormControl>
                                  <Input type="number" step="0.01" placeholder="0.00" {...field} data-testid={`input-unit-price-${index}`} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <div>
                            <Label>Amount</Label>
                            <div className="flex h-9 items-center rounded-lg border bg-muted px-3 text-sm font-mono">
                              ₹{(watchedLineItems[index]?.quantity * watchedLineItems[index]?.unitPrice || 0).toFixed(2)}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              ) : (
                <Card>
                  <CardHeader>
                    <CardTitle>Total Amount (Tax-Inclusive)</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <FormField
                      control={form.control}
                      name="totalInclusive"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Final Total Amount *</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              step="0.01"
                              placeholder="0.00"
                              {...field}
                              data-testid="input-total-inclusive"
                            />
                          </FormControl>
                          <FormDescription>
                            Enter the final amount including all taxes
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </CardContent>
                </Card>
              )}

              <Card>
                <CardHeader>
                  <CardTitle>Additional Notes</CardTitle>
                </CardHeader>
                <CardContent>
                  <FormField
                    control={form.control}
                    name="notes"
                    render={({ field }) => (
                      <FormItem>
                        <FormControl>
                          <Textarea
                            placeholder="Any additional notes or payment terms..."
                            className="min-h-[100px]"
                            {...field}
                            data-testid="input-notes"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>
            </div>

            <div className="space-y-6">
              <Card className="sticky top-6">
                <CardHeader>
                  <CardTitle>Calculation Summary</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Subtotal</span>
                      <span className="font-mono font-medium" data-testid="text-subtotal">
                        ₹{calculationPreview.subtotal.toFixed(2)}
                      </span>
                    </div>

                    {Object.entries(calculationPreview.taxBreakdown).map(([name, amount]) => (
                      <div key={name} className="flex justify-between text-sm">
                        <span className="text-muted-foreground">{name}</span>
                        <span className="font-mono" data-testid={`text-tax-${name}`}>
                          ₹{amount.toFixed(2)}
                        </span>
                      </div>
                    ))}

                    <Separator />

                    <div className="flex justify-between text-sm font-semibold">
                      <span className="text-muted-foreground">Total Tax</span>
                      <span className="font-mono" data-testid="text-tax-amount">
                        ₹{calculationPreview.taxAmount.toFixed(2)}
                      </span>
                    </div>

                    <Separator />

                    <div className="flex justify-between">
                      <span className="font-semibold">Total</span>
                      <span className="text-2xl font-bold font-mono" data-testid="text-total">
                        ₹{calculationPreview.total.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  <Button
                    type="submit"
                    className="w-full"
                    disabled={saveMutation.isPending}
                    data-testid="button-save-invoice"
                  >
                    {saveMutation.isPending ? "Saving..." : isEdit ? "Update Invoice" : "Create Invoice"}
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        </form>
      </Form>
    </div>
  );
}
