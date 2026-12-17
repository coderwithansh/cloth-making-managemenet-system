import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { Prisma } from '@prisma/client';
import {
  SaveMeasurementInput,
  UpdateMeasurementInput,
} from './customer-measurements.validator';

/**
 * Validates template fields, required checks, and min/max boundaries.
 */
async function validateTemplateFieldValues(
  templateId: string,
  values: { fieldId: string; value: number; notes?: string }[],
  partial: boolean = false
) {
  const template = await prisma.measurementTemplate.findUnique({
    where: { id: templateId },
    include: { fields: true },
  });

  if (!template || !template.isActive) {
    throw new AppError('Measurement template not found or is currently inactive', 404);
  }

  const valueMap = new Map(values.map((v) => [v.fieldId, v.value]));

  // Check required fields (skip if partial update)
  if (!partial) {
    for (const field of template.fields) {
      if (field.isRequired && !valueMap.has(field.id)) {
        throw new AppError(
          `Missing required measurement field: "${field.label}" (${field.fieldKey})`,
          400
        );
      }
    }
  }

for (const field of template.fields) {
  const val = valueMap.get(field.id);
  if (val !== undefined) {
    if (field.minVal && val < Number(field.minVal)) {
      throw new AppError(
        `Field "${field.label}" value ${val} is below minimum allowed value ${field.minVal}`,
        400
      );
    }
    if (field.maxVal && val > Number(field.maxVal)) {
      throw new AppError(
        `Field "${field.label}" value ${val} exceeds maximum allowed value ${field.maxVal}`,
        400
      );
    }
  }
}


  return template;
}

/**
 * Creates and stores a customer's custom measurement profile.
 */
export async function createCustomerMeasurement(
  customerId: string,
  input: SaveMeasurementInput
) {
  const template = await validateTemplateFieldValues(input.templateId, input.values);

  // Execute in transaction: profile + values + initial history snapshot
  const result = await prisma.$transaction(async (tx) => {
    const profile = await tx.customerMeasurement.create({
      data: {
        customerId,
        templateId: input.templateId,
        profileName: input.profileName.trim(),
        unit: input.unit,
        notes: input.notes?.trim() || null,
        isActive: true,
        values: {
          create: input.values.map((v) => ({
            fieldId: v.fieldId,
            value: new Prisma.Decimal(v.value),
            notes: v.notes?.trim() || null,
          })),
        },
      },
      include: {
        template: {
          select: { name: true, categoryId: true },
        },
        values: {
          include: { field: true },
        },
      },
    });

    // Create initial immutable snapshot in measurement history
    const snapshotData = {
      profileName: profile.profileName,
      unit: profile.unit,
      templateName: template.name,
      values: profile.values.map((v) => ({
        fieldKey: v.field.fieldKey,
        label: v.field.label,
        value: Number(v.value),
        notes: v.notes,
      })),
    };

    await tx.measurementHistory.create({
      data: {
        customerMeasurementId: profile.id,
        snapshot: snapshotData as Prisma.InputJsonValue,
        changedById: customerId,
        changeReason: 'Initial measurement profile created',
      },
    });

    return profile;
  });

  return result;
}

/**
 * Retrieves all saved measurement profiles belonging to a customer.
 */
export async function getCustomerMeasurements(customerId: string) {
  return prisma.customerMeasurement.findMany({
    where: { customerId, isActive: true },
    orderBy: { updatedAt: 'desc' },
    include: {
      template: {
        select: {
          id: true,
          name: true,
          category: {
            select: { id: true, name: true, slug: true },
          },
        },
      },
      values: {
        include: {
          field: {
            select: {
              id: true,
              fieldKey: true,
              label: true,
              isRequired: true,
              displayOrder: true,
            },
          },
        },
        orderBy: { field: { displayOrder: 'asc' } },
      },
    },
  });
}

/**
 * Retrieves a single customer measurement profile with ownership verification.
 */
