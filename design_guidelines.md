# Design Guidelines: Professional Invoicing Application

## Design Approach

**Selected Approach:** Design System with Modern SaaS Influence

Drawing inspiration from Linear's clean professionalism and Notion's data organization, combined with Material Design's robust form patterns. This creates a trustworthy, efficient interface appropriate for financial data management while maintaining modern aesthetics.

**Core Principles:**
- Professional credibility through clean, structured layouts
- Information clarity with strong typographic hierarchy
- Efficient workflows with minimal cognitive load
- Print-ready precision reflecting invoice quality standards

## Typography System

**Font Selection:**
- Primary: Inter (Google Fonts) - exceptional legibility for forms and data
- Monospace: JetBrains Mono - for invoice numbers, amounts, and financial data

**Type Scale:**
- Headings: font-bold tracking-tight
  - H1: text-3xl md:text-4xl (page titles)
  - H2: text-2xl md:text-3xl (section headers)
  - H3: text-xl md:text-2xl (subsections)
- Body: text-base leading-relaxed (forms, descriptions)
- Labels: text-sm font-medium (form labels, table headers)
- Financial Data: font-mono text-base (amounts, totals, calculations)
- Metadata: text-xs (timestamps, invoice IDs)

## Layout System

**Spacing Primitives:** Tailwind units of 2, 4, 6, and 8
- Component padding: p-4 or p-6
- Section margins: mb-6 or mb-8
- Form field spacing: space-y-4
- Card spacing: gap-6

**Grid Structure:**
- Dashboard: 2-column sidebar layout (fixed 256px sidebar, fluid main content)
- Forms: Single column max-w-4xl for optimal data entry
- Invoice preview: Full-width with max-w-5xl for letterhead rendering
- Admin tables: Full-width responsive tables with horizontal scroll on mobile

**Containers:**
- Page wrapper: px-4 md:px-6 lg:px-8
- Content areas: max-w-7xl mx-auto
- Form containers: max-w-4xl mx-auto
- Modals/Dialogs: max-w-2xl

## Component Library

### Navigation Structure

**Sidebar Navigation:**
- Fixed left sidebar (w-64) with logo at top
- Icon + label navigation items with active state indicators
- Sections: Dashboard, Invoices, Templates (admin), Tax Settings (admin), Profile
- Collapse to icon-only on mobile with overlay drawer
- Visual separation between user and admin sections

**Top Bar:**
- User profile dropdown (right-aligned)
- Page title breadcrumb (left-aligned)
- Quick actions contextual to current page
- Height: h-16 with border-b

### Core UI Elements

**Buttons:**
- Primary: Solid fill with rounded-lg px-6 py-2.5
- Secondary: Border outline with rounded-lg px-6 py-2.5
- Tertiary: Text-only with hover underline
- Icon buttons: p-2 rounded-md
- Size variants: text-sm (default), text-xs (compact), text-base (prominent)

**Forms:**
- Input fields: Rounded-lg border px-4 py-2.5 with focus ring
- Labels: Above inputs with text-sm font-medium mb-1.5
- Helper text: text-xs below inputs
- Validation states: Border treatment with inline error messages
- Field groups: Related fields in grid grid-cols-2 gap-4
- Multi-line items: Dynamic add/remove with visual separators

**Cards:**
- Rounded-xl border with subtle shadow
- Padding: p-6
- Header section with title and actions
- Content area with appropriate spacing
- Used for: Invoice previews, template cards, tax configuration panels

**Tables:**
- Full-width with border-b on rows
- Header: text-sm font-medium with py-3
- Cells: py-4 px-3 with appropriate alignment (left for text, right for numbers)
- Row actions: Icon buttons in rightmost column
- Responsive: Stack on mobile or horizontal scroll for data-heavy tables
- Financial columns: Right-aligned with monospace font

