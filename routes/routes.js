const express = require('express');
const router = express.Router();
const Route = require('../models/Route');
const User = require('../models/User'); 
const authenticateToken = require('../middleware/auth'); 
const upload = require('../middleware/upload'); 

router.get('/', async (req, res) => {
    try {
        const routes = await Route.find({ $or: [{ isPublic: true }, { isPublic: { $exists: false } }] });
        res.json(routes);
    } catch (err) { res.status(500).json({ message: err.message }); }
});

router.post('/', authenticateToken, upload.any(), async (req, res) => {
    let parsedStops = [];
    if (req.body.stops) {
        try { parsedStops = JSON.parse(req.body.stops); } catch (e) { console.error("Помилка парсингу зупинок"); }
    }

    let routeImages = [];
    
    if (req.files) {
        req.files.forEach(file => {
            const imageUrl = file.path; 

            if (file.fieldname === 'images') {
                routeImages.push(imageUrl);
            } else if (file.fieldname.startsWith('stopImage_')) {
                const index = parseInt(file.fieldname.split('_')[1]);
                if (parsedStops[index]) {
                    parsedStops[index].image = imageUrl;
                }
            }
        });
    }

    const route = new Route({
        title: req.body.title,
        startPoint: req.body.startPoint,
        duration: req.body.duration,
        distance: req.body.distance, 
        theme: req.body.theme,
        description: req.body.description,
        rating: req.body.rating || 0,
        images: routeImages.length > 0 ? routeImages : [],
        image: routeImages.length > 0 ? routeImages[0] : "assets/default.jpg",
        stops: parsedStops,
        author: req.user.id,
        isPublic: false
    });

    try {
        const newRoute = await route.save();
        res.status(201).json(newRoute);
    } catch (err) { res.status(400).json({ message: err.message }); }
});

router.get('/my-created', authenticateToken, async (req, res) => {
    try {
        const routes = await Route.find({ author: req.user.id });
        res.json(routes);
    } catch (err) { res.status(500).json({ message: "Помилка сервера" }); }
});

router.put('/:id/publish', authenticateToken, async (req, res) => {
    try {
        const route = await Route.findById(req.params.id);
        if (!route) return res.status(404).json({ message: "Маршрут не знайдено" });
        if (route.author && route.author.toString() !== req.user.id) return res.status(403).json({ message: "Заборонено" });
        route.isPublic = true; await route.save();
        res.json({ message: "Опубліковано!", route });
    } catch (err) { res.status(500).json({ message: "Помилка" }); }
});

router.put('/:id/unpublish', authenticateToken, async (req, res) => {
    try {
        const route = await Route.findById(req.params.id);
        if (!route) return res.status(404).json({ message: "Не знайдено" });
        if (route.author && route.author.toString() !== req.user.id) return res.status(403).json({ message: "Заборонено" });
        route.isPublic = false; await route.save();
        res.json({ message: "Приховано!", route });
    } catch (err) { res.status(500).json({ message: "Помилка" }); }
});

router.post('/:id/reviews', authenticateToken, async (req, res) => {
    try {
        const route = await Route.findById(req.params.id);
        if (!route) return res.status(404).json({ message: "Не знайдено" });
        const alreadyReviewed = route.reviews.find(r => r.user.toString() === req.user.id);
        if (alreadyReviewed) return res.status(400).json({ message: "Ви вже залишили відгук!" });
        const user = await User.findById(req.user.id); 
        route.reviews.push({ user: req.user.id, username: user.username, rating: Number(req.body.rating), text: req.body.text });
        const totalRating = route.reviews.reduce((acc, item) => item.rating + acc, 0);
        route.rating = (totalRating / route.reviews.length).toFixed(1);
        await route.save();
        res.status(201).json({ message: "Додано!", route });
    } catch (err) { res.status(500).json({ message: "Помилка" }); }
});

router.put('/:id/reviews/:reviewId', authenticateToken, async (req, res) => {
    try {
        const route = await Route.findById(req.params.id);
        if (!route) return res.status(404).json({ message: "Маршрут не знайдено" });

        const review = route.reviews.id(req.params.reviewId);
        if (!review) return res.status(404).json({ message: "Відгук не знайдено" });

        if (review.user.toString() !== req.user.id) return res.status(403).json({ message: "Ви не можете редагувати чужий відгук!" });

        review.rating = Number(req.body.rating) || review.rating;
        review.text = req.body.text || review.text;

        const totalRating = route.reviews.reduce((acc, item) => item.rating + acc, 0);
        route.rating = (totalRating / route.reviews.length).toFixed(1);

        await route.save();
        res.json({ message: "Відгук оновлено!", route });
    } catch (err) { res.status(500).json({ message: "Помилка сервера" }); }
});

router.delete('/:id/reviews/:reviewId', authenticateToken, async (req, res) => {
    try {
        const route = await Route.findById(req.params.id);
        if (!route) return res.status(404).json({ message: "Маршрут не знайдено" });

        const review = route.reviews.id(req.params.reviewId);
        if (!review) return res.status(404).json({ message: "Відгук не знайдено" });

        if (review.user.toString() !== req.user.id) return res.status(403).json({ message: "Ви не можете видалити чужий відгук!" });

        review.deleteOne();

        if (route.reviews.length > 0) {
            const totalRating = route.reviews.reduce((acc, item) => item.rating + acc, 0);
            route.rating = (totalRating / route.reviews.length).toFixed(1);
        } else {
            route.rating = 0;
        }

        await route.save();
        res.json({ message: "Відгук видалено!", route });
    } catch (err) { res.status(500).json({ message: "Помилка сервера" }); }
});

router.delete('/:id', authenticateToken, async (req, res) => {
    try {
        const route = await Route.findById(req.params.id);
        if (!route) return res.status(404).json({ message: "Не знайдено" });
        if (route.author && route.author.toString() !== req.user.id) return res.status(403).json({ message: "Заборонено" });
        await Route.findByIdAndDelete(req.params.id); res.json({ message: "Видалено!" });
    } catch (err) { res.status(500).json({ message: "Помилка" }); }
});

router.put('/:id', authenticateToken, upload.any(), async (req, res) => {
    try {
        const route = await Route.findById(req.params.id);
        if (!route) return res.status(404).json({ message: "Маршрут не знайдено" });
        if (route.author && route.author.toString() !== req.user.id) return res.status(403).json({ message: "Заборонено" });

        route.title = req.body.title || route.title;
        route.duration = req.body.duration || route.duration;
        route.distance = req.body.distance || route.distance;
        route.description = req.body.description || route.description;

        let parsedStops = route.stops;
        if (req.body.stops) {
            try { parsedStops = JSON.parse(req.body.stops); } catch (e) {}
        }

        if (req.files) {
            req.files.forEach(file => {
                const imageUrl = file.path; 

                if (file.fieldname === 'images') {
                    if (!route.images) route.images = [];
                    route.images.push(imageUrl);
                    route.image = route.images[0]; 
                } else if (file.fieldname.startsWith('stopImage_')) {
                    const index = parseInt(file.fieldname.split('_')[1]);
                    if (parsedStops[index]) {
                        parsedStops[index].image = imageUrl;
                    }
                }
            });
        }
        
        route.stops = parsedStops;
        const updatedRoute = await route.save();
        res.json(updatedRoute);
    } catch (err) { res.status(500).json({ message: "Помилка" }); }
});

module.exports = router;