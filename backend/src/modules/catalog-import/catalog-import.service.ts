import xlsx from 'xlsx';
import fs from 'fs';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { ImportFileType, ImportStatus, ImportRowStatus, Prisma } from '@prisma/client';
import { importRowSchema } from './catalog-import.validator';

export interface SampleTemplateRow {
  name: string;
  sku: string;
  category: string;
  subcategory: string;
  description: string;
  stitchingPrice: number;
  estimatedDays: number;
  imageUrl: string;
}

const SAMPLE_TEMPLATE_DATA: SampleTemplateRow[] = [
  {
    name: 'Royal Anarkali Suit',
    sku: 'SUIT-ANAR-001',
    category: 'Suit',
    subcategory: 'Anarkali Suit',
    description: 'Flared regal silhouette with heavy embroidery and churidar bottoms',
    stitchingPrice: 1850.0,
    estimatedDays: 5,
    imageUrl: 'https://images.unsplash.com/photo-suit-sample',
  },
  {
    name: 'Classic Silk Blouse',
    sku: 'BLOUSE-SLK-001',
    category: 'Blouse',
    subcategory: 'Regular Blouse',
    description: 'Pure raw silk bodice with elbow length sleeves and standard hooks',
    stitchingPrice: 950.0,
    estimatedDays: 3,
    imageUrl: 'https://images.unsplash.com/photo-blouse-sample',
  },
  {
    name: 'Bridal Zari Lehenga',
    sku: 'LEH-BRD-001',
    category: 'Lacha / Lehenga',
    subcategory: 'Bridal Lacha',
    description: 'Heavy zardozi embroidered bridal skirt with can-can lining and choli',
    stitchingPrice: 4500.0,
    estimatedDays: 7,
    imageUrl: 'https://images.unsplash.com/photo-lehenga-sample',
  },
];

/**
 * Generates downloadable spreadsheet template for catalog bulk imports.
 */
export function generateTemplate(format: 'csv' | 'xlsx'): { buffer: Buffer; contentType: string } {
  const worksheet = xlsx.utils.json_to_sheet(SAMPLE_TEMPLATE_DATA);
  const workbook = xlsx.utils.book_new();
  xlsx.utils.book_append_sheet(workbook, worksheet, 'CatalogTemplate');

  if (format === 'csv') {
    const csvContent = xlsx.utils.sheet_to_csv(worksheet);
    return {
      buffer: Buffer.from(csvContent, 'utf-8'),
      contentType: 'text/csv',
    };
  }

  const xlsxBuffer = xlsx.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  return {
    buffer: xlsxBuffer,
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  };
}

/**
 * Validates uploaded CSV/XLSX file and generates a row-level preview.
 */
export async function previewImport(file: Express.Multer.File, actorId?: string) {
  try {
    const workbook = xlsx.readFile(file.path);
    const sheetName = workbook.SheetNames[0];

    if (!sheetName) {
      throw new AppError('The uploaded workbook contains no worksheets', 400);
    }

    const worksheet = workbook.Sheets[sheetName];
    // Read rows as JSON with empty strings for blank cells
    const rawRows = xlsx.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
      defval: '',
      raw: false,
    });

    if (rawRows.length === 0) {
      throw new AppError('The uploaded file contains no data rows', 400);
    }

    if (rawRows.length > 500) {
      throw new AppError(
        `Batch limit exceeded: The spreadsheet contains ${rawRows.length} rows. Maximum allowed is 500 rows per batch.`,
        400
      );
    }

    // Load active categories and subcategories into memory for fast relational checks
    const activeCategories = await prisma.category.findMany({
      where: { isActive: true },
      include: { subcategories: { where: { isActive: true } } },
    });

    const categoryMap = new Map<string, { id: string; subcategories: Map<string, string> }>();
    for (const cat of activeCategories) {
      const subMap = new Map<string, string>();
      for (const sub of cat.subcategories) {
        subMap.set(sub.name.toLowerCase().trim(), sub.id);
      }
      categoryMap.set(cat.name.toLowerCase().trim(), { id: cat.id, subcategories: subMap });
    }

    // Load all existing SKUs to detect collisions with database
    const existingDbSkus = new Set(
      (await prisma.design.findMany({ select: { sku: true } })).map((d: { sku: string }) => d.sku.toUpperCase())
    );

    const fileSkusSeen = new Set<string>();

    const processedRows: {
      rowNumber: number;
      rawData: Record<string, unknown>;
      status: ImportRowStatus;
      errors: string[];
      mappedCategoryId?: string;
      mappedSubcategoryId?: string;
    }[] = [];

    let validCount = 0;
    let invalidCount = 0;

    for (let i = 0; i < rawRows.length; i++) {
      const row = rawRows[i];
      const rowNumber = i + 2; // Spreadsheet row index (Row 1 is headers)
      const rowErrors: string[] = [];

      // 1. Zod Schema Validation
      const parseResult = importRowSchema.safeParse(row);
      let validatedData = parseResult.success ? parseResult.data : null;

      if (!parseResult.success) {
        for (const issue of parseResult.error.issues) {
          rowErrors.push(`${issue.path.join('.')}: ${issue.message}`);
        }
      }

      const rawSku = String(row.sku || '').toUpperCase().trim();
      const rawCategory = String(row.category || '').toLowerCase().trim();
      const rawSubcategory = String(row.subcategory || '').toLowerCase().trim();

      // 2. File-level SKU uniqueness
      if (rawSku) {
        if (fileSkusSeen.has(rawSku)) {
          rowErrors.push(`Duplicate SKU "${rawSku}" found multiple times in this spreadsheet`);
        } else {
          fileSkusSeen.add(rawSku);
        }

        // 3. Database-level SKU uniqueness
        if (existingDbSkus.has(rawSku)) {
          rowErrors.push(`SKU "${rawSku}" already exists in the catalog database`);
        }
      }

      // 4. Category & Subcategory Relational Validation
      let mappedCategoryId: string | undefined;
      let mappedSubcategoryId: string | undefined;

      const catInfo = categoryMap.get(rawCategory);
      if (!catInfo) {
        rowErrors.push(
          `Category "${row.category}" does not exist or is inactive. Available categories: ${Array.from(
            categoryMap.keys()
          ).join(', ')}`
        );
      } else {
        mappedCategoryId = catInfo.id;
        const subId = catInfo.subcategories.get(rawSubcategory);
        if (!subId) {
          rowErrors.push(
            `Subcategory "${row.subcategory}" does not belong to category "${row.category}". Available subcategories: ${Array.from(
              catInfo.subcategories.keys()
            ).join(', ')}`
          );
        } else {
          mappedSubcategoryId = subId;
        }
      }

      const isValid = rowErrors.length === 0 && validatedData !== null;
      if (isValid) {
        validCount++;
      } else {
        invalidCount++;
      }

      processedRows.push({
        rowNumber,
        rawData: {
          ...row,
          ...(mappedCategoryId ? { _categoryId: mappedCategoryId } : {}),
          ...(mappedSubcategoryId ? { _subcategoryId: mappedSubcategoryId } : {}),
        },
        status: isValid ? ImportRowStatus.VALID : ImportRowStatus.INVALID,
        errors: rowErrors,
        mappedCategoryId,
        mappedSubcategoryId,
      });
    }

    const fileExt = file.originalname.toLowerCase().endsWith('.xlsx')
      ? ImportFileType.XLSX
      : ImportFileType.CSV;

    // Save batch preview in database
    const catalogImport = await prisma.catalogImport.create({
      data: {
        filename: file.originalname,
        fileType: fileExt,
        totalRows: rawRows.length,
        successfulRows: validCount,
        failedRows: invalidCount,
        status: ImportStatus.PREVIEW,
        createdById: actorId || null,
        rows: {
          create: processedRows.map((r) => ({
            rowNumber: r.rowNumber,
            rawData: r.rawData as any,
            status: r.status,
            errorDetails: r.errors.length > 0 ? r.errors.join('; ') : null,
          })),
        },
      },
      include: {
        rows: {
          orderBy: { rowNumber: 'asc' },
        },
      },
    });

    return {
      importId: catalogImport.id,
      filename: catalogImport.filename,
      fileType: catalogImport.fileType,
      totalRows: catalogImport.totalRows,
      validRowsCount: validCount,
      invalidRowsCount: invalidCount,
      isFullyValid: invalidCount === 0,
      rows: processedRows.map((r) => ({
        rowNumber: r.rowNumber,
        status: r.status,
        errors: r.errors,
        data: r.rawData,
      })),
    };
  } finally {
    // Unlink temporary upload file
    if (fs.existsSync(file.path)) {
      try {
        fs.unlinkSync(file.path);
      } catch (err) {
        console.warn('Failed to delete temporary import file:', err);
      }
    }
  }
}

/**
 * Commits an import batch into actual catalog Design records.
 * Supports explicit 'all-or-nothing' or 'partial' commit modes.
 */
