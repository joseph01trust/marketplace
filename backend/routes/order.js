const express = require('express');
const Order   = require('../models/Order');
const Product = require('../models/Product');
const auth    = require('../middleware/auth');
const paystack = require('../utils/paystack');
const router  = express.Router();

// ─── VERIFY PAYSTACK PAYMENT & CREATE ORDER ────────────────────────
router.post('/verify-payment', auth, async (req, res) => {
    try {
        const { reference, items, address } = req.body;
        if (!reference) return res.status(400).json({ message: 'Payment reference required' });

        const result = await paystack.verifyPayment(reference);
        if (!result.status || result.data.status !== 'success') {
            return res.status(400).json({ message: 'Payment verification failed. Please try again.' });
        }

        const amountPaid = result.data.amount / 100; // kobo → naira
        const subtotal   = items.reduce((sum, i) => sum + i.price * i.qty, 0);
        const commission = Math.round(subtotal * 0.08);
        const expected   = subtotal + commission;

        if (Math.abs(amountPaid - expected) > 1) {
            return res.status(400).json({ message: 'Payment amount mismatch. Contact support.' });
        }

        // Find seller for the first item (single-seller order)
        let sellerId = null;
        if (items[0]?.productId) {
            const product = await Product.findById(items[0].productId).select('sellerId');
            if (product) sellerId = product.sellerId;
        }

        const sellerPayout = subtotal - commission; // 92%

        const order = new Order({
            userId: req.user.id,
            sellerId,
            items,
            total: amountPaid,
            commission,
            sellerPayout,
            address: address || '',
            paymentRef: reference,
            paymentStatus: 'paid',
            payoutStatus: 'pending'
        });
        await order.save();
        res.status(201).json({ message: 'Order placed successfully', order });

    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ─── CASH ON DELIVERY ──────────────────────────────────────────────
router.post('/', auth, async (req, res) => {
    try {
        const { items, total, address } = req.body;
        const subtotal    = items.reduce((sum, i) => sum + i.price * i.qty, 0);
        const commission  = Math.round(subtotal * 0.08);
        const sellerPayout = subtotal - commission;

        let sellerId = null;
        if (items[0]?.productId) {
            const product = await Product.findById(items[0].productId).select('sellerId');
            if (product) sellerId = product.sellerId;
        }

        const order = new Order({
            userId: req.user.id,
            sellerId,
            items,
            total,
            commission,
            sellerPayout,
            address: address || '',
            paymentStatus: 'pending',
            payoutStatus: 'not_required'
        });
        await order.save();
        res.status(201).json(order);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ─── GET MY ORDERS (buyer) ─────────────────────────────────────────
router.get('/my-orders', auth, async (req, res) => {
    try {
        const orders = await Order.find({ userId: req.user.id }).sort({ createdAt: -1 });
        res.json(orders);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ─── GET SELLER ORDERS ─────────────────────────────────────────────
router.get('/seller-orders', auth, async (req, res) => {
    try {
        if (req.user.role !== 'seller') return res.status(403).json({ message: 'Sellers only' });
        const orders = await Order.find({ sellerId: req.user.id }).sort({ createdAt: -1 });
        res.json(orders);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

module.exports = router;
