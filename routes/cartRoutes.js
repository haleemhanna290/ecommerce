const express=require('express');
const router=express.Router();
const cartController=require('../controllers/cartControllers');

router.post('/add/:productId',cartController.addCart);


router.get('/',cartController.getCart);

router.post('/update/:productId',cartController.updateCart);

router.post('/remove/:productId',cartController.removeFromCart)

module.exports=router;