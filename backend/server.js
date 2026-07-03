require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const app = express();

// Middleware
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors({
    origin: function(origin, callback) {
        // Allow requests with no origin (file://, Postman, mobile apps)
        callback(null, true);
    },
    credentials: true
}));
app.use(express.json());
app.use(morgan('dev')); // logs requests to console

// Routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/products', require('./routes/productRoutes'));
app.use('/api/orders', require('./routes/order'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api/payouts', require('./routes/payoutRoutes'));

// Home route
app.get('/', (req, res) => {
    res.json({ message: 'Marketplace Backend is Running!' });
});

// 404 handler for unknown routes
app.use((req, res) => {
    res.status(404).json({ message: 'Route not found' });
});

// Global error handler
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ message: 'Internal server error' });
});

const PORT = process.env.PORT || 5500;

// Connect to MongoDB first, then start the server
mongoose.connect(process.env.MONGO_URI)
    .then(() => {
        console.log('✅ MongoDB Connected Successfully');
        app.listen(PORT, () => {
            console.log('🚀 Server running on port ' + PORT);
        });
    })
    .catch(err => {
        console.error('❌ MongoDB Connection Error:', err.message);
        process.exit(1);
    });
