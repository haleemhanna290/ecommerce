const Stripe = require('stripe');

const stripeSecretKey = process.env.STRIPE_SECRET_KEY;

module.exports = stripeSecretKey ? new Stripe(stripeSecretKey) : null;
