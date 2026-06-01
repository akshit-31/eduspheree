# EduSphere ERP - NestJS Migration Blueprint

## Executive Summary
This document outlines the comprehensive strategy and architectural blueprint for migrating the existing Express-based EduSphere ERP backend to a production-grade, industry-standard **NestJS** architecture. 

The goal of this migration is to enhance scalability, maintainability, and developer productivity by adopting NestJS's strongly typed, modular, and dependency-injected framework, while retaining the existing business logic, Prisma ORM, and database schema.

## 1. Architecture Overview

### Current State (Express.js)
- **Routing:** Centralized in `index.js` and separated by route files.
- **Controllers:** Plain async functions wrapped with `asyncHandler`.
- **Services & Repositories:** Uses a strict layered architecture (`Controller -> Service -> Repository -> Prisma`) as seen in `src/repositories` and `src/services`.
- **Middleware:** Custom middleware for Auth, Permissions (RBAC), CSRF, Rate Limiting, Validation (using Zod in `src/validators`).
- **Database:** Prisma ORM.

### Target State (NestJS)
- **Modularity:** Feature-based modules (e.g., `StudentModule`, `AuthModule`, `AttendanceModule`).
- **Controllers & Services:** NestJS `@Controller()` and `@Injectable()` services.
- **Repositories:** Custom `@Injectable()` Repository classes wrapping `PrismaService` to maintain the exact same decoupling as the Express `src/repositories`.
- **Guards:** For Authentication (`AuthGuard`) and Authorization/RBAC (`RolesGuard`).
- **Interceptors:** For Audit Logging, Response formatting, Cache (`CacheInterceptor`).
- **Pipes:** Custom `ZodValidationPipe` to directly reuse the existing Zod schemas from `src/validators`.
- **Filters:** For global error handling, converting Prisma exceptions to standard HTTP responses (`AllExceptionsFilter`).

## 2. Directory Structure

```text
src/
├── app.module.ts              # Root application module
├── main.ts                    # Application entry point
├── common/                    # Shared resources across the app
│   ├── decorators/            # @CurrentUser(), @Roles()
│   ├── filters/               # PrismaExceptionFilter, AllExceptionsFilter
│   ├── guards/                # JwtAuthGuard, RolesGuard
│   ├── interceptors/          # AuditLogInterceptor, TransformInterceptor
│   ├── pipes/                 # ZodValidationPipe
│   └── utils/                 # geoUtils, dateUtils, fileUpload (Multer config)
├── config/                    # Configuration modules
│   ├── configuration.ts       # Type-safe env validation
│   ├── database/              # PrismaService
│   ├── logger/                # Winston Logger Service
│   └── redis/                 # RedisService
├── modules/                   # Feature modules
│   ├── auth/                  # AuthModule, AuthService, AuthController
│   ├── students/              
│   │   ├── student.controller.ts
│   │   ├── student.service.ts
│   │   ├── student.repository.ts  # Mapped from studentRepository.js
│   │   └── schemas/               # Mapped from studentValidator.js
│   ├── teachers/              # TeacherModule...
│   ├── attendance/            # AttendanceModule...
│   ├── academics/             # AcademicModule (Classes, Subjects)...
│   ├── fees/                  # FeeModule...
│   ├── exams/                 # ExamModule...
│   ├── library/               # LibraryModule...
│   ├── transport/             # TransportModule...
│   ├── ai/                    # AiModule...
│   ├── dashboard/             # DashboardModule (with Redis Dashboard Cache)
│   ├── scanners/              # ScannerModule (QR/RFID & Geofencing)
│   ├── school-config/         # SchoolConfigModule (Branding & Global Settings)
│   ├── media/                 # MediaModule (Cloudinary File Uploads)
│   └── notifications/         # NotificationModule...
└── jobs/                      # Background processors (BullMQ)
    └── notification.processor.ts
```

## 3. Core Principles & Best Practices

### 3.1. Dependency Injection & Repository Pattern
Stop using `require()` and direct instantiations. Preserve the existing **Controller -> Service -> Repository** layering.
- `PrismaService` should ONLY be injected into Repositories (e.g., `StudentRepository`).
- Repositories are then injected into Services (e.g., `StudentService`).
- Services are injected into Controllers.

### 3.2. Data Transfer Objects (DTOs) & Validation
Migrate from `validate.js` middleware to a global NestJS `ZodValidationPipe`.
- Reuse the existing Zod schemas found in `src/validators/` by moving them into the respective modules (e.g., `student.schema.ts`).
- Avoid completely rewriting validation logic by wrapping Zod in a Pipe.

### 3.3. Authentication & RBAC
- **AuthGuard:** Replaces `auth.js` (`validateTokenAndFetchUser`). Implement using NestJS `@nestjs/passport` or a custom Guard that reads cookies/headers and checks Redis.
- **RolesGuard:** Replaces `permissions.js`. Use a `@Roles(Role.ADMIN, Role.PRINCIPAL)` decorator on controller methods.
- **Current User:** Create a `@CurrentUser()` custom decorator to replace `req.user`.

### 3.4. Database Interaction
- Create a `PrismaService` that extends `PrismaClient` and implements `OnModuleInit`.
- Inject `PrismaService` into feature services.

## 4. Module Mapping Guide

### Example: Leave Management

#### 1. DTO (`create-leave.dto.ts`)
```typescript
import { IsString, IsDateString, IsEnum } from 'class-validator';

export class CreateLeaveDto {
  @IsEnum(LeaveType)
  leaveType: LeaveType;

  @IsDateString()
  startDate: string;

  @IsDateString()
  endDate: string;

  @IsString()
  reason: string;
}
```

#### 2. Repository (`leave.repository.ts`)
```typescript
@Injectable()
export class LeaveRepository {
  constructor(private prisma: PrismaService) {}

  async createLeave(data: any) {
    return this.prisma.leaveBalance.create({ data });
  }
}
```

#### 3. Service (`leave.service.ts`)
```typescript
@Injectable()
export class LeaveService {
  constructor(private leaveRepo: LeaveRepository) {}

  async createLeaveRequest(userId: string, role: string, dto: any) {
    // Transactional logic using repository
  }
}
```

#### 4. Controller (`leave.controller.ts`)
```typescript
@Controller('leaves')
@UseGuards(JwtAuthGuard)
export class LeaveController {
  constructor(private leaveService: LeaveService) {}

  @Post()
  @UsePipes(new ZodValidationPipe(createLeaveSchema)) // Using existing Zod schema
  async createLeave(
    @CurrentUser() user: UserPayload,
    @Body() dto: any
  ) {
    return this.leaveService.createLeaveRequest(user.userId, user.role, dto);
  }

  @Put(':id/process')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'SUPER_ADMIN', 'PRINCIPAL', 'HOD', 'HR_MANAGER')
  async processLeave(...) { ... }
}
```

## 5. Security Posture (Parity with Express)

To maintain the rigorous security standards of the current system in NestJS:

1.  **Helmet, CORS & Compression:** Enable globally in `main.ts`:
    ```typescript
    app.use(helmet());
    app.use(compression());
    app.enableCors({ origin: process.env.CLIENT_URL, credentials: true });
    ```
2.  **Rate Limiting:** Use `@nestjs/throttler` globally.
3.  **CSRF Protection:** Implement `csurf` middleware in `main.ts`, excluding specific routes (like Razorpay webhooks) using middleware configuration.
4.  **Logging:** Integrate the existing Winston logger by creating a custom logger class implementing `LoggerService`.
5.  **API Versioning & Graceful Shutdown:** 
    - Replicate Express versioning via `app.enableVersioning({ type: VersioningType.URI })`.
    - Implement graceful shutdown using `app.enableShutdownHooks()` (handles database disconnections automatically).
    - Create a standard `/health` endpoint using `@nestjs/terminus`.

## 6. Real-Time (WebSockets)
- Migrate `socketService.js` to NestJS **Gateways** (`@nestjs/websockets`).
- Use `@WebSocketGateway()` and `@SubscribeMessage()`.
- Auth inside sockets will be handled by a custom `WsGuard`.

## 7. Migration Strategy (Phased Approach)

