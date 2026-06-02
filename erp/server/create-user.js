const bcrypt = require('bcrypt');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const hashedPassword = await bcrypt.hash('password123', 10);
  const user = await prisma.user.create({
    data: {
      email: 'student2@edusphere.com',
      password: hashedPassword,
      firstName: 'Student',
      lastName: 'Two',
      role: 'STUDENT',
      roles: ['STUDENT'],
      isActive: true,
      lastLogin: new Date()
    }
  });
  console.log('Successfully created user:');
  console.log('Email:', user.email);
  console.log('Password: password123');
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });
