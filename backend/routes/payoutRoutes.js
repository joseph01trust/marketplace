const express = require('express');
const router  = express.Router();
const User    = require('../models/User');
const auth    = require('../middleware/auth');
const adminAuth = require('../middleware/adminAuth');
const paystack  = require('../utils/paystack');

// ─── GET SUPPORTED BANKS ───────────────────────────────────────────
router.get('/banks', auth, async (req, res) => {
    try {
        const result = await paystack.getBanks();
        res.json(result.data || []);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ─── RESOLVE BANK ACCOUNT ──────────────────────────────────────────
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

// ─── SAVE SELLER BANK DETAILS ──────────────────────────────────────
router.post('/save-bank', auth, async (req, res) => {
    try {
        if (req.user.role !== 'seller') return res.status(403).json({ message: 'Sellers only' });
        const { bankName, bankCode, accountNumber, accountName } = req.body;

        // Create Paystack transfer recipient
        const result = await paystack.createRecipient({ name: accountName, accountNumber, bankCode });
        if (!result.status) return res.status(400).json({ message: result.message || 'Could not create recipient' });

        const recipientCode = result.data.recipient_code;

        await User.findByIdAndUpdate(req.user.id, {
            bankName, bankCode, accountNumber, accountName, recipientCode
        });

        res.json({ message: 'Bank details saved successfully', recipientCode });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ─── GET SELLER BANK DETAILS ───────────────────────────────────────
router.get('/my-bank', auth, async (req, res) => {
    try {
        const user = await User.findById(req.user.id).select('bankName accountNumber accountName recipientCode');
        res.json(user);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ─── ADMIN: MANUAL PAYOUT TRIGGER ─────────────────────────────────
router.post('/trigger/:orderId', adminAuth, async (req, res) => {
    const Order = require('../models/Order');
    try {
        const order = await Order.findById(req.params.orderId);
        if (!order) return res.status(404).json({ message: 'Order not found' });
        if (order.payoutStatus === 'paid') return res.status(400).json({ message: 'Payout already completed' });

        const result = await triggerPayout(order);
        res.json(result);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ─── SHARED PAYOUT FUNCTION ────────────────────────────────────────
async function triggerPayout(order) {
    if (!order.sellerId) throw new Error('No seller linked to this order');

    const seller = await User.findById(order.sellerId).select('name recipientCode bankName accountNumber');
    if (!seller) throw new Error('Seller not found');
    if (!seller.recipientCode) throw new Error('Seller has not added bank details yet');

    const Order = require('../models/Order');

    // Mark as processing
    order.payoutStatus = 'processing';
    await order.save();

    const reference = 'PAY_' + order._id + '_' + Date.now();
    const result = await paystack.initiateTransfer({
        amount: order.sellerPayout,
        recipientCode: seller.recipientCode,
        reference,
        reason: 'MarketLink payout for order #' + order._id.toString().slice(-8)
    });

    if (result.status && (result.data.status === 'success' || result.data.status === 'pending')) {
        order.payoutStatus = 'paid';
        order.payoutRef = result.data.transfer_code || reference;
    } else {
        order.payoutStatus = 'failed';
        order.payoutError = result.message || 'Transfer failed';
    }

    await order.save();
    return { message: 'Payout ' + order.payoutStatus, order };
}

module.exports = router;
module.exports.triggerPayout = triggerPayout;
