const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    username: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    avatar: { type: String, default: 'https://cdn-icons-png.flaticon.com/512/149/149071.png' },
    isVerified: { type: Boolean, default: false },
    verificationToken: { type: String },
    
    savedRoutes: [
        {
            route: { type: mongoose.Schema.Types.ObjectId, ref: 'Route' },
            activeStopIndices: [Number] 
        }
    ]

}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);