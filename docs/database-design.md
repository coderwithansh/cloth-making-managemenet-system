# Tailor Shop Management System (TSMS) - Database Design

## 1. Relational Architecture & Principles

The TSMS database is built on **PostgreSQL** using **Prisma ORM**, strictly following relational database normalization (3NF) and financial ledger principles:

1. **Strict Single-Admin Invariant**:
   - `adminSlot Int? @unique` on the `User` model ensures that at the PostgreSQL unique constraint level, at most one user record can have `adminSlot = 1`. Customers have `adminSlot = NULL`.
2. **Immutable Financial Calculations**:
   - Every monetary field (`stitchingPrice`, `stitchingSubtotal`, `additionalCharges`, `discountAmount`, `deliveryCharge`, `taxAmount`, `totalAmount`, `verifiedAmountPaid`, `remainingBalance`, `unitCost`, `amount`) is defined as `Decimal(12, 2)`.
   - Floating-point types are strictly forbidden for pricing or balances.
3. **Decoupled Order and Payment Lifecycle**:
   - Order statuses (`PENDING`, `CONFIRMED`, `CUTTING`, `IN_STITCHING`, `FINISHING`, `QUALITY_CHECK`, `READY_FOR_DELIVERY`, `DELIVERED`, `CANCELLED`) track physical garment production.
   - Payment statuses (`PENDING_VERIFICATION`, `VERIFIED`, `REJECTED`) track transaction verification independently.
   - Verified amount paid is recalculated exclusively from verified `PaymentTransaction` records.
4. **Historical Immutability & Snapshots**:
   - `OrderItem` stores an immutable JSON snapshot (`measurementSnapshot`) taken at order creation time. Subsequent updates to a customer's measurement profile or category measurement templates never alter existing orders.

---

## 2. Entity Model Directory (34 Core Models)

### Core Identity & Access
- **User**: Authentication, roles (`ADMIN`, `CUSTOMER`), single-admin constraint slot, profile details.
- **AuditLog**: Comprehensive audit trail of sensitive mutations (actor, action, target, metadata, IP).

### Hybrid Catalog & Designs
- **Category**: Top-level garment types (`Suit`, `Blouse`, `Lacha / Lehenga`, etc.) with display ordering.
- **Subcategory**: Specialized classifications (`Straight Suit`, `Bridal Blouse`, `Party Wear Lacha`).
- **Design**: Boutique design catalog with SKU uniqueness, stitching base price, estimated days.
- **DesignImage**: Multi-image gallery per design with primary flag.
- **Wishlist**: Customer saved designs.
- **Review**: Customer feedback and star ratings on designs.

### Dynamic Measurement Engine
- **MeasurementTemplate**: Category-linked measurement form definition with units (`INCHES`, `CM`).
- **MeasurementField**: Individual fields (e.g. `Bust`, `Shoulder`, `Front neck depth`) with validation ranges and display order.
- **CustomerMeasurement**: Saved customer measurement profiles (e.g. "Bridal Blouse 2026").
- **CustomerMeasurementValue**: Key-value pairings of measurement field and customer value.
- **MeasurementHistory**: Audit history of measurement edits with timestamps.

### Orders & Workflow
- **Order**: Master order header with totals, verified balance, delivery mode, and status progression.
- **OrderItem**: Individual garments in order, with design reference, custom instructions, and measurement snapshot.
- **OrderStatusHistory**: Strict timeline recording each state transition and responsible user.
- **StitchingTask**: Multi-stage task assignment (`CUTTING`, `STITCHING`, `FINISHING`) for tailors.
- **QualityCheck**: Final quality checklist inspection with pass/fail and notes.
- **AlterationRequest**: Post-delivery or trial rework tracking with additional fee handling.

### Payments & Financial Ledger
- **PaymentTransaction**: Financial ledger entries (`CASH`, `UPI`), type (`PAYMENT`, `REFUND`, `ADJUSTMENT`), receipt/ref number.
- **PaymentVerification**: Manual UPI verification records with customer screenshot URL, admin approval/rejection, and reason.
- **Invoice**: Printable and downloadable billing document with invoice number, itemized totals, and balances.
- **Expense**: Operational and material expenditure logging categorized by expense type.

### Delivery & Customer Address
- **DeliveryAddress**: Normalized customer addresses with landmark, city, state, and default flag.
- **DeliveryRecord**: Dispatch and fulfillment record tracking home delivery or counter pickup.

### Inventory & Supply Chain
- **Supplier**: Fabric and trims vendors with GST and contact info.
- **InventoryItem**: Trims and fabrics (`FABRIC`, `LINING`, `BUTTONS`, `ZIPPERS`, `LACE`) with minimum stock thresholds.
- **StockMovement**: Immutable log of stock additions, order deductions, wastage, and adjustments.
- **Purchase**: Stock procurement invoice from supplier.
- **PurchaseItem**: Itemized inventory items received with purchase unit cost.

### Marketing, Notifications & Bulk Import
- **Coupon**: Discount codes (`PERCENTAGE` or `FIXED`) with validity dates and usage caps.
- **Notification**: In-app alerts for order updates, payment approvals, and ready-for-pickup notifications.
- **CatalogImport**: Bulk CSV/XLSX import batch tracker with preview and commit status.
- **CatalogImportRow**: Detailed row-level validation status and error logs for import batches.
