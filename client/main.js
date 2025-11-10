// Application initialization and UI management
class App {
    constructor() {
        this.userName = this.generateUserName();
        this.userColor = this.generateUserColor();
        this.currentTool = 'brush';
        this.strokeWidth = 5;
        this.color = '#000000';
        
        this.init();
    }

    generateUserName() {
        const adjectives = ['Creative', 'Artistic', 'Bold', 'Vivid', 'Bright', 'Colorful'];
        const nouns = ['Artist', 'Painter', 'Designer', 'Creator', 'Sketch', 'Draw'];
        const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
        const noun = nouns[Math.floor(Math.random() * nouns.length)];
        const num = Math.floor(Math.random() * 1000);
        return `${adj}${noun}${num}`;
    }

    generateUserColor() {
        const colors = [
            '#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A',
            '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E2'
        ];
        return colors[Math.floor(Math.random() * colors.length)];
    }

    init() {
        // Set user info in UI
        document.getElementById('userName').textContent = this.userName;
        document.getElementById('userColorPreview').style.backgroundColor = this.userColor;

        // Initialize canvas - use requestAnimationFrame to ensure DOM is laid out
        requestAnimationFrame(() => {
            const canvas = document.getElementById('drawingCanvas');
            const cursorCanvas = document.getElementById('cursorCanvas');
            
            // Set canvas size
            this.resizeCanvas(canvas);
            this.resizeCanvas(cursorCanvas);
            
            window.addEventListener('resize', () => {
                this.resizeCanvas(canvas);
                this.resizeCanvas(cursorCanvas);
            });

            // Initialize drawing manager
            this.drawingManager = new DrawingManager(canvas, cursorCanvas, {
                userName: this.userName,
                userColor: this.userColor,
                onDraw: (data) => this.handleDraw(data),
                onCursorMove: (data) => this.handleCursorMove(data)
            });

            // Initialize WebSocket connection
            this.wsManager = new WebSocketManager({
                userName: this.userName,
                userColor: this.userColor,
                onDraw: (data) => this.drawingManager.applyRemoteDraw(data),
                onCursorMove: (data) => this.drawingManager.updateRemoteCursor(data),
                onUserJoin: (data) => this.handleUserJoin(data),
                onUserLeave: (data) => this.handleUserLeave(data),
                onUndo: (data) => this.drawingManager.applyUndo(data),
                onRedo: (data) => this.drawingManager.applyRedo(data),
                onClear: () => this.drawingManager.clearCanvas(),
                onStateSync: (state) => this.drawingManager.syncState(state)
            });

            // Setup UI event listeners
            this.setupEventListeners();
        });

    }

    resizeCanvas(canvas) {
        const container = canvas.parentElement;
        const dpr = window.devicePixelRatio || 1;
        const rect = container.getBoundingClientRect();
        
        // Ensure we have valid dimensions
        const width = Math.max(rect.width || 800, 800);
        const height = Math.max(rect.height || 600, 600);
        
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        
        const ctx = canvas.getContext('2d');
        ctx.scale(dpr, dpr);
        
        canvas.style.width = width + 'px';
        canvas.style.height = height + 'px';
    }

    setupEventListeners() {
        // Tool selection
        document.querySelectorAll('.tool-btn[data-tool]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.tool-btn[data-tool]').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.currentTool = e.target.dataset.tool;
                this.drawingManager.setTool(this.currentTool);
            });
        });

        // Color picker
        document.getElementById('colorPicker').addEventListener('change', (e) => {
            this.color = e.target.value;
            this.drawingManager.setColor(this.color);
        });

        // Stroke width
        const strokeWidthInput = document.getElementById('strokeWidth');
        const strokeWidthValue = document.getElementById('strokeWidthValue');
        strokeWidthInput.addEventListener('input', (e) => {
            this.strokeWidth = parseInt(e.target.value);
            strokeWidthValue.textContent = this.strokeWidth;
            this.drawingManager.setStrokeWidth(this.strokeWidth);
        });

        // Undo/Redo
        document.getElementById('undoBtn').addEventListener('click', () => {
            this.wsManager.requestUndo();
        });

        document.getElementById('redoBtn').addEventListener('click', () => {
            this.wsManager.requestRedo();
        });

        // Clear
        document.getElementById('clearBtn').addEventListener('click', () => {
            if (confirm('Clear the entire canvas? This action cannot be undone.')) {
                this.wsManager.requestClear();
            }
        });

        // Initialize drawing manager with current settings
        this.drawingManager.setTool(this.currentTool);
        this.drawingManager.setColor(this.color);
        this.drawingManager.setStrokeWidth(this.strokeWidth);
    }

    handleDraw(data) {
        this.wsManager.sendDraw(data);
    }

    handleCursorMove(data) {
        this.wsManager.sendCursorMove(data);
    }

    handleUserJoin(data) {
        this.updateUsersList(data.users);
    }

    handleUserLeave(data) {
        this.updateUsersList(data.users);
        this.drawingManager.removeRemoteCursor(data.userId);
    }

    updateUsersList(users) {
        const usersList = document.getElementById('usersList');
        usersList.innerHTML = '';
        
        users.forEach(user => {
            const li = document.createElement('li');
            li.className = 'user-item';
            li.style.borderLeftColor = user.color;
            
            const colorDiv = document.createElement('div');
            colorDiv.className = 'user-color';
            colorDiv.style.backgroundColor = user.color;
            
            const nameSpan = document.createElement('span');
            nameSpan.className = 'user-name';
            nameSpan.textContent = user.name;
            
            li.appendChild(colorDiv);
            li.appendChild(nameSpan);
            usersList.appendChild(li);
        });
    }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.app = new App();
});

