import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { Prisma } from '@prisma/client';
import { QueryInvoicesInput } from './invoices.validator';

function generateInvoiceNumber(): string {
  const timestamp = Date.now().toString().slice(-6);
  const random = Math.floor(1000 + Math.random() * 9000);
  return `INV-${timestamp}-${random}`;
}

/**
 * Builds and writes a professional PDF invoice to uploads/invoices/.
 */
function buildInvoicePdf(invoiceNumber: string, invoice: any, order: any): Promise<string> {
  return new Promise((resolve, reject) => {
    try {
      const uploadDir = path.resolve(__dirname, '../../../../uploads/invoices');
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }

      const fileName = `${invoiceNumber}.pdf`;
      const filePath = path.join(uploadDir, fileName);
      const writeStream = fs.createWriteStream(filePath);
      const doc = new PDFDocument({ margin: 40, size: 'A4' });

      doc.pipe(writeStream);

      // 1. Header & Boutique Brand
      doc
        .fontSize(20)
        .font('Helvetica-Bold')
        .text('MASTER TAILOR BOUTIQUE', 40, 40)
        .fontSize(10)
        .font('Helvetica')
        .text('Bespoke Tailoring & Designer Haute Couture', 40, 65)
        .text('Email: info@mastertailor.com | Phone: +91 98765 43210', 40, 78);

      doc
        .fontSize(16)
        .font('Helvetica-Bold')
        .text('INVOICE / BILL', 400, 40, { align: 'right' })
        .fontSize(10)
        .font('Helvetica')
        .text(`Invoice No: ${invoiceNumber}`, 400, 60, { align: 'right' })
        .text(`Date: ${new Date(invoice.invoiceDate || Date.now()).toLocaleDateString()}`, 400, 75, { align: 'right' })
        .text(`Order No: ${order.orderNumber}`, 400, 90, { align: 'right' });

      doc.moveTo(40, 110).lineTo(555, 110).strokeColor('#c5a059').lineWidth(1.5).stroke();

      // 2. Customer & Delivery Information
      doc
        .fontSize(11)
        .font('Helvetica-Bold')
        .fillColor('#111827')
        .text('Billed To:', 40, 125);

      doc
        .fontSize(10)
        .font('Helvetica')
        .fillColor('#374151')
        .text(`${order.customer.firstName} ${order.customer.lastName}`, 40, 140)
        .text(`Email: ${order.customer.email}`, 40, 155)
        .text(`Phone: ${order.customer.phone || 'N/A'}`, 40, 170);

      doc
        .fontSize(11)
        .font('Helvetica-Bold')
        .fillColor('#111827')
        .text('Fulfillment Details:', 320, 125);

      const deliveryModeLabel = order.deliveryMode === 'STORE_PICKUP' ? 'Store Pickup' : 'Home Delivery';
      doc
        .fontSize(10)
        .font('Helvetica')
        .fillColor('#374151')
        .text(`Fulfillment Mode: ${deliveryModeLabel}`, 320, 140)
        .text(`Order Status: ${order.status.replace(/_/g, ' ')}`, 320, 155);

      if (order.deliveryAddress) {
        doc.text(
          `Address: ${order.deliveryAddress.addressLine1}, ${order.deliveryAddress.city}, ${order.deliveryAddress.state} - ${order.deliveryAddress.postalCode}`,
          320,
          170,
          { width: 230 }
        );
      }

      doc.moveTo(40, 210).lineTo(555, 210).strokeColor('#e5e7eb').lineWidth(1).stroke();

      // 3. Items Table Header
      let y = 225;
      doc
        .fontSize(10)
        .font('Helvetica-Bold')
        .fillColor('#111827')
        .text('#', 40, y)
        .text('Garment / Design', 70, y)
        .text('Category', 250, y)
        .text('Qty', 350, y, { align: 'center', width: 40 })
        .text('Rate', 410, y, { align: 'right', width: 60 })
        .text('Total (INR)', 480, y, { align: 'right', width: 75 });

      doc.moveTo(40, y + 15).lineTo(555, y + 15).strokeColor('#d1d5db').lineWidth(1).stroke();

      // 4. Line Items
      y += 25;
      order.items.forEach((item: any, idx: number) => {
        const designName = item.design ? item.design.name : 'Custom Tailored Garment';
        const designIdOrSku = item.design?.sku ? `SKU: ${item.design.sku}` : (item.designId ? `ID: ${item.designId.slice(0, 8)}` : '');

        doc
          .font('Helvetica')
          .fontSize(9)
          .fillColor('#1f2937')
          .text(`${idx + 1}`, 40, y)
          .text(designName, 70, y, { width: 170 });

        if (designIdOrSku) {
          doc
            .font('Helvetica-Oblique')
            .fontSize(7.5)
            .fillColor('#6b7280')
            .text(designIdOrSku, 70, y + 11, { width: 170 });
        }

        doc
          .font('Helvetica')
          .fontSize(9)
          .fillColor('#1f2937')
          .text(item.category ? item.category.name : '-', 250, y)
          .text(`${item.quantity}`, 350, y, { align: 'center', width: 40 })
          .text(`₹${Number(item.unitStitchingPrice).toFixed(2)}`, 410, y, { align: 'right', width: 60 })
          .text(`₹${Number(item.itemTotal).toFixed(2)}`, 480, y, { align: 'right', width: 75 });

        y += designIdOrSku ? 26 : 20;
      });

      doc.moveTo(40, y + 5).lineTo(555, y + 5).strokeColor('#e5e7eb').lineWidth(1).stroke();
      y += 15;

      // 5. Financial Summary Box
      const subtotal = Number(invoice.subtotal).toFixed(2);
      const additional = Number(invoice.additionalCharges).toFixed(2);
      const delivery = Number(invoice.deliveryCharge).toFixed(2);
      const discount = Number(invoice.discountAmount).toFixed(2);
      const total = Number(invoice.totalAmount).toFixed(2);
      const paid = Number(invoice.amountPaid).toFixed(2);
      const balance = Number(invoice.balanceDue).toFixed(2);

      const summaryX = 330;
      const valX = 475;

      doc.font('Helvetica').fontSize(9).fillColor('#4b5563');
      doc.text('Subtotal:', summaryX, y).text(`₹${subtotal}`, valX, y, { align: 'right', width: 80 });
      y += 15;

      if (Number(additional) > 0) {
        doc.text('Additional / Alteration Charges:', summaryX, y).text(`₹${additional}`, valX, y, { align: 'right', width: 80 });
        y += 15;
      }

      if (Number(delivery) > 0) {
        doc.text('Delivery Fee:', summaryX, y).text(`₹${delivery}`, valX, y, { align: 'right', width: 80 });
        y += 15;
      }

      if (Number(discount) > 0) {
        doc.text('Discount Applied:', summaryX, y).text(`-₹${discount}`, valX, y, { align: 'right', width: 80 });
        y += 15;
      }

      doc.moveTo(summaryX, y).lineTo(555, y).strokeColor('#d1d5db').lineWidth(1).stroke();
      y += 8;

      doc.font('Helvetica-Bold').fontSize(10).fillColor('#111827');
      doc.text('Total Amount:', summaryX, y).text(`₹${total}`, valX, y, { align: 'right', width: 80 });
      y += 18;

      doc.font('Helvetica').fontSize(9).fillColor('#059669');
      doc.text('Verified Amount Paid:', summaryX, y).text(`₹${paid}`, valX, y, { align: 'right', width: 80 });
      y += 15;

      doc.font('Helvetica-Bold').fontSize(10).fillColor('#dc2626');
      doc.text('Balance Due:', summaryX, y).text(`₹${balance}`, valX, y, { align: 'right', width: 80 });

      // 6. Footer Notes
      doc
        .fontSize(9)
        .font('Helvetica-Oblique')
        .fillColor('#6b7280')
        .text('Thank you for choosing Master Tailor Boutique! Please retain this invoice for alterations and delivery pickup.', 40, 750, {
          align: 'center',
          width: 515,
        });

      doc.end();

      writeStream.on('finish', () => {
        resolve(`/uploads/invoices/${fileName}`);
      });
      writeStream.on('error', reject);
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Generates or synchronizes an invoice for an order.
 */
export async function generateInvoice(orderId: string, actorId?: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      customer: true,
      deliveryAddress: true,
      items: {
        include: {
          design: { select: { id: true, name: true, sku: true } },
          category: { select: { id: true, name: true } },
        },
      },
      paymentTransactions: {
        where: { status: 'VERIFIED' },
      },
    },
  });

  if (!order) {
    throw new AppError('Order not found', 404);
  }

  // Check if invoice already exists
  const existing = await prisma.invoice.findUnique({ where: { orderId } });

  const invoiceNumber = existing ? existing.invoiceNumber : generateInvoiceNumber();

  // Fresh financial snapshots from order
  const subtotal = order.stitchingSubtotal;
  const additionalCharges = order.additionalCharges;
  const discountAmount = order.discountAmount;
  const deliveryCharge = order.deliveryCharge;
  const taxAmount = order.taxAmount;
  const totalAmount = order.totalAmount;
  const amountPaid = order.verifiedAmountPaid;
  const balanceDue = order.remainingBalance;

  // Generate PDF document
  const pdfUrl = await buildInvoicePdf(invoiceNumber, {
    subtotal,
    additionalCharges,
    deliveryCharge,
    discountAmount,
    totalAmount,
    amountPaid,
    balanceDue,
    invoiceDate: existing ? existing.invoiceDate : new Date(),
  }, order);

  let invoice;
  if (existing) {
    invoice = await prisma.invoice.update({
      where: { orderId },
      data: {
        subtotal,
        additionalCharges,
        discountAmount,
        deliveryCharge,
        taxAmount,
        totalAmount,
        amountPaid,
        balanceDue,
        pdfUrl,
      },
      include: {
        order: {
          include: {
            customer: { select: { id: true, firstName: true, lastName: true, email: true, phone: true } },
            items: {
              include: {
                design: { select: { id: true, name: true, sku: true } },
                category: { select: { id: true, name: true } },
              },
            },
          },
        },
      },
    });
  } else {
    invoice = await prisma.invoice.create({
      data: {
        invoiceNumber,
        orderId,
        subtotal,
        additionalCharges,
        discountAmount,
        deliveryCharge,
        taxAmount,
        totalAmount,
        amountPaid,
        balanceDue,
        pdfUrl,
      },
      include: {
        order: {
          include: {
            customer: { select: { id: true, firstName: true, lastName: true, email: true, phone: true } },
            items: {
              include: {
                design: { select: { id: true, name: true, sku: true } },
                category: { select: { id: true, name: true } },
              },
            },
          },
        },
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: actorId || null,
        action: 'INVOICE_GENERATED',
        targetType: 'Invoice',
        targetId: invoice.id,
        metadata: {
          invoiceNumber,
          orderNumber: order.orderNumber,
          totalAmount: totalAmount.toNumber(),
        },
      },
    });
  }

  return invoice;
}

