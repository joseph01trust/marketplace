const express = require('express');
const Product = require('../models/Product');
const auth = require('../middleware/auth');
const router = express.Router();

// 🔓 PUBLIC: Get all products (with search)
router.get('/', async (req, res) => {
  try {
    const { search } = req.query;
    let filter = {};
    if (search) {
      filter.name = { $regex: search, $options: 'i' };
    }
    const products = await Product.find(filter).sort({ createdAt: -1 });
    res.json(products);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 🔓 PUBLIC: Get single product
router.get('/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    res.json(product);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 🔒 PROTECTED: Add product (Approved Sellers only)
router.post('/', auth, async (req, res) => {
  try {
    if (req.user.role !== 'seller') {
      return res.status(403).json({ message: 'Only sellers can add products' });
    }
    // Block pending/rejected sellers
    if (req.user.sellerStatus !== 'approved') {
      return res.status(403).json({
        message: req.user.sellerStatus === 'pending'
          ? 'Your seller account is pending admin approval. You will be notified once approved.'
          : 'Your seller account has been rejected. Contact support for more information.'
      });
    }

    const { name, price, description, category, imageUrl, inStock } = req.body;
    const product = new Product({
      name,
      price,
      description,
      category,
      imageUrl,
      inStock,
      sellerId: req.user.id,
      sellerName: req.user.name,
    });
    await product.save();
    res.status(201).json(product);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 🔒 PROTECTED: Update product (Owner only)
router.put('/:id', auth, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });

    if (product.sellerId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not your product' });
    }

    const { name, price, description, category, imageUrl, inStock } = req.body;

    // Only update fields that were actually sent
    if (name !== undefined) product.name = name;
    if (price !== undefined) product.price = price;
    if (description !== undefined) product.description = description;
    if (category !== undefined) product.category = category;
    if (imageUrl !== undefined) product.imageUrl = imageUrl;
    if (inStock !== undefined) product.inStock = inStock;

    await product.save();
    res.json(product);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 🔒 PROTECTED: Delete product (Owner only)
router.delete('/:id', auth, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    
    if (product.sellerId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not your product' });
    }
    
    await product.deleteOne();
    res.json({ message: 'Product deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;