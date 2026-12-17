import { Request, Response, NextFunction } from 'express';
import * as categoriesService from './categories.service';
import { Role } from '@prisma/client';

export async function handleGetCategories(req: Request, res: Response, next: NextFunction) {
  try {
    const isAdmin = req.user?.role === Role.ADMIN;
    const includeInactive = isAdmin && req.query.includeInactive === 'true';

    const categories = await categoriesService.getCategories(includeInactive);
    return res.status(200).json({
      success: true,
      data: { categories },
    });
  } catch (error) {
    next(error);
  }
}

export async function handleGetCategoryById(req: Request, res: Response, next: NextFunction) {
  try {
    const category = await categoriesService.getCategoryById(req.params.id);
    return res.status(200).json({
      success: true,
      data: { category },
    });
  } catch (error) {
    next(error);
  }
}

export async function handleCreateCategory(req: Request, res: Response, next: NextFunction) {
  try {
    const category = await categoriesService.createCategory(req.body, req.user?.id);
    return res.status(201).json({
      success: true,
      message: 'Category created successfully',
      data: { category },
    });
  } catch (error) {
    next(error);
  }
}

export async function handleUpdateCategory(req: Request, res: Response, next: NextFunction) {
  try {
    const category = await categoriesService.updateCategory(
      req.params.id,
      req.body,
      req.user?.id
    );
    return res.status(200).json({
      success: true,
      message: 'Category updated successfully',
      data: { category },
    });
  } catch (error) {
    next(error);
  }
}

export async function handleDeleteCategory(req: Request, res: Response, next: NextFunction) {
  try {
    const category = await categoriesService.deleteCategory(req.params.id, req.user?.id);
    return res.status(200).json({
      success: true,
      message: 'Category deactivated successfully',
      data: { category },
    });
  } catch (error) {
    next(error);
  }
}

export async function handleCreateSubcategory(req: Request, res: Response, next: NextFunction) {
  try {
    const subcategory = await categoriesService.createSubcategory(
      req.params.id,
      req.body,
      req.user?.id
    );
    return res.status(201).json({
      success: true,
      message: 'Subcategory created successfully',
      data: { subcategory },
    });
  } catch (error) {
    next(error);
  }
}

export async function handleUpdateSubcategory(req: Request, res: Response, next: NextFunction) {
  try {
    const subcategory = await categoriesService.updateSubcategory(
      req.params.subId,
      req.body,
      req.user?.id
    );
    return res.status(200).json({
      success: true,
      message: 'Subcategory updated successfully',
      data: { subcategory },
    });
  } catch (error) {
    next(error);
  }
}

export async function handleDeleteSubcategory(req: Request, res: Response, next: NextFunction) {
  try {
    const subcategory = await categoriesService.deleteSubcategory(
      req.params.subId,
      req.user?.id
    );
    return res.status(200).json({
      success: true,
      message: 'Subcategory deactivated successfully',
      data: { subcategory },
    });
  } catch (error) {
    next(error);
  }
}
