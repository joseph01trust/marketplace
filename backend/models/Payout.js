const mongoose = require('mongoose');

const PayoutSchema = new mongoose.Schema({
    sellerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    sellerName: { type: String, required: true },
    amount: { type: Number, required: true },         // Amount seller receives (after 8% commission)
    commission: { type: Number, required: true },      // 8% kept by admin
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
    status: {
        type: String,
        enum: ['pending', 'processing', 'paid', 'failed'],
        default: 'pending'
    },
    // Paystack transfer details
    transferCode: { type: String, default: '' },
    paystackReference: { type: String, default: '' },
    // Seller bank details used for this payout
    bankName: { type: String, default: '' },
    accountNumber: { type: String, default: '' },
    accountName: { type: String, default: '' },
    recipientCode: { type: String, default: '' },   // Paystack recipient code
    adminNote: { type: String, default: '' },
}, { timestamps: true });

module.exports = mongoose.model('Payout', PayoutSchema);
