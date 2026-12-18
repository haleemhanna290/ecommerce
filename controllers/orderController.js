
const Cart = require('../models/cartModel');
const Order = require('../models/orderModel');
const stripe = require('../config/stripe');
const crypto = require('crypto');
const razorpay = require('../config/razorpay');
const sendEmail = require('../utils/sendEmail');

const getAppUrl = () => (process.env.APP_URL || `http://localhost:${process.env.PORT || 3000}`).replace(/\/$/, '');

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
}[character]));

const sendOrderPlacedNotification = async (order) => {
    const items = order.items.map((item) =>
        `<li>${escapeHtml(item.name)} × ${item.quantity} — ₹${(item.price * item.quantity).toFixed(2)}</li>`
    ).join('');
    const paymentLabel = order.paymentMethod === 'cod'
        ? 'Cash on Delivery (payment due on delivery)'
        : 'Razorpay (paid)';
    const orderUrl = `${getAppUrl()}/orders/details/${order._id}`;

    try {
        await sendEmail(
            order.shippingAddress.email,
            `CARTLOOP order confirmed — ${order._id}`,
            `<p>Hi ${escapeHtml(order.shippingAddress.fullName)},</p>
             <p>Your CARTLOOP order has been placed successfully.</p>
             <ul>${items}</ul>
             <p><strong>Total:</strong> ₹${Number(order.totalAmount).toFixed(2)}</p>
             <p><strong>Payment:</strong> ${paymentLabel}</p>
             <p><a href="${escapeHtml(orderUrl)}">View your order</a></p>`
        );
    } catch (error) {
        // Email delivery should not undo or interrupt an already-placed order.
        console.error(`Order confirmation email failed for ${order._id}:`, error.message);
    }
};

const markOrderPaid = async (session) => {
    if (session.payment_status !== 'paid' || !session.metadata?.orderId) {
        return null;
    }

    const paymentIntentId = typeof session.payment_intent === 'string'
        ? session.payment_intent
        : session.payment_intent?.id;
    const update = {
        $set: {paymentStatus: 'paid'},
        $push: {statusHistory: {status: 'placed', updatedAt: new Date()}}
    };
    if (paymentIntentId) update.$set.stripePaymentIntentId = paymentIntentId;

    let order = await Order.findOneAndUpdate({
        _id: session.metadata.orderId,
        stripeCheckoutSessionId: session.id,
        paymentStatus: {$ne: 'paid'}
    }, update, {new: true});

    if (!order) {
        order = await Order.findOne({
            _id: session.metadata.orderId,
            stripeCheckoutSessionId: session.id,
            paymentStatus: 'paid'
        });
    }

    if (!order) return null;

    await Cart.findOneAndUpdate(
    { user: order.user },
    { $set: { items: [] } }
);

await sendOrderPlacedNotification(order);

return order;
};

// Create the pending order and Stripe Checkout Session from database prices.
exports.createCheckoutSession = async (req, res) => {
    let order;
    try {
        const userId = req.session.userId;

        if (!userId) {
            return res.redirect('/login');
        }

        const {
            fullName,
            email,
            phone,
            address,
            state,
            city,
            pincode,
            paymentMethod = 'cod'
        } = req.body;

        if (!['cod', 'razorpay'].includes(paymentMethod)) {
            return res.status(400).send('Invalid payment method');
        }

        if (paymentMethod === 'razorpay' && !razorpay.instance) {
            return res.status(503).send('Razorpay is not configured. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to .env.');
        }

        // Validate delivery details
        if (
            !fullName?.trim() ||
            !email?.trim() ||
            !phone?.trim() ||
            !address?.trim() ||
            !state?.trim() ||
            !city?.trim() ||
            !pincode?.trim()
        ) {
            return res.status(400).send('Please fill out all fields');
        }

        // Get cart with product details
        const cart = await Cart.findOne({ user: userId })
            .populate('items.product');

        if (!cart || cart.items.length === 0) {
            return res.redirect('/cart');
        }

        const orderItem = [];
        const lineItems = [];
        let totalMinorUnits = 0;

        // Process cart items
        for (const item of cart.items) {

            if (!item.product) {
                return res.status(400).send(
                    'A product in your cart is unavailable'
                );
            }

            const price = Number(item.product.price);
            const quantity = Number(item.quantity);
            const availableStock = Number(item.product.stock);

            // Validate price and quantity
            if (
                !Number.isFinite(price) ||
                price <= 0 ||
                !Number.isInteger(quantity) ||
                quantity < 1 ||
                !Number.isInteger(availableStock) ||
                availableStock < quantity
            ) {
                return res.status(400).send(
                    'Invalid product or quantity in cart'
                );
            }

            orderItem.push({
                product: item.product._id,
                name: item.product.name,
                price: price,
                quantity: quantity,
                image: item.product.image
            });

            const unitAmount = Math.round(price * 100);
            if (unitAmount < 1) {
                return res.status(400).send('Product price is too small to charge');
            }

            totalMinorUnits += unitAmount * quantity;
            lineItems.push({
                quantity,
                price_data: {
                    currency: (process.env.STRIPE_CURRENCY || 'inr').toLowerCase(),
                    unit_amount: unitAmount,
                    product_data: {name: item.product.name}
                }
            });
        }

        if (totalMinorUnits < 1) {
            return res.status(400).send('Order total must be greater than zero');
        }

        order = new Order({
            user: userId,
            items: orderItem,
            shippingAddress: {
                fullName: fullName.trim(),
                email: email.trim(),
                phone: phone.trim(),
                address: address.trim(),
                city: city.trim(),
                state: state.trim(),
                pincode: pincode.trim()
            },
            totalAmount: totalMinorUnits / 100,
            paymentMethod,
            paymentStatus: 'pending',
            statusHistory: [{status: 'placed', updatedAt: new Date()}]
        });
        await order.save();

        if (paymentMethod === 'cod') {
            await Cart.findOneAndUpdate({user: userId}, {$set: {items: []}});
            await sendOrderPlacedNotification(order);
            return res.redirect(`/orders/success/${order._id}`);
        }

        const razorpayOrder = await razorpay.instance.orders.create({
            amount: totalMinorUnits,
            currency: 'INR',
            receipt: String(order._id),
            notes: {
                orderId: String(order._id),
                userId: String(userId)
            }
        });

        order.razorpayOrderId = razorpayOrder.id;
        await order.save();
        return res.redirect(`/orders/razorpay-checkout/${order._id}`);

    } catch (error) {
        if (order?._id && order.paymentStatus === 'pending' && !order.stripeCheckoutSessionId) {
            await Order.deleteOne({_id: order._id}).catch(() => {});
        }
        console.error('Stripe Checkout Error:', error);
        return res.status(500).send('Unable to start Stripe Checkout');
    }
};

exports.razorpayCheckout = async (req, res) => {
    try {
        const userId = req.session.userId;
        if (!userId) return res.redirect('/login');
        if (!razorpay.instance) {
            return res.status(503).send('Razorpay is not configured');
        }

        const order = await Order.findOne({
            _id: req.params.orderId,
            user: userId,
            paymentMethod: 'razorpay',
            paymentStatus: 'pending'
        });

        if (!order || !order.razorpayOrderId) {
            return res.status(404).send('Razorpay order not found');
        }

        return res.render('razorpayCheckout', {
            order,
            razorpayKeyId: razorpay.keyId,
            razorpayOrderId: order.razorpayOrderId
        });
    } catch (error) {
        console.error('Razorpay checkout page error:', error);
        return res.status(500).send('Unable to open Razorpay checkout');
    }
};

exports.verifyRazorpayPayment = async (req, res) => {
    try {
        const userId = req.session.userId;
        if (!userId) return res.status(401).send('Please login again');

        const {razorpay_order_id, razorpay_payment_id, razorpay_signature, orderId} = req.body;
        if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !orderId) {
            return res.status(400).send('Invalid Razorpay payment response');
        }

        const expectedSignature = crypto
            .createHmac('sha256', razorpay.keySecret)
            .update(`${razorpay_order_id}|${razorpay_payment_id}`)
            .digest('hex');

        if (expectedSignature !== razorpay_signature) {
            return res.status(400).send('Payment signature verification failed');
        }

        const order = await Order.findOneAndUpdate({
            _id: orderId,
            user: userId,
            paymentMethod: 'razorpay',
            razorpayOrderId: razorpay_order_id,
            paymentStatus: {$ne: 'paid'}
        }, {
            $set: {
                paymentStatus: 'paid',
                razorpayPaymentId: razorpay_payment_id,
                razorpaySignature: razorpay_signature
            },
            $push: {statusHistory: {status: 'placed', updatedAt: new Date()}}
        }, {new: true});

        if (!order) {
            return res.status(404).send('Paid Razorpay order not found');
        }

        await Cart.findOneAndUpdate({user: userId}, {$set: {items: []}});
        await sendOrderPlacedNotification(order);
        return res.json({success: true, redirectUrl: `/orders/success/${order._id}`});
    } catch (error) {
        console.error('Razorpay verification error:', error);
        return res.status(500).send('Unable to verify Razorpay payment');
    }
};

exports.paymentSuccess = async (req, res) => {
    try {
        const userId = req.session.userId;
        const sessionId = req.query.session_id;

        if (!userId) return res.redirect('/login');
        if (!stripe || typeof sessionId !== 'string') {
            return res.status(400).send('Invalid payment session');
        }

        const session = await stripe.checkout.sessions.retrieve(sessionId);
        if (session.metadata?.userId !== String(userId) || session.payment_status !== 'paid') {
            return res.status(400).send('Payment has not been confirmed');
        }

        const order = await markOrderPaid(session);
        if (!order) return res.status(404).send('Paid order not found');
        return res.redirect(`/orders/success/${order._id}`);
    } catch (error) {
        console.error('Stripe payment return error:', error);
        return res.status(500).send('Unable to confirm payment');
    }
};

