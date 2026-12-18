const express=require("express");
const router=express.Router();
const productController=require('../controllers/productControllers');

//homepage
router.get('/',productController.getHomePage);

//diaplay all product
router.get('/products',productController.getProduct);

//display single product
router.get('/product/:id',productController.getProductDetails);

module.exports=router;
