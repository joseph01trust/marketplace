const db = require('../db');

function normalize(row) {
    if (!row) return null;
    return {
        id: row.id,
        name: row.name,
        price: row.price,
        description: row.description,
        category: row.category,
        imageUrl: row.imageUrl || row.imageurl || '',
        sellerId: row.sellerId || row.sellerid,
        sellerName: row.sellerName || row.sellername || '',
        inStock: row.inStock !== undefined ? row.inStock : row.instock,
        createdAt: row.createdAt || row.createdat,
        updatedAt: row.updatedAt || row.updatedat,
    };
}

const Product = {
    async findByIdAsync(id) {
        if (db.type === 'pg') {
            const res = await db.pool.query('SELECT * FROM products WHERE id = $1', [id]);
            return normalize(res.rows[0]);
        }
        return normalize(db.sqlite.prepare('SELECT * FROM products WHERE id = ?').get(id));
    },

    async findAsync(filter = {}) {
        if (db.type === 'pg') {
            let query = 'SELECT * FROM products WHERE 1=1';
            const params = [];
            let i = 1;
            if (filter.name && filter.name.$regex) { query += ` AND name ILIKE $${i++}`; params.push(`%${filter.name.$regex}%`); }
            if (filter.sellerId) { query += ` AND "sellerId" = $${i++}`; params.push(filter.sellerId); }
            query += ' ORDER BY "createdAt" DESC';
            const res = await db.pool.query(query, params);
            return res.rows.map(normalize);
        }
        let query = 'SELECT * FROM products WHERE 1=1';
        const params = [];
        if (filter.name && filter.name.$regex) { query += ' AND name LIKE ?'; params.push(`%${filter.name.$regex}%`); }
        if (filter.sellerId) { query += ' AND sellerId = ?'; params.push(filter.sellerId); }
        query += ' ORDER BY createdAt DESC';
        return db.sqlite.prepare(query).all(...params).map(normalize);
    },

    async countAsync(filter = {}) {
        if (db.type === 'pg') {
            let query = 'SELECT COUNT(*) as count FROM products WHERE 1=1';
            const params = [];
            let i = 1;
            if (filter.sellerId) { query += ` AND "sellerId" = $${i++}`; params.push(filter.sellerId); }
            const res = await db.pool.query(query, params);
            return parseInt(res.rows[0].count);
        }
        let query = 'SELECT COUNT(*) as count FROM products WHERE 1=1';
        const params = [];
        if (filter.sellerId) { query += ' AND sellerId = ?'; params.push(filter.sellerId); }
        return db.sqlite.prepare(query).get(...params).count;
    },

    async createAsync({ name, price, description, category, imageUrl = '', sellerId, sellerName, inStock = true }) {
        if (db.type === 'pg') {
            const res = await db.pool.query(
                `INSERT INTO products (name, price, description, category, "imageUrl", "sellerId", "sellerName", "inStock") VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
                [name, price, description, category, imageUrl, sellerId, sellerName, inStock ? 1 : 0]
            );
            return normalize(res.rows[0]);
        }
        const result = db.sqlite.prepare(
            'INSERT INTO products (name, price, description, category, imageUrl, sellerId, sellerName, inStock) VALUES (?,?,?,?,?,?,?,?)'
        ).run(name, price, description, category, imageUrl, sellerId, sellerName, inStock ? 1 : 0);
        return normalize(db.sqlite.prepare('SELECT * FROM products WHERE id = ?').get(result.lastInsertRowid));
    },

    async saveAsync(product) {
        if (db.type === 'pg') {
            const res = await db.pool.query(
                `UPDATE products SET name=$1, price=$2, description=$3, category=$4, "imageUrl"=$5, "inStock"=$6, "updatedAt"=NOW() WHERE id=$7 RETURNING *`,
                [product.name, product.price, product.description, product.category, product.imageUrl, product.inStock ? 1 : 0, product.id]
            );
            return normalize(res.rows[0]);
        }
        db.sqlite.prepare(
            `UPDATE products SET name=?, price=?, description=?, category=?, imageUrl=?, inStock=?, updatedAt=datetime('now') WHERE id=?`
        ).run(product.name, product.price, product.description, product.category, product.imageUrl, product.inStock ? 1 : 0, product.id);
        return normalize(db.sqlite.prepare('SELECT * FROM products WHERE id = ?').get(product.id));
    },

    async deleteAsync(id) {
        if (db.type === 'pg') {
            await db.pool.query('DELETE FROM products WHERE id = $1', [id]);
        } else {
            db.sqlite.prepare('DELETE FROM products WHERE id = ?').run(id);
        }
    },

    async deleteManyAsync({ sellerId }) {
        if (db.type === 'pg') {
            await db.pool.query('DELETE FROM products WHERE "sellerId" = $1', [sellerId]);
        } else {
            db.sqlite.prepare('DELETE FROM products WHERE sellerId = ?').run(sellerId);
        }
    }
};

module.exports = Product;