**Modals/Dialogs:**
- Centered overlay with backdrop
- Rounded-xl with p-6
- Header with title (text-xl font-semibold) and close button
- Content area with max-h-[70vh] overflow-y-auto
- Footer with action buttons (right-aligned)

### Specialized Components

**Invoice Creation Form:**
- Multi-step visual flow with progress indicator
- Customer details section (grid-cols-2)
- Line items table with add/remove rows
- Tax calculation mode toggle (pre-tax vs. inclusive)
- Live preview panel (sticky on desktop)
- Tax breakdown display with visual hierarchy
- Action bar with Save Draft, Preview, Generate buttons

**Letterhead Template Manager:**
- Grid of template cards (grid-cols-1 md:grid-cols-2 lg:grid-cols-3)
- Card preview showing thumbnail with template name
- Upload area with drag-and-drop zone
- Set default toggle per template
- Delete with confirmation modal

**Admin Tax Configuration:**
- Form sections for each tax type (GST, TDS, other taxes)
- Enable/disable toggles with percentage inputs
- Historical rates table showing effective dates
- Clear visual indication of active vs. archived rates
- Save changes button with confirmation

**Invoice Management Dashboard:**
- Search and filter bar at top
- Status filters (Draft, Sent, Paid) as tabs or chips
- Table view with columns: Invoice #, Customer, Date, Amount, Status, Actions
- Quick actions: View, Edit, Download PDF, Delete
- Pagination at bottom

**Invoice Preview:**
- Full-width letterhead rendering
- HTML template injection zone
- Tax breakdown section (well-structured with borders)
- Clear visual hierarchy for totals
- Print/Download action buttons (top-right)

## Page-Specific Layouts

**Dashboard Page:**
- Quick stats cards in grid-cols-1 md:grid-cols-3 (Recent Invoices, Total Revenue, Pending)
- Recent invoices list
- Quick action CTAs

**Invoice Creation:**
- Centered form layout with max-w-4xl
- Sticky preview panel on desktop (lg:grid-cols-2)
- Progress steps at top
- Form sections with clear visual separation

**Invoice List:**
- Filter/search bar with actions
- Full-width table
- Empty state with CTA when no invoices

**Settings Pages:**
- Tabbed interface for different setting categories
- Form-based layouts with clear section headers
- Save bar sticky at bottom on scroll

## Interactions & States

**Loading States:**
- Skeleton loaders for tables and cards
- Spinner for form submissions
- Progress indicator for PDF generation

**Empty States:**
- Centered illustration or icon
- Helpful message with CTA button
- Used for: No invoices, no templates, no tax configurations

**Validation & Feedback:**
- Inline validation on form fields (real-time for critical fields)
- Toast notifications for success/error (top-right)
- Confirmation dialogs for destructive actions

**Tax Calculation Display:**
- Animated number transitions for live calculations
- Clear breakdown showing: Subtotal → Taxes → Total
- Visual emphasis on final total (larger, bolder)

## Accessibility & Responsiveness

**Responsive Breakpoints:**
- Mobile: Single column, stacked navigation
- Tablet (md:): 2-column grids, sidebar drawer
- Desktop (lg:): Full multi-column layouts, fixed sidebar

**Focus Management:**
- Visible focus rings on all interactive elements
- Logical tab order through forms
- Keyboard shortcuts for common actions (Ctrl+S to save)

**Form Accessibility:**
- Proper label associations
- ARIA labels for icon buttons
- Error announcements for screen readers

## Visual Hierarchy Principles

1. **Financial Data Prominence:** Amounts and totals use monospace, larger sizes, and strategic positioning
2. **Action Clarity:** Primary actions always prominent and positioned expectedly
3. **Status Indicators:** Color-independent icons/badges for invoice status
4. **Information Density:** Balance between comprehensive data and breathing room
5. **Print Considerations:** Invoice previews mirror PDF output exactly

## Images

**No hero images required.** This is a utility application focused on productivity and data management. Visual elements are functional: template thumbnails, empty state illustrations, and user avatars only.