const db = require('../db');

function normalize(row) {
    if (!row) return null;
    return {
        id: row.id,
        userId: row.userId || row.userid,
        sellerId: row.sellerId || row.sellerid,
        items: typeof row.items === 'string' ? JSON.parse(row.items || '[]') : (row.items || []),
        total: row.total,
        commission: row.commission || 0,
        sellerPayout: row.sellerPayout || row.sellerpayout || 0,
        status: row.status || 'pending',
        address: row.address || '',
        paymentRef: row.paymentRef || row.paymentref || '',
        paymentStatus: row.paymentStatus || row.paymentstatus || 'pending',
        payoutStatus: row.payoutStatus || row.payoutstatus || 'pending',
        payoutRef: row.payoutRef || row.payoutref || '',
        payoutError: row.payoutError || row.payouterror || '',
        createdAt: row.createdAt || row.createdat,
        updatedAt: row.updatedAt || row.updatedat,
    };
}

const Order = {
    async findByIdAsync(id) {
        if (db.type === 'pg') {
            const res = await db.pool.query('SELECT * FROM orders WHERE id = $1', [id]);
            return normalize(res.rows[0]);
        }
        return normalize(db.sqlite.prepare('SELECT * FROM orders WHERE id = ?').get(id));
    },

    async findAsync(filter = {}) {
        if (db.type === 'pg') {
            let query = 'SELECT * FROM orders WHERE 1=1';
            const params = [];
            let i = 1;
            if (filter.userId) { query += ` AND "userId" = $${i++}`; params.push(filter.userId); }
            if (filter.sellerId) { query += ` AND "sellerId" = $${i++}`; params.push(filter.sellerId); }
            query += ' ORDER BY "createdAt" DESC';
            const res = await db.pool.query(query, params);
            return res.rows.map(normalize);
        }
        let query = 'SELECT * FROM orders WHERE 1=1';
        const params = [];
        if (filter.userId) { query += ' AND userId = ?'; params.push(filter.userId); }
        if (filter.sellerId) { query += ' AND sellerId = ?'; params.push(filter.sellerId); }
        query += ' ORDER BY createdAt DESC';
        return db.sqlite.prepare(query).all(...params).map(normalize);
    },

    async findAllAsync() {
        if (db.type === 'pg') {
            const res = await db.pool.query('SELECT * FROM orders ORDER BY "createdAt" DESC');
            return res.rows.map(normalize);
        }
        return db.sqlite.prepare('SELECT * FROM orders ORDER BY createdAt DESC').all().map(normalize);
    },

    async countAsync() {
        if (db.type === 'pg') {
            const res = await db.pool.query('SELECT COUNT(*) as count FROM orders');
            return parseInt(res.rows[0].count);
        }
        return db.sqlite.prepare('SELECT COUNT(*) as count FROM orders').get().count;
    },

    async aggregateAsync() {
        if (db.type === 'pg') {
            const res = await db.pool.query(
                `SELECT SUM(total) as total, SUM(commission) as commission, SUM("sellerPayout") as payouts FROM orders WHERE status != 'cancelled'`
            );
            const row = res.rows[0];
            return row ? [{ total: row.total || 0, commission: row.commission || 0, payouts: row.payouts || 0 }] : [];
        }
        const row = db.sqlite.prepare(
            `SELECT SUM(total) as total, SUM(commission) as commission, SUM(sellerPayout) as payouts FROM orders WHERE status != 'cancelled'`
        ).get();
        return row ? [{ total: row.total || 0, commission: row.commission || 0, payouts: row.payouts || 0 }] : [];
    },

    async findRecentAsync(limit = 5) {
        if (db.type === 'pg') {
            const res = await db.pool.query('SELECT * FROM orders ORDER BY "createdAt" DESC LIMIT $1', [limit]);
            return res.rows.map(normalize);
        }
        return db.sqlite.prepare('SELECT * FROM orders ORDER BY createdAt DESC LIMIT ?').all(limit).map(normalize);
    },

    async createAsync({ userId, sellerId, items, total, commission, sellerPayout, address, paymentRef, paymentStatus, payoutStatus }) {
        const itemsJson = JSON.stringify(items);
        if (db.type === 'pg') {
            const res = await db.pool.query(
                `INSERT INTO orders ("userId","sellerId",items,total,commission,"sellerPayout",address,"paymentRef","paymentStatus","payoutStatus") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
                [userId, sellerId || null, itemsJson, total, commission, sellerPayout, address || '', paymentRef || '', paymentStatus || 'pending', payoutStatus || 'pending']
            );
            return normalize(res.rows[0]);
        }
        const result = db.sqlite.prepare(
            'INSERT INTO orders (userId,sellerId,items,total,commission,sellerPayout,address,paymentRef,paymentStatus,payoutStatus) VALUES (?,?,?,?,?,?,?,?,?,?)'
        ).run(userId, sellerId || null, itemsJson, total, commission, sellerPayout, address || '', paymentRef || '', paymentStatus || 'pending', payoutStatus || 'pending');
        return normalize(db.sqlite.prepare('SELECT * FROM orders WHERE id = ?').get(result.lastInsertRowid));
    },

    async saveAsync(order) {
        if (db.type === 'pg') {
            const res = await db.pool.query(
                `UPDATE orders SET status=$1,"paymentStatus"=$2,"payoutStatus"=$3,"payoutRef"=$4,"payoutError"=$5,"updatedAt"=NOW() WHERE id=$6 RETURNING *`,
                [order.status, order.paymentStatus, order.payoutStatus, order.payoutRef || '', order.payoutError || '', order.id]
            );
            return normalize(res.rows[0]);
        }
        db.sqlite.prepare(
            `UPDATE orders SET status=?,paymentStatus=?,payoutStatus=?,payoutRef=?,payoutError=?,updatedAt=datetime('now') WHERE id=?`
        ).run(order.status, order.paymentStatus, order.payoutStatus, order.payoutRef || '', order.payoutError || '', order.id);
        return normalize(db.sqlite.prepare('SELECT * FROM orders WHERE id = ?').get(order.id));
    }
};

module.exports = Order;
