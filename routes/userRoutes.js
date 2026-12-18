const express=require('express');
const router=express.Router();
const userController=require('../controllers/userControllers');

//login form
router.get('/login',userController.getLogin);
router.post('/login',userController.postLogin);

//register form
router.get('/register',userController.getRegisterPage);
router.post('/register',userController.postRegister);

router.post('/logout',userController.logout);

module.exports=router;