exports.paymentCancel = async (req, res) => {
    try {
        const userId = req.session.userId;
        if (!userId) return res.redirect('/login');
        if (!stripe || typeof req.query.orderId !== 'string') {
            return res.redirect('/checkout');
        }

        const order = await Order.findOne({
            _id: req.query.orderId,
            user: userId,
            paymentStatus: 'pending'
        });

        if (order?.stripeCheckoutSessionId) {
            const session = await stripe.checkout.sessions.retrieve(order.stripeCheckoutSessionId);
            if (session.status === 'open') {
                await stripe.checkout.sessions.expire(session.id);
            }
            if (session.status !== 'complete') {
                await Order.updateOne(
                    {_id: order._id, paymentStatus: 'pending'},
                    {$set: {paymentStatus: 'cancelled'}}
                );
            }
        }

        return res.redirect('/checkout');
    } catch (error) {
        console.error('Stripe checkout cancellation error:', error);
        return res.status(500).send('Unable to cancel checkout');
    }
};

exports.stripeWebhook = async (req, res) => {
    if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET) {
        return res.status(503).send('Stripe webhook is not configured');
    }

    let event;
    try {
        const signature = req.headers['stripe-signature'];
        event = stripe.webhooks.constructEvent(
            req.body,
            signature,
            process.env.STRIPE_WEBHOOK_SECRET
        );
    } catch (error) {
        console.error('Stripe webhook signature verification failed:', error.message);
        return res.status(400).send('Invalid Stripe webhook signature');
    }

    try {
        if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
            await markOrderPaid(event.data.object);
        } else if (event.type === 'checkout.session.async_payment_failed' || event.type === 'checkout.session.expired') {
            const paymentStatus = event.type === 'checkout.session.expired' ? 'cancelled' : 'failed';
            await Order.updateOne(
                {stripeCheckoutSessionId: event.data.object.id, paymentStatus: 'pending'},
                {$set: {paymentStatus}}
            );
        }

        return res.json({received: true});
    } catch (error) {
        console.error('Stripe webhook processing error:', error);
        return res.status(500).send('Webhook processing failed');
    }
};


// SHOW ORDER CONFIRMATION
exports.showOrder = async (req, res) => {
    try {
        const userId = req.session.userId;

        if (!userId) {
            return res.redirect('/login');
        }

        const order = await Order.findOne({
            _id: req.params.orderId,
            user: userId
        });

        if (!order) {
            return res.status(404).send('Order not found');
        }

        if (order.paymentStatus && order.paymentStatus !== 'paid' && order.paymentMethod !== 'cod') {
            return res.status(402).send('Payment is still pending');
        }

        return res.render('orderSuccess', { order });

    } catch (error) {
        console.error('Show Order Error:', error);
        return res.status(500).send(
            'Unable to show order confirmation'
        );
    }
};

//show all previous order
exports.getMyOrders=async(req,res)=>{
    try{
        const userId=req.session.userId;
        if(!userId){
            return res.redirect('/login')
        };

        const orders=await Order.find({
            user:userId,
            $or:[
                {paymentStatus:'paid'},
                {paymentStatus:'pending', paymentMethod:'cod'},
                {paymentStatus:{$exists:false}}
            ]
        }).sort({createdAt:-1});
        res.render('myOrders',{orders})

    }catch(error){
        console.log('get my order error',error);
        res.status(500).send('unable to  get your order page')
    }
}


//show individual order details

exports.getOrderDetails = async (req, res) => {
    try {
        const userId = req.session.userId;

        // Check login
        if (!userId) {
            return res.redirect('/login');
        }

        // Find the order belonging to this user
        const order = await Order.findOne({
            user: userId,
            _id: req.params.orderId
        });

        // Check whether order exists
        if (!order) {
            return res.status(404).send('Order not found');
        }

        if (order.paymentStatus && order.paymentStatus !== 'paid' && order.paymentMethod !== 'cod') {
            return res.status(402).send('Payment is still pending');
        }

        // Display order details
        return res.render('orderDetail', { order });

    } catch (error) {
        console.error('Order Details Error:', error);
        return res.status(500).send('Unable to show order details');
    }
};

exports.trackOrder = async (req, res) => {
    try {
        if (!req.session.userId) return res.redirect('/login');

        const order = await Order.findOne({
            _id: req.params.orderId,
            user: req.session.userId
        });

        if (!order) {
            return res.status(404).send('Order not found');
        }

        if (order.paymentStatus && order.paymentStatus !== 'paid' && order.paymentMethod !== 'cod') {
            return res.status(402).send('Payment is still pending');
        }

        res.render('trackOrder', { order });

    } catch (error) {
        console.error('Track Order Error:', error);
        res.status(500).send('Unable to track order');
    }
};