1. **Phase 1: Foundation setup**
   - Initialize NestJS project.
   - Set up PrismaService, ConfigModule, and LoggerService.
   - Implement Guards (Auth, Roles) and Filters (Exception Handling).
2. **Phase 2: Core Modules**
   - Migrate Auth, Users, and SchoolConfig.
3. **Phase 3: Domain Modules**
   - Migrate Students, Teachers, Academics, Attendance, Exams.
4. **Phase 4: Advanced Modules**
   - Migrate Fees (Razorpay integration), Transport, Notifications (BullMQ), and AI (Gemini).
5. **Phase 5: WebSockets & Final Polish**
   - Port Socket.IO to Gateways, ensure E2E type-safety, and test.

## 8. Full End-to-End Implementation Plan

This section provides a 100% complete, step-by-step implementation guide to execute the migration, ensuring a fully working backend integrated with the frontend, all APIs, and routing.

### Step 1: Project Initialization & Core Infrastructure
1. **Initialize Project:**
   ```bash
   npm i -g @nestjs/cli
   nest new edusphere-nestjs
   cd edusphere-nestjs
   npm install @prisma/client @nestjs/config @nestjs/throttler @nestjs/jwt @nestjs/passport passport-jwt ioredis winston nest-winston helmet cookie-parser csurf compression @nestjs/schedule
   npm install -D prisma
   ```
2. **Prisma Setup:**
   - Copy `schema.prisma` from the existing project to the new `prisma/` directory.
   - Run `npx prisma generate` to create the TypeScript client.
   - Create `PrismaModule` and `PrismaService` for database dependency injection.
3. **Core Modules Creation:**
   - **ConfigModule:** Load and validate environment variables (JWT secrets, Cloudinary keys, Razorpay).
   - **LoggerModule:** Implement Winston with daily rotate file transports.
   - **RedisModule:** Implement `ioredis` fail-safe singleton service for distributed caching.

### Step 2: Global Middleware, Filters & Pipes
1. **ValidationPipe:** Set up globally in `main.ts` with `whitelist: true` and `forbidNonWhitelisted: true`.
2. **AllExceptionsFilter:** Create a global filter to catch Prisma errors (`P2002` for unique constraints) and standard `HttpExceptions`, formatting them exactly like the old Express `errorHandler.js` (`{ success: false, message: ... }`).
3. **AuditLoggingInterceptor:** Automatically intercept requests/responses to log sensitive operations to the database/Winston logs.
4. **Security Middleware:** Add `helmet`, `cookie-parser`, `csurf` (double submit cookie pattern), and strict CORS configuration in `main.ts`.

### Step 3: Authentication & Authorization Engine
1. **AuthModule:**
   - Implement `AuthService.login`, `AuthService.logout`, `AuthService.refreshToken`.
   - Replicate the exact Redis session strategy: Cache the JWT token and user roles in Redis (`auth:token:<token>`) to prevent DB lookups on every request.
2. **Guards:**
   - `JwtAuthGuard`: Validates the JWT and checks Redis for session validity.
   - `RolesGuard`: Uses `@Roles()` metadata to enforce RBAC (mirroring the `permissions.js` map).
3. **UserModule:**
   - Implement `UserController` for profile fetching, role updates, and password resets.

### Step 4: API Routing & Feature Modules Implementation
Generate modules, controllers, and services for every business domain to maintain 100% API compatibility.

**1. User, Academic & Student Management**
- `SchoolConfigModule`: Global school settings, logo branding uploads.
- `UsersModule`: Profile management, digital ID locking, and **QR Code Generator** logic (`qrGenerator.js`).
- `AcademicsModule`: CRUD endpoints for Classes, Sections, Subjects, Academic Years.
- `StudentsModule`: Student lifecycle, admission process, document upload endpoints (Multer + Cloudinary service integration).
- `TeachersModule`: Teacher profiles, subject assignment, timetable mapping.

**2. Attendance, Timetable & Scanners**
- `ScannerModule`: QR/RFID Scanner configurations, allowed roles, location tracking.
- `AttendanceModule`: API for manual marking, RFID/QR scanning (`ScannerModule` integration), and geofence distance calculation (`geoUtils`).
- `TimetableModule`: Slot management, room allocation, clash detection logic.

