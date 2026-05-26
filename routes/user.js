const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Route = require('../models/Route'); 
const authenticateToken = require('../middleware/auth');
const upload = require('../middleware/upload');

router.put('/profile', authenticateToken, upload.single('avatar'), async (req, res) => {
    try {
        const { username, email, oldPassword, newPassword } = req.body;
        const user = await User.findById(req.user.id);

        if (!user) return res.status(404).json({ message: "Користувача не знайдено" });

        if (username && username !== user.username) {
            const existingName = await User.findOne({ username });
            if (existingName) {
                return res.status(400).json({ message: "Це ім'я вже зайняте кимось іншим!" });
            }
            user.username = username;
        }
        if (email && email !== user.email) {
            const existingEmail = await User.findOne({ email });
            if (existingEmail) {
                return res.status(400).json({ message: "Цей Email вже зареєстровано на інший акаунт!" });
            }
            user.email = email;
        }

        if (newPassword) {
            if (!oldPassword) {
                return res.status(400).json({ message: "Введіть поточний пароль для підтвердження змін!" });
            }

            const isMatch = await bcrypt.compare(oldPassword, user.password);
            if (!isMatch) {
                return res.status(400).json({ message: "Поточний пароль введено неправильно!" });
            }

            const salt = await bcrypt.genSalt(10);
            user.password = await bcrypt.hash(newPassword, salt);
        }

        if (req.file) {
            user.avatar = req.file.path;
        }

        await user.save();

        res.json({
            message: "Профіль оновлено!",
            user: { username: user.username, email: user.email, avatar: user.avatar }
        });

    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Помилка сервера" });
    }
});

router.post('/saved-routes', authenticateToken, async (req, res) => {
    try {
        const { routeId, activeStopIndices } = req.body;
        const user = await User.findById(req.user.id);

        if (!user.savedRoutes) user.savedRoutes = [];

        const existingIndex = user.savedRoutes.findIndex(item => item.route.toString() === routeId);

        if (existingIndex > -1) {
            user.savedRoutes[existingIndex].activeStopIndices = activeStopIndices;
        } else {
            user.savedRoutes.push({ route: routeId, activeStopIndices });
        }

        await user.save();
        res.json({ message: "Маршрут збережено!", savedRoutes: user.savedRoutes });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Помилка сервера" });
    }
});

router.delete('/saved-routes/:routeId', authenticateToken, async (req, res) => {
    try {
        const user = await User.findById(req.user.id);
        user.savedRoutes = user.savedRoutes.filter(item => item.route.toString() !== req.params.routeId);
        await user.save();
        res.json({ message: "Видалено!" });
    } catch (err) {
        res.status(500).json({ message: "Помилка сервера" });
    }
});

router.get('/saved-routes', authenticateToken, async (req, res) => {
    try {
        const user = await User.findById(req.user.id).populate('savedRoutes.route');
        const validRoutes = user.savedRoutes.filter(item => item.route !== null);
        res.json(validRoutes);
    } catch (err) {
        res.status(500).json({ message: "Помилка сервера" });
    }
});
router.get('/public/:id', async (req, res) => {
    try {
        const targetUser = await User.findById(req.params.id).select('-password -savedRoutes -verificationToken');
        if (!targetUser) return res.status(404).json({ message: "Користувача не знайдено" });

        const publicRoutes = await Route.find({ author: req.params.id, isPublic: true })
            .select('title rating duration image'); 

        const routesWithUserReviews = await Route.find({ "reviews.user": req.params.id });
        let reviewCount = 0;
        routesWithUserReviews.forEach(r => {
            reviewCount += r.reviews.filter(rev => rev.user.toString() === req.params.id).length;
        });

        res.json({
            user: targetUser,
            publicRoutes: publicRoutes,
            reviewCount: reviewCount
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Помилка сервера" });
    }
});

module.exports = router;