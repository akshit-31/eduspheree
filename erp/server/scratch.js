const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const user = await prisma.user.findUnique({
    where: { email: 'student1@demoschool.com' },
  });
  console.log('User found:', user);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
