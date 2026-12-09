const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const adminEmail = 'admin@interview.com';
  let admin = await prisma.user.findUnique({ where: { email: adminEmail } });

  if (!admin) {
    console.log(`User ${adminEmail} not found. Creating one...`);
    admin = await prisma.user.create({
      data: {
        name: 'Admin',
        email: adminEmail,
        password: 'password123', // Just a dummy password
      }
    });
  }

  console.log(`Found admin user: ${admin.id}`);
  console.log('Inserting 1500 candidates...');

  const interviews = [];
  const roles = ['Frontend Developer', 'Backend Developer', 'Fullstack Engineer', 'Data Scientist', 'DevOps Engineer'];
  const statuses = ['Scheduled', 'Completed', 'Canceled', 'In Progress'];
  
  for (let i = 1; i <= 1500; i++) {
    const role = roles[Math.floor(Math.random() * roles.length)];
    const status = statuses[Math.floor(Math.random() * statuses.length)];
    
    // Generate a somewhat random past/future date
    const date = new Date();
    date.setDate(date.getDate() + (Math.floor(Math.random() * 60) - 30));
    
    interviews.push({
      roomId: `room-${Date.now()}-${i}-${Math.floor(Math.random() * 10000)}`,
      candidate: `Candidate ${i}`,
      role: role,
      time: date.toISOString(),
      status: status,
      interviewerId: admin.id,
      violations: Math.floor(Math.random() * 5),
    });
  }

  // Prisma createMany is supported in SQLite
  const result = await prisma.interview.createMany({
    data: interviews
  });

  console.log(`Successfully added ${result.count} interviews for ${adminEmail}!`);
}

main()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
