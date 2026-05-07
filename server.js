const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');

const app = express();

app.use(cors());
app.use(express.json());

// Підключення до бази
const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: 'pohomov38',
    database: 'VitalSync_Project',
    charset: 'utf8mb4'
});

db.connect(err => {
    if (err) console.error('Помилка підключення до MySQL:', err);
    else console.log('Підключено до бази VitalSync (SQL Ready)');
});

// --- РЕЄСТРАЦІЯ / ВХІД ---
app.post('/api/register', (req, res) => {
    const { login, password } = req.body;
    db.query("SELECT * FROM Users WHERE login = ?", [login], (err, results) => {
        if (err) return res.status(500).json({ error: "Помилка бази даних" });

        if (results.length > 0) {
            if (results[0].password === password) {
                return res.json({ success: true, userId: results[0].id });
            } else {
                return res.status(401).json({ error: "Невірний пароль" });
            }
        } else {
            db.query("INSERT INTO Users (login, password) VALUES (?, ?)", [login, password], (err, result) => {
                if (err) return res.status(500).json({ error: "Помилка створення юзера" });
                res.json({ success: true, userId: result.insertId });
            });
        }
    });
});

// --- ДАШБОРД (ОТРИМАННЯ ОСТАННІХ ДАНИХ) ---
app.get('/api/dashboard/:id', (req, res) => {
    const userId = req.params.id;
    const sql = `
        SELECT u.login, h.* FROM Users u
        LEFT JOIN health_logs h ON u.id = h.user_id
        WHERE u.id = ?
        ORDER BY h.id DESC LIMIT 1`;

    db.query(sql, [userId], (err, results) => {
        if (err) return res.status(500).send(err);
        if (results.length > 0) {
            res.json(results[0]);
        } else {
            res.json({ login: "User Not Found" });
        }
    });
});

// --- ОНОВЛЕННЯ ТА ЗАПИС В SQL (ВИПРАВЛЕНО) ---
app.post('/api/update', (req, res) => {
    // 1. Отримуємо дані та відразу перетворюємо на числа, щоб уникнути помилки ER_TRUNCATED
    const userId = req.body.userId;
    const weight = parseFloat(req.body.weight) || 0;
    const height = parseFloat(req.body.height) || 0;
    const steps = parseFloat(req.body.steps) || 0;
    const sleep = parseFloat(req.body.sleep) || 0;
    const water = parseFloat(req.body.water) || 0;
    const kcal = parseInt(req.body.kcal) || 0;
    const kcalTarget = parseInt(req.body.kcalTarget) || 2500;

    // 2. Розрахунок ІМТ (BMI)
    let bmiValue = 0;
    let bmiTxt = "Норма"; // Значення за замовчуванням

    if (weight > 0 && height > 0) {
        const hM = height / 100;
        bmiValue = (weight / (hM * hM)).toFixed(1);
        if (bmiValue < 18.5) bmiTxt = "Дефіцит ваги";
        else if (bmiValue > 25) bmiTxt = "Надмірна вага";
    }

    // 3. Розрахунок балансу калорій
    const balance = kcal - kcalTarget;
    const balTxt = balance > 0 ? "Профіцит" : (balance < 0 ? "Дефіцит" : "Норма");

    // 4. Запит до БД
    const sql = `INSERT INTO health_logs 
        (user_id, weight, height, distance_km, sleep_hours, water_liters, calories_intake, kcal_target, calories_balance, balance_status, bmi, bmi_status, date_recorded) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURDATE())`;

    const params = [
        userId, weight, height, steps, sleep, water,
        kcal, kcalTarget, balance, balTxt, bmiValue, bmiTxt
    ];

    db.query(sql, params, (err, result) => {
        if (err) {
            console.error("КРИТИЧНА ПОМИЛКА SQL:", err.sqlMessage);
            return res.status(500).json({ error: err.sqlMessage });
        }
        res.json({ success: true });
    });
});

app.listen(3000, () => console.log('Сервер VitalSync працює на порту 3000'));