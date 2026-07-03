const express = require('express');
const router  = express.Router();
const User    = require('../models/User');
const Order   = require('../models/Order');
const auth    = require('../middleware/auth');
const adminAuth = require('../middleware/adminAuth');
const paystack  = require('../utils/paystack');

router.get('/banks', auth, async (req, res) => {
    try {
        const result = await paystack.getBanks();
        res.json(result.data || []);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

router.post('/resolve-account', auth, async (req, res) => {
    try {
        const { accountNumber, bankCode } = req.body;
        const result = await paystack.resolveAccount(accountNumber, bankCode);
        if (!result.status) return res.status(400).json({ message: result.message || 'Could not verify account' });
        res.json({ accountName: result.data.account_name });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

router.post('/save-bank', auth, async (req, res) => {
    try {
        if (req.user.role !== 'seller') return res.status(403).json({ message: 'Sellers only' });
        const { bankName, bankCode, accountNumber, accountName } = req.body;

        const result = await paystack.createRecipient({ name: accountName, accountNumber, bankCode });
        if (!result.status) return res.status(400).json({ message: result.message || 'Could not create recipient' });

        const recipientCode = result.data.recipient_code;
        await User.updateAsync(req.user.id, { bankName, bankCode, accountNumber, accountName, recipientCode });

        res.json({ message: 'Bank details saved successfully', recipientCode });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

router.get('/my-bank', auth, async (req, res) => {
    try {
        const user = await User.findByIdAsync(req.user.id);
        const { bankName, accountNumber, accountName, recipientCode } = user;
        res.json({ bankName, accountNumber, accountName, recipientCode });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

router.post('/trigger/:orderId', adminAuth, async (req, res) => {
    try {
        const order = await Order.findByIdAsync(req.params.orderId);
        if (!order) return res.status(404).json({ message: 'Order not found' });
        if (order.payoutStatus === 'paid') return res.status(400).json({ message: 'Payout already completed' });

        const result = await triggerPayout(order);
        res.json(result);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

async function triggerPayout(order) {
    if (!order.sellerId) throw new Error('No seller linked to this order');

    const seller = await User.findByIdAsync(order.sellerId);
    if (!seller) throw new Error('Seller not found');
    if (!seller.recipientCode) throw new Error('Seller has not added bank details yet');

    order.payoutStatus = 'processing';
    await Order.saveAsync(order);

    const reference = 'PAY_' + order.id + '_' + Date.now();
    const result = await paystack.initiateTransfer({
        amount: order.sellerPayout,
        recipientCode: seller.recipientCode,
        reference,
        reason: 'MarketLink payout for order #' + String(order.id).slice(-8)
    });

    if (result.status && (result.data.status === 'success' || result.data.status === 'pending')) {
        order.payoutStatus = 'paid';
        order.payoutRef = result.data.transfer_code || reference;
    } else {
        order.payoutStatus = 'failed';
        order.payoutError = result.message || 'Transfer failed';
    }

    await Order.saveAsync(order);
    return { message: 'Payout ' + order.payoutStatus, order };
}

module.exports = router;
module.exports.triggerPayout = triggerPayout;