export async function getCustomerMeasurementById(
  id: string,
  userId: string,
  isAdmin = false
) {
  const profile = await prisma.customerMeasurement.findUnique({
    where: { id },
    include: {
      template: {
        include: {
          category: {
            select: { id: true, name: true, slug: true },
          },
        },
      },
      values: {
        include: { field: true },
        orderBy: { field: { displayOrder: 'asc' } },
      },
      history: {
        orderBy: { createdAt: 'desc' },
        take: 10,
      },
    },
  });

  if (!profile) {
    throw new AppError('Measurement profile not found', 404);
  }

  // Access control check: user must own the profile or be an admin
  if (profile.customerId !== userId && !isAdmin) {
    throw new AppError('Access denied: You cannot view this measurement profile', 403);
  }

  return profile;
}

/**
 * Updates a customer measurement profile and logs an immutable audit snapshot.
 */
export async function updateCustomerMeasurement(
  id: string,
  customerId: string,
  input: UpdateMeasurementInput
) {
  const existing = await prisma.customerMeasurement.findUnique({
    where: { id },
    include: { values: true },
  });

  if (!existing) {
    throw new AppError('Measurement profile not found', 404);
  }

  if (existing.customerId !== customerId) {
    throw new AppError('Access denied: You do not own this measurement profile', 403);
  }

  if (input.values && input.values.length > 0) {
    // Partial update: only validate provided fields for min/max constraints
    await validateTemplateFieldValues(existing.templateId, input.values, true);
  }

  const updated = await prisma.$transaction(async (tx) => {
    // 1. Update master profile header
    const profile = await tx.customerMeasurement.update({
      where: { id },
      data: {
        ...(input.profileName !== undefined ? { profileName: input.profileName.trim() } : {}),
        ...(input.unit !== undefined ? { unit: input.unit } : {}),
        ...(input.notes !== undefined ? { notes: input.notes?.trim() || null } : {}),
      },
    });

    // 2. Upsert values if provided
    if (input.values && input.values.length > 0) {
      for (const val of input.values) {
        await tx.customerMeasurementValue.upsert({
          where: {
            customerMeasurementId_fieldId: {
              customerMeasurementId: id,
              fieldId: val.fieldId,
            },
          },
          update: {
            value: new Prisma.Decimal(val.value),
            notes: val.notes?.trim() || null,
          },
          create: {
            customerMeasurementId: id,
            fieldId: val.fieldId,
            value: new Prisma.Decimal(val.value),
            notes: val.notes?.trim() || null,
          },
        });
      }
    }

    const fullProfile = await tx.customerMeasurement.findUnique({
      where: { id },
      include: {
        template: { select: { name: true } },
        values: { include: { field: true } },
      },
    });

    // 3. Log history snapshot
    if (fullProfile) {
      const snapshotData = {
        profileName: fullProfile.profileName,
        unit: fullProfile.unit,
        templateName: fullProfile.template.name,
        values: fullProfile.values.map((v) => ({
          fieldKey: v.field.fieldKey,
          label: v.field.label,
          value: Number(v.value),
          notes: v.notes,
        })),
      };

      await tx.measurementHistory.create({
        data: {
          customerMeasurementId: id,
          snapshot: snapshotData as Prisma.InputJsonValue,
          changedById: customerId,
          changeReason: 'Measurement profile updated',
        },
      });
    }

    return fullProfile;
  });

  return updated;
}

/**
 * Soft deactivates a customer measurement profile.
 */
export async function deleteCustomerMeasurement(id: string, customerId: string) {
  const existing = await prisma.customerMeasurement.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Measurement profile not found', 404);
  }

  if (existing.customerId !== customerId) {
    throw new AppError('Access denied: You do not own this measurement profile', 403);
  }

  const deactivated = await prisma.customerMeasurement.update({
    where: { id },
    data: { isActive: false },
  });

  return deactivated;
}
