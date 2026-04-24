import mysql from 'mysql2/promise';
import crypto from 'node:crypto';
import { config } from '../config.js';

async function rootConn() {
  return mysql.createConnection({
    host: config.mysql.host,
    port: config.mysql.port,
    user: config.mysql.rootUser,
    password: config.mysql.rootPassword,
    multipleStatements: false,
  });
}

function safeIdent(name) {
  if (!/^[a-zA-Z0-9_]+$/.test(name)) {
    throw new Error('invalid MySQL identifier');
  }
  return name;
}

export async function createDatabaseForSite(siteName) {
  const suffix = crypto.randomBytes(3).toString('hex');
  const dbName = safeIdent(`ho_${siteName.replace(/[^a-zA-Z0-9]/g, '')}_${suffix}`);
  const dbUser = safeIdent(`u_${siteName.replace(/[^a-zA-Z0-9]/g, '')}_${suffix}`);
  const dbPassword = crypto.randomBytes(12).toString('base64url');
  const conn = await rootConn();
  try {
    await conn.query(`CREATE DATABASE \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await conn.query(`CREATE USER '${dbUser}'@'localhost' IDENTIFIED BY ?`, [dbPassword]);
    await conn.query(`GRANT ALL PRIVILEGES ON \`${dbName}\`.* TO '${dbUser}'@'localhost'`);
    await conn.query(`FLUSH PRIVILEGES`);
  } finally {
    await conn.end();
  }
  return { dbName, dbUser, dbPassword };
}

export async function dropDatabase({ dbName, dbUser }) {
  const conn = await rootConn();
  try {
    await conn.query(`DROP DATABASE IF EXISTS \`${safeIdent(dbName)}\``);
    await conn.query(`DROP USER IF EXISTS '${safeIdent(dbUser)}'@'localhost'`);
    await conn.query(`FLUSH PRIVILEGES`);
  } finally {
    await conn.end();
  }
}

export async function ping() {
  try {
    const conn = await rootConn();
    await conn.ping();
    await conn.end();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}