export async function getInvoiceByOrderId(orderId: string, userId: string, isAdmin = false) {
  const existing = await prisma.invoice.findUnique({
    where: { orderId },
    include: {
      order: {
        include: {
          customer: { select: { id: true, firstName: true, lastName: true, email: true, phone: true } },
          items: {
            include: {
              design: { select: { id: true, name: true, sku: true } },
              category: { select: { id: true, name: true } },
            },
          },
          deliveryAddress: true,
          paymentTransactions: true,
        },
      },
    },
  });

  if (!existing) {
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) {
      throw new AppError('Order not found', 404);
    }
    if (order.customerId !== userId && !isAdmin) {
      throw new AppError('Access denied: You cannot access invoices for this order.', 403);
    }
    await generateInvoice(orderId, userId);
    return prisma.invoice.findUniqueOrThrow({
      where: { orderId },
      include: {
        order: {
          include: {
            customer: { select: { id: true, firstName: true, lastName: true, email: true, phone: true } },
            items: {
              include: {
                design: { select: { id: true, name: true, sku: true } },
                category: { select: { id: true, name: true } },
              },
            },
            deliveryAddress: true,
            paymentTransactions: true,
          },
        },
      },
    });
  }

  if (existing.order.customerId !== userId && !isAdmin) {
    throw new AppError('Access denied: You cannot access invoices for this order.', 403);
  }

  return existing;
}

export async function getInvoicePdfPath(orderId: string, userId: string, isAdmin = false): Promise<string> {
  const invoice = await getInvoiceByOrderId(orderId, userId, isAdmin);
  const pdfFileName = `${invoice.invoiceNumber}.pdf`;
  const absolutePath = path.resolve(__dirname, '../../../../uploads/invoices', pdfFileName);

  if (!fs.existsSync(absolutePath)) {
    // Regenerate PDF if file was cleaned or missing
    await generateInvoice(orderId, userId);
  }

  return absolutePath;
}

export async function getInvoicePdfPathById(invoiceId: string, userId: string, isAdmin = false): Promise<{ pdfPath: string; invoiceNumber: string }> {
  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: { order: { select: { id: true, customerId: true } } },
  });
  if (!invoice) {
    throw new AppError('Invoice not found', 404);
  }
  if (invoice.order.customerId !== userId && !isAdmin) {
    throw new AppError('Access denied: You cannot access this invoice.', 403);
  }
  const pdfPath = await getInvoicePdfPath(invoice.orderId, userId, isAdmin);
  return { pdfPath, invoiceNumber: invoice.invoiceNumber };
}

export async function listInvoices(query: QueryInvoicesInput) {
  const { page = 1, limit = 20, search, sortBy = 'invoiceDate', sortOrder = 'desc' } = query;
  const skip = (page - 1) * limit;

  const where: Prisma.InvoiceWhereInput = {
    ...(search && search.trim() !== ''
      ? {
          OR: [
            { invoiceNumber: { contains: search.trim(), mode: 'insensitive' } },
            { order: { orderNumber: { contains: search.trim(), mode: 'insensitive' } } },
            { order: { customer: { firstName: { contains: search.trim(), mode: 'insensitive' } } } },
            { order: { customer: { lastName: { contains: search.trim(), mode: 'insensitive' } } } },
          ],
        }
      : {}),
  };

  const [total, invoices] = await Promise.all([
    prisma.invoice.count({ where }),
    prisma.invoice.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: {
        order: {
          select: {
            id: true,
            orderNumber: true,
            status: true,
            customer: { select: { id: true, firstName: true, lastName: true, email: true, phone: true } },
            items: {
              include: {
                design: { select: { id: true, name: true, sku: true } },
              },
            },
          },
        },
      },
    }),
  ]);

  const mappedInvoices = invoices.map((inv) => ({
    ...inv,
    order: inv.order
      ? {
          ...inv.order,
          customer: inv.order.customer
            ? {
                ...inv.order.customer,
                name:
                  `${inv.order.customer.firstName || ''} ${inv.order.customer.lastName || ''}`.trim() ||
                  inv.order.customer.email,
              }
            : null,
        }
      : null,
  }));

  return {
    invoices: mappedInvoices,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}
