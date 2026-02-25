const express = require("express");
const sqlite3 = require("sqlite3").verbose();
const cors = require("cors");
const TelegramBot = require("node-telegram-bot-api");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

// --- CONFIGURACIÓN DE MIDDLEWARE ---
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname)); // Sirve index, admin, sw, etc.

// --- CONFIGURACIÓN TELEGRAM (CON LIMPIEZA DE CONFLICTOS) ---
const token = "8246946533:AAE-Knt1ZVGpq6uUJCzY7ceGyyhybIq50yY";
const chatId = "8389424991";

const bot = new TelegramBot(token, {
  polling: {
    autoStart: true,
    params: { timeout: 10 },
  },
});

// Solución al Error 409: Limpiar webhooks previos que bloquean la conexión
bot.deleteWebHook().then(() => {
  console.log("✅ Conexión con Telegram limpia y lista.");
});

bot.on("polling_error", (error) => {
  if (error.code !== "ETELEGRAM" || !error.message.includes("409 Conflict")) {
    console.error("Error de Bot:", error.message);
  }
});

// --- BASE DE DATOS ---
const db = new sqlite3.Database("./pedidos.db", (err) => {
  if (err) console.error("Error DB:", err.message);
  else console.log("📦 Base de datos conectada.");
});

db.run(`CREATE TABLE IF NOT EXISTS pedidos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    detalle TEXT,
    total REAL,
    ubicacion TEXT,
    fecha DATETIME DEFAULT CURRENT_TIMESTAMP
)`);

// --- RUTAS DE LA API (Asegúrate que coincidan con tus archivos HTML) ---

// 1. Obtener pedidos (Para admin.html)
app.get("/api/pedidos", (req, res) => {
  db.all("SELECT * FROM pedidos ORDER BY fecha DESC", [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// 2. Crear pedido (Para index.html)
app.post("/api/pedidos", (req, res) => {
  const { detalle, total, ubicacion } = req.body;
  const query = `INSERT INTO pedidos (detalle, total, ubicacion) VALUES (?, ?, ?)`;

  db.run(query, [detalle, total, ubicacion], function (err) {
    if (err) return res.status(500).json({ error: err.message });

    const pedidoId = this.lastID;
    const msg = `🚀 *NUEVO PEDIDO #${pedidoId}*\n\n📝 ${detalle}\n💰 *Total:* $${total}\n📍 *Lugar:* ${ubicacion}`;

    bot.sendMessage(chatId, msg, {
      parse_mode: "Markdown",
      reply_markup: {
        inline_keyboard: [
          [{ text: "✅ Completar", callback_data: `done_${pedidoId}` }],
        ],
      },
    });

    res.json({ success: true, id: pedidoId });
  });
});

// 3. Borrar pedido
app.delete("/api/pedidos/:id", (req, res) => {
  const { id } = req.params;
  db.run("DELETE FROM pedidos WHERE id = ?", id, (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});

// --- LÓGICA DE BOTONES TELEGRAM ---
bot.on("callback_query", (query) => {
  if (query.data.startsWith("done_")) {
    const id = query.data.split("_")[1];
    db.run("DELETE FROM pedidos WHERE id = ?", id, () => {
      bot.editMessageText(`✅ Pedido #${id} entregado y borrado.`, {
        chat_id: query.message.chat.id,
        message_id: query.message.message_id,
      });
    });
  }
});

// --- SERVIR EL ADMIN ---
app.get("/admin", (req, res) => {
  res.sendFile(path.join(__dirname, "admin.html"));
});

app.listen(PORT, () => {
  console.log(`🚀 Servidor en puerto ${PORT}`);
});
