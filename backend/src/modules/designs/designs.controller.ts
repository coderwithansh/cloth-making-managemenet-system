import { Request, Response, NextFunction } from 'express';
import * as designsService from './designs.service';
import { createDesignSchema, updateDesignSchema, queryDesignsSchema } from './designs.validator';
import { Role } from '@prisma/client';

export async function handleGetDesigns(req: Request, res: Response, next: NextFunction) {
  try {
    const query = await queryDesignsSchema.parseAsync(req.query);
    const isAdmin = req.user?.role === Role.ADMIN;

    const result = await designsService.getDesigns(query, isAdmin);
    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function handleGetDesignById(req: Request, res: Response, next: NextFunction) {
  try {
    const isAdmin = req.user?.role === Role.ADMIN;
    const design = await designsService.getDesignById(req.params.id, isAdmin);
    return res.status(200).json({
      success: true,
      data: { design },
    });
  } catch (error) {
    next(error);
  }
}

export async function handleCreateDesign(req: Request, res: Response, next: NextFunction) {
  try {
    // Validate request body
    const validatedBody = await createDesignSchema.parseAsync(req.body);
    const files = (req.files as Express.Multer.File[]) || [];

    const design = await designsService.createDesign(validatedBody, files, req.user?.id);
    return res.status(201).json({
      success: true,
      message: 'Design created successfully',
      data: { design },
    });
  } catch (error) {
    next(error);
  }
}

export async function handleUpdateDesign(req: Request, res: Response, next: NextFunction) {
  try {
    const validatedBody = await updateDesignSchema.parseAsync(req.body);
    const design = await designsService.updateDesign(req.params.id, validatedBody, req.user?.id);
    return res.status(200).json({
      success: true,
      message: 'Design updated successfully',
      data: { design },
    });
  } catch (error) {
    next(error);
  }
}

export async function handleDeleteDesign(req: Request, res: Response, next: NextFunction) {
  try {
    const design = await designsService.deleteDesign(req.params.id, req.user?.id);
    return res.status(200).json({
      success: true,
      message: 'Design deactivated successfully',
      data: { design },
    });
  } catch (error) {
    next(error);
  }
}

export async function handleAddImages(req: Request, res: Response, next: NextFunction) {
  try {
    const files = (req.files as Express.Multer.File[]) || [];
    const images = await designsService.addDesignImages(req.params.id, files, req.user?.id);
    return res.status(201).json({
      success: true,
      message: 'Images added successfully',
      data: { images },
    });
  } catch (error) {
    next(error);
  }
}

export async function handleDeleteImage(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await designsService.deleteDesignImage(
      req.params.id,
      req.params.imageId,
      req.user?.id
    );
    return res.status(200).json({
      success: true,
      message: result.message,
    });
  } catch (error) {
    next(error);
  }
}

export async function handleSetPrimaryImage(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await designsService.setPrimaryImage(
      req.params.id,
      req.params.imageId,
      req.user?.id
    );
    return res.status(200).json({
      success: true,
      message: result.message,
    });
  } catch (error) {
    next(error);
  }
}
