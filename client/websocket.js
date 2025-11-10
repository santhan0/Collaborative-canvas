// WebSocket communication manager
class WebSocketManager {
    constructor(options) {
        this.userName = options.userName;
        this.userColor = options.userColor;
        
        this.onDraw = options.onDraw;
        this.onCursorMove = options.onCursorMove;
        this.onUserJoin = options.onUserJoin;
        this.onUserLeave = options.onUserLeave;
        this.onUndo = options.onUndo;
        this.onRedo = options.onRedo;
        this.onClear = options.onClear;
        this.onStateSync = options.onStateSync;

        this.socket = io();
        this.setupEventListeners();
    }

    setupEventListeners() {
        // Connection events
        this.socket.on('connect', () => {
            console.log('Connected to server');
            this.socket.emit('join', {
                name: this.userName,
                color: this.userColor
            });
        });

        this.socket.on('disconnect', () => {
            console.log('Disconnected from server');
        });

        // Drawing events
        this.socket.on('draw', (data) => {
            if (data.userId !== this.userName) {
                this.onDraw(data);
            }
        });

        this.socket.on('cursorMove', (data) => {
            if (data.userId !== this.userName) {
                this.onCursorMove(data);
            }
        });

        // User management
        this.socket.on('userJoined', (data) => {
            this.onUserJoin(data);
        });

        this.socket.on('userLeft', (data) => {
            this.onUserLeave(data);
        });

        // Undo/Redo
        this.socket.on('undo', (data) => {
            this.onUndo(data);
        });

        this.socket.on('redo', (data) => {
            this.onRedo(data);
        });

        // Clear
        this.socket.on('clear', () => {
            this.onClear();
        });

        // State synchronization
        this.socket.on('stateSync', (data) => {
            this.onStateSync(data);
        });
    }

    sendDraw(data) {
        this.socket.emit('draw', {
            ...data,
            userId: this.userName,
            userColor: this.userColor
        });
    }

    sendCursorMove(data) {
        this.socket.emit('cursorMove', {
            ...data,
            userId: this.userName,
            userColor: this.userColor
        });
    }

    requestUndo() {
        this.socket.emit('undo', {
            userId: this.userName
        });
    }

    requestRedo() {
        this.socket.emit('redo', {
            userId: this.userName
        });
    }

    requestClear() {
        this.socket.emit('clear', {
            userId: this.userName
        });
    }
}

