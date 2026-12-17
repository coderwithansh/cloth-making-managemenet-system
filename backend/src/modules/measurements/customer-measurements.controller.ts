import { Request, Response, NextFunction } from 'express';
import * as customerMeasurementsService from './customer-measurements.service';
import { Role } from '@prisma/client';

export async function handleCreateCustomerMeasurement(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const profile = await customerMeasurementsService.createCustomerMeasurement(
      req.user!.id,
      req.body
    );
    return res.status(201).json({
      success: true,
      message: 'Measurement profile created successfully',
      data: { profile },
    });
  } catch (error) {
    next(error);
  }
}

export async function handleGetMyMeasurements(req: Request, res: Response, next: NextFunction) {
  try {
    const profiles = await customerMeasurementsService.getCustomerMeasurements(req.user!.id);
    return res.status(200).json({
      success: true,
      data: { profiles },
    });
  } catch (error) {
    next(error);
  }
}

export async function handleGetCustomerMeasurementById(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const isAdmin = req.user?.role === Role.ADMIN;
    const profile = await customerMeasurementsService.getCustomerMeasurementById(
      req.params.id,
      req.user!.id,
      isAdmin
    );
    return res.status(200).json({
      success: true,
      data: { profile },
    });
  } catch (error) {
    next(error);
  }
}

export async function handleUpdateCustomerMeasurement(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const profile = await customerMeasurementsService.updateCustomerMeasurement(
      req.params.id,
      req.user!.id,
      req.body
    );
    return res.status(200).json({
      success: true,
      message: 'Measurement profile updated successfully',
      data: { profile },
    });
  } catch (error) {
    next(error);
  }
}

export async function handleDeleteCustomerMeasurement(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const result = await customerMeasurementsService.deleteCustomerMeasurement(
      req.params.id,
      req.user!.id
    );
    return res.status(200).json({
      success: true,
      message: 'Measurement profile deactivated successfully',
      data: { profile: result },
    });
  } catch (error) {
    next(error);
  }
}
