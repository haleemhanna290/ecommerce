const Product=require('../models/productModel');
const mongoose=require('mongoose');

//display home page
exports.getHomePage=async(req,res)=>{
    try{
    const products=await Product.find({stock:{$gt:0}}).limit(10);
      res.render('home',{products});
    }catch(error){
        res.status(500).send("internal server error");

    }
}

//display all products with search sort and filtering
exports.getProduct=async(req,res)=>{
    try{
 const search = req.query.search || '';
        const category = req.query.category || '';
        const sort = req.query.sort || '';

        // Search by product name
        let filter = {stock:{$gt:0}};

        if (search) {
            filter.name = { $regex: search, $options: 'i' };
        }

        // Filter by category
        if (category) {
            filter.category = category;
        }

        // Sorting
        let sortOption = {};

        if (sort === 'low-high') {
            sortOption.price = 1;
        } else if (sort === 'high-low') {
            sortOption.price = -1;
        } else if (sort === 'newest') {
            sortOption.createdAt = -1;
        }

        const products = await Product.find(filter).sort(sortOption);

        res.render('product', {
            products,
            search,
            category,
            sort
        });

    } catch(error) {
        console.error(error);
        res.status(500).send("Internal server error");
    }
}

//display single product
exports.getProductDetails=async(req,res)=>{
    try{
        if(!mongoose.isValidObjectId(req.params.id)){
            return res.status(404).render('404');
        }

        const product=await Product.findOne({
            _id:req.params.id,
            stock:{$gt:0}
        });
        if(!product){
            return res.status(404).render('404');
        }

        const images=[...new Set([
            product.image,
            ...(Array.isArray(product.images) ? product.images : [])
        ].filter(Boolean))];

        return res.render('productDetail',{product,images});
    }catch(error){
        console.error('Product details error:',error);
        return res.status(500).send('Unable to load product details');
    }
}

