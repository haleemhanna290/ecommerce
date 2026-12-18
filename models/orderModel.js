const { name } = require('ejs');
const mongoose=require('mongoose');
const orderItemSchema=new mongoose.Schema({
    product:{
        type:mongoose.Schema.Types.ObjectId,
        ref:'Product'
    },
    name:String,
    price:Number,
    quantity:Number,
    image:String
})
const statusHistorySchema=new mongoose.Schema({
    status:{
        type:String,
        required:true
    },
    updatedAt:{
        type:Date,
        default:Date.now
    }
})
const orderSchema=new mongoose.Schema({
    user:{
        type:mongoose.Schema.Types.ObjectId,
        ref:'User',
        required:true
    },
    items:[orderItemSchema],
      statusHistory:{
        type:[statusHistorySchema],
        default:[]
    },
    shippingAddress:{
        fullName:{type:String,required:true},
        email:{type:String,requied:true},
        phone:{type:String,required:true},
        address:{type:String,required:true},
        city:{type:String,required:true},
        state:{type:String,requied:true},
        pincode:{type:String,required:true}
    },
    totalAmount:{
        type:Number,
        required:true
    },
    status:{
        type:String,
        enum:['placed','processing','shipped','delivered','cancelled'],
        default:'placed'
    },
    paymentStatus:{
        type:String,
        enum:['pending','paid','failed','cancelled','refunded']
    },
    paymentMethod:{
        type:String,
        enum:['stripe','razorpay','cod'],
        default:'stripe'
    },
    razorpayOrderId:{
        type:String
    },
    razorpayPaymentId:{
        type:String
    },
    razorpaySignature:{
        type:String
    },
    stripeCheckoutSessionId:{
        type:String
    },
    stripePaymentIntentId:{
        type:String
    }
  
},{timestamps:true});

const Order=mongoose.model('Order',orderSchema);
module.exports=Order;