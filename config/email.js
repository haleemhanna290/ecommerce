const nodemailer = require('nodemailer');
const user = process.env.EMAIL_USER?.trim();
const pass = process.env.EMAIL_PASS?.replace(/\s/g, '');

module.exports = user && pass
    ? nodemailer.createTransport({
        service: 'gmail',
        auth: { user, pass },
    })
    : null;