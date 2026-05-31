import { Pool } from 'pg';
import * as bcrypt from 'bcrypt';

const pool = new Pool({
  connectionString: 'postgresql://postgres:%2ATestedusphere123%2A@db.eqfjhyvferhzavyrlrcs.supabase.co:5432/postgres'
});

async function main() {
  const res = await pool.query('SELECT email, role FROM "AdminUser"');
  console.log('Users:', res.rows);

  if (res.rows.length > 0) {
    const hashedPassword = await bcrypt.hash('Admin@123', 10);
    await pool.query('UPDATE "AdminUser" SET password = $1 WHERE email = $2', [hashedPassword, res.rows[0].email]);
    console.log(`Reset password for ${res.rows[0].email} to 'Admin@123'`);
  } else {
    // create a user
    const hashedPassword = await bcrypt.hash('Admin@123', 10);
    await pool.query(
      'INSERT INTO "AdminUser" (id, email, password, "firstName", "lastName", role) VALUES ($1, $2, $3, $4, $5, $6)',
      ['uuid-1234', 'superadmin@edusphere.com', hashedPassword, 'Super', 'Admin', 'SUPER_ADMIN']
    );
    console.log('Created superadmin@edusphere.com with password Admin@123');
  }
}

main().finally(() => pool.end());
