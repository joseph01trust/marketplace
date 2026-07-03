require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

// Initialize SQLite database (creates tables if they don't exist)
require('./db');

const app = express();

// Middleware
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors({
    origin: function(origin, callback) {
        callback(null, true);
    },
    credentials: true
}));
app.use(express.json());
app.use(morgan('dev'));

// Routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/products', require('./routes/productRoutes'));
app.use('/api/orders', require('./routes/order'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api/payouts', require('./routes/payoutRoutes'));

// Home route
app.get('/', (req, res) => {
    res.json({ message: 'Marketplace Backend is Running! (SQLite)' });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({ message: 'Route not found' });
});

// Global error handler
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ message: 'Internal server error' });
});

const PORT = process.env.PORT || 5500;
app.listen(PORT, () => {
    console.log('🚀 Server running on port ' + PORT);
});
