const db = require('../db');
const bcrypt = require('bcryptjs');

// Helper: normalize column names (pg returns lowercase)
function normalize(row) {
    if (!row) return null;
    return {
        id: row.id,
        name: row.name,
        email: row.email,
        password: row.password,
        role: row.role,
        sellerStatus: row.sellerStatus || row.sellerstatus || 'none',
        adminNote: row.adminNote || row.adminnote || '',
        isSuspended: row.isSuspended || row.issuspended || 0,
        bankName: row.bankName || row.bankname || '',
        bankCode: row.bankCode || row.bankcode || '',
        accountNumber: row.accountNumber || row.accountnumber || '',
        accountName: row.accountName || row.accountname || '',
        recipientCode: row.recipientCode || row.recipientcode || '',
        createdAt: row.createdAt || row.createdat,
        updatedAt: row.updatedAt || row.updatedat,
    };
}

const User = {
    findById(id) {
        if (db.type === 'pg') {
            // Sync wrapper not possible for pg — use async version in routes
            throw new Error('Use User.findByIdAsync in PostgreSQL mode');
        }
        return normalize(db.sqlite.prepare('SELECT * FROM users WHERE id = ?').get(id));
    },

    async findByIdAsync(id) {
        if (db.type === 'pg') {
            const res = await db.pool.query('SELECT * FROM users WHERE id = $1', [id]);
            return normalize(res.rows[0]);
        }
        return normalize(db.sqlite.prepare('SELECT * FROM users WHERE id = ?').get(id));
    },

    async findOneAsync({ email }) {
        if (db.type === 'pg') {
            const res = await db.pool.query('SELECT * FROM users WHERE email = $1', [email]);
            return normalize(res.rows[0]);
        }
        return normalize(db.sqlite.prepare('SELECT * FROM users WHERE email = ?').get(email));
    },

    findOne({ email }) {
        if (db.type === 'pg') throw new Error('Use User.findOneAsync in PostgreSQL mode');
        return normalize(db.sqlite.prepare('SELECT * FROM users WHERE email = ?').get(email));
    },

    async findAsync(filter = {}) {
        if (db.type === 'pg') {
            let query = 'SELECT * FROM users WHERE 1=1';
            const params = [];
            let i = 1;
            if (filter.role && filter.role.$ne) { query += ` AND role != $${i++}`; params.push(filter.role.$ne); }
            else if (filter.role) { query += ` AND role = $${i++}`; params.push(filter.role); }
            if (filter.sellerStatus) { query += ` AND "sellerStatus" = $${i++}`; params.push(filter.sellerStatus); }
            query += ' ORDER BY "createdAt" DESC';
            const res = await db.pool.query(query, params);
            return res.rows.map(normalize);
        }
        let query = 'SELECT * FROM users WHERE 1=1';
        const params = [];
        if (filter.role && filter.role.$ne) { query += ' AND role != ?'; params.push(filter.role.$ne); }
        else if (filter.role) { query += ' AND role = ?'; params.push(filter.role); }
        if (filter.sellerStatus) { query += ' AND sellerStatus = ?'; params.push(filter.sellerStatus); }
        query += ' ORDER BY createdAt DESC';
        return db.sqlite.prepare(query).all(...params).map(normalize);
    },

    async countAsync(filter = {}) {
        if (db.type === 'pg') {
            let query = 'SELECT COUNT(*) as count FROM users WHERE 1=1';
            const params = [];
            let i = 1;
            if (filter.role && filter.role.$ne) { query += ` AND role != $${i++}`; params.push(filter.role.$ne); }
            else if (filter.role) { query += ` AND role = $${i++}`; params.push(filter.role); }
            if (filter.sellerStatus) { query += ` AND "sellerStatus" = $${i++}`; params.push(filter.sellerStatus); }
            const res = await db.pool.query(query, params);
            return parseInt(res.rows[0].count);
        }
        let query = 'SELECT COUNT(*) as count FROM users WHERE 1=1';
        const params = [];
        if (filter.role && filter.role.$ne) { query += ' AND role != ?'; params.push(filter.role.$ne); }
        else if (filter.role) { query += ' AND role = ?'; params.push(filter.role); }
        if (filter.sellerStatus) { query += ' AND sellerStatus = ?'; params.push(filter.sellerStatus); }
        return db.sqlite.prepare(query).get(...params).count;
    },

    async create({ name, email, password, role = 'buyer', sellerStatus = 'none' }) {
        const hashed = await bcrypt.hash(password, 12);
        if (db.type === 'pg') {
            const res = await db.pool.query(
                `INSERT INTO users (name, email, password, role, "sellerStatus") VALUES ($1,$2,$3,$4,$5) RETURNING *`,
                [name, email, hashed, role, sellerStatus]
            );
            return normalize(res.rows[0]);
        }
        const result = db.sqlite.prepare(
            'INSERT INTO users (name, email, password, role, sellerStatus) VALUES (?,?,?,?,?)'
        ).run(name, email, hashed, role, sellerStatus);
        return normalize(db.sqlite.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid));
    },

    async updateAsync(id, updates) {
        if (db.type === 'pg') {
            const keys = Object.keys(updates);
            const values = Object.values(updates);
            const setClause = keys.map((k, i) => `"${k}" = $${i + 1}`).join(', ');
            const res = await db.pool.query(
                `UPDATE users SET ${setClause}, "updatedAt" = NOW() WHERE id = $${keys.length + 1} RETURNING *`,
                [...values, id]
            );
            return normalize(res.rows[0]);
        }
        const keys = Object.keys(updates);
        const values = Object.values(updates);
        const setClause = keys.map(k => `${k} = ?`).join(', ');
        db.sqlite.prepare(`UPDATE users SET ${setClause}, updatedAt = datetime('now') WHERE id = ?`).run(...values, id);
        return normalize(db.sqlite.prepare('SELECT * FROM users WHERE id = ?').get(id));
    },

    async deleteAsync(id) {
        if (db.type === 'pg') {
            await db.pool.query('DELETE FROM users WHERE id = $1', [id]);
        } else {
            db.sqlite.prepare('DELETE FROM users WHERE id = ?').run(id);
        }
    },

    async comparePassword(plainPassword, hashedPassword) {
        return bcrypt.compare(plainPassword, hashedPassword);
    }
};

module.exports = User;
