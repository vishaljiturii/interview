const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function test() {
  try {
    const roomId = '4yo9tp2x';
    const existing = await prisma.interview.findUnique({ where: { roomId } });
    console.log('Existing:', existing);
    
    if (existing) {
      const interview = await prisma.interview.update({
        where: { roomId },
        data: { violations: 3 }
      });
      console.log('Updated:', interview);
    }
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}
test();
