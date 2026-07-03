// Run this ONCE to create your admin account:
// node createAdmin.js

require('dotenv').config();
require('./db');
const User = require('./models/User');

async function createAdmin() {
    const existing = await User.findOneAsync({ email: 'admin@marketlink.com' });
    if (existing) {
        console.log('✅ Admin already exists:', existing.email);
        process.exit(0);
    }

    await User.create({
        name: 'Admin',
        email: 'admin@marketlink.com',
        password: 'admin123456',
        role: 'admin',
        sellerStatus: 'none'
    });

    console.log('✅ Admin created!');
    console.log('   Email:    admin@marketlink.com');
    console.log('   Password: admin123456');
    process.exit(0);
}

createAdmin().catch(err => { console.error(err); process.exit(1); });