export async function commitImport(
  importId: string,
  mode: 'all-or-nothing' | 'partial' = 'partial',
  actorId?: string
) {
  const catalogImport = await prisma.catalogImport.findUnique({
    where: { id: importId },
    include: {
      rows: {
        orderBy: { rowNumber: 'asc' },
      },
    },
  });

  if (!catalogImport) {
    throw new AppError('Import batch not found', 404);
  }

  if (catalogImport.status !== ImportStatus.PREVIEW) {
    throw new AppError(
      `Import batch cannot be committed because it is in "${catalogImport.status}" status.`,
      400
    );
  }

  const invalidRows = catalogImport.rows.filter((r: { status: ImportRowStatus }) => r.status === ImportRowStatus.INVALID);
  const validRows = catalogImport.rows.filter((r: { status: ImportRowStatus }) => r.status === ImportRowStatus.VALID);

  // Enforce all-or-nothing atomic constraint
  if (mode === 'all-or-nothing' && invalidRows.length > 0) {
    throw new AppError(
      `All-or-nothing import mode failed: The batch contains ${invalidRows.length} invalid row(s). No designs were imported.`,
      400
    );
  }

  if (validRows.length === 0) {
    throw new AppError('No valid rows available to import in this batch.', 400);
  }

  // Commit valid rows inside database transaction
  const committedDesigns = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const created = [];

    for (const rowRecord of validRows) {
      const data = rowRecord.rawData as Record<string, unknown>;
      const sku = String(data.sku).toUpperCase().trim();
      const categoryId = String(data._categoryId);
      const subcategoryId = String(data._subcategoryId);
      const stitchingPrice = new Prisma.Decimal(Number(data.stitchingPrice));
      const estimatedDays = Number(data.estimatedDays) || 3;
      const imageUrl = data.imageUrl ? String(data.imageUrl).trim() : null;

      // Create design
      const design = await tx.design.create({
        data: {
          name: String(data.name).trim(),
          sku,
          description: data.description ? String(data.description).trim() : null,
          categoryId,
          subcategoryId,
          stitchingPrice,
          estimatedDays,
          isActive: true,
          ...(imageUrl
            ? {
                images: {
                  create: [
                    {
                      imageUrl,
                      isPrimary: true,
                      displayOrder: 0,
                    },
                  ],
                },
              }
            : {}),
        },
      });

      // Update row status to COMMITTED
      await tx.catalogImportRow.update({
        where: { id: rowRecord.id },
        data: { status: ImportRowStatus.COMMITTED },
      });

      created.push(design);
    }

    // Update CatalogImport status
    await tx.catalogImport.update({
      where: { id: importId },
      data: {
        status: ImportStatus.COMMITTED,
        successfulRows: created.length,
        failedRows: invalidRows.length,
      },
    });

    // Record AuditLog
    await tx.auditLog.create({
      data: {
        actorId: actorId || null,
        action: 'CATALOG_BULK_IMPORTED',
        targetType: 'CatalogImport',
        targetId: importId,
        metadata: {
          mode,
          committedCount: created.length,
          failedCount: invalidRows.length,
        },
      },
    });

    return created;
  });

  return {
    importId,
    mode,
    totalRows: catalogImport.totalRows,
    committedCount: committedDesigns.length,
    failedCount: invalidRows.length,
    status: ImportStatus.COMMITTED,
  };
}

/**
 * Retrieves catalog import history with pagination.
 */
export async function getImportHistory(page = 1, limit = 20) {
  const skip = (page - 1) * limit;

  const [total, imports] = await Promise.all([
    prisma.catalogImport.count(),
    prisma.catalogImport.findMany({
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        createdBy: {
          select: { firstName: true, lastName: true, email: true },
        },
      },
    }),
  ]);

  return {
    imports,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

/**
 * Retrieves the error details and downloadable report for failed rows.
 */
export async function getImportErrors(importId: string) {
  const catalogImport = await prisma.catalogImport.findUnique({
    where: { id: importId },
    include: {
      rows: {
        where: { status: ImportRowStatus.INVALID },
        orderBy: { rowNumber: 'asc' },
      },
    },
  });

  if (!catalogImport) {
    throw new AppError('Import batch not found', 404);
  }

  return {
    importId: catalogImport.id,
    filename: catalogImport.filename,
    failedRowsCount: catalogImport.rows.length,
    errors: catalogImport.rows.map((r: { rowNumber: number; errorDetails: string | null; rawData: any }) => ({
      rowNumber: r.rowNumber,
      errorDetails: r.errorDetails,
      rawData: r.rawData,
    })),
  };
}
