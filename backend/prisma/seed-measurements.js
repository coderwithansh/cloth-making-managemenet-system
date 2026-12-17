"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.INITIAL_TEMPLATES = void 0;
exports.seedMeasurements = seedMeasurements;
const client_1 = require("@prisma/client");
const client_2 = require("@prisma/client");
exports.INITIAL_TEMPLATES = [
    {
        categoryName: 'Blouse',
        templateName: 'Standard Saree Blouse Measurement Template',
        description: 'Accurate bodice measurements for regular, designer, and bridal blouses.',
        unit: client_1.MeasurementUnit.INCHES,
        fields: [
            {
                fieldKey: 'bust',
                label: 'Bust (Fullest Part)',
                isRequired: true,
                displayOrder: 1,
                helpText: 'Circumference around the fullest part of the bust in inches',
                minVal: 24,
                maxVal: 60,
            },
            {
                fieldKey: 'waist',
                label: 'Underbust / Waist',
                isRequired: true,
                displayOrder: 2,
                helpText: 'Circumference right below the bust where blouse hem sits',
                minVal: 20,
                maxVal: 55,
            },
            {
                fieldKey: 'shoulder',
                label: 'Shoulder Width',
                isRequired: true,
                displayOrder: 3,
                helpText: 'From tip of left shoulder bone across back to tip of right shoulder',
                minVal: 10,
                maxVal: 22,
            },
            {
                fieldKey: 'sleeve_length',
                label: 'Sleeve Length',
                isRequired: true,
                displayOrder: 4,
                helpText: 'From shoulder bone down to desired sleeve hem',
                minVal: 2,
                maxVal: 30,
            },
            {
                fieldKey: 'blouse_length',
                label: 'Blouse Length',
                isRequired: true,
                displayOrder: 5,
                helpText: 'From high shoulder neck point straight down over bust to desired bottom edge',
                minVal: 10,
                maxVal: 24,
            },
            {
                fieldKey: 'front_neck_depth',
                label: 'Front Neck Depth',
                isRequired: true,
                displayOrder: 6,
                helpText: 'Diagonally from high shoulder point to bottom of front neckline',
                minVal: 4,
                maxVal: 12,
            },
            {
                fieldKey: 'back_neck_depth',
                label: 'Back Neck Depth',
                isRequired: true,
                displayOrder: 7,
                helpText: 'Diagonally from high shoulder point to bottom of back neckline',
                minVal: 3,
                maxVal: 14,
            },
        ],
    },
    {
        categoryName: 'Suit',
        templateName: 'Standard Salwar / Kurti Measurement Template',
        description: 'Tailoring specifications for straight, anarkali, and palazzo suit ensembles.',
        unit: client_1.MeasurementUnit.INCHES,
        fields: [
            {
                fieldKey: 'chest',
                label: 'Chest',
                isRequired: true,
                displayOrder: 1,
                helpText: 'Circumference around the fullest part of chest',
                minVal: 24,
                maxVal: 60,
            },
            {
                fieldKey: 'waist',
                label: 'Natural Waist',
                isRequired: true,
                displayOrder: 2,
                helpText: 'Narrowest part of torso circumference',
                minVal: 20,
                maxVal: 55,
            },
            {
                fieldKey: 'hip',
                label: 'Hip',
                isRequired: true,
                displayOrder: 3,
                helpText: 'Widest circumference around hips and buttocks',
                minVal: 26,
                maxVal: 65,
            },
            {
                fieldKey: 'shoulder',
                label: 'Shoulder Width',
                isRequired: true,
                displayOrder: 4,
                helpText: 'Shoulder tip to shoulder tip across back',
                minVal: 10,
                maxVal: 22,
            },
            {
                fieldKey: 'sleeve_length',
                label: 'Sleeve Length',
                isRequired: true,
                displayOrder: 5,
                helpText: 'From shoulder bone to desired wrist or arm edge',
                minVal: 4,
                maxVal: 30,
            },
            {
                fieldKey: 'top_length',
                label: 'Top / Kurti Length',
                isRequired: true,
                displayOrder: 6,
                helpText: 'From high shoulder point down to desired kurti hem',
                minVal: 28,
                maxVal: 60,
            },
            {
                fieldKey: 'bottom_length',
                label: 'Bottom / Salwar Length',
                isRequired: true,
                displayOrder: 7,
                helpText: 'From waistline down to ankle',
                minVal: 28,
                maxVal: 48,
            },
            {
                fieldKey: 'neck_measurements',
                label: 'Neck Measurements (Front & Back)',
                isRequired: false,
                displayOrder: 8,
                helpText: 'Preferred front depth, back depth, or boat neck width',
                minVal: 4,
                maxVal: 14,
            },
        ],
    },
    {
        categoryName: 'Lacha / Lehenga',
        templateName: 'Standard Lehenga & Choli Measurement Template',
        description: 'Complete skirt flare, waist drop, and coordinated choli dimensions.',
        unit: client_1.MeasurementUnit.INCHES,
        fields: [
            {
                fieldKey: 'waist',
                label: 'Lehenga Waist',
                isRequired: true,
                displayOrder: 1,
                helpText: 'Where the lehenga belt / waistband will tie (high or low waist)',
                minVal: 22,
                maxVal: 55,
            },
            {
                fieldKey: 'hip',
                label: 'Hip Circumference',
                isRequired: true,
                displayOrder: 2,
                helpText: 'Widest hip circumference for proper panel flare opening',
                minVal: 26,
                maxVal: 65,
            },
            {
                fieldKey: 'lehenga_length',
                label: 'Lehenga Length',
                isRequired: true,
                displayOrder: 3,
                helpText: 'From waist tying position to floor (wear intended heels while measuring)',
                minVal: 30,
                maxVal: 50,
            },
            {
                fieldKey: 'flare',
                label: 'Ghera / Desired Flare (Meters)',
                isRequired: false,
                displayOrder: 4,
                helpText: 'Desired skirt circumference flare (e.g. 3.5m to 6m)',
                minVal: 2,
                maxVal: 10,
            },
            {
                fieldKey: 'choli_bust',
                label: 'Choli Bust Measurement',
                isRequired: true,
                displayOrder: 5,
                helpText: 'Bust circumference for coordinated lehenga blouse/choli',
                minVal: 24,
                maxVal: 60,
            },
            {
                fieldKey: 'choli_length',
                label: 'Choli Length',
                isRequired: true,
                displayOrder: 6,
                helpText: 'Shoulder point to choli waistband',
                minVal: 12,
                maxVal: 22,
            },
        ],
    },
];
/**
 * Idempotently seeds predefined category measurement templates and fields.
 */
async function seedMeasurements(prisma) {
    console.log('🔄 Seeding Category Measurement Templates...');
    for (const tpl of exports.INITIAL_TEMPLATES) {
        const category = await prisma.category.findUnique({
            where: { name: tpl.categoryName },
        });
        if (!category) {
            console.warn(`⚠️ Cannot seed template: Category "${tpl.categoryName}" not found.`);
            continue;
        }
        const template = await prisma.measurementTemplate.upsert({
            where: { categoryId: category.id },
            update: {
                name: tpl.templateName,
                description: tpl.description,
                unit: tpl.unit,
                isActive: true,
            },
            create: {
                categoryId: category.id,
                name: tpl.templateName,
                description: tpl.description,
                unit: tpl.unit,
                isActive: true,
            },
        });
        for (const f of tpl.fields) {
            await prisma.measurementField.upsert({
                where: {
                    templateId_fieldKey: {
                        templateId: template.id,
                        fieldKey: f.fieldKey,
                    },
                },
                update: {
                    label: f.label,
                    isRequired: f.isRequired,
                    displayOrder: f.displayOrder,
                    helpText: f.helpText,
                    minVal: f.minVal ? new client_2.Prisma.Decimal(f.minVal) : null,
                    maxVal: f.maxVal ? new client_2.Prisma.Decimal(f.maxVal) : null,
                },
                create: {
                    templateId: template.id,
                    fieldKey: f.fieldKey,
                    label: f.label,
                    isRequired: f.isRequired,
                    displayOrder: f.displayOrder,
                    helpText: f.helpText,
                    minVal: f.minVal ? new client_2.Prisma.Decimal(f.minVal) : null,
                    maxVal: f.maxVal ? new client_2.Prisma.Decimal(f.maxVal) : null,
                },
            });
        }
        console.log(`  ✓ Synced measurement template for "${tpl.categoryName}" (${tpl.fields.length} fields)`);
    }
    console.log('✅ Measurement Templates synced successfully.');
}
