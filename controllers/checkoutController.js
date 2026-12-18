const Cart=require('../models/cartModel');

exports.getCheckout=async(req,res)=>{
    try{
        const userId=req.session.userId;
        if(!userId){
           return  res.redirect('/login')
        }

        const cart=await Cart.findOne({user:userId}).populate('items.product');
        if(!cart || cart.items.length===0){
           return res.redirect('/cart')
        }

        const hasUnavailableItems=cart.items.some(item=>
            !item.product || Number(item.product.stock || 0)<Number(item.quantity)
        );
        if(hasUnavailableItems){
            return res.redirect('/cart');
        }

        let total=0;
        cart.items.forEach(item=>{
            total+=Math.round(Number(item.product.price)*100)*item.quantity/100
        })

        res.render('checkout',{
            cart,
            total,
            stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY)
            }) 

    }catch(error){
        console.log('error in checkout');
        res.status(500).send('unable to checkout')
    }
}