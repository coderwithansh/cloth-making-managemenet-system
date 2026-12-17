import { Request, Response, NextFunction } from 'express';
import { Role } from '@prisma/client';
import {
  updateDeliveryStatusSchema,
  queryDeliveriesSchema,
} from './delivery.validator';
import * as deliveryService from './delivery.service';

/**
 * GET /api/v1/delivery
 * Admin lists all deliveries with filters and overdue checks.
 */
export async function getDeliveriesHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const query = queryDeliveriesSchema.parse(req.query);
    const result = await deliveryService.getDeliveries(query);

    res.status(200).json({
      success: true,
      data: result.deliveries,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/delivery/overdue
 * Admin gets all orders with missed deadlines.
 */
export async function getOverdueOrdersHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const overdue = await deliveryService.getOverdueOrders();
    res.status(200).json({
      success: true,
      data: overdue,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/delivery/order/:orderId
 * Retrieves delivery record for an order.
 */
export async function getDeliveryByOrderIdHandler(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const orderId = req.params.orderId;
    const userId = req.user!.id;
    const isAdmin = req.user?.role === Role.ADMIN;

    const delivery = await deliveryService.getDeliveryByOrderId(orderId, userId, isAdmin);

    res.status(200).json({
      success: true,
      data: delivery,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/v1/delivery/order/:orderId
 * Admin updates delivery record and fulfillment status.
 */
export async function updateDeliveryStatusHandler(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const orderId = req.params.orderId;
    const validated = updateDeliveryStatusSchema.parse(req.body);
    const adminId = req.user!.id;

    const updated = await deliveryService.updateDeliveryStatus(orderId, validated, adminId);

    res.status(200).json({
      success: true,
      message: 'Delivery status updated successfully',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}
