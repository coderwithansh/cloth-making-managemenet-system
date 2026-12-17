import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { Prisma } from '@prisma/client';
import {
  UpdateTemplateInput,
  CreateFieldInput,
  UpdateFieldInput,
} from './templates.validator';

/**
 * Lists all measurement templates with their category and ordered fields.
 */
export async function getTemplates() {
  return prisma.measurementTemplate.findMany({
    where: { isActive: true },
    orderBy: { createdAt: 'asc' },
    include: {
      category: {
        select: {
          id: true,
          name: true,
          slug: true,
        },
      },
      fields: {
        orderBy: { displayOrder: 'asc' },
      },
    },
  });
}

/**
 * Retrieves a measurement template by its ID.
 */
export async function getTemplateById(id: string) {
  const template = await prisma.measurementTemplate.findUnique({
    where: { id },
    include: {
      category: {
        select: {
          id: true,
          name: true,
          slug: true,
        },
      },
      fields: {
        orderBy: { displayOrder: 'asc' },
      },
    },
  });

  if (!template) {
    throw new AppError('Measurement template not found', 404);
  }

  return template;
}

/**
 * Retrieves a measurement template by category ID.
 */
export async function getTemplateByCategoryId(categoryId: string) {
  const template = await prisma.measurementTemplate.findUnique({
    where: { categoryId },
    include: {
      category: {
        select: {
          id: true,
          name: true,
          slug: true,
        },
      },
      fields: {
        orderBy: { displayOrder: 'asc' },
      },
    },
  });

  if (!template) {
    throw new AppError('No measurement template found for this category', 404);
  }

  return template;
}

/**
 * Updates a measurement template's settings (Admin only).
 */
export async function updateTemplate(
  id: string,
  input: UpdateTemplateInput,
  actorId?: string
) {
  const existing = await prisma.measurementTemplate.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Measurement template not found', 404);
  }

  const updated = await prisma.measurementTemplate.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.unit !== undefined ? { unit: input.unit } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
    include: {
      fields: {
        orderBy: { displayOrder: 'asc' },
      },
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: actorId || null,
      action: 'MEASUREMENT_TEMPLATE_UPDATED',
      targetType: 'MeasurementTemplate',
      targetId: id,
      metadata: input,
    },
  });

  return updated;
}

/**
 * Adds a new measurement field to a template (Admin only).
 */
export async function addFieldToTemplate(
  templateId: string,
  input: CreateFieldInput,
  actorId?: string
) {
  const template = await prisma.measurementTemplate.findUnique({ where: { id: templateId } });
  if (!template) {
    throw new AppError('Measurement template not found', 404);
  }

  // Check unique key in template
  const existingKey = await prisma.measurementField.findUnique({
    where: {
      templateId_fieldKey: {
        templateId,
        fieldKey: input.fieldKey,
      },
    },
  });

  if (existingKey) {
    throw new AppError(
      `Field key "${input.fieldKey}" already exists in this measurement template`,
      409
    );
  }

  const field = await prisma.measurementField.create({
    data: {
      templateId,
      fieldKey: input.fieldKey,
      label: input.label,
      isRequired: input.isRequired,
      displayOrder: input.displayOrder,
      helpText: input.helpText,
      minVal: input.minVal !== undefined ? new Prisma.Decimal(input.minVal) : null,
      maxVal: input.maxVal !== undefined ? new Prisma.Decimal(input.maxVal) : null,
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: actorId || null,
      action: 'MEASUREMENT_FIELD_ADDED',
      targetType: 'MeasurementField',
      targetId: field.id,
      metadata: { templateId, fieldKey: field.fieldKey },
    },
  });

  return field;
}

/**
 * Updates a measurement field (Admin only).
 */
export async function updateTemplateField(
  fieldId: string,
  input: UpdateFieldInput,
  actorId?: string
) {
  const existing = await prisma.measurementField.findUnique({ where: { id: fieldId } });
  if (!existing) {
    throw new AppError('Measurement field not found', 404);
  }

  const updated = await prisma.measurementField.update({
    where: { id: fieldId },
    data: {
      ...(input.label !== undefined ? { label: input.label } : {}),
      ...(input.isRequired !== undefined ? { isRequired: input.isRequired } : {}),
      ...(input.displayOrder !== undefined ? { displayOrder: input.displayOrder } : {}),
      ...(input.helpText !== undefined ? { helpText: input.helpText } : {}),
      ...(input.minVal !== undefined
        ? { minVal: input.minVal !== null ? new Prisma.Decimal(input.minVal) : null }
        : {}),
      ...(input.maxVal !== undefined
        ? { maxVal: input.maxVal !== null ? new Prisma.Decimal(input.maxVal) : null }
        : {}),
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: actorId || null,
      action: 'MEASUREMENT_FIELD_UPDATED',
      targetType: 'MeasurementField',
      targetId: fieldId,
      metadata: input,
    },
  });

  return updated;
}

/**
 * Deletes a measurement field from a template (Admin only).
 */
export async function deleteTemplateField(fieldId: string, actorId?: string) {
  const existing = await prisma.measurementField.findUnique({ where: { id: fieldId } });
  if (!existing) {
    throw new AppError('Measurement field not found', 404);
  }

  await prisma.measurementField.delete({
    where: { id: fieldId },
  });

  await prisma.auditLog.create({
    data: {
      actorId: actorId || null,
      action: 'MEASUREMENT_FIELD_DELETED',
      targetType: 'MeasurementField',
      targetId: fieldId,
      metadata: { fieldKey: existing.fieldKey },
    },
  });

  return { message: 'Measurement field deleted successfully' };
}
