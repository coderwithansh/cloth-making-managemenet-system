import { Request, Response, NextFunction } from 'express';
import * as addressService from './addresses.service';
import { Role } from '@prisma/client';

export async function handleGetAddresses(req: Request, res: Response, next: NextFunction) {
  try {
    const addresses = await addressService.getCustomerAddresses(req.user!.id);
    return res.status(200).json({
      success: true,
      data: { addresses },
    });
  } catch (error) {
    next(error);
  }
}

export async function handleGetAddressById(req: Request, res: Response, next: NextFunction) {
  try {
    const isAdmin = req.user?.role === Role.ADMIN;
    const address = await addressService.getAddressById(req.params.id, req.user!.id, isAdmin);
    return res.status(200).json({
      success: true,
      data: { address },
    });
  } catch (error) {
    next(error);
  }
}

export async function handleCreateAddress(req: Request, res: Response, next: NextFunction) {
  try {
    const address = await addressService.createAddress(req.user!.id, req.body);
    return res.status(201).json({
      success: true,
      message: 'Delivery address saved successfully',
      data: { address },
    });
  } catch (error) {
    next(error);
  }
}

export async function handleUpdateAddress(req: Request, res: Response, next: NextFunction) {
  try {
    const address = await addressService.updateAddress(req.params.id, req.user!.id, req.body);
    return res.status(200).json({
      success: true,
      message: 'Delivery address updated successfully',
      data: { address },
    });
  } catch (error) {
    next(error);
  }
}

export async function handleDeleteAddress(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await addressService.deleteAddress(req.params.id, req.user!.id);
    return res.status(200).json({
      success: true,
      message: result.message,
    });
  } catch (error) {
    next(error);
  }
}
