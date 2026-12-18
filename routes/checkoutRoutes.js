const express=require('express');
const router=express.Router()
const checkoutController=require('../controllers/checkoutController');

router.get('/',checkoutController.getCheckout);

module.exports=router;