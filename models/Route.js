const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    username: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    text: { type: String, required: true },
    createdAt: { type: Date, default: Date.now }
});

const routeSchema = new mongoose.Schema({
    title: String,
    startPoint: String,
    duration: String, 
    distance: String, 
    theme: String,
    description: String,
    rating: { type: Number, default: 0 },
    image: String,
    images: [String],
    stops: Array, 
    reviews: [reviewSchema],
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    isPublic: { type: Boolean, default: true }
});

module.exports = mongoose.model('Route', routeSchema);