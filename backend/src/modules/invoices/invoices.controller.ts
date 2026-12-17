import { Request, Response, NextFunction } from 'express';
import { Role } from '@prisma/client';
import fs from 'fs';
import {
  generateInvoiceSchema,
  queryInvoicesSchema,
} from './invoices.validator';
import * as invoiceService from './invoices.service';

/**
 * POST /api/v1/invoices/generate
 * Generates or updates invoice for an order.
 */
export async function generateInvoiceHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const validated = generateInvoiceSchema.parse(req.body);
    const invoice = await invoiceService.generateInvoice(validated.orderId, req.user?.id);
    res.status(201).json({
      success: true,
      message: 'Invoice generated successfully',
      data: invoice,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/invoices/order/:orderId
 * Retrieves invoice details for an order.
 */
export async function getInvoiceByOrderIdHandler(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const orderId = req.params.orderId;
    const userId = req.user!.id;
    const isAdmin = req.user?.role === Role.ADMIN;

    const invoice = await invoiceService.getInvoiceByOrderId(orderId, userId, isAdmin);
    res.status(200).json({
      success: true,
      data: invoice,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/invoices/order/:orderId/pdf
 * Streams / downloads the PDF invoice file.
 */
export async function downloadInvoicePdfHandler(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const orderId = req.params.orderId;
    const userId = req.user!.id;
    const isAdmin = req.user?.role === Role.ADMIN;

    const pdfPath = await invoiceService.getInvoicePdfPath(orderId, userId, isAdmin);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="Invoice-${orderId.slice(0, 8)}.pdf"`
    );

    const stream = fs.createReadStream(pdfPath);
    stream.pipe(res);
  } catch (error) {
    next(error);
  }
}

export async function downloadInvoicePdfByIdHandler(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const invoiceId = req.params.id;
    const userId = req.user!.id;
    const isAdmin = req.user?.role === Role.ADMIN;

    const { pdfPath, invoiceNumber } = await invoiceService.getInvoicePdfPathById(invoiceId, userId, isAdmin);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${invoiceNumber}.pdf"`
    );

    const stream = fs.createReadStream(pdfPath);
    stream.pipe(res);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/invoices
 * Admin lists all invoices.
 */
export async function listInvoicesHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const query = queryInvoicesSchema.parse(req.query);
    const result = await invoiceService.listInvoices(query);
    res.status(200).json({
      success: true,
      data: result.invoices,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
}
