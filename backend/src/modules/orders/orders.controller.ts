import { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import * as ordersService from './orders.service';
import { queryOrdersSchema } from './orders.validator';
import { Role } from '@prisma/client';

export async function handleCreateOrder(req: Request, res: Response, next: NextFunction) {
  try {
    const order = await ordersService.createOrder(req.user!.id, req.body);
    return res.status(201).json({
      success: true,
      message: 'Order placed successfully',
      data: { order },
    });
  } catch (error) {
    next(error);
  }
}

export async function handleGetMyOrders(req: Request, res: Response, next: NextFunction) {
  try {
    const query = await queryOrdersSchema.parseAsync(req.query);
    const result = await ordersService.getCustomerOrders(req.user!.id, query);
    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function handleGetAllOrders(req: Request, res: Response, next: NextFunction) {
  try {
    const query = await queryOrdersSchema.parseAsync(req.query);
    const result = await ordersService.getAllOrders(query);
    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function handleGetOrderById(req: Request, res: Response, next: NextFunction) {
  try {
    const isAdmin = req.user?.role === Role.ADMIN;
    const order = await ordersService.getOrderById(req.params.id, req.user!.id, isAdmin);
    return res.status(200).json({
      success: true,
      data: { order },
    });
  } catch (error) {
    next(error);
  }
}

export async function handleUpdateOrderStatus(req: Request, res: Response, next: NextFunction) {
  try {
    const order = await ordersService.updateOrderStatus(
      req.params.id,
      req.body.status,
      req.body.note,
      req.user?.id
    );
    return res.status(200).json({
      success: true,
      message: `Order status updated to ${req.body.status}`,
      data: { order },
    });
  } catch (error) {
    next(error);
  }
}

export async function handleCancelOrder(req: Request, res: Response, next: NextFunction) {
  try {
    const order = await ordersService.cancelCustomerOrder(
      req.params.id,
      req.user!.id,
      req.body?.reason
    );
    return res.status(200).json({
      success: true,
      message: 'Order cancelled successfully',
      data: { order },
    });
  } catch (error) {
    next(error);
  }
}

export async function handleDownloadCuttingSlip(req: Request, res: Response, next: NextFunction) {
  try {
    const orderId = req.params.id;
    const userId = req.user!.id;
    const isAdmin = req.user?.role === Role.ADMIN;

    const order = await ordersService.getOrderById(orderId, userId, isAdmin);
    const { buildCuttingSlipPdf } = await import('./cuttingSlip.service');
    const pdfPath = await buildCuttingSlipPdf(order);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="Cutting-Slip-${order.orderNumber}.pdf"`
    );
    const stream = fs.createReadStream(pdfPath);
    stream.pipe(res);
  } catch (error) {
    next(error);
  }
}
