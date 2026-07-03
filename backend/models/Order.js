const mongoose = require('mongoose');

const OrderSchema = new mongoose.Schema({
    userId:   { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    sellerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    items: [{
        productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
        name: String,
        price: Number,
        qty: Number,
        sellerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
    }],
    total:         { type: Number, required: true },
    commission:    { type: Number, default: 0 },  // 8% — admin keeps this
    sellerPayout:  { type: Number, default: 0 },  // 92% — paid to seller
    status:        { type: String, enum: ['pending', 'shipped', 'delivered', 'cancelled'], default: 'pending' },
    address:       { type: String, default: '' },
    // Customer payment
    paymentRef:    { type: String, default: '' },
    paymentStatus: { type: String, enum: ['pending', 'paid', 'failed'], default: 'pending' },
    // Seller payout
    payoutStatus:  { type: String, enum: ['pending', 'processing', 'paid', 'failed', 'not_required'], default: 'pending' },
    payoutRef:     { type: String, default: '' },
    payoutError:   { type: String, default: '' },
}, { timestamps: true });

module.exports = mongoose.model('Order', OrderSchema);
