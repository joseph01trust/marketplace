const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const router = express.Router();

// Helper to generate JWT
const generateToken = (user) => {
    return jwt.sign(
        { id: user._id, name: user.name, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: '7d' }
    );
};

// POST /api/auth/register
router.post('/register', async (req, res) => {
    try {
        const { name, email, password, role } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({ message: 'Name, email and password are required' });
        }

        const existing = await User.findOne({ email });
        if (existing) {
            return res.status(409).json({ message: 'Email already registered' });
        }

        const assignedRole = role || 'buyer';
        const user = new User({
            name, email, password,
            role: assignedRole,
            sellerStatus: assignedRole === 'seller' ? 'pending' : 'none'
        });
        await user.save();

        const token = generateToken(user);
        res.status(201).json({
            message: assignedRole === 'seller'
                ? 'Registration successful! Your seller account is pending admin approval.'
                : 'Registration successful',
            token,
            user: { id: user._id, name: user.name, email: user.email, role: user.role, sellerStatus: user.sellerStatus }
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ message: 'Email and password are required' });
        }

        const user = await User.findOne({ email });
        if (!user) {
            return res.status(401).json({ message: 'Invalid email or password' });
        }

        const isMatch = await user.comparePassword(password);
        if (!isMatch) {
            return res.status(401).json({ message: 'Invalid email or password' });
        }

        // Block suspended users
        if (user.isSuspended) {
            return res.status(403).json({ message: 'Your account has been suspended. Contact support.' });
        }

        const token = generateToken(user);
        res.json({
            message: 'Login successful',
            token,
            user: { id: user._id, name: user.name, email: user.email, role: user.role, sellerStatus: user.sellerStatus }
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

module.exports = router;
