require('dotenv').config();
const mongoose = require('mongoose');
const Route = require('./models/Route');

mongoose.connect(process.env.MONGO_URI)
    .then(() => console.log('Connected for seeding'))
    .catch(err => console.error(err));

const routes = [
    {
        title: "Золота Підкова Львівщини",
        startPoint: "Lviv",
        duration: "1 день",
        theme: "museum",
        rating: 4.9,
        description: "Класичний маршрут найвідомішими замками біля Львова. Ідеально для одноденної поїздки.",
        stops: [
            { name: "Олеський замок", coords: { lat: 49.9683, lng: 24.9008 }, description: "Найстаріший замок в Україні." },
            { name: "Підгорецький замок", coords: { lat: 49.9430, lng: 24.9836 }, description: "Український Версаль, містичний та величний." },
            { name: "Золочівський замок", coords: { lat: 49.8055, lng: 24.9061 }, description: "Фортеця з Китайським палацом." }
        ]
    },
    {
        title: "Карпатський трамвай та скелі",
        startPoint: "Lviv",
        duration: "2 дні",
        theme: "nature",
        rating: 4.8,
        description: "Гори, водоспади та стародавня фортеця у скелях.",
        stops: [
            { name: "Тустань", coords: { lat: 49.1917, lng: 23.4095 }, description: "Наскельне місто-фортеця." },
            { name: "Водоспад Кам'янка", coords: { lat: 49.0347, lng: 23.5622 }, description: "Мальовничий водоспад у нацпарку." },
            { name: "Скелі Довбуша", coords: { lat: 49.0436, lng: 23.6822 }, description: "Містичний печерний комплекс." }
        ]
    },
    {
        title: "Київські вихідні: Парки та Палаци",
        startPoint: "Kyiv",
        duration: "1 день",
        theme: "nature",
        rating: 4.7,
        description: "Втеча з міста до найкрасивіших парків області.",
        stops: [
            { name: "Межигір'я", coords: { lat: 50.6158, lng: 30.4687 }, description: "Колишня резиденція, тепер величезний парк." },
            { name: "Парк «Київська Русь»", coords: { lat: 50.1436, lng: 30.4730 }, description: "Реконструкція стародавнього Києва." }
        ]
    }
];

const seedDB = async () => {
    await Route.deleteMany({});
    await Route.insertMany(routes);
    console.log("Routes with stops added!");
    mongoose.disconnect();
};

seedDB();