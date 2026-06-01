import { PrismaClient, InvoiceStatus, PaymentStatus } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Starting migration of legacy payment data...');

  // Find all invoices that are marked as PAID
  const paidInvoices = await prisma.invoice.findMany({
    where: {
      status: InvoiceStatus.PAID,
    },
    include: {
      payments: true,
    },
  });

  let migratedCount = 0;
  let skippedCount = 0;

  for (const invoice of paidInvoices) {
    // If a payment already exists for this invoice, skip it
    if (invoice.payments && invoice.payments.length > 0) {
      skippedCount++;
      continue;
    }

    // Default payment details if they are missing from legacy data
    const paymentMethod = invoice.paymentMethod || 'UNKNOWN_LEGACY';
    const transactionId = invoice.transactionId || `LEGACY-${invoice.id.split('-')[0]}`;
    const paidAt = invoice.paymentDate || invoice.updatedAt || new Date();

    try {
      await prisma.payment.create({
        data: {
          invoiceId: invoice.id,
          amount: invoice.totalAmount,
          currency: invoice.currency || 'INR',
          paymentMethod: paymentMethod,
          transactionId: transactionId,
          status: PaymentStatus.SUCCESS,
          paidAt: paidAt,
          notes: 'Auto-migrated from legacy Express invoice record',
        },
      });

      console.log(`Migrated payment for invoice: ${invoice.invoiceNumber}`);
      migratedCount++;
    } catch (err: any) {
      console.error(`Failed to migrate invoice ${invoice.invoiceNumber}: ${err.message}`);
    }
  }

  console.log('--- Migration Summary ---');
  console.log(`Total PAID invoices found: ${paidInvoices.length}`);
  console.log(`Successfully migrated: ${migratedCount}`);
  console.log(`Skipped (already migrated): ${skippedCount}`);
  console.log('-------------------------');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
