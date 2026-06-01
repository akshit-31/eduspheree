import {
  Injectable,
  Logger,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Client } from 'pg';

export interface ProvisionResult {
  success: boolean;
  databaseName: string;
  databaseUrl: string;
  error?: string;
}

@Injectable()
export class DatabaseProvisionerService {
  private readonly logger = new Logger(DatabaseProvisionerService.name);

  // Admin PG credentials used to create new databases
  private readonly pgAdminUser: string;
  private readonly pgAdminPassword: string;
  private readonly pgHost: string;
  private readonly pgPort: number;
  private readonly dbPrefix: string;

  constructor(private readonly config: ConfigService) {
    this.pgAdminUser = config.get<string>('PG_ADMIN_USER') ?? 'postgres';
    this.pgAdminPassword = config.get<string>('PG_ADMIN_PASSWORD') ?? '';
    this.pgHost = config.get<string>('PG_HOST') ?? 'localhost';
    this.pgPort = parseInt(config.get<string>('PG_PORT') ?? '5432', 10);
    this.dbPrefix =
      config.get<string>('DEFAULT_DB_PREFIX') ?? 'edusphere_school_';
  }

  /**
   * Provision a new isolated PostgreSQL database for a school.
   *
   * Security: schoolCode is sanitized to alphanumeric + underscore only
   * to prevent SQL injection in the CREATE DATABASE statement.
   */
  async provisionSchoolDatabase(schoolCode: string): Promise<ProvisionResult> {
    // Sanitize schoolCode — only allow lowercase alphanumeric + underscore
    const safeCode = schoolCode.toLowerCase().replace(/[^a-z0-9_]/g, '_');
    const databaseName = `${this.dbPrefix}${safeCode}`;

    this.logger.log(`Provisioning database: ${databaseName}`);

    // Connect to the postgres default DB using admin credentials
    const adminClient = new Client({
      host: this.pgHost,
      port: this.pgPort,
      user: this.pgAdminUser,
      password: this.pgAdminPassword,
      database: 'postgres',
      connectionTimeoutMillis: 10000,
    });

    try {
      await adminClient.connect();

      // Check if database already exists
      const exists = await adminClient.query(
        `SELECT 1 FROM pg_database WHERE datname = $1`,
        [databaseName],
      );

      if ((exists.rowCount ?? 0) > 0) {
        this.logger.warn(
          `Database ${databaseName} already exists — skipping creation`,
        );
      } else {
        // CREATE DATABASE cannot use parameterized queries — the name is sanitized above
        await adminClient.query(`CREATE DATABASE "${databaseName}"`);
        this.logger.log(`Database created: ${databaseName}`);
      }

      // Build connection string for this new school database
      // In production (Render/Supabase) this would be customized per provider
      const databaseUrl = this.buildConnectionString(databaseName);

      return {
        success: true,
        databaseName,
        databaseUrl,
      };
    } catch (err) {
      const error = err as Error;
      this.logger.error(
        `Failed to provision database ${databaseName}: ${error.message}`,
        error.stack,
      );
      return {
        success: false,
        databaseName,
        databaseUrl: '',
        error: error.message,
      };
    } finally {
      try {
        await adminClient.end();
      } catch {
        // Ignore disconnect errors
      }
    }
  }

  /**
   * Drop a school database (used when a school is permanently terminated).
   * Only callable from SchoolsService with SUPER_ADMIN role.
   */
  async deprovisionSchoolDatabase(databaseName: string): Promise<void> {
    const safeDbName = databaseName.replace(/[^a-z0-9_]/g, '_');

    const adminClient = new Client({
      host: this.pgHost,
      port: this.pgPort,
      user: this.pgAdminUser,
      password: this.pgAdminPassword,
      database: 'postgres',
      connectionTimeoutMillis: 10000,
    });

    try {
      await adminClient.connect();

      // Terminate existing connections before dropping
      await adminClient.query(
        `
        SELECT pg_terminate_backend(pid)
        FROM pg_stat_activity
        WHERE datname = $1 AND pid <> pg_backend_pid()
      `,
        [safeDbName],
      );

      await adminClient.query(`DROP DATABASE IF EXISTS "${safeDbName}"`);
      this.logger.log(`Database dropped: ${safeDbName}`);
    } catch (err) {
      const error = err as Error;
      this.logger.error(
        `Failed to deprovision database ${safeDbName}: ${error.message}`,
      );
      throw new InternalServerErrorException(
        `Failed to remove database: ${error.message}`,
      );
    } finally {
      try {
        await adminClient.end();
      } catch {
        // Ignore
      }
    }
  }

  /**
   * Test connectivity to a school's database.
   */
  async testSchoolDatabaseConnection(databaseUrl: string): Promise<boolean> {
    const client = new Client({
      connectionString: databaseUrl,
      connectionTimeoutMillis: 5000,
    });

    try {
      await client.connect();
      await client.query('SELECT 1');
      return true;
    } catch {
      return false;
    } finally {
      try {
        await client.end();
      } catch {
        // Ignore
      }
    }
  }

  private buildConnectionString(databaseName: string): string {
    // In Render/cloud environments, the admin DB URL can be parsed
    // to build tenant-specific connection strings automatically
    const adminDbUrl = this.config.get<string>('database.url') ?? '';

    if (adminDbUrl) {
      try {
        const url = new URL(adminDbUrl);
        url.pathname = `/${databaseName}`;
        return url.toString();
      } catch {
        // Fall back to manual construction
      }
    }

    const password = encodeURIComponent(this.pgAdminPassword);
    return `postgresql://${this.pgAdminUser}:${password}@${this.pgHost}:${this.pgPort}/${databaseName}`;
  }
}
