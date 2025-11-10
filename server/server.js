const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const RoomManager = require('./rooms');
const DrawingState = require('./drawing-state');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

const PORT = process.env.PORT || 3000;

// Serve static files
app.use(express.static(path.join(__dirname, '../client')));

// Initialize managers
const roomManager = new RoomManager();
const drawingState = new DrawingState();

// Main room (single canvas for all users)
const MAIN_ROOM = 'main';

io.on('connection', (socket) => {
    console.log(`User connected: ${socket.id}`);

    let currentUser = null;

    socket.on('join', (userData) => {
        currentUser = {
            id: socket.id,
            name: userData.name,
            color: userData.color
        };

        socket.join(MAIN_ROOM);
        roomManager.addUser(MAIN_ROOM, currentUser);

        // Send current state to new user
        const state = drawingState.getState();
        socket.emit('stateSync', state);

        // Notify others
        socket.to(MAIN_ROOM).emit('userJoined', {
            user: currentUser,
            users: roomManager.getUsers(MAIN_ROOM)
        });

        // Send current users list to new user
        socket.emit('userJoined', {
            user: currentUser,
            users: roomManager.getUsers(MAIN_ROOM)
        });

        console.log(`User ${userData.name} joined room ${MAIN_ROOM}`);
    });

    socket.on('draw', (data) => {
        if (!currentUser) return;

        // Add to drawing state
        if (data.isComplete) {
            drawingState.addOperation({
                type: 'draw',
                pathId: data.pathId,
                userId: data.userId,
                tool: data.tool,
                color: data.color,
                strokeWidth: data.strokeWidth,
                points: data.points,
                timestamp: Date.now()
            });
        }

        // Broadcast to others
        socket.to(MAIN_ROOM).emit('draw', {
            ...data,
            userId: data.userId,
            userColor: data.userColor
        });
    });

    socket.on('cursorMove', (data) => {
        if (!currentUser) return;
        
        socket.to(MAIN_ROOM).emit('cursorMove', {
            ...data,
            userId: data.userId,
            userColor: data.userColor
        });
    });

    socket.on('undo', (data) => {
        if (!currentUser) return;

        const operation = drawingState.getLastOperation();
        if (operation && operation.pathId) {
            drawingState.removeOperation(operation.pathId);
            
            // Broadcast undo
            io.to(MAIN_ROOM).emit('undo', {
                pathId: operation.pathId,
                userId: data.userId
            });
        }
    });

    socket.on('redo', (data) => {
        if (!currentUser) return;

        const operation = drawingState.getRedoOperation();
        if (operation) {
            drawingState.addOperation(operation);
            
            // Broadcast redo
            io.to(MAIN_ROOM).emit('redo', {
                operation: operation,
                userId: data.userId
            });
        }
    });

    socket.on('clear', (data) => {
        if (!currentUser) return;

        drawingState.clear();
        
        // Broadcast clear
        io.to(MAIN_ROOM).emit('clear', {
            userId: data.userId
        });
    });

    socket.on('disconnect', () => {
        if (currentUser) {
            roomManager.removeUser(MAIN_ROOM, currentUser.id);
            
            socket.to(MAIN_ROOM).emit('userLeft', {
                userId: currentUser.id,
                users: roomManager.getUsers(MAIN_ROOM)
            });

            console.log(`User ${currentUser.name} left room ${MAIN_ROOM}`);
        }
    });
});

server.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    console.log(`📝 Open multiple browser tabs to test collaboration`);
});

