const transporter = require('../config/email');

module.exports = async (to, subject, html) => {
    if (!transporter) {
        throw new Error('Email is not configured. Set EMAIL_USER and EMAIL_PASS to enable notifications.');
    }

    return transporter.sendMail({
        from: process.env.EMAIL_USER.trim(),
        to,
        subject,
        html
    });
};