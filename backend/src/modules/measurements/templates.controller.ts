import { Request, Response, NextFunction } from 'express';
import * as templatesService from './templates.service';

export async function handleGetTemplates(req: Request, res: Response, next: NextFunction) {
  try {
    const categoryId = req.query.categoryId as string | undefined;
    if (categoryId) {
      const template = await templatesService.getTemplateByCategoryId(categoryId);
      return res.status(200).json({
        success: true,
        data: { template },
      });
    }

    const templates = await templatesService.getTemplates();
    return res.status(200).json({
      success: true,
      data: { templates },
    });
  } catch (error) {
    next(error);
  }
}

export async function handleGetTemplateById(req: Request, res: Response, next: NextFunction) {
  try {
    const template = await templatesService.getTemplateById(req.params.id);
    return res.status(200).json({
      success: true,
      data: { template },
    });
  } catch (error) {
    next(error);
  }
}

export async function handleUpdateTemplate(req: Request, res: Response, next: NextFunction) {
  try {
    const template = await templatesService.updateTemplate(
      req.params.id,
      req.body,
      req.user?.id
    );
    return res.status(200).json({
      success: true,
      message: 'Measurement template updated successfully',
      data: { template },
    });
  } catch (error) {
    next(error);
  }
}

export async function handleAddField(req: Request, res: Response, next: NextFunction) {
  try {
    const field = await templatesService.addFieldToTemplate(
      req.params.id,
      req.body,
      req.user?.id
    );
    return res.status(201).json({
      success: true,
      message: 'Measurement field added successfully',
      data: { field },
    });
  } catch (error) {
    next(error);
  }
}

export async function handleUpdateField(req: Request, res: Response, next: NextFunction) {
  try {
    const field = await templatesService.updateTemplateField(
      req.params.fieldId,
      req.body,
      req.user?.id
    );
    return res.status(200).json({
      success: true,
      message: 'Measurement field updated successfully',
      data: { field },
    });
  } catch (error) {
    next(error);
  }
}

export async function handleDeleteField(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await templatesService.deleteTemplateField(
      req.params.fieldId,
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
