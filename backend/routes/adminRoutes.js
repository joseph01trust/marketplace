const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');
const adminAuth = require('../middleware/adminAuth');

// ─── DASHBOARD STATS ────────────────────────────────────────────────
router.get('/stats', adminAuth, async (req, res) => {
    try {
        const [totalUsers, totalSellers, pendingSellers, totalProducts, totalOrders, recentOrders, revenue] = await Promise.all([
            User.countAsync({ role: { $ne: 'admin' } }),
            User.countAsync({ role: 'seller' }),
            User.countAsync({ role: 'seller', sellerStatus: 'pending' }),
            Product.countAsync(),
            Order.countAsync(),
            Order.findRecentAsync(5),
            Order.aggregateAsync()
        ]);

        res.json({
            totalUsers, totalSellers, pendingSellers,
            totalProducts, totalOrders,
            revenue: revenue[0]?.total || 0,
            commissionEarned: revenue[0]?.commission || 0,
            totalPayouts: revenue[0]?.payouts || 0,
            recentOrders
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ─── SELLERS ────────────────────────────────────────────────────────
router.get('/sellers', adminAuth, async (req, res) => {
    try {
        const sellers = await User.findAsync({ role: 'seller' });
        const sellersWithCounts = await Promise.all(sellers.map(async (seller) => {
            const productCount = await Product.countAsync({ sellerId: seller.id });
            const orders = await Order.findAsync({ sellerId: seller.id });
            const { password, ...safe } = seller;
            return { ...safe, productCount, orderCount: orders.length };
        }));
        res.json(sellersWithCounts);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

router.get('/sellers/pending', adminAuth, async (req, res) => {
    try {
        const sellers = await User.findAsync({ role: 'seller', sellerStatus: 'pending' });
        res.json(sellers.map(({ password, ...s }) => s));
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

router.patch('/sellers/:id/approve', adminAuth, async (req, res) => {
    try {
        const seller = await User.findByIdAsync(req.params.id);
        if (!seller || seller.role !== 'seller')
            return res.status(404).json({ message: 'Seller not found' });
        const updated = await User.updateAsync(req.params.id, { sellerStatus: 'approved', adminNote: '' });
        const { password, ...safe } = updated;
        res.json({ message: 'Seller approved', seller: safe });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

router.patch('/sellers/:id/reject', adminAuth, async (req, res) => {
    try {
        const { reason } = req.body;
        const seller = await User.findByIdAsync(req.params.id);
        if (!seller || seller.role !== 'seller')
            return res.status(404).json({ message: 'Seller not found' });
        const updated = await User.updateAsync(req.params.id, {
            sellerStatus: 'rejected',
            adminNote: reason || 'Your application was not approved.'
        });
        const { password, ...safe } = updated;
        res.json({ message: 'Seller rejected', seller: safe });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

router.patch('/sellers/:id/suspend', adminAuth, async (req, res) => {
    try {
        const seller = await User.findByIdAsync(req.params.id);
        if (!seller) return res.status(404).json({ message: 'User not found' });
        const updated = await User.updateAsync(req.params.id, { isSuspended: seller.isSuspended ? 0 : 1 });
        const { password, ...safe } = updated;
        res.json({ message: updated.isSuspended ? 'Seller suspended' : 'Seller unsuspended', seller: safe });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

router.delete('/sellers/:id', adminAuth, async (req, res) => {
    try {
        await Product.deleteManyAsync({ sellerId: req.params.id });
        await User.deleteAsync(req.params.id);
        res.json({ message: 'Seller and all their products removed' });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ─── ALL USERS ───────────────────────────────────────────────────────
router.get('/users', adminAuth, async (req, res) => {
    try {
        const users = await User.findAsync({ role: { $ne: 'admin' } });
        res.json(users.map(({ password, ...u }) => u));
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ─── PRODUCTS ────────────────────────────────────────────────────────
router.get('/products', adminAuth, async (req, res) => {
    try {
        const products = await Product.findAsync();
        res.json(products);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

router.delete('/products/:id', adminAuth, async (req, res) => {
    try {
        await Product.deleteAsync(req.params.id);
        res.json({ message: 'Product removed' });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ─── ORDERS ──────────────────────────────────────────────────────────
router.get('/orders', adminAuth, async (req, res) => {
    try {
        const orders = await Order.findAllAsync();
        res.json(orders);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

router.patch('/orders/:id/status', adminAuth, async (req, res) => {
    try {
        const { status } = req.body;
        const order = await Order.findByIdAsync(req.params.id);
        if (!order) return res.status(404).json({ message: 'Order not found' });

        order.status = status;
        await Order.saveAsync(order);

        if (status === 'delivered' && order.paymentStatus === 'paid' && order.payoutStatus === 'pending') {
            try {
                const { triggerPayout } = require('./payoutRoutes');
                await triggerPayout(order);
            } catch (payoutErr) {
                console.error('Auto-payout failed:', payoutErr.message);
                order.payoutStatus = 'failed';
                order.payoutError = payoutErr.message;
                await Order.saveAsync(order);
            }
        }

        const updated = await Order.findByIdAsync(order.id);
        res.json(updated);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

module.exports = router;
