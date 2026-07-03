// db.js — uses PostgreSQL on Railway (DATABASE_URL set), SQLite locally
const isPostgres = !!process.env.DATABASE_URL;

let db;

if (isPostgres) {
    // ── PostgreSQL (Railway) ──────────────────────────────────────
    const { Pool } = require('pg');
    const pool = new Pool({
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false }
    });

    // Create tables
    pool.query(`
        CREATE TABLE IF NOT EXISTS users (
            id SERIAL PRIMARY KEY,
            name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            password TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'buyer',
            "sellerStatus" TEXT NOT NULL DEFAULT 'none',
            "adminNote" TEXT DEFAULT '',
            "isSuspended" INTEGER DEFAULT 0,
            "bankName" TEXT DEFAULT '',
            "bankCode" TEXT DEFAULT '',
            "accountNumber" TEXT DEFAULT '',
            "accountName" TEXT DEFAULT '',
            "recipientCode" TEXT DEFAULT '',
            "createdAt" TIMESTAMP DEFAULT NOW(),
            "updatedAt" TIMESTAMP DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS products (
            id SERIAL PRIMARY KEY,
            name TEXT NOT NULL,
            price REAL NOT NULL,
            description TEXT NOT NULL,
            category TEXT NOT NULL,
            "imageUrl" TEXT DEFAULT '',
            "sellerId" INTEGER NOT NULL,
            "sellerName" TEXT NOT NULL,
            "inStock" INTEGER DEFAULT 1,
            "createdAt" TIMESTAMP DEFAULT NOW(),
            "updatedAt" TIMESTAMP DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS orders (
            id SERIAL PRIMARY KEY,
            "userId" INTEGER NOT NULL,
            "sellerId" INTEGER,
            items TEXT NOT NULL,
            total REAL NOT NULL,
            commission REAL DEFAULT 0,
            "sellerPayout" REAL DEFAULT 0,
            status TEXT DEFAULT 'pending',
            address TEXT DEFAULT '',
            "paymentRef" TEXT DEFAULT '',
            "paymentStatus" TEXT DEFAULT 'pending',
            "payoutStatus" TEXT DEFAULT 'pending',
            "payoutRef" TEXT DEFAULT '',
            "payoutError" TEXT DEFAULT '',
            "createdAt" TIMESTAMP DEFAULT NOW(),
            "updatedAt" TIMESTAMP DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS payouts (
            id SERIAL PRIMARY KEY,
            "sellerId" INTEGER NOT NULL,
            "sellerName" TEXT NOT NULL,
            amount REAL NOT NULL,
            commission REAL NOT NULL,
            "orderId" INTEGER NOT NULL,
            status TEXT DEFAULT 'pending',
            "transferCode" TEXT DEFAULT '',
            "paystackReference" TEXT DEFAULT '',
            "bankName" TEXT DEFAULT '',
            "accountNumber" TEXT DEFAULT '',
            "accountName" TEXT DEFAULT '',
            "recipientCode" TEXT DEFAULT '',
            "adminNote" TEXT DEFAULT '',
            "createdAt" TIMESTAMP DEFAULT NOW(),
            "updatedAt" TIMESTAMP DEFAULT NOW()
        );
    `).then(() => console.log('✅ PostgreSQL tables ready'))
      .catch(err => console.error('❌ PostgreSQL setup error:', err.message));

    db = { type: 'pg', pool };

} else {
    // ── SQLite (local dev) ────────────────────────────────────────
    const Database = require('better-sqlite3');
    const path = require('path');
    const sqlite = new Database(path.join(__dirname, 'marketplace.db'));
    sqlite.pragma('journal_mode = WAL');
    sqlite.pragma('foreign_keys = ON');

    sqlite.exec(`
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            password TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'buyer',
            sellerStatus TEXT NOT NULL DEFAULT 'none',
            adminNote TEXT DEFAULT '',
            isSuspended INTEGER DEFAULT 0,
            bankName TEXT DEFAULT '',
            bankCode TEXT DEFAULT '',
            accountNumber TEXT DEFAULT '',
            accountName TEXT DEFAULT '',
            recipientCode TEXT DEFAULT '',
            createdAt TEXT DEFAULT (datetime('now')),
            updatedAt TEXT DEFAULT (datetime('now'))
        );
        CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            price REAL NOT NULL,
            description TEXT NOT NULL,
            category TEXT NOT NULL,
            imageUrl TEXT DEFAULT '',
            sellerId INTEGER NOT NULL,
            sellerName TEXT NOT NULL,
            inStock INTEGER DEFAULT 1,
            createdAt TEXT DEFAULT (datetime('now')),
            updatedAt TEXT DEFAULT (datetime('now'))
        );
        CREATE TABLE IF NOT EXISTS orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            userId INTEGER NOT NULL,
            sellerId INTEGER,
            items TEXT NOT NULL,
            total REAL NOT NULL,
            commission REAL DEFAULT 0,
            sellerPayout REAL DEFAULT 0,
            status TEXT DEFAULT 'pending',
            address TEXT DEFAULT '',
            paymentRef TEXT DEFAULT '',
            paymentStatus TEXT DEFAULT 'pending',
            payoutStatus TEXT DEFAULT 'pending',
            payoutRef TEXT DEFAULT '',
            payoutError TEXT DEFAULT '',
            createdAt TEXT DEFAULT (datetime('now')),
            updatedAt TEXT DEFAULT (datetime('now'))
        );
        CREATE TABLE IF NOT EXISTS payouts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            sellerId INTEGER NOT NULL,
            sellerName TEXT NOT NULL,
            amount REAL NOT NULL,
            commission REAL NOT NULL,
            orderId INTEGER NOT NULL,
            status TEXT DEFAULT 'pending',
            transferCode TEXT DEFAULT '',
            paystackReference TEXT DEFAULT '',
            bankName TEXT DEFAULT '',
            accountNumber TEXT DEFAULT '',
            accountName TEXT DEFAULT '',
            recipientCode TEXT DEFAULT '',
            adminNote TEXT DEFAULT '',
            createdAt TEXT DEFAULT (datetime('now')),
            updatedAt TEXT DEFAULT (datetime('now'))
        );
    `);

    console.log('✅ SQLite database ready — marketplace.db');
    db = { type: 'sqlite', sqlite };
}

module.exports = db;
