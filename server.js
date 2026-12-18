const express=require('express');
const session=require('express-session');
const path=require('path');
require('dotenv').config({path:path.join(__dirname,'.env')});
if(!process.env.SESSION_SECRET){
    throw new Error('SESSION_SECRET must be set in the environment.');
}
//database
const connectDB=require('./config/db');
 


const app=express();

const orderControllers=require('./controllers/orderController');

// Stripe needs the exact raw request body to verify webhook signatures.
app.post(
    '/orders/stripe-webhook',
    express.raw({type:'application/json'}),
    orderControllers.stripeWebhook
);

//middleware
app.use(express.urlencoded({extended:true}));
app.use(express.json());

//session
app.use(session({
    secret:process.env.SESSION_SECRET,
    resave:false,
    saveUninitialized:false,
    cookie:{
        maxAge:1000*60*60*24,
        httpOnly:true,
        sameSite:'lax',
        secure:process.env.NODE_ENV ==='production'

    }
}));

const flash = require('connect-flash');

// Your existing express-session configuration should come first

app.use(flash());

// Make flash messages available to all EJS pages
app.use((req, res, next) => {
    res.locals.successMessage = req.flash('success');
    res.locals.errorMessage = req.flash('error');
    next();
});

//staticfile and viewengine
app.use(express.static('public'));
app.set('view engine','ejs');

app.use((req,res,next)=>{
    res.locals.userName=req.session.userName;
    next();
})

const productRoutes=require('./routes/productRoutes');
app.use('/',productRoutes);

const userRoutes=require('./routes/userRoutes');
app.use('/',userRoutes);

const cartRoutes=require('./routes/cartRoutes');
app.use('/cart',cartRoutes)

const checkoutRoutes=require('./routes/checkoutRoutes');
app.use('/checkout',checkoutRoutes);

const orderRoutes=require('./routes/orderRoutes');
app.use('/orders',orderRoutes)

const adminRoutes=require('./routes/adminRoutes');
app.use('/admin',adminRoutes)

app.use((req,res,)=>{
    res.status(404).render('404')
})
app.use((err,req,res,next)=>{
    console.error(err.stack);
    res.status(500).send('something went wrong on the server')

})
const PORT=process.env.PORT || 3000;

const startServer=async()=>{
    await connectDB();
    app.listen(PORT,()=>{
        console.log(`server is running on http://localhost:${PORT}`);
    });
};

startServer().catch(error=>{
    console.error('Unable to start CARTLOOP:',error);
    process.exitCode=1;
});