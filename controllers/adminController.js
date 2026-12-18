const Order=require('../models/orderModel');
const Product=require('../models/productModel')
const sendEmail = require('../utils/sendEmail');
const stripe = require('../config/stripe');

const parseProductInput = (body) => {
    const name = String(body.name || '').trim();
    const description = String(body.description || '').trim();
    const category = String(body.category || '').trim();
    const image = String(body.image || '').trim();
    const additionalImages = [...new Set(
        String(body.additionalImages || '')
            .split(/[\r\n,]+/)
            .map(url => url.trim())
            .filter(url => url && url !== image)
    )];
    const price = Number(body.price);
    const stock = Number(body.stock);

    if (!name || !description || !category || !image) {
        return {error: 'Name, description, category, and image are required'};
    }
    if (!Number.isFinite(price) || price <= 0) {
        return {error: 'Enter a valid product price greater than zero'};
    }
    if (!Number.isInteger(stock) || stock < 0) {
        return {error: 'Stock must be a whole number greater than or equal to zero'};
    }

    try {
        const imageUrl = new URL(image);
        if (!['http:', 'https:'].includes(imageUrl.protocol)) {
            return {error: 'Image must be an HTTP or HTTPS URL'};
        }
    } catch {
        return {error: 'Enter a valid product image URL'};
    }

    if (additionalImages.length > 8) {
        return {error: 'Add no more than 8 additional product images'};
    }
    for (const url of additionalImages) {
        try {
            const imageUrl = new URL(url);
            if (!['http:', 'https:'].includes(imageUrl.protocol)) {
                return {error: 'Additional images must use HTTP or HTTPS URLs'};
            }
        } catch {
            return {error: 'Check the additional image URLs; one is not valid'};
        }
    }

    return {data: {name, description, category, image, images: additionalImages, price, stock}};
};

exports.getDashboard=async(req,res)=>{
    try{
       const orders=await Order.find({
           $or:[
               {paymentStatus:'paid'},
               {paymentStatus:{$exists:false}}
           ]
       }).sort({createdAt:-1});
       const totalOrders=orders.length;

       const totalRevenue=orders.filter(order=>order.status !=='cancelled').reduce((total,order)=>total+order.totalAmount,0);
       const pendingOrders=orders.filter(order=>order.status === 'placed' ).length;
       const deliveredOrders=orders.filter(order=>order.status === 'delivered').length;

       res.render('adminDashboard',{
        orders,
        totalOrders,
        totalRevenue,
        pendingOrders,
        deliveredOrders
       });


    }catch(error){
        console.error("admin dashboard error",error);
        return res.status(500).send('unable to load dashboard error')
    }
}

//update status

// UPDATE ORDER STATUS

exports.updateOrderStatus = async (req, res) => {
    try {
        const orderId = req.params.orderId;
        const newStatus = req.body.status;

        // Allowed order statuses
        const allowedStatuses = [
            'placed',
            'processing',
            'shipped',
            'delivered',
            'cancelled'
        ];

        if (!allowedStatuses.includes(newStatus)) {
            return res.status(400).send('Invalid order status');
        }

        // Find order
        const order = await Order.findById(orderId);

        if (!order) {
            return res.status(404).send('Order not found');
        }

        if (order.paymentStatus && order.paymentStatus !== 'paid') {
            return res.status(400).send('Only paid orders can be fulfilled');
        }

        if (newStatus === 'cancelled' && order.paymentStatus === 'paid' && order.stripePaymentIntentId) {
            if (!stripe) {
                return res.status(503).send('Stripe is not configured; cannot refund this order');
            }
            await stripe.refunds.create({payment_intent: order.stripePaymentIntentId});
            order.paymentStatus = 'refunded';
        }

        // Store previous status
        const previousStatus = order.status;

        // Update only if status changed
        if (previousStatus !== newStatus) {

            order.status = newStatus;

            // Record status history
            if (!order.statusHistory) {
                order.statusHistory = [];
            }

            order.statusHistory.push({
                status: newStatus,
                updatedAt: new Date()
            });

            await order.save();

            // Send email for shipped or delivered orders
            if (
                newStatus === 'shipped' ||
                newStatus === 'delivered'
            ) {
                try {
                    let subject = '';
                    let message = '';

                    if (newStatus === 'shipped') {
                        subject = 'Your CARTLOOP Order Has Been Shipped!';

                        message = `
                            <h2>Good News, ${order.shippingAddress.fullName}!</h2>

                            <p>Your CARTLOOP order has been shipped.</p>

                            <p><strong>Order ID:</strong> ${order._id}</p>

                            <p>Your package is on its way to you.</p>

                            <p>Thank you for shopping with CARTLOOP!</p>
                        `;
                    }

                    if (newStatus === 'delivered') {
                        subject = 'Your CARTLOOP Order Has Been Delivered!';

                        message = `
                            <h2>Order Delivered Successfully!</h2>

                            <p>Hello ${order.shippingAddress.fullName},</p>

                            <p>Your CARTLOOP order has been delivered.</p>

                            <p><strong>Order ID:</strong> ${order._id}</p>

                            <p>We hope you enjoy your purchase!</p>

                            <p>Thank you for shopping with CARTLOOP.</p>
                        `;
                    }

                    await sendEmail(
                        order.shippingAddress.email,
                        subject,
                        message
                    );

                    console.log(
                        `Order ${newStatus} email sent successfully`
                    );

                } catch (emailError) {
                    console.error(
                        'Order status email failed:',
                        emailError
                    );
                }
            }
        }

        // Return to admin dashboard
        return res.redirect('/admin');

    } catch (error) {
        console.error('Update Order Status Error:', error);

        return res.status(500).send(
            'Unable to update order status'
        );
    }
};



//display all product
exports.getAdminProducts=async(req,res)=>{
    try{
        const products=await Product.find().sort({createdAt:-1});
        res.render('adminProducts',{products})
    }catch(error){
        console.error("admin product error",error);
        return res.status(400).send('admin product error');
    }
}

//display add product page
exports.getAddProduct=async(req,res)=>{
    res.render('addProduct')
}

//add new product
exports.addProduct=async(req,res)=>{
    try{
            const {data, error}=parseProductInput(req.body);
            if(error) return res.status(400).send(error);

            const product=new Product(data);

      await product.save();
            return res.redirect('/admin/products')
    }catch(error){
        console.error('add new product',error);
        return res.status(500).send("add product error")
    }
}
// 4. DISPLAY EDIT PRODUCT PAGE
exports.getEditProduct = async (req, res) => {
    try {
        const product = await Product.findById(req.params.id);

        if (!product) {
            return res.status(404).send('Product not found');
        }

        res.render('editProduct', { product });

    } catch (error) {
        console.error('Edit Product Page Error:', error);
        res.status(500).send('Unable to load product');
    }
};


// 5. UPDATE PRODUCT
exports.updateProduct = async (req, res) => {
    try {
        const {data, error}=parseProductInput(req.body);
        if(error) return res.status(400).send(error);

        const updatedProduct=await Product.findByIdAndUpdate(
            req.params.id,
            data,
            {
                runValidators: true,
                new: true
            }
        );

        if(!updatedProduct) return res.status(404).send('Product not found');
        return res.redirect('/admin/products');

    } catch (error) {
        console.error('Update Product Error:', error);
        res.status(500).send('Unable to update product');
    }
};


// 6. DELETE PRODUCT
exports.deleteProduct = async (req, res) => {
    try {
        const productId = req.params.id;

        const deletedProduct = await Product.findByIdAndDelete(productId);

        if (!deletedProduct) {
            return res.status(404).send('Product not found');
        }


        res.redirect('/admin/products');

    } catch (error) {
        console.error('Delete Product Error:', error);
        res.status(500).send('Unable to delete product');
    }
};
