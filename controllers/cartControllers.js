const Cart=require('../models/cartModel');
const Product=require('../models/productModel');

//add product to cart
exports.addCart=async(req,res)=>{
    try{

      const userId=req.session.userId;
      if(!userId){
         return res.redirect('/login')
      }

      const productId=req.params.productId;
      
      const product=await Product.findById(productId);
      if(!product){
        return res.status(404).send("product not found");
      }

            const availableStock=Number(product.stock) || 0;
            if(availableStock<1){
                return res.status(409).send('This product is out of stock');
            }
      
      let cart=await Cart.findOne({user:userId});
      if(!cart){
        cart=new Cart({
           user: userId,
            items:[]
        })
      }
      
      const existingItem=cart.items.find(
        item =>item.product.toString()===productId
      );
      if(existingItem){
                if(existingItem.quantity>=availableStock){
                    return res.status(409).send('No more units of this product are available');
                }
        existingItem.quantity+=1;
      }else{
        cart.items.push({
            product:productId,
            quantity:1
        })
      }

    await cart.save()
    res.redirect('/cart');

    }catch(error){
      console.log('add to cart error');
      res.status(500).send('unable to add product to cart')
    }
}

// display cart
exports.getCart = async (req, res) => {
    try {
        const userId = req.session.userId;

        if (!userId) {
            return res.redirect('/login');
        }

        const cart = await Cart.findOne({ user: userId })
            .populate('items.product');

        if (cart?.items.some(item => !item.product)) {
            cart.items = cart.items.filter(item => item.product);
            await cart.save();
        }

        let total = 0;

        if (cart) {
            cart.items.forEach(item => {
                if (item.product) {
                    total += item.product.price * item.quantity;
                }
            });
        }

        const hasUnavailableItems = Boolean(cart?.items.some(item =>
            !item.product || Number(item.product.stock || 0) < Number(item.quantity)
        ));

        res.render('cart', {
            cart,
            total,
            hasUnavailableItems
        });

    } catch (error) {
        console.error('Get Cart Error:', error);
        res.status(500).send('Unable to load shopping cart');
    }
};

//update cart
exports.updateCart=async(req,res)=>{
    try{
        const userId=req.session.userId;
        const {productId}=req.params;
        const {quantity}=req.body;

        if(!userId){
            return res.redirect('/login');
        }

        const newQuantity=Number(quantity);
        if(!Number.isInteger(newQuantity) || newQuantity<1){
            return res.status(400).send('Quantity must be a positive whole number');
        }

        const cart=await Cart.findOne({user:userId});
        if(!cart){
            return res.redirect('/login')
        }
        
        const item=cart.items.find(
            item=>item.product.toString()===productId
        );

        if(!item){
            return res.status(404).send("Product not found in cart");
        }

        const product=await Product.findById(productId);
        if(!product){
            return res.status(404).send('Product not found');
        }
        if(newQuantity>Number(product.stock || 0)){
            return res.status(409).send('Quantity exceeds available stock');
        }

       item.quantity=newQuantity;
       await cart.save();
       return res.redirect('/cart');

    }catch(error){
        console.log("error in update cart");
        res.status(500).send("unable to update cart")

    }
}

//remove from cart
exports.removeFromCart=async(req,res)=>{
    try{
       const userId=req.session.userId;
       const {productId}=req.params;

       if(!userId){
        return res.redirect('/login')
       };

       const cart=await Cart.findOne({user:userId});
       if(!cart){
        return res.redirect('/cart');
       }

       cart.items=cart.items.filter(
        item=>item.product.toString()!==productId
       )
       await cart.save();
       res.redirect('/cart')

    }catch(error){
        console.log('error in remove from cart');
        res.status(500).send("unable to remove product")
    }
}