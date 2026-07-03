const jwt = require('jsonwebtoken');
const User = require('../models/User');

module.exports = async (req, res, next) => {
    try {
        const token = req.header('Authorization')?.replace('Bearer ', '');
        if (!token) return res.status(401).json({ message: 'No token provided' });

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findByIdAsync(decoded.id);
        if (!user) return res.status(401).json({ message: 'User not found' });
        if (user.role !== 'admin') return res.status(403).json({ message: 'Admin access required' });

        const { password, ...safeUser } = user;
        req.user = safeUser;
        next();
    } catch (err) {
        res.status(401).json({ message: 'Invalid or expired token' });
    }
};