**3. Examinations & Report Cards**
- `ExamModule`: Exam scheduling, marks entry, and Prisma `$transaction` updates.
- `ReportCardModule`: PDF generation integration (`PdfService`), draft/submit/approval workflows with role checks.

**4. Finance, HR (Leave Management) & Payroll**
- `FeeModule`: Fee structure creation, ledger management, discounts.
- `PaymentModule`: Razorpay webhook handling, HMAC signature verification, receipt generation.
- `PayrollModule`: Salary structures, payroll processing records.
- `LeaveModule`: Formalizes `leaveController.js` into its own module for leave balances, application logic, and approval pipelines.

**5. Library, Transport, Inventory & Media**
- `LibraryModule`: Book management, issue/return limits, fines calculation.
- `TransportModule`: Routes, vehicle tracking (GPS log endpoints), student allocations.
- `InventoryModule`: Stock movements, low-stock threshold alerts.
- `MediaModule`: Centralized Cloudinary configurations and upload interceptors to replace `cloudinary.js` and `fileUpload.js`.

**6. Dashboard & Analytics**
- `DashboardModule`: Centralized statistics gathering for Admin/Teacher/Student dashboards. Completely migrates `dashboardCache.js` by using `@nestjs/cache-manager` and Redis for 30s TTL dashboard stat caching.

### Step 5: Advanced Features & Integrations
1. **AiModule (Gemini Integration):**
   - Translate the `AiController.js` logic into an `AiService` to hit Gemini endpoints for assignment drafts.
2. **NotificationModule (BullMQ, Sockets & Cron):**
   - Integrate `@nestjs/bull` for background job processing.
   - Process email/SMS queues asynchronously, retry failed notifications (`notification.processor.ts`).
   - Implement `@nestjs/schedule` to replace `node-cron` (`scheduler.js`) for daily automated checks.
3. **WebSockets (Gateways):**
   - Implement `DashboardGateway`, `AttendanceGateway`, `TransportGateway`.
   - Handle socket namespace and room joining (`dashboard_ADMIN`, `student_123`). Emit events like `STUDENT_CREATED` seamlessly using NestJS event emitters.

### Step 6: Frontend Integration & Zero-Downtime Transition
1. **API Client Update:**
   - Update the React frontend Axios instance (`src/utils/api.js` or equivalent) to point to the new NestJS backend URL (e.g., `http://localhost:4000/api`).
   - Ensure `withCredentials: true` is set for sending standard auth cookies.
   - Ensure the `X-CSRF-Token` logic remains intact since the new backend will strictly enforce it.
2. **Routing Verification:**
   - Validate that all frontend Redux thunks and API calls map 1:1 with the new NestJS REST conventions. Adjust any path discrepancies (e.g., `/api/student/add` -> `POST /api/students`).
3. **Response Handling Check:**
   - Confirm the frontend gracefully handles standard `{ success: true, data: ... }` vs `{ success: false, message: ... }` shapes, as the new Nest filters will perfectly mimic the old Express responses.

### Step 7: Testing, CI/CD & Production Deployment
1. **E2E & Unit Testing:**
   - Write E2E tests using Jest and Supertest (`test/app.e2e-spec.ts`) for critical financial and authentication flows.
2. **Build & Optimize:**
   - Run `npm run build` to compile the TypeScript code to an optimized `dist/` directory.
   - Utilize Prisma connection pooling (PgBouncer) for production deployment.
3. **Deployment Pipeline:**
   - Containerize using Docker (multi-stage build).
   - Set up GitHub Actions CI/CD to run tests, build the image, and deploy.
   - Run Prisma migrations (`npx prisma migrate deploy`) dynamically during the deployment phase before starting the Node server.

## Conclusion
This blueprint provides a clear path from the functional but unstructured Express.js codebase to a highly robust, enterprise-grade NestJS application. It ensures that no security measures or complex business logic (e.g., Prisma transactions, Redis caching, Razorpay HMAC) are lost during the transition.
