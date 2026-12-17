import { Request, Response, NextFunction } from 'express';
import * as authService from './auth.service';

export async function handleRegister(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await authService.registerCustomer(req.body);
    return res.status(201).json({
      success: true,
      message: 'Account created successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function handleLogin(req: Request, res: Response, next: NextFunction) {
  try {
    const clientMeta = {
      ipAddress: req.ip || req.socket.remoteAddress,
      userAgent: req.headers['user-agent'],
    };
    const result = await authService.loginUser(req.body, clientMeta);
    return res.status(200).json({
      success: true,
      message: 'Login successful',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function handleGetProfile(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await authService.getCurrentUserProfile(req.user!.id);
    return res.status(200).json({
      success: true,
      data: { user },
    });
  } catch (error) {
    next(error);
  }
}

export async function handleUpdateProfile(req: Request, res: Response, next: NextFunction) {
  try {
    const updatedUser = await authService.updateUserProfile(req.user!.id, req.body);
    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: { user: updatedUser },
    });
  } catch (error) {
    next(error);
  }
}

export async function handleChangePassword(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await authService.changeUserPassword(req.user!.id, req.body);
    return res.status(200).json({
      success: true,
      message: result.message,
    });
  } catch (error) {
    next(error);
  }
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function handleLogout(req: Request, res: Response, next: NextFunction) {
  // Stateless JWT: Instruct client to drop token
  return res.status(200).json({
    success: true,
    message: 'Logged out successfully',
  });
}

export async function handleGetCustomers(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await authService.getCustomers({
      search: req.query.search as string | undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      page: req.query.page ? Number(req.query.page) : undefined,
    });
    return res.status(200).json({
      success: true,
      data: result.customers,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
}
