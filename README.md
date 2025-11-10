# Collaborative Canvas 🎨

A real-time multi-user drawing application where multiple people can draw simultaneously on the same canvas with live synchronization.

## Features

- ✏️ **Drawing Tools**: Brush and eraser with customizable colors and stroke widths
- 🔄 **Real-time Sync**: See other users' drawings as they draw (not after they finish)
- 👥 **User Indicators**: Visual indicators showing where other users are currently drawing
- ⚡ **Conflict Resolution**: Handles simultaneous drawing from multiple users
- ↶ **Undo/Redo**: Global undo/redo that works across all users
- 👤 **User Management**: See who's online with color-coded user indicators

## Setup Instructions

### Prerequisites
- Node.js (v14 or higher)
- npm or yarn

### Installation

1. Clone or download this repository
2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the server:
   ```bash
   npm start
   ```

4. Open your browser and navigate to:
   ```
   http://localhost:3000
   ```

## Testing with Multiple Users

To test the collaborative features:

1. **Multiple Browser Tabs**: Open `http://localhost:3000` in multiple browser tabs
2. **Multiple Browsers**: Open the URL in different browsers (Chrome, Firefox, Edge)
3. **Multiple Devices**: Access the server from different devices on the same network

Each instance will be assigned a random username and color. You should see:
- Real-time drawing synchronization
- Cursor positions of other users
- User list in the sidebar
- Global undo/redo functionality

## Project Structure

```
collaborative-canvas/
├── client/
│   ├── index.html          # Main HTML structure
│   ├── style.css           # Styling
│   ├── main.js             # App initialization
│   ├── canvas.js           # Canvas drawing logic
│   └── websocket.js        # WebSocket client
├── server/
│   ├── server.js           # Express + Socket.io server
│   ├── rooms.js            # Room management
│   └── drawing-state.js    # Canvas state management
├── package.json
├── README.md
└── ARCHITECTURE.md
```

## Known Limitations

1. **No Persistence**: Canvas state is lost when server restarts
2. **Single Room**: Currently supports one shared canvas (no multiple rooms)
3. **No Authentication**: Anyone can join and draw
4. **Limited History**: Undo/redo history is limited to 100 operations
5. **Network Latency**: High latency may cause slight delays in synchronization
6. **Mobile Support**: Basic touch support but not fully optimized for mobile

## Time Spent

- **Planning & Architecture**: 2 hours
- **Frontend Implementation**: 4 hours
- **Backend Implementation**: 3 hours
- **WebSocket Integration**: 2 hours
- **Undo/Redo System**: 3 hours
- **Testing & Debugging**: 2 hours
- **Documentation**: 1 hour

**Total**: ~17 hours

## Technologies Used

- **Frontend**: Vanilla JavaScript, HTML5 Canvas, CSS3
- **Backend**: Node.js, Express.js
- **Real-time**: Socket.io
- **No Frameworks**: Pure DOM manipulation and Canvas API

## License

MIT

