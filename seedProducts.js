
require('dotenv').config();

const mongoose = require('mongoose');
const Product = require('./models/productModel');

const products = [
    {
        name: 'Wireless Headphones',
        description: 'Premium wireless headphones with clear sound and comfortable ear cushions.',
        price: 1499,
        category: 'Electronics',
        image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600',
        images: [
            'https://images.unsplash.com/photo-1484704849700-f032a568e944?w=600',
            'https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=600'
        ],
        stock: 20
    },
    {
        name: 'Classic Sneakers',
        description: 'Stylish everyday sneakers designed for comfort and durability.',
        price: 1999,
        category: 'Footwear',
        image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600',
        images: [
            'https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?w=600',
            'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&fit=crop'
        ],
        stock: 20
    },
    {
        name: 'Classic Wrist Watch',
        description: 'Elegant wristwatch with a minimal design for everyday use.',
        price: 2499,
        category: 'Accessories',
        image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600',
        images: [
            'https://images.unsplash.com/photo-1524592094714-0f0654e20314?w=600',
            'https://images.unsplash.com/photo-1508685096489-7aacd43bd3b1?w=600'
        ],
        stock: 20
    },
    {
        name: 'Leather Handbag',
        description: 'Beautiful everyday handbag with a spacious interior.',
        price: 1799,
        category: 'Fashion',
        image: 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=600',
        images: [
            'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?w=600',
            'https://images.unsplash.com/photo-1566150905458-1bf1fc113f0d?w=600'
        ],
        stock: 20
    },
    {
        name: 'Smart Watch',
        description: 'Modern smartwatch with activity tracking and smart notifications.',
        price: 2999,
        category: 'Electronics',
        image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600',
        images: [
            'https://images.unsplash.com/photo-1617043786394-f977fa12eddf?w=600',
            'https://images.unsplash.com/photo-1508685096489-7aacd43bd3b1?w=600'
        ],
        stock: 20
    },
    {
        name: 'Travel Backpack',
        description: 'Lightweight backpack with plenty of storage for daily essentials.',
        price: 1299,
        category: 'Bags',
        image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=600',
        images: [
            'https://images.unsplash.com/photo-1622560480654-d96214fdc887?w=600',
            'https://images.unsplash.com/photo-1581605405669-fcdf81165afa?w=600'
        ],
        stock: 20
    },
    {
        name: 'Sunglasses',
        description: 'Classic sunglasses with a stylish frame for everyday wear.',
        price: 899,
        category: 'Accessories',
        image: 'https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=600',
        images: [
            'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=600',
            'https://images.unsplash.com/photo-1508296695146-257a814070b4?w=600'
        ],
        stock: 20
    },
    {
        name: 'Running Shoes',
        description: 'Comfortable lightweight running shoes for daily activities.',
        price: 2299,
        category: 'Footwear',
        image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600',
        images: [
            'https://images.unsplash.com/photo-1515955656352-a1fa3ffcd111?w=600',
            'https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?w=600'
        ],
        stock: 20
    }
];

async function seedProducts() {
    try {
        await mongoose.connect(process.env.MONGO_URI);

        // Remove old sample products before inserting new ones.
        await Product.deleteMany({
            name: { $in: products.map(product => product.name) }
        });

        await Product.insertMany(products);

        console.log('Sample products added successfully!');

    } catch (error) {
        console.error('Error adding products:', error);
    } finally {
        await mongoose.disconnect();
    }
}

seedProducts();
