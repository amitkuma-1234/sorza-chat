# Sorza

Sorza is a modern, real-time messaging application featuring direct messages, group chats, community channels, and WebRTC-based audio and video calling. 

## Features

- **Real-Time Messaging**: Send and receive text, images, and files instantly.
- **Audio & Video Calls**: Peer-to-peer WebRTC calling directly in the browser.
- **Group Chats & Communities**: Create groups, manage members, and join public channels.
- **Rich Chat Features**: Typing indicators, read receipts, message editing, deletions, replies, and emoji reactions.
- **User Presence**: See when your contacts are online, offline, or typing.
- **Responsive UI**: A beautiful, modern interface with dark/light mode support.

## Tech Stack

- **Frontend**: Vanilla JavaScript (SPA), HTML5, CSS3, WebRTC for calling.
- **Backend**: Node.js, Express.js.
- **Real-Time Communication**: Socket.io.
- **Database**: SQLite (`better-sqlite3`).
- **Authentication**: JWT (JSON Web Tokens) & bcrypt.

## Prerequisites

- [Node.js](https://nodejs.org/) (v16 or higher recommended)
- npm (comes with Node.js)

## Installation & Setup

1. **Clone the repository** (if applicable) or navigate to the project directory:
   ```bash
   cd sorza
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Configure Environment Variables**:
   Create a `.env` file in the root directory (or use an existing one) and add your configurations (e.g., JWT secret, port). Example:
   ```env
   PORT=3000
   JWT_SECRET=your_super_secret_key
   ```

4. **Start the Server**:
   ```bash
   npm run dev
   ```
   *The database will be automatically initialized in the `./data` directory on the first run.*

5. **Open the Application**:
   Navigate to [http://localhost:3000](http://localhost:3000) in your web browser.

## Testing WebRTC Calls Locally

To test audio and video calls between two users on the same computer:
1. Open the application in your primary browser (e.g., Chrome) and log in as User 1.
2. Open a **Private/Incognito window** (or a completely different browser like Edge/Firefox) and log in as User 2. *(This prevents login sessions from conflicting).*
3. Start a call! Ensure your browser grants permission to use the camera and microphone.

## License

MIT License
