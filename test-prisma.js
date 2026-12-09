const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function check() {
  const i = await prisma.interview.findUnique({ where: { roomId: '4yo9tp2x' }});
  console.log(i);
  await prisma.$disconnect();
}
check();
