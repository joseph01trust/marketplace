const db = require('../db');

const Payout = {
    findById(id) {
        return db.prepare('SELECT * FROM payouts WHERE id = ?').get(id);
    },

    find({ sellerId } = {}) {
        let query = 'SELECT * FROM payouts WHERE 1=1';
        const params = [];
        if (sellerId) { query += ' AND sellerId = ?'; params.push(sellerId); }
        query += ' ORDER BY createdAt DESC';
        return db.prepare(query).all(...params);
    },

    create({ sellerId, sellerName, amount, commission, orderId, bankName, accountNumber, accountName, recipientCode }) {
        const result = db.prepare(`
            INSERT INTO payouts (sellerId, sellerName, amount, commission, orderId, bankName, accountNumber, accountName, recipientCode)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(sellerId, sellerName, amount, commission, orderId, bankName || '', accountNumber || '', accountName || '', recipientCode || '');
        return db.prepare('SELECT * FROM payouts WHERE id = ?').get(result.lastInsertRowid);
    }
};

module.exports = Payout;
