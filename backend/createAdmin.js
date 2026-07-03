// Run this ONCE to create your admin account:
// node createAdmin.js

require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');

async function createAdmin() {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB');

    const existing = await User.findOne({ email: 'admin@marketlink.com' });
    if (existing) {
        console.log('Admin already exists:', existing.email);
        process.exit(0);
    }

    const admin = new User({
        name: 'Admin',
        email: 'admin@marketlink.com',
        password: 'admin123456',   // change this after first login
        role: 'admin',
        sellerStatus: 'none'
    });
    await admin.save();
    console.log('✅ Admin created!');
    console.log('   Email:    admin@marketlink.com');
    console.log('   Password: admin123456');
    console.log('   Change your password after logging in.');
    process.exit(0);
}

createAdmin().catch(err => { console.error(err); process.exit(1); });
