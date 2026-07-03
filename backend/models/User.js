const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const UserSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, minlength: 6 },
    role: { type: String, enum: ['buyer', 'seller', 'admin'], default: 'buyer' },
    sellerStatus: { type: String, enum: ['pending', 'approved', 'rejected', 'none'], default: 'none' },
    adminNote: { type: String, default: '' },
    isSuspended: { type: Boolean, default: false },
    // Bank details for seller payouts
    bankName: { type: String, default: '' },
    bankCode: { type: String, default: '' },
    accountNumber: { type: String, default: '' },
    accountName: { type: String, default: '' },
    recipientCode: { type: String, default: '' },   // Paystack recipient code (created once)
}, { timestamps: true });

// Hash password before saving
UserSchema.pre('save', async function () {
    if (!this.isModified('password')) return;
    this.password = await bcrypt.hash(this.password, 12);
});

// Compare password helper
UserSchema.methods.comparePassword = async function (candidatePassword) {
    return bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', UserSchema);
