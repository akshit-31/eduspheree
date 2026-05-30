import { PrismaClient, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');
  
  const passwordHash = await bcrypt.hash('Password@123', 10);

  // 1. Create Super Admin
  const admin = await prisma.user.upsert({
    where: { email: 'admin@edusphere.com' },
    update: {},
    create: {
      email: 'admin@edusphere.com',
      password: passwordHash,
      firstName: 'Super',
      lastName: 'Admin',
      role: UserRole.SUPER_ADMIN,
      roles: [UserRole.SUPER_ADMIN, UserRole.ADMIN],
      isActive: true,
      emailVerified: true,
    },
  });
  console.log('Admin created:', admin.email);

  // 2. Create Academic Year
  const academicYear = await prisma.academicYear.upsert({
    where: { name: '2023-2024' },
    update: {},
    create: {
      name: '2023-2024',
      startDate: new Date('2023-04-01'),
      endDate: new Date('2024-03-31'),
      isCurrent: true,
    },
  });

  // 3. Create Class and Section
  const grade10 = await prisma.class.upsert({
    where: { name_academicYearId: { name: 'Grade 10', academicYearId: academicYear.id } },
    update: {},
    create: {
      name: 'Grade 10',
      numericValue: 10,
      academicYearId: academicYear.id,
    },
  });

  const sectionA = await prisma.section.upsert({
    where: { classId_name: { classId: grade10.id, name: 'A' } },
    update: {},
    create: {
      name: 'A',
      classId: grade10.id,
    },
  });

  // 4. Create Teacher
  try {
    const teacherUser = await prisma.user.upsert({
      where: { email: 'teacher@edusphere.com' },
      update: {},
      create: {
        email: 'teacher@edusphere.com',
        password: passwordHash,
        firstName: 'John',
        lastName: 'Doe',
        role: UserRole.TEACHER,
        roles: [UserRole.TEACHER],
        isActive: true,
        emailVerified: true,
        teacher: {
          create: {
            employeeId: 'TCH-1001-' + Date.now(), // Ensure uniqueness
            joiningDate: new Date(),
            qualification: 'M.Sc, B.Ed',
          }
        }
      },
    });
    console.log('Teacher created/exists:', teacherUser.email);
  } catch (err) {
    console.log('Teacher already seeded or error:', err.message);
  }

  // 5. Create Student
  try {
    const studentUser = await prisma.user.upsert({
      where: { email: 'student@edusphere.com' },
      update: {},
      create: {
        email: 'student@edusphere.com',
        password: passwordHash,
        firstName: 'Jane',
        lastName: 'Smith',
        role: UserRole.STUDENT,
        roles: [UserRole.STUDENT],
        isActive: true,
        emailVerified: true,
        student: {
          create: {
            admissionNumber: 'ADM-' + Date.now(), // Ensure uniqueness
            academicYearId: academicYear.id,
            currentClassId: grade10.id,
            sectionId: sectionA.id,
            joiningDate: new Date(),
          }
        }
      },
    });
    console.log('Student created/exists:', studentUser.email);
  } catch (err) {
    console.log('Student already seeded or error:', err.message);
  }

  console.log('Database seeding completed successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
