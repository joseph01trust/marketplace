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
        if (!result.status || result.data.status !== 'success')
            return res.status(400).json({ message: 'Payment verification failed.' });

        const amountPaid = result.data.amount / 100;
        const subtotal   = items.reduce((sum, i) => sum + i.price * i.qty, 0);
        const commission = Math.round(subtotal * 0.08);
        const expected   = subtotal + commission;

        if (Math.abs(amountPaid - expected) > 1)
            return res.status(400).json({ message: 'Payment amount mismatch.' });

        let sellerId = null;
        if (items[0]?.productId) {
            const product = await Product.findByIdAsync(items[0].productId);
            if (product) sellerId = product.sellerId;
        }

        const order = await Order.createAsync({
            userId: req.user.id, sellerId, items,
            total: amountPaid, commission,
            sellerPayout: subtotal - commission,
            address: address || '',
            paymentRef: reference,
            paymentStatus: 'paid',
            payoutStatus: 'pending'
        });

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

        let sellerId = null;
        if (items[0]?.productId) {
            const product = await Product.findByIdAsync(items[0].productId);
            if (product) sellerId = product.sellerId;
        }

        const order = await Order.createAsync({
            userId: req.user.id, sellerId, items, total, commission,
            sellerPayout: subtotal - commission,
            address: address || '',
            paymentStatus: 'pending',
            payoutStatus: 'not_required'
        });

        res.status(201).json(order);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ─── GET MY ORDERS (buyer) ─────────────────────────────────────────
router.get('/my-orders', auth, async (req, res) => {
    try {
        const orders = await Order.findAsync({ userId: req.user.id });
        res.json(orders);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ─── GET SELLER ORDERS ─────────────────────────────────────────────
router.get('/seller-orders', auth, async (req, res) => {
    try {
        if (req.user.role !== 'seller') return res.status(403).json({ message: 'Sellers only' });
        const orders = await Order.findAsync({ sellerId: req.user.id });
        res.json(orders);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

module.exports = router;
