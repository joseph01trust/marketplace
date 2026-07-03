const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');
const adminAuth = require('../middleware/adminAuth');

// All routes here are admin-only

// ─── DASHBOARD STATS ────────────────────────────────────────────────
// GET /api/admin/stats
router.get('/stats', adminAuth, async (req, res) => {
    try {
        const [totalUsers, totalSellers, pendingSellers, totalProducts, totalOrders, recentOrders] = await Promise.all([
            User.countDocuments({ role: { $ne: 'admin' } }),
            User.countDocuments({ role: 'seller' }),
            User.countDocuments({ role: 'seller', sellerStatus: 'pending' }),
            Product.countDocuments(),
            Order.countDocuments(),
            Order.find().sort({ createdAt: -1 }).limit(5).populate('userId', 'name email')
        ]);

        const revenue = await Order.aggregate([
            { $match: { status: { $ne: 'cancelled' } } },
            { $group: { _id: null, total: { $sum: '$total' }, commission: { $sum: '$commission' }, payouts: { $sum: '$sellerPayout' } } }
        ]);

        res.json({
            totalUsers,
            totalSellers,
            pendingSellers,
            totalProducts,
            totalOrders,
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
// GET /api/admin/sellers — all sellers with their product counts
router.get('/sellers', adminAuth, async (req, res) => {
    try {
        const sellers = await User.find({ role: 'seller' }).select('-password').sort({ createdAt: -1 });

        // Attach product count for each seller
        const sellersWithCounts = await Promise.all(sellers.map(async (seller) => {
            const productCount = await Product.countDocuments({ sellerId: seller._id });
            const orderCount = await Order.countDocuments({ 'items.productId': { $in: await Product.find({ sellerId: seller._id }).distinct('_id') } });
            return { ...seller.toObject(), productCount, orderCount };
        }));

        res.json(sellersWithCounts);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// GET /api/admin/sellers/pending — only pending sellers
router.get('/sellers/pending', adminAuth, async (req, res) => {
    try {
        const sellers = await User.find({ role: 'seller', sellerStatus: 'pending' })
            .select('-password')
            .sort({ createdAt: -1 });
        res.json(sellers);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// PATCH /api/admin/sellers/:id/approve
router.patch('/sellers/:id/approve', adminAuth, async (req, res) => {
    try {
        const seller = await User.findById(req.params.id);
        if (!seller || seller.role !== 'seller') {
            return res.status(404).json({ message: 'Seller not found' });
        }
        seller.sellerStatus = 'approved';
        seller.adminNote = '';
        await seller.save();
        res.json({ message: 'Seller approved successfully', seller });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// PATCH /api/admin/sellers/:id/reject
router.patch('/sellers/:id/reject', adminAuth, async (req, res) => {
    try {
        const { reason } = req.body;
        const seller = await User.findById(req.params.id);
        if (!seller || seller.role !== 'seller') {
            return res.status(404).json({ message: 'Seller not found' });
        }
        seller.sellerStatus = 'rejected';
        seller.adminNote = reason || 'Your application was not approved.';
        await seller.save();
        res.json({ message: 'Seller rejected', seller });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// PATCH /api/admin/sellers/:id/suspend
router.patch('/sellers/:id/suspend', adminAuth, async (req, res) => {
    try {
        const seller = await User.findById(req.params.id);
        if (!seller) return res.status(404).json({ message: 'User not found' });
        seller.isSuspended = !seller.isSuspended;
        await seller.save();
        res.json({ message: seller.isSuspended ? 'Seller suspended' : 'Seller unsuspended', seller });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// DELETE /api/admin/sellers/:id — remove seller and their products
router.delete('/sellers/:id', adminAuth, async (req, res) => {
    try {
        await Product.deleteMany({ sellerId: req.params.id });
        await User.findByIdAndDelete(req.params.id);
        res.json({ message: 'Seller and all their products removed' });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ─── ALL USERS ───────────────────────────────────────────────────────
// GET /api/admin/users
router.get('/users', adminAuth, async (req, res) => {
    try {
        const users = await User.find({ role: { $ne: 'admin' } }).select('-password').sort({ createdAt: -1 });
        res.json(users);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ─── PRODUCTS ────────────────────────────────────────────────────────
// GET /api/admin/products
router.get('/products', adminAuth, async (req, res) => {
    try {
        const products = await Product.find().sort({ createdAt: -1 }).populate('sellerId', 'name email sellerStatus');
        res.json(products);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// DELETE /api/admin/products/:id
router.delete('/products/:id', adminAuth, async (req, res) => {
    try {
        await Product.findByIdAndDelete(req.params.id);
        res.json({ message: 'Product removed' });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ─── ORDERS ──────────────────────────────────────────────────────────
// GET /api/admin/orders
router.get('/orders', adminAuth, async (req, res) => {
    try {
        const orders = await Order.find().sort({ createdAt: -1 }).populate('userId', 'name email').populate('sellerId', 'name email');
        res.json(orders);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// PATCH /api/admin/orders/:id/status
router.patch('/orders/:id/status', adminAuth, async (req, res) => {
    try {
        const { status } = req.body;
        const order = await Order.findById(req.params.id);
        if (!order) return res.status(404).json({ message: 'Order not found' });

        order.status = status;
        await order.save();

        // Auto-trigger seller payout when order is marked as delivered
        if (status === 'delivered' && order.paymentStatus === 'paid' && order.payoutStatus === 'pending') {
            try {
                const { triggerPayout } = require('./payoutRoutes');
                await triggerPayout(order);
            } catch (payoutErr) {
                // Don't fail the status update if payout fails — log it
                console.error('Auto-payout failed for order', order._id, ':', payoutErr.message);
                order.payoutStatus = 'failed';
                order.payoutError = payoutErr.message;
                await order.save();
            }
        }

        // Return fresh order
        const updated = await Order.findById(order._id).populate('userId', 'name email').populate('sellerId', 'name email');
        res.json(updated);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

module.exports = router;
