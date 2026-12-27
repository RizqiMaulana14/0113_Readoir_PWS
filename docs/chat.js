const express = require("express");

const router = express.Router();

router.get("/chat", (req, res) => {
  res.type("html").send(`<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Readoir AI Assistant</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
      background: #f1f5f9;
      color: #0f172a;
      min-height: 100vh;
      display: flex;
      justify-content: center;
      align-items: center;
      padding: 16px;
    }
    .app {
      width: 100%;
      max-width: 780px;
      height: 88vh;
      background: #ffffff;
      border-radius: 16px;
      box-shadow: 0 10px 30px rgba(15, 23, 42, 0.08);
      display: flex;
      flex-direction: column;
      overflow: hidden;
      border: 1px solid #e2e8f0;
    }
    .header {
      background: #065f46;
      color: #ffffff;
      padding: 16px 20px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }
    .header-title h1 { font-size: 18px; font-weight: 700; }
    .header-title p { font-size: 12px; color: #d1fae5; margin-top: 2px; }
    .header-actions { display: flex; gap: 8px; align-items: center; }
    .btn-small {
      background: rgba(255, 255, 255, 0.16);
      color: #ffffff;
      border: 1px solid rgba(255, 255, 255, 0.25);
      padding: 6px 12px;
      border-radius: 8px;
      font-size: 12px;
      cursor: pointer;
      text-decoration: none;
    }
    .btn-small:hover { background: rgba(255, 255, 255, 0.28); }
    .auth-bar {
      background: #ecfdf5;
      border-bottom: 1px solid #a7f3d0;
      padding: 12px 20px;
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
    }
    .auth-bar input {
      flex: 1;
      min-width: 150px;
      padding: 8px 12px;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      font-size: 13px;
    }
    .btn-primary {
      background: #059669;
      color: #ffffff;
      border: none;
      padding: 8px 16px;
      border-radius: 8px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-primary:hover { background: #047857; }
    .btn-primary:disabled { opacity: 0.6; cursor: not-allowed; }
    .status-text { font-size: 12px; color: #065f46; width: 100%; }
    .messages {
      flex: 1;
      padding: 20px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 12px;
      background: #f8fafc;
    }
    .bubble {
      max-width: 80%;
      padding: 12px 15px;
      border-radius: 14px;
      font-size: 14px;
      line-height: 1.5;
      white-space: pre-wrap;
      word-wrap: break-word;
    }
    .bubble.bot {
      align-self: flex-start;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      color: #1e293b;
      border-bottom-left-radius: 4px;
    }
    .bubble.user {
      align-self: flex-end;
      background: #065f46;
      color: #ffffff;
      border-bottom-right-radius: 4px;
    }
    .prompts {
      padding: 10px 20px 0;
      background: #ffffff;
      border-top: 1px solid #e2e8f0;
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .chip {
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      color: #334155;
      padding: 5px 10px;
      border-radius: 999px;
      font-size: 12px;
      cursor: pointer;
    }
    .chip:hover { background: #e2e8f0; }
    .input-area {
      padding: 12px 20px 16px;
      background: #ffffff;
      display: flex;
      gap: 10px;
    }
    .input-area input {
      flex: 1;
      padding: 11px 14px;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      font-size: 14px;
      outline: none;
    }
    .input-area input:focus { border-color: #059669; }
    .hidden { display: none !important; }
  </style>
</head>
<body>
  <div class="app">
    <div class="header">
      <div class="header-title">
        <h1>Readoir AI Assistant</h1>
        <p>Asisten membaca pintar berbasis koleksi buku Anda</p>
      </div>
      <div class="header-actions">
        <a href="/api-docs" class="btn-small">Swagger UI</a>
        <button id="logoutBtn" class="btn-small hidden" type="button">Logout</button>
      </div>
    </div>

    <form id="loginForm" class="auth-bar">
      <input id="emailInput" type="email" placeholder="Email akun Readoir" required>
      <input id="passwordInput" type="password" placeholder="Password" required>
      <button id="loginBtn" class="btn-primary" type="submit">Login</button>
      <div id="authStatus" class="status-text">Silakan login terlebih dahulu untuk mulai chat dengan asisten buku Anda.</div>
    </form>

    <div id="messages" class="messages">
      <div class="bubble bot">Halo! Saya Readoir AI Assistant. Login dengan akun Readoir Anda, lalu tanyakan progres baca, rekomendasi buku, atau tips membaca.</div>
    </div>

    <div class="prompts">
      <button class="chip" type="button" data-prompt="Bagaimana progres baca buku saya saat ini?">Progres baca saya</button>
      <button class="chip" type="button" data-prompt="Rekomendasikan buku berikutnya berdasarkan koleksi saya.">Rekomendasi buku</button>
      <button class="chip" type="button" data-prompt="Berikan tips agar konsisten membaca setiap hari.">Tips konsisten membaca</button>
    </div>

    <form id="chatForm" class="input-area">
      <input id="messageInput" type="text" placeholder="Tulis pertanyaan Anda di sini..." autocomplete="off" required>
      <button id="sendBtn" class="btn-primary" type="submit">Kirim</button>
    </form>
  </div>

  <script>
    const TOKEN_KEY = "readoir_chat_token";
    const loginForm = document.getElementById("loginForm");
    const emailInput = document.getElementById("emailInput");
    const passwordInput = document.getElementById("passwordInput");
    const authStatus = document.getElementById("authStatus");
    const logoutBtn = document.getElementById("logoutBtn");
    const messagesEl = document.getElementById("messages");
    const chatForm = document.getElementById("chatForm");
    const messageInput = document.getElementById("messageInput");
    const sendBtn = document.getElementById("sendBtn");

    let history = [];

    function getToken() {
      return localStorage.getItem(TOKEN_KEY) || "";
    }

    function updateAuthUI() {
      const hasToken = Boolean(getToken());
      loginForm.classList.toggle("hidden", hasToken);
      logoutBtn.classList.toggle("hidden", !hasToken);
    }

    function appendBubble(text, role) {
      const div = document.createElement("div");
      div.className = "bubble " + role;
      div.textContent = text;
      messagesEl.appendChild(div);
      messagesEl.scrollTop = messagesEl.scrollHeight;
      return div;
    }

    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      authStatus.textContent = "Memproses login...";
      try {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: emailInput.value.trim(),
            password: passwordInput.value
          })
        });
        const data = await res.json();
        if (!res.ok || !data.data || !data.data.accessToken) {
          authStatus.textContent = data.message || "Login gagal.";
          return;
        }
        localStorage.setItem(TOKEN_KEY, data.data.accessToken);
        passwordInput.value = "";
        updateAuthUI();
        appendBubble("Login berhasil! Sekarang Anda bisa mulai bertanya.", "bot");
      } catch (err) {
        authStatus.textContent = "Gagal terhubung ke server.";
      }
    });

    logoutBtn.addEventListener("click", () => {
      localStorage.removeItem(TOKEN_KEY);
      history = [];
      updateAuthUI();
      authStatus.textContent = "Anda telah logout. Silakan login kembali.";
    });

    async function sendMessage(text) {
      const token = getToken();
      if (!token) {
        appendBubble("Silakan login terlebih dahulu sebelum mengirim pesan.", "bot");
        return;
      }

      appendBubble(text, "user");
      const loadingBubble = appendBubble("Sedang berpikir...", "bot");
      sendBtn.disabled = true;

      try {
        const res = await fetch("/api/chatbot", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": "Bearer " + token
          },
          body: JSON.stringify({ message: text, history })
        });
        const data = await res.json();

        if (res.status === 401) {
          localStorage.removeItem(TOKEN_KEY);
          updateAuthUI();
          loadingBubble.textContent = "Sesi habis atau token tidak valid. Silakan login ulang.";
          return;
        }

        if (!res.ok || !data.data) {
          loadingBubble.textContent = data.message || "Terjadi kesalahan saat memproses pesan.";
          return;
        }

        loadingBubble.textContent = data.data.reply;
        history.push({ role: "user", text });
        history.push({ role: "model", text: data.data.reply });
      } catch (err) {
        loadingBubble.textContent = "Gagal menghubungi server.";
      } finally {
        sendBtn.disabled = false;
      }
    }

    chatForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const text = messageInput.value.trim();
      if (!text) return;
      messageInput.value = "";
      sendMessage(text);
    });

    document.querySelectorAll(".chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        const prompt = btn.getAttribute("data-prompt");
        if (prompt) sendMessage(prompt);
      });
    });

    updateAuthUI();
  </script>
</body>
</html>`);
});

module.exports = router;
