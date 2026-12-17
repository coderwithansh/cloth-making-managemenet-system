import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import {
  CreateCategoryInput,
  UpdateCategoryInput,
  CreateSubcategoryInput,
  UpdateSubcategoryInput,
} from './categories.validator';

function generateSlug(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

/**
 * Lists categories. Customers see only active; admins can request all.
 */
export async function getCategories(includeInactive = false) {
  const whereClause = includeInactive ? {} : { isActive: true };

  return prisma.category.findMany({
    where: whereClause,
    orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
    include: {
      subcategories: {
        where: whereClause,
        orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      },
      measurementTemplate: {
        select: {
          id: true,
          name: true,
          unit: true,
          isActive: true,
        },
      },
    },
  });
}

/**
 * Retrieves a single category by ID with its subcategories.
 */
export async function getCategoryById(id: string) {
  const category = await prisma.category.findUnique({
    where: { id },
    include: {
      subcategories: {
        orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      },
      measurementTemplate: {
        include: {
          fields: {
            orderBy: { displayOrder: 'asc' },
          },
        },
      },
    },
  });

  if (!category) {
    throw new AppError('Category not found', 404);
  }

  return category;
}

/**
 * Creates a new garment category (Admin only).
 */
export async function createCategory(input: CreateCategoryInput, actorId?: string) {
  const slug = input.slug || generateSlug(input.name);

  // Check unique constraints
  const existingName = await prisma.category.findUnique({ where: { name: input.name } });
  if (existingName) {
    throw new AppError(`Category with name "${input.name}" already exists`, 409);
  }

  const existingSlug = await prisma.category.findUnique({ where: { slug } });
  if (existingSlug) {
    throw new AppError(`Category with slug "${slug}" already exists`, 409);
  }

  const category = await prisma.category.create({
    data: {
      name: input.name,
      slug,
      description: input.description,
      displayOrder: input.displayOrder ?? 0,
      isActive: true,
    },
    include: {
      subcategories: true,
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: actorId || null,
      action: 'CATEGORY_CREATED',
      targetType: 'Category',
      targetId: category.id,
      metadata: { name: category.name, slug: category.slug },
    },
  });

  return category;
}

/**
 * Updates an existing category (Admin only).
 */
export async function updateCategory(id: string, input: UpdateCategoryInput, actorId?: string) {
  const existing = await prisma.category.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Category not found', 404);
  }

  let slug = input.slug;
  if (!slug && input.name && input.name !== existing.name) {
    slug = generateSlug(input.name);
  }

  const category = await prisma.category.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(slug !== undefined ? { slug } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.displayOrder !== undefined ? { displayOrder: input.displayOrder } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
    include: {
      subcategories: true,
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: actorId || null,
      action: 'CATEGORY_UPDATED',
      targetType: 'Category',
      targetId: category.id,
      metadata: input,
    },
  });

  return category;
}

/**
 * Soft deactivates a category (Admin only).
 */
export async function deleteCategory(id: string, actorId?: string) {
  const category = await prisma.category.findUnique({ where: { id } });
  if (!category) {
    throw new AppError('Category not found', 404);
  }

  const deactivated = await prisma.category.update({
    where: { id },
    data: { isActive: false },
  });

  await prisma.auditLog.create({
    data: {
      actorId: actorId || null,
      action: 'CATEGORY_DEACTIVATED',
      targetType: 'Category',
      targetId: id,
    },
  });

  return deactivated;
}

/**
 * Creates a subcategory under a specified category (Admin only).
 */
export async function createSubcategory(
  categoryId: string,
  input: CreateSubcategoryInput,
  actorId?: string
) {
  const category = await prisma.category.findUnique({ where: { id: categoryId } });
  if (!category) {
    throw new AppError('Parent category not found', 404);
  }

  const slug = input.slug || generateSlug(input.name);

  // Check unique constraint per category
  const existing = await prisma.subcategory.findUnique({
    where: {
      categoryId_name: {
        categoryId,
        name: input.name,
      },
    },
  });

  if (existing) {
    throw new AppError(
      `Subcategory "${input.name}" already exists under category "${category.name}"`,
      409
    );
  }

  const subcategory = await prisma.subcategory.create({
    data: {
      categoryId,
      name: input.name,
      slug,
      description: input.description,
      displayOrder: input.displayOrder ?? 0,
      isActive: true,
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: actorId || null,
      action: 'SUBCATEGORY_CREATED',
      targetType: 'Subcategory',
      targetId: subcategory.id,
      metadata: { categoryId, name: subcategory.name },
    },
  });

  return subcategory;
}

/**
 * Updates a subcategory (Admin only).
 */
export async function updateSubcategory(
  subId: string,
  input: UpdateSubcategoryInput,
  actorId?: string
) {
  const existing = await prisma.subcategory.findUnique({ where: { id: subId } });
  if (!existing) {
    throw new AppError('Subcategory not found', 404);
  }

  let slug = input.slug;
  if (!slug && input.name && input.name !== existing.name) {
    slug = generateSlug(input.name);
  }

  const subcategory = await prisma.subcategory.update({
    where: { id: subId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(slug !== undefined ? { slug } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.displayOrder !== undefined ? { displayOrder: input.displayOrder } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: actorId || null,
      action: 'SUBCATEGORY_UPDATED',
      targetType: 'Subcategory',
      targetId: subcategory.id,
      metadata: input,
    },
  });

  return subcategory;
}

/**
 * Soft deactivates a subcategory (Admin only).
 */
export async function deleteSubcategory(subId: string, actorId?: string) {
  const existing = await prisma.subcategory.findUnique({ where: { id: subId } });
  if (!existing) {
    throw new AppError('Subcategory not found', 404);
  }

  const deactivated = await prisma.subcategory.update({
    where: { id: subId },
    data: { isActive: false },
  });

  await prisma.auditLog.create({
    data: {
      actorId: actorId || null,
      action: 'SUBCATEGORY_DEACTIVATED',
      targetType: 'Subcategory',
      targetId: subId,
    },
  });

  return deactivated;
}
