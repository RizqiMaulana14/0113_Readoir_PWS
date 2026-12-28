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
        Authorization: "Bearer " + token
      },
      body: JSON.stringify({ message: text, history })
    });
    const data = await res.json();

    if (res.status === 401) {
      localStorage.removeItem(TOKEN_KEY);
      updateAuthUI();
      loadingBubble.textContent =
        "Sesi habis atau token tidak valid. Silakan login ulang.";
      return;
    }

    if (!res.ok || !data.data) {
      loadingBubble.textContent =
        data.message || "Terjadi kesalahan saat memproses pesan.";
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
