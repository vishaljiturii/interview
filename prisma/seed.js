const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const admin = await prisma.user.upsert({
    where: { email: 'admin@nextgen.com' },
    update: {},
    create: {
      email: 'admin@nextgen.com',
      name: 'Admin User',
      password: 'password123',
    },
  });
  console.log('Seeded Admin User:', admin);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
