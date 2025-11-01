# InvoiceHub - Professional Invoicing Application

## Overview

InvoiceHub is a web-based invoicing application that enables users to create professional invoices using customizable HTML letterhead templates. The system provides comprehensive tax calculation capabilities, invoice management, and admin controls for configuring tax rates and templates. Built with a focus on professional credibility and efficient workflows, the application supports both pre-tax and tax-inclusive pricing modes.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Framework & Build System:**
- React with TypeScript for type-safe component development
- Vite as the build tool and development server
- Wouter for lightweight client-side routing
- React Query (@tanstack/react-query) for server state management and data fetching

**UI Component System:**
- Shadcn/ui component library (new-york style variant)
- Radix UI primitives for accessible, unstyled components
- Tailwind CSS for utility-first styling with custom design tokens
- Class Variance Authority (CVA) for component variant management

**Design System:**
- Professional SaaS aesthetic inspired by Linear and Notion
- Custom color system with HSL-based theming supporting light/dark modes
- Typography: Inter for UI, JetBrains Mono for financial data
- Responsive layouts with mobile-first approach using Tailwind breakpoints

**Form Management:**
- React Hook Form for declarative form handling
- Zod schema validation with @hookform/resolvers integration
- Dynamic field arrays for invoice line items

**Special Features:**
- PDF generation using jsPDF and html2canvas for invoice exports
- File upload capabilities with Uppy (@uppy/core, @uppy/dashboard)
- Toast notifications for user feedback

### Backend Architecture

**Runtime & Framework:**
- Node.js with Express.js for HTTP server
- TypeScript with ESM module format
- Development mode uses tsx for direct TS execution
- Production builds with esbuild for server bundling

**Database Layer:**
- PostgreSQL via Neon serverless driver (@neondatabase/serverless)
- Drizzle ORM for type-safe database operations
- WebSocket connections for serverless compatibility
- Schema-first approach with migrations in `/migrations` directory

**Authentication:**
- OpenID Connect (OIDC) integration for Replit authentication
- Passport.js strategy implementation
- Session management using express-session with PostgreSQL storage (connect-pg-simple)
- Role-based access control (admin vs. user roles)

**API Design:**
- RESTful endpoints under `/api` prefix
- Authentication middleware protecting all routes
- Admin-only middleware for template and tax configuration endpoints
- JSON request/response format with Zod validation

### Data Model

**Core Entities:**

1. **Users** - Authentication and authorization
   - Stores user profile from OIDC provider
   - Role field determines admin privileges
   - Created/updated timestamps for audit trail

2. **Templates** - HTML letterhead designs
   - Stores raw HTML content for invoice rendering
   - Default template flag for user preference
   - Creator tracking via foreign key to users

3. **Tax Configurations** - Flexible tax rate management
   - Supports multiple tax types (GST, TDS, etc.)
   - Enable/disable toggle for selective application
   - Historical tracking with timestamps

4. **Invoices** - Core business documents
   - Customer information fields (name, email, address, phone)
   - Date fields for invoice and due dates
   - Status tracking (draft, sent, paid, cancelled)
   - Template association for rendering
   - Tax calculation mode flag (pre-tax vs. inclusive)
   - Financial totals (subtotal, tax, grand total)

5. **Line Items** - Invoice product/service details
   - Belongs to invoice via foreign key
   - Description, quantity, unit price
   - Position ordering for display

6. **Sessions** - Required for authentication
   - Managed by express-session
   - PostgreSQL-backed for persistence

**Database Relationships:**
- One-to-many: User → Templates (creator)
- One-to-many: User → Invoices (creator)
- One-to-many: User → Tax Configs (creator)
- One-to-many: Invoice → Line Items
- Many-to-one: Invoice → Template (optional)

### Tax Calculation Logic

**Dual Pricing Modes:**

1. **Pre-Tax Mode:** Users enter base amounts, system calculates taxes on top
   - Subtotal = sum of (quantity × unit price)
   - Tax breakdown calculated per enabled tax config
   - Total = Subtotal + Tax Amount

2. **Inclusive Mode:** Users enter final price, system back-calculates components
   - Total entered by user
   - Tax breakdown reverse-calculated based on rates
   - Subtotal = Total - Tax Amount

**Implementation:** Client-side calculation utilities in `/client/src/lib/taxCalculations.ts` with proper rounding to 2 decimal places

### File Organization

**Monorepo Structure:**
- `/client` - Frontend application (React/Vite)
- `/server` - Backend application (Express/Node)
- `/shared` - Shared TypeScript types and schema definitions
- `/migrations` - Database migration files (Drizzle)

**Path Aliases:**
- `@/` → `client/src/` (frontend imports)
- `@shared/` → `shared/` (shared type imports)
- `@assets/` → `attached_assets/` (static assets)

## External Dependencies

**Database:**
- PostgreSQL via Neon serverless platform
- Connection string required in `DATABASE_URL` environment variable
- WebSocket support for serverless connections

**Authentication Provider:**
- Replit OIDC (OpenID Connect) for user authentication
- Requires `ISSUER_URL` and `REPL_ID` environment variables
- Session secret required in `SESSION_SECRET`

**Cloud Storage (Optional):**
- Google Cloud Storage integration available (@google-cloud/storage)
- Used for file uploads via Uppy with AWS S3-compatible API

**Third-Party UI Libraries:**
- Radix UI components (18+ packages for primitives)
- Lucide React for icons
- Recharts for potential data visualization

**Development Tools:**
- Replit-specific plugins for development environment
- Cartographer and dev banner for Replit IDE integration
- Runtime error modal overlay

**Build & Development:**
- Vite plugins: React, runtime error overlay
- PostCSS with Tailwind and Autoprefixer
- TypeScript compiler with strict mode enabled