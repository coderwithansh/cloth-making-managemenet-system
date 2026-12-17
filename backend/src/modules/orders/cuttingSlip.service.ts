import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';

/**
 * Generates an official bespoke Tailor Cutting & Measurement Slip (Job Card) PDF.
 */
export async function buildCuttingSlipPdf(order: any): Promise<string> {
  return new Promise((resolve, reject) => {
    try {
      const uploadDir = path.resolve(__dirname, '../../../../uploads/cutting-slips');
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }

      const fileName = `CUT-${order.orderNumber}.pdf`;
      const filePath = path.join(uploadDir, fileName);
      const writeStream = fs.createWriteStream(filePath);
      const doc = new PDFDocument({ margin: 40, size: 'A4' });

      doc.pipe(writeStream);

      // 1. Header & Workshop Brand
      doc
        .fontSize(18)
        .font('Helvetica-Bold')
        .fillColor('#111827')
        .text('MASTER TAILOR BOUTIQUE', 40, 40)
        .fontSize(10)
        .font('Helvetica')
        .fillColor('#4b5563')
        .text('Bespoke Tailoring & Designer Haute Couture', 40, 62)
        .text('Cutting Master & Tailoring Workshop Job Card', 40, 75);

      doc
        .fontSize(13)
        .font('Helvetica-Bold')
        .fillColor('#b45309')
        .text('CUTTING & MEASUREMENT SLIP', 330, 40, { align: 'right', width: 225 })
        .fontSize(9.5)
        .font('Helvetica')
        .fillColor('#1f2937')
        .text(`Order: ${order.orderNumber}`, 330, 58, { align: 'right', width: 225 })
        .text(`Stage: ${order.status.replace(/_/g, ' ')}`, 330, 72, { align: 'right', width: 225 })
        .text(`Date: ${new Date(order.createdAt).toLocaleDateString('en-IN')}`, 330, 86, { align: 'right', width: 225 });

      doc.moveTo(40, 105).lineTo(555, 105).strokeColor('#d97706').lineWidth(2).stroke();

      // 2. Customer Information
      const customerName = order.customer
        ? `${order.customer.firstName || ''} ${order.customer.lastName || ''}`.trim() || order.customer.email
        : 'Valued Customer';

      doc
        .fontSize(10)
        .font('Helvetica-Bold')
        .fillColor('#111827')
        .text('Customer Information:', 40, 118);

      doc
        .font('Helvetica')
        .fontSize(9)
        .fillColor('#374151')
        .text(`Name: ${customerName}`, 40, 133)
        .text(`Phone: ${order.customer?.phone || 'N/A'}`, 40, 147)
        .text(`Email: ${order.customer?.email || 'N/A'}`, 40, 161);

      const deliveryLabel =
        order.deliveryMode === 'STORE_PICKUP'
          ? 'Store Pickup (Boutique Trial & Collection)'
          : 'Home Delivery';

      doc
        .font('Helvetica')
        .fontSize(9)
        .fillColor('#374151')
        .text(`Fulfillment: ${deliveryLabel}`, 300, 133, { width: 255 })
        .text(
          `Expected Completion: ${
            order.expectedCompletionDate
              ? new Date(order.expectedCompletionDate).toLocaleDateString('en-IN')
              : 'Standard Turnaround'
          }`,
          300,
          147,
          { width: 255 }
        );

      let y = 180;
      if (order.orderNotes) {
        doc
          .font('Helvetica-Oblique')
          .fontSize(8.5)
          .fillColor('#92400e')
          .text(`Order Notes: ${order.orderNotes}`, 40, y, { width: 515 });
        y += 20;
      }

      doc.moveTo(40, y).lineTo(555, y).strokeColor('#e5e7eb').lineWidth(1).stroke();
      y += 15;

      // 3. Render Each Item with Detailed Measurements
      order.items.forEach((item: any, idx: number) => {
        if (y > 670) {
          doc.addPage();
          y = 40;
        }

        const designName = item.design?.name || 'Custom Garment';
        const sku = item.design?.sku
          ? `SKU: ${item.design.sku}`
          : item.designId
          ? `ID: ${item.designId.slice(0, 8)}`
          : '';

        doc.rect(40, y, 515, 24).fillColor('#f1f5f9').fill();

        doc
          .font('Helvetica-Bold')
          .fontSize(10.5)
          .fillColor('#0f172a')
          .text(`Item #${idx + 1}: ${designName} ${sku ? `(${sku})` : ''}`, 48, y + 6);

        doc
          .font('Helvetica-Bold')
          .fontSize(9)
          .fillColor('#047857')
          .text(`Qty: ${item.quantity}`, 470, y + 6, { align: 'right', width: 75 });

        y += 30;

        if (item.customInstructions) {
          doc.rect(40, y, 515, 20).fillColor('#fef3c7').fill();
          doc
            .font('Helvetica-Bold')
            .fontSize(8.5)
            .fillColor('#92400e')
            .text(`Special Cutting/Stitching Instructions: ${item.customInstructions}`, 48, y + 5, {
              width: 500,
            });
          y += 26;
        }

        // Parse measurement snapshot
        const snapshot =
          typeof item.measurementSnapshot === 'string'
            ? JSON.parse(item.measurementSnapshot)
            : item.measurementSnapshot;

        const unit = snapshot?.unit || 'INCHES';
        const profileName =
          snapshot?.profileName ||
          snapshot?.templateName ||
          (snapshot?.source === 'SAVED_PROFILE' ? 'Saved Profile' : 'Custom Measurements');

        doc
          .font('Helvetica-Bold')
          .fontSize(9)
          .fillColor('#334155')
          .text(`Measurements (${profileName}) — Unit: ${unit}`, 40, y);
        y += 14;

        // Measurement Table Header
        doc.rect(40, y, 515, 18).fillColor('#e2e8f0').fill();

        doc
          .font('Helvetica-Bold')
          .fontSize(8.5)
          .fillColor('#1e293b')
          .text('Measurement Parameter', 48, y + 4)
          .text(`Value (${unit})`, 250, y + 4, { width: 90, align: 'center' })
          .text('Notes / Cutting Allowance', 360, y + 4, { width: 185 });

        y += 20;

        const values = Array.isArray(snapshot?.values)
          ? snapshot.values
          : snapshot?.values && typeof snapshot.values === 'object'
          ? Object.entries(snapshot.values).map(([k, v]) => ({
              label: k.replace(/_/g, ' ').toUpperCase(),
              value: v,
            }))
          : [];

        if (values.length === 0) {
          doc
            .font('Helvetica-Oblique')
            .fontSize(8.5)
            .fillColor('#64748b')
            .text('Standard template sizing or no individual measurement parameters recorded.', 48, y);
          y += 18;
        } else {
          values.forEach((val: any, valIdx: number) => {
            if (y > 720) {
              doc.addPage();
              y = 40;
            }

            const isEven = valIdx % 2 === 0;
            if (isEven) {
              doc.rect(40, y - 2, 515, 16).fillColor('#f8fafc').fill();
            }

            const paramLabel = val.label || val.fieldKey || 'Parameter';
            const paramVal = val.value !== undefined ? String(val.value) : '-';
            const paramNotes = val.notes || '-';

            doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#334155').text(paramLabel, 48, y);

            doc
              .font('Helvetica-Bold')
              .fontSize(9)
              .fillColor('#0284c7')
              .text(`${paramVal} ${unit.toLowerCase()}`, 250, y, { width: 90, align: 'center' });

            doc.font('Helvetica').fontSize(8).fillColor('#64748b').text(paramNotes, 360, y, {
              width: 185,
            });

            y += 16;
          });
        }

        y += 14;
      });

      // 4. Workshop Sign-off Box
      if (y > 670) {
        doc.addPage();
        y = 40;
      }

      y += 8;
      doc.rect(40, y, 515, 58).strokeColor('#cbd5e1').lineWidth(1).stroke();

      doc
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .fillColor('#475569')
        .text('WORKSHOP CHECKLIST & SIGN-OFF:', 48, y + 8)
        .font('Helvetica')
        .fontSize(8)
        .fillColor('#64748b')
        .text(
          '[  ] Pattern Cut & Checked       [  ] Interlining Attached       [  ] Stitching Done       [  ] QC Passed',
          48,
          y + 24
        )
        .text(
          'Cutting Master: ______________________            Tailor Signature: ______________________',
          48,
          y + 40
        );

      doc.end();

      writeStream.on('finish', () => {
        resolve(filePath);
      });
      writeStream.on('error', reject);
    } catch (err) {
      reject(err);
    }
  });
}

