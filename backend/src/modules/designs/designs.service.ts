import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { Prisma } from '@prisma/client';
import fs from 'fs';
import path from 'path';
import {
  CreateDesignInput,
  UpdateDesignInput,
  QueryDesignsInput,
} from './designs.validator';

/**
 * Lists designs with search, categorization, price filtering, and pagination.
 * Non-admins can only see active designs.
 */
export async function getDesigns(query: QueryDesignsInput, isAdmin = false) {
  const {
    search,
    categoryId,
    subcategoryId,
    minPrice,
    maxPrice,
    isActive,
    page = 1,
    limit = 20,
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = query;

  // Build where filter
  const where: Prisma.DesignWhereInput = {};

  // Public/Customer sees active only. Admin can filter by status or view all.
  if (!isAdmin) {
    where.isActive = true;
  } else if (isActive !== undefined) {
    where.isActive = isActive;
  }

  if (categoryId) {
    where.categoryId = categoryId;
  }

  if (subcategoryId) {
    where.subcategoryId = subcategoryId;
  }

  if (minPrice !== undefined || maxPrice !== undefined) {
    where.stitchingPrice = {};
    if (minPrice !== undefined) {
      where.stitchingPrice.gte = new Prisma.Decimal(minPrice);
    }
    if (maxPrice !== undefined) {
      where.stitchingPrice.lte = new Prisma.Decimal(maxPrice);
    }
  }

  if (search && search.trim() !== '') {
    const term = search.trim();
    where.OR = [
      { name: { contains: term, mode: 'insensitive' } },
      { sku: { contains: term, mode: 'insensitive' } },
      { description: { contains: term, mode: 'insensitive' } },
    ];
  }

  const skip = (page - 1) * limit;

  const [total, designs] = await Promise.all([
    prisma.design.count({ where }),
    prisma.design.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: {
        category: {
          select: { id: true, name: true, slug: true },
        },
        subcategory: {
          select: { id: true, name: true, slug: true },
        },
        images: {
          orderBy: [{ isPrimary: 'desc' }, { displayOrder: 'asc' }],
        },
      },
    }),
  ]);

  return {
    designs,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

/**
 * Retrieves a single design by ID with its full media gallery and categorization.
 */
export async function getDesignById(id: string, isAdmin = false) {
  const design = await prisma.design.findUnique({
    where: { id },
    include: {
      category: {
        select: { id: true, name: true, slug: true },
      },
      subcategory: {
        select: { id: true, name: true, slug: true },
      },
      images: {
        orderBy: [{ isPrimary: 'desc' }, { displayOrder: 'asc' }],
      },
      reviews: {
        where: { isApproved: true },
        include: {
          customer: {
            select: { firstName: true, lastName: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  if (!design) {
    throw new AppError('Design not found', 404);
  }

  if (!design.isActive && !isAdmin) {
    throw new AppError('Design not found', 404);
  }

  return design;
}

/**
 * Creates a new boutique design with unique SKU, pricing, and images (Admin only).
 */
export async function createDesign(
  input: CreateDesignInput,
  files: Express.Multer.File[] = [],
  actorId?: string
) {
  const normalizedSku = input.sku.toUpperCase().trim();

  // 1. Enforce SKU uniqueness
  const existingSku = await prisma.design.findUnique({
    where: { sku: normalizedSku },
  });

  if (existingSku) {
    throw new AppError(`Design with SKU "${normalizedSku}" already exists`, 409);
  }

  // 2. Validate category and subcategory relationship
  let finalSubcategoryId = input.subcategoryId?.trim();

  if (!finalSubcategoryId) {
    // If not provided, find the first active subcategory for this category
    const defaultSub = await prisma.subcategory.findFirst({
      where: { categoryId: input.categoryId, isActive: true },
      orderBy: { displayOrder: 'asc' },
    });
    if (!defaultSub) {
      throw new AppError('The selected category does not have any subcategories configured.', 400);
    }
    finalSubcategoryId = defaultSub.id;
  } else {
    const subcategory = await prisma.subcategory.findUnique({
      where: { id: finalSubcategoryId },
    });

    if (!subcategory || subcategory.categoryId !== input.categoryId) {
      throw new AppError(
        'Invalid subcategory: The selected subcategory does not belong to the selected category.',
        400
      );
    }
  }

  // 3. Prepare images
  const imagesData = files.map((file, index) => ({
    imageUrl: `/uploads/${file.filename}`,
    isPrimary: index === 0, // First uploaded file is set as primary
    displayOrder: index,
  }));

  // 4. Create design in database transaction
  const design = await prisma.design.create({
    data: {
      name: input.name.trim(),
      sku: normalizedSku,
      description: input.description?.trim() || null,
      categoryId: input.categoryId,
      subcategoryId: finalSubcategoryId,
      stitchingPrice: new Prisma.Decimal(input.stitchingPrice),
      estimatedDays: input.estimatedDays,
      isActive: input.isActive ?? true,
      images: {
        create: imagesData,
      },
    },
    include: {
      category: true,
      subcategory: true,
      images: true,
    },
  });

  // 5. Log audit trail
  await prisma.auditLog.create({
    data: {
      actorId: actorId || null,
      action: 'DESIGN_CREATED',
      targetType: 'Design',
      targetId: design.id,
      metadata: { sku: design.sku, stitchingPrice: input.stitchingPrice },
    },
  });

  return design;
}

/**
 * Updates an existing design's details and pricing (Admin only).
 */
export async function updateDesign(id: string, input: UpdateDesignInput, actorId?: string) {
  const existing = await prisma.design.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Design not found', 404);
  }

  // If SKU is being updated, enforce uniqueness
  if (input.sku && input.sku.toUpperCase().trim() !== existing.sku) {
    const skuConflict = await prisma.design.findUnique({
      where: { sku: input.sku.toUpperCase().trim() },
    });
    if (skuConflict) {
      throw new AppError(`Design with SKU "${input.sku}" already exists`, 409);
    }
  }

  // Validate subcategory if either category or subcategory changed
  const targetCategoryId = input.categoryId || existing.categoryId;
  const hasSubcategoryChange = Boolean(input.subcategoryId && input.subcategoryId.trim() !== '');
  let targetSubcategoryId = hasSubcategoryChange ? input.subcategoryId!.trim() : existing.subcategoryId;

  if (input.categoryId && !hasSubcategoryChange) {
    // If category changed but subcategory was not provided, choose default subcategory for new category
    const defaultSub = await prisma.subcategory.findFirst({
      where: { categoryId: targetCategoryId, isActive: true },
      orderBy: { displayOrder: 'asc' },
    });
    if (defaultSub) {
      targetSubcategoryId = defaultSub.id;
    }
  }

  if (input.categoryId || hasSubcategoryChange) {
    const subcategory = await prisma.subcategory.findUnique({
      where: { id: targetSubcategoryId },
    });
    if (!subcategory || subcategory.categoryId !== targetCategoryId) {
      throw new AppError(
        'Invalid subcategory: The selected subcategory does not belong to the selected category.',
        400
      );
    }
  }

  const updated = await prisma.design.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.sku !== undefined ? { sku: input.sku.toUpperCase().trim() } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
      ...((input.categoryId || hasSubcategoryChange) ? { subcategoryId: targetSubcategoryId } : {}),
      ...(input.stitchingPrice !== undefined
        ? { stitchingPrice: new Prisma.Decimal(input.stitchingPrice) }
        : {}),
      ...(input.estimatedDays !== undefined ? { estimatedDays: input.estimatedDays } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
    include: {
      category: true,
      subcategory: true,
      images: {
        orderBy: [{ isPrimary: 'desc' }, { displayOrder: 'asc' }],
      },
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: actorId || null,
      action: 'DESIGN_UPDATED',
      targetType: 'Design',
      targetId: id,
      metadata: input,
    },
  });

  return updated;
}

/**
 * Soft deactivates a design (Admin only).
 */
export async function deleteDesign(id: string, actorId?: string) {
  const existing = await prisma.design.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Design not found', 404);
  }

  const deactivated = await prisma.design.update({
    where: { id },
    data: { isActive: false },
  });

  await prisma.auditLog.create({
    data: {
      actorId: actorId || null,
      action: 'DESIGN_DEACTIVATED',
      targetType: 'Design',
      targetId: id,
    },
  });

  return deactivated;
}

/**
 * Adds supplementary images to an existing design (Admin only).
 */
export async function addDesignImages(
  designId: string,
  files: Express.Multer.File[],
  actorId?: string
) {
  const design = await prisma.design.findUnique({
    where: { id: designId },
    include: { images: true },
  });

  if (!design) {
    throw new AppError('Design not found', 404);
  }

  if (files.length === 0) {
    throw new AppError('No image files uploaded', 400);
  }

  const hasPrimary = design.images.some((img: { isPrimary: boolean }) => img.isPrimary);
  const startOrder = design.images.length;

  const newImages = await Promise.all(
    files.map((file, index) =>
      prisma.designImage.create({
        data: {
          designId,
          imageUrl: `/uploads/${file.filename}`,
          isPrimary: !hasPrimary && index === 0,
          displayOrder: startOrder + index,
        },
      })
    )
  );

  await prisma.auditLog.create({
    data: {
      actorId: actorId || null,
      action: 'DESIGN_IMAGES_ADDED',
      targetType: 'Design',
      targetId: designId,
      metadata: { count: files.length },
    },
  });

  return newImages;
}

/**
 * Removes an image from a design (Admin only).
 */
export async function deleteDesignImage(designId: string, imageId: string, actorId?: string) {
  const image = await prisma.designImage.findFirst({
    where: { id: imageId, designId },
  });

  if (!image) {
    throw new AppError('Design image not found', 404);
  }

  // Delete DB record
  await prisma.designImage.delete({ where: { id: imageId } });

  // If deleted image was primary, make the first remaining image primary
  if (image.isPrimary) {
    const nextImage = await prisma.designImage.findFirst({
      where: { designId },
      orderBy: { displayOrder: 'asc' },
    });
    if (nextImage) {
      await prisma.designImage.update({
        where: { id: nextImage.id },
        data: { isPrimary: true },
      });
    }
  }

  // Attempt to delete physical file safely
  try {
    const filename = path.basename(image.imageUrl);
    const filePath = path.resolve(__dirname, '../../../uploads', filename);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (err) {
    console.warn('Could not unlink local design image file:', err);
  }

  await prisma.auditLog.create({
    data: {
      actorId: actorId || null,
      action: 'DESIGN_IMAGE_DELETED',
      targetType: 'DesignImage',
      targetId: imageId,
      metadata: { designId, imageUrl: image.imageUrl },
    },
  });

  return { message: 'Image deleted successfully' };
}

/**
 * Sets a specific image as primary for the design (Admin only).
 */
export async function setPrimaryImage(designId: string, imageId: string, actorId?: string) {
  const image = await prisma.designImage.findFirst({
    where: { id: imageId, designId },
  });

  if (!image) {
    throw new AppError('Design image not found', 404);
  }

  // Set all other images for this design to isPrimary = false
  await prisma.$transaction([
    prisma.designImage.updateMany({
      where: { designId },
      data: { isPrimary: false },
    }),
    prisma.designImage.update({
      where: { id: imageId },
      data: { isPrimary: true },
    }),
  ]);

  await prisma.auditLog.create({
    data: {
      actorId: actorId || null,
      action: 'DESIGN_PRIMARY_IMAGE_SET',
      targetType: 'DesignImage',
      targetId: imageId,
      metadata: { designId },
    },
  });

  return { message: 'Primary image set successfully' };
}
