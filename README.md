Iska already ek basic README hai. Main isko bahut better aur professional bana deta hun:
markdown# 💬 Sorza – Real-Time Messaging & Calling App

<div align="center">

![Node.js](https://img.shields.io/badge/Node.js-Backend-green?style=for-the-badge&logo=node.js)
![Socket.io](https://img.shields.io/badge/Socket.io-Real--Time-black?style=for-the-badge&logo=socket.io)
![WebRTC](https://img.shields.io/badge/WebRTC-Video--Calls-blue?style=for-the-badge)
![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla_JS-yellow?style=for-the-badge&logo=javascript)
![SQLite](https://img.shields.io/badge/SQLite-Database-lightblue?style=for-the-badge&logo=sqlite)
![JWT](https://img.shields.io/badge/JWT-Auth-red?style=for-the-badge&logo=jsonwebtokens)

**A modern, real-time messaging app with direct messages, group chats, community channels, and WebRTC-based audio & video calling.**

[Features](#-features) • [Tech Stack](#-tech-stack) • [Installation](#-installation) • [WebRTC Testing](#-testing-webrtc-calls)

</div>

---

## 🚀 What is Sorza?

**Sorza** is a full-featured, real-time chat application built with Node.js, Socket.io, and WebRTC. It brings together everything you'd expect from a modern messaging platform — instant messaging, file sharing, group communities, audio/video calls, typing indicators, emoji reactions, and more — all running in the browser with no plugins required.

> 💡 *Register → Connect with friends → Chat, call, and collaborate in real-time*

---

## ✨ Features

- 💬 **Real-Time Messaging** – Send and receive text, images, and files instantly via Socket.io
- 📹 **Audio & Video Calls** – Peer-to-peer WebRTC calling directly in the browser
- 👥 **Group Chats & Communities** – Create groups, manage members, and join public channels
- ✍️ **Typing Indicators** – See when someone is typing in real-time
- ✅ **Read Receipts** – Know when your messages have been read
- ✏️ **Message Editing & Deletion** – Edit or delete sent messages
- 💬 **Replies & Threads** – Reply to specific messages in a conversation
- 😄 **Emoji Reactions** – React to messages with emojis
- 🟢 **User Presence** – See who is online, offline, or typing
- 🌗 **Dark / Light Mode** – Beautiful UI with theme toggle support
- 📱 **Responsive Design** – Works seamlessly on desktop, tablet, and mobile

---

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| **Vanilla JavaScript** | Frontend SPA (Single Page Application) |
| **HTML5 & CSS3** | UI structure & styling |
| **Node.js** | Backend runtime |
| **Express.js** | REST API & server routing |
| **Socket.io** | Real-time bidirectional communication |
| **WebRTC** | Peer-to-peer audio & video calling |
| **SQLite (better-sqlite3)** | Lightweight local database |
| **JWT & bcrypt** | Secure authentication & password hashing |

---

## ⚙️ How It Works
User registers / logs in (JWT Auth)
↓
Real-time connection established via Socket.io
↓
Send messages / join groups / start communities
↓
Files & images uploaded and shared instantly
↓
Audio/Video call initiated via WebRTC peer-to-peer
↓
All data stored in SQLite database

---

## 📁 Project Structure
sorza-chat/
│
├── data/                  # SQLite database files
├── public/                # Frontend (HTML, CSS, JS)
├── server/                # Backend API & Socket handlers
├── uploads/documents/     # Uploaded files storage
├── .env                   # Environment variables
├── package.json
└── README.md

---

## 🔧 Installation

### Prerequisites
- **Node.js** v16 or higher
- **npm** (comes with Node.js)

### Steps

1. **Clone the repository:**
```bash
   git clone https://github.com/amitkuma-1234/sorza-chat.git
   cd sorza-chat
```

2. **Install dependencies:**
```bash
   npm install
```

3. **Configure environment variables** — create or edit `.env`:
```env
   PORT=3000
   JWT_SECRET=your_super_secret_key
```

4. **Start the development server:**
```bash
   npm run dev
```
   > Database will be auto-initialized in `./data` on first run.

5. **Open in browser:**
http://localhost:3000

---

## 📹 Testing WebRTC Calls

To test audio/video calls between two users on the same machine:

1. Open `http://localhost:3000` in your **main browser** → Login as User 1
2. Open a **Private / Incognito window** (or different browser) → Login as User 2
3. Start a call and grant camera/microphone permissions when prompted

---

## 📌 Use Cases

- 💼 Team collaboration & internal communication
- 🎓 Student community & study group chats
- 👨‍👩‍👧 Friend & family group messaging
- 🛠️ Full-stack real-time app portfolio project
- 🔨 Base for building custom chat platforms

---

## 📄 License

This project is licensed under the **MIT License** — free to use, modify, and distribute.

---

## 🙋‍♂️ Author

<div align="center">

**Amit Kumar**

[![GitHub](https://img.shields.io/badge/GitHub-amitkuma--1234-black?style=for-the-badge&logo=github)](https://github.com/amitkuma-1234)

⭐ **If you like Sorza, please give it a star!** ⭐

</div>

---

<div align="center">
Made with ❤️ using Node.js + Socket.io + WebRTC
</div>
