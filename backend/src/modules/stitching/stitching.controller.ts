import { Request, Response, NextFunction } from 'express';
import { Role } from '@prisma/client';
import {
  createStitchingTaskSchema,
  updateStitchingTaskSchema,
  recordQualityCheckSchema,
  createAlterationRequestSchema,
  updateAlterationStatusSchema,
  queryTasksSchema,
  queryAlterationsSchema,
} from './stitching.validator';
import * as stitchingService from './stitching.service';

// -------------------------------------------------------------
// STITCHING TASKS
// -------------------------------------------------------------
export async function createStitchingTaskHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const validated = createStitchingTaskSchema.parse(req.body);
    const task = await stitchingService.createStitchingTask(validated, req.user?.id);
    res.status(201).json({
      success: true,
      message: 'Stitching task created successfully',
      data: task,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateStitchingTaskHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const validated = updateStitchingTaskSchema.parse(req.body);
    const updated = await stitchingService.updateStitchingTask(req.params.id, validated, req.user?.id);
    res.status(200).json({
      success: true,
      message: 'Stitching task updated successfully',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}

export async function getStitchingTasksHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const query = queryTasksSchema.parse(req.query);
    const result = await stitchingService.getStitchingTasks(query);
    res.status(200).json({
      success: true,
      data: result.tasks,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
}

export async function getOrderStitchingPipelineHandler(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const orderId = req.params.orderId;
    const userId = req.user!.id;
    const isAdmin = req.user?.role === Role.ADMIN;

    const pipeline = await stitchingService.getOrderStitchingPipeline(orderId, userId, isAdmin);
    res.status(200).json({
      success: true,
      data: pipeline,
    });
  } catch (error) {
    next(error);
  }
}

// -------------------------------------------------------------
// QUALITY CHECKS
// -------------------------------------------------------------
export async function recordQualityCheckHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const validated = recordQualityCheckSchema.parse(req.body);
    const adminId = req.user!.id;
    const qc = await stitchingService.recordQualityCheck(validated, adminId);
    res.status(201).json({
      success: true,
      message: `Quality check recorded: ${validated.isPassed ? 'PASSED' : 'FAILED'}`,
      data: qc,
    });
  } catch (error) {
    next(error);
  }
}

export async function getOrderQualityChecksHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const orderId = req.params.orderId;
    const userId = req.user!.id;
    const isAdmin = req.user?.role === Role.ADMIN;

    const checks = await stitchingService.getOrderQualityChecks(orderId, userId, isAdmin);
    res.status(200).json({
      success: true,
      data: checks,
    });
  } catch (error) {
    next(error);
  }
}

// -------------------------------------------------------------
// ALTERATION REQUESTS
// -------------------------------------------------------------
export async function createAlterationRequestHandler(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const validated = createAlterationRequestSchema.parse(req.body);
    const customerId = req.user!.id;
    const isAdmin = req.user?.role === Role.ADMIN;

    const alteration = await stitchingService.createAlterationRequest(
      customerId,
      validated,
      isAdmin
    );

    res.status(201).json({
      success: true,
      message: 'Alteration request submitted successfully',
      data: alteration,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateAlterationStatusHandler(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const validated = updateAlterationStatusSchema.parse(req.body);
    const adminId = req.user!.id;
    const updated = await stitchingService.updateAlterationStatus(req.params.id, validated, adminId);
    res.status(200).json({
      success: true,
      message: 'Alteration status updated successfully',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}

export async function getAlterationsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const query = queryAlterationsSchema.parse(req.query);
    const customerId = req.user!.id;
    const isAdmin = req.user?.role === Role.ADMIN;

    const result = await stitchingService.getAlterations(query, customerId, isAdmin);
    res.status(200).json({
      success: true,
      data: result.alterations,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
}
