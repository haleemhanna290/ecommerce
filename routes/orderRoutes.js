const express=require('express');
const router=express.Router();
const orderControllers=require('../controllers/orderController');

router.post('/create-checkout-session', orderControllers.createCheckoutSession);

router.get('/razorpay-checkout/:orderId', orderControllers.razorpayCheckout);

router.post('/verify-razorpay-payment', orderControllers.verifyRazorpayPayment);

router.get('/payment-success', orderControllers.paymentSuccess);

router.get('/payment-cancel', orderControllers.paymentCancel);

router.get('/success/:orderId',orderControllers.showOrder);

router.get('/my-orders',orderControllers.getMyOrders);

router.get('/details/:orderId',orderControllers.getOrderDetails)

router.get('/track/:orderId', orderControllers.trackOrder);

module.exports=router;