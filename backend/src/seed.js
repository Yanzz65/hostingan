import { db } from './db.js';
import { hashPassword } from './auth.js';
import { config } from './config.js';

const existing = db.prepare('SELECT COUNT(*) AS n FROM users WHERE role = ?').get('admin');
if (existing.n > 0) {
  console.log('Admin already exists, skipping seed.');
  process.exit(0);
}

const email = config.admin.email;
const password = config.admin.password;
const hash = hashPassword(password);

db.prepare(
  'INSERT INTO users (email, username, password_hash, role) VALUES (?, ?, ?, ?)'
).run(email, 'admin', hash, 'admin');

console.log(`Seeded admin user: ${email} / ${password}`);
console.log('LOGIN AT THE PANEL AND CHANGE THIS PASSWORD IMMEDIATELY.');
