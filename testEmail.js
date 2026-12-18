require('dotenv').config();

(async () => {
    const sendEmail = require('./utils/sendEmail');
    const recipient = process.env.EMAIL_USER?.trim();
    if (!recipient) {
        throw new Error('Set EMAIL_USER in .env before testing email.');
    }

    await sendEmail(
        recipient,
        'CARTLOOP test Email',
        '<h1>Welcome to CARTLOOP!</h1><p>Email notifications are working successfully.</p>'
    );
    console.log('Test email sent successfully.');
})().catch(error => {
    console.error(`Test email failed: ${error.message}`);
    if (error.code === 'EAUTH') {
        console.error('Use an App Password generated for the EMAIL_USER account.');
    }
    process.exitCode = 1;
});