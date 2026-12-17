# Tailor Shop Management System (TSMS) - API Specification (v1)

## Base URL
`/api/v1`

## Health & System
- `GET /health` - Service health status & timestamp
- `GET /ready` - Database connectivity & readiness probe

## Authentication (`/auth`)
- `POST /auth/register` - Customer self-registration (Strictly sets role `CUSTOMER`)
- `POST /auth/login` - Customer & Admin authentication (returns JWT & user profile)
- `GET /auth/me` - Authenticated user details
- `POST /auth/change-password` - Authenticated user password update
- `POST /auth/logout` - Logout & session termination

## Catalog & Designs (`/categories`, `/designs`, `/catalog-import`)
- `GET /categories` - List categories & active subcategories
- `POST /categories` - Admin creates category
- `POST /categories/:id/subcategories` - Admin adds subcategory
- `GET /designs` - List active designs (public/customer) or all designs with filter (admin)
- `POST /designs` - Admin creates new design with images
- `PATCH /designs/:id` - Admin updates design
- `DELETE /designs/:id` - Soft deactivate design
- `POST /catalog-import/preview` - Upload CSV/XLSX for dry-run validation
- `POST /catalog-import/commit` - Save validated records to database
- `GET /catalog-import/history` - View previous imports & download error logs

## Measurements (`/measurements`)
- `GET /measurements/templates` - Predefined category measurement templates
- `POST /measurements` - Customer saves custom measurement profile
- `GET /measurements/my` - Customer views their saved profiles
- `GET /measurements/:id` - Fetch single measurement profile with values
- `PUT /measurements/:id` - Update customer measurement profile

## Orders (`/orders`)
- `POST /orders` - Customer places tailor order (records measurement snapshot)
- `GET /orders/my-orders` - Customer views their order history
- `GET /orders` - Admin views orders with filters and pagination
- `GET /orders/:id` - Detailed order view with status history and items
- `PATCH /orders/:id/status` - Admin advances order lifecycle status

## Payments (`/payments`)
- `POST /payments/submit-upi` - Customer uploads UPI transaction reference and screenshot
- `POST /payments/:id/verify` - Admin approves or rejects UPI payment with reason
- `POST /payments/cash` - Admin records counter cash payment
- `GET /payments/order/:orderId` - Transaction ledger for an order

## Delivery & Stitching (`/deliveries`, `/stitching`)
- `GET /deliveries` - Admin delivery dispatch queue
- `PATCH /deliveries/:orderId` - Update delivery tracking & confirmation
- `GET /stitching/tasks` - Workshop pipeline tasks (Cutting, Stitching, Finishing)
- `PATCH /stitching/tasks/:id` - Update task progress & tailor assignment
- `POST /stitching/quality-check` - Record QA inspection checklist
- `POST /stitching/alterations` - Log customer alteration request

## Invoices & Reports (`/invoices`, `/expenses`, `/reports`)
- `GET /invoices/:orderId` - Fetch or generate invoice
- `GET /invoices/:orderId/pdf` - Download invoice PDF
- `GET /expenses` - Operational expenses list
- `POST /expenses` - Log material or overhead expense
- `GET /reports/dashboard` - Admin analytics metrics
- `GET /reports/sales` - Sales and collection reports
- `GET /reports/profit-loss` - Gross profit calculations
