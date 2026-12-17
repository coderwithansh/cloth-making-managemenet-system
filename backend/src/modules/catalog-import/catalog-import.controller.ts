import { Request, Response, NextFunction } from 'express';
import * as catalogImportService from './catalog-import.service';
import { commitImportSchema } from './catalog-import.validator';
import { AppError } from '../../middleware/errorHandler';

export async function handleGetTemplate(req: Request, res: Response, next: NextFunction) {
  try {
    const format = req.params.format?.toLowerCase() === 'xlsx' ? 'xlsx' : 'csv';
    const { buffer, contentType } = catalogImportService.generateTemplate(format);

    res.setHeader('Content-Type', contentType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="tsms-catalog-import-template.${format}"`
    );
    return res.send(buffer);
  } catch (error) {
    next(error);
  }
}

export async function handlePreviewImport(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.file) {
      throw new AppError('No spreadsheet file uploaded. Please upload a .csv or .xlsx file.', 400);
    }

    const preview = await catalogImportService.previewImport(req.file, req.user?.id);
    return res.status(200).json({
      success: true,
      message: 'Spreadsheet analyzed successfully',
      data: preview,
    });
  } catch (error) {
    next(error);
  }
}

export async function handleCommitImport(req: Request, res: Response, next: NextFunction) {
  try {
    const validated = await commitImportSchema.parseAsync(req.body);
    const result = await catalogImportService.commitImport(
      validated.importId,
      validated.mode,
      req.user?.id
    );

    return res.status(200).json({
      success: true,
      message: `Catalog import committed successfully in ${validated.mode} mode`,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function handleGetImportHistory(req: Request, res: Response, next: NextFunction) {
  try {
    const page = Math.max(1, parseInt(req.query.page as string, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string, 10) || 20));

    const history = await catalogImportService.getImportHistory(page, limit);
    return res.status(200).json({
      success: true,
      data: history,
    });
  } catch (error) {
    next(error);
  }
}

export async function handleGetImportErrors(req: Request, res: Response, next: NextFunction) {
  try {
    const report = await catalogImportService.getImportErrors(req.params.id);
    return res.status(200).json({
      success: true,
      data: report,
    });
  } catch (error) {
    next(error);
  }
}
