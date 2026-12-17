import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { seedCategories } from './seed-categories';
import { seedMeasurements } from './seed-measurements';

dotenv.config();

const prisma = new PrismaClient();

async function seedAdmin() {
  const adminEmail = process.env.INITIAL_ADMIN_EMAIL || 'admin@tailorshop.com';
  const adminPassword = process.env.INITIAL_ADMIN_PASSWORD || 'AdminSecurePass@2026!';
  const firstName = process.env.INITIAL_ADMIN_FIRST_NAME || 'Boutique';
  const lastName = process.env.INITIAL_ADMIN_LAST_NAME || 'Store';
  const phone = process.env.INITIAL_ADMIN_PHONE || '9876543210';

  console.log(`🔄 Checking Initial Shop Administrator (${adminEmail})...`);

  // Check if an admin already exists in the system
  const existingAdmin = await prisma.user.findFirst({
    where: { role: Role.ADMIN },
  });

  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(adminPassword, salt);

  if (existingAdmin) {
    console.log(`ℹ️ Admin account already exists (ID: ${existingAdmin.id}, Email: ${existingAdmin.email}).`);
    // Ensure adminSlot invariant is 1
    if (existingAdmin.adminSlot !== 1) {
      await prisma.user.update({
        where: { id: existingAdmin.id },
        data: { adminSlot: 1 },
      });
      console.log('  ✓ Enforced adminSlot = 1 constraint on existing admin.');
    }
    return existingAdmin;
  }

  // Create initial administrator with adminSlot = 1
  const newAdmin = await prisma.user.create({
    data: {
      email: adminEmail.toLowerCase().trim(),
      passwordHash,
      role: Role.ADMIN,
      adminSlot: 1, // Enforces single-admin constraint at DB level
      firstName,
      lastName,
      phone,
      isActive: true,
    },
  });

  console.log(`✅ Single shop administrator created successfully: ${newAdmin.email}`);
  return newAdmin;
}

async function main() {
  console.log('========================================================');
  console.log('🚀 TSMS Database Seeder: Initializing Tailor Shop System');
  console.log('========================================================');

  try {
    // 1. Seed Single Shop Administrator
    await seedAdmin();

    // 2. Seed Predefined Categories & Subcategories
    await seedCategories(prisma);

    // 3. Seed Category-specific Measurement Templates & Fields
    await seedMeasurements(prisma);

    console.log('========================================================');
    console.log('🎉 Seeding completed successfully!');
    console.log('========================================================');
  } catch (err) {
    console.error('❌ Seeding failed:', err);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
