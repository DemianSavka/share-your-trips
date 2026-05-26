const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const User = require('../models/User');

const SECRET_KEY = process.env.JWT_SECRET || 'supersecretkey123';

const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user:'demansavka65@gmail.com',
        pass:'pmihhaqlqrwxarga'
    }
});

router.post('/register', async (req, res) => {
    try {
        const { username, email, password } = req.body;
        
        const existingEmail = await User.findOne({ email });
        if (existingEmail) return res.status(400).json({ message: "Email вже зайнятий" });

        const existingUsername = await User.findOne({ username });
        if (existingUsername) return res.status(400).json({ message: "Це ім'я вже зайняте. Будь ласка, виберіть інше!" });

        const hashedPassword = await bcrypt.hash(password, 10);
        const verificationToken = crypto.randomBytes(32).toString('hex');

        const newUser = new User({ 
            username, 
            email, 
            password: hashedPassword,
            verificationToken: verificationToken,
            isVerified: false 
        });
        
        await newUser.save();

        const verifyUrl = `http://localhost:3000/api/auth/verify/${verificationToken}`;

        const emailHtml = `
        <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f4f7f6; border-radius: 10px;">
            <div style="text-align: center; margin-bottom: 25px;">
                <h1 style="color: #2c3e50; margin: 0; font-size: 32px;">AutoTravel <span style="color: #3498db;">🚗</span></h1>
                <p style="color: #7f8c8d; font-size: 16px; margin-top: 5px;">Твій гід автомобільними маршрутами</p>
            </div>
            
            <div style="background-color: #ffffff; padding: 35px; border-radius: 12px; box-shadow: 0 4px 15px rgba(0,0,0,0.05); border-top: 5px solid #3498db;">
                <h2 style="color: #2c3e50; margin-top: 0;">Вітаємо, ${username}! 👋</h2>
                <p style="color: #555555; font-size: 16px; line-height: 1.6;">
                    Дякуємо за реєстрацію в <strong>AutoTravel</strong>! Ми раді бачити тебе серед спільноти автошляховиків. 
                    Щоб отримати можливість зберігати улюблені маршрути та планувати зупинки, будь ласка, підтверди свою пошту.
                </p>
                
                <div style="text-align: center; margin: 35px 0;">
                    <a href="${verifyUrl}" style="background-color: #3498db; color: #ffffff; padding: 15px 30px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 16px; display: inline-block; box-shadow: 0 4px 6px rgba(52, 152, 219, 0.3);">
                        Підтвердити Email
                    </a>
                </div>
                
                <p style="color: #7f8c8d; font-size: 14px; margin-bottom: 0; padding-top: 15px; border-top: 1px solid #eeeeee;">
                    Якщо кнопка не працює, скопіюй та встав це посилання у свій браузер:<br>
                    <a href="${verifyUrl}" style="color: #3498db; word-break: break-all; margin-top: 5px; display: inline-block;">${verifyUrl}</a>
                </p>
            </div>
            
            <div style="text-align: center; margin-top: 25px; color: #95a5a6; font-size: 12px;">
                <p>Якщо ти не реєструвався на сайті AutoTravel, просто проігноруй цей лист.</p>
                <p>&copy; 2026 AutoTravel. Всі права захищено.</p>
            </div>
        </div>
        `;

        await transporter.sendMail({
            from: process.env.EMAIL_USER || 'demansavka65@gmail.com',
            to: email,
            subject: 'Підтвердження реєстрації AutoTravel',
            html: emailHtml 
        });

        res.status(201).json({ 
            message: "Реєстрація успішна! Перевірте пошту.", 
            userId: newUser._id 
        });

    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Помилка сервера при реєстрації" });
    }
});

router.get('/check-status/:userId', async (req, res) => {
    try {
        if (!req.params.userId || req.params.userId === 'undefined') {
            return res.json({ verified: false });
        }

        const user = await User.findById(req.params.userId);
        if (!user) return res.json({ verified: false });

        if (user.isVerified) {
            const token = jwt.sign({ id: user._id }, SECRET_KEY, { expiresIn: '1h' });
            return res.json({ 
                verified: true,
                token, 
                user: { 
                    id: user._id, 
                    username: user.username, 
                    email: user.email, 
                    avatar: user.avatar,
                    createdAt: user.createdAt 
                } 
            });
        }
        res.json({ verified: false });

    } catch (err) {
        res.status(500).json({ message: "Error" });
    }
});

router.get('/verify/:token', async (req, res) => {
    try {
        const user = await User.findOne({ verificationToken: req.params.token });
        
        if (!user) return res.send('<h1 style="text-align:center; font-family:sans-serif; margin-top:50px;">Посилання невірне або застаріле</h1>');

        user.isVerified = true;
        user.verificationToken = undefined;
        await user.save();

        res.send(`
            <!DOCTYPE html>
            <html lang="uk">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <title>Пошта підтверджена - AutoTravel</title>
                <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
            </head>
            <body style="background-color: #f4f7f6; display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;">
                <div style="background: white; padding: 40px; border-radius: 12px; box-shadow: 0 4px 15px rgba(0,0,0,0.05); text-align: center; max-width: 400px; border-top: 5px solid #27ae60;">
                    <i class="fa-solid fa-circle-check" style="color: #27ae60; font-size: 60px; margin-bottom: 20px;"></i>
                    <h1 style="color: #2c3e50; margin-top: 0; font-size: 24px;">Пошта підтверджена!</h1>
                    <p style="color: #7f8c8d; font-size: 16px; line-height: 1.5; margin-bottom: 0;">
                        Ви можете безпечно закрити цю вкладку.<br>Вхід на сайті відбудеться автоматично.
                    </p>
                </div>
            </body>
            </html>
        `);
    } catch (err) {
        res.status(500).send('Помилка сервера');
    }
});

router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        const user = await User.findOne({ email });
        
        if (!user) return res.status(400).json({ message: "Невірний email або пароль" });

        if (!user.isVerified) {
            return res.status(400).json({ message: "Будь ласка, підтвердіть вашу пошту перед входом!" });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) return res.status(400).json({ message: "Невірний email або пароль" });

        const token = jwt.sign({ id: user._id }, SECRET_KEY, { expiresIn: '1h' });

        res.json({ 
            token, 
            user: { 
                id: user._id, 
                username: user.username, 
                email: user.email, 
                avatar: user.avatar,
                createdAt: user.createdAt,
                savedRoutes: user.savedRoutes 
            } 
        });
    } catch (err) {
        res.status(500).json({ message: "Помилка сервера" });
    }
});

module.exports = router;