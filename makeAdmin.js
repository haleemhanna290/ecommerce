require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/userModel');

async function makeAdmin() {
    await mongoose.connect(process.env.MONGO_URI);

    const email = process.argv[2]?.trim().toLowerCase();

    if (email) {
        const user = await User.findOneAndUpdate(
            { email },
            { $set: { role: 'admin' } },
            { new: true }
        );

        if (!user) {
            console.log(`No user found with email: ${email}`);
        } else {
            console.log(`Admin access granted to: ${user.email}`);
        }

        await mongoose.disconnect();
        return;
    }

    const users = await User.find().sort({ createdAt: 1 }).select('name email role');

    if (users.length === 0) {
        console.log('No registered users found. Register an account first.');
    } else if (users.length === 1) {
        users[0].role = 'admin';
        await users[0].save();
        console.log(`Admin access granted to: ${users[0].email}`);
    } else {
        console.log('Multiple users found. Run: node makeAdmin.js <email>');
        users.forEach((user, index) => {
            console.log(`${index + 1}. ${user.email} (${user.role})`);
        });
    }

    await mongoose.disconnect();
}

makeAdmin().catch(error => {
    console.error('Unable to set admin:', error);
    process.exit(1);
});
