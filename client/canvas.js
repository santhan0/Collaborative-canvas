// Canvas drawing logic and state management
class DrawingManager {
    constructor(drawingCanvas, cursorCanvas, options) {
        this.drawingCanvas = drawingCanvas;
        this.cursorCanvas = cursorCanvas;
        this.drawingCtx = drawingCanvas.getContext('2d');
        this.cursorCtx = cursorCanvas.getContext('2d');
        
        this.userName = options.userName;
        this.userColor = options.userColor;
        this.onDraw = options.onDraw;
        this.onCursorMove = options.onCursorMove;

        // Drawing state
        this.isDrawing = false;
        this.currentPath = null;
        this.tool = 'brush';
        this.color = '#000000';
        this.strokeWidth = 5;

        // Operation history for undo/redo
        this.operationHistory = [];
        this.historyIndex = -1;
        this.maxHistorySize = 100;

        // Remote cursors
        this.remoteCursors = new Map();

        // Initialize canvas
        this.setupCanvas();
    }

    setupCanvas() {
        // Set line properties
        this.drawingCtx.lineCap = 'round';
        this.drawingCtx.lineJoin = 'round';
        
        // Setup event listeners
        this.drawingCanvas.addEventListener('mousedown', (e) => this.startDrawing(e));
        this.drawingCanvas.addEventListener('mousemove', (e) => this.draw(e));
        this.drawingCanvas.addEventListener('mouseup', () => this.stopDrawing());
        this.drawingCanvas.addEventListener('mouseleave', () => this.stopDrawing());
        
        // Touch events for mobile
        this.drawingCanvas.addEventListener('touchstart', (e) => {
            e.preventDefault();
            const touch = e.touches[0];
            const mouseEvent = new MouseEvent('mousedown', {
                clientX: touch.clientX,
                clientY: touch.clientY
            });
            this.drawingCanvas.dispatchEvent(mouseEvent);
        });
        
        this.drawingCanvas.addEventListener('touchmove', (e) => {
            e.preventDefault();
            const touch = e.touches[0];
            const mouseEvent = new MouseEvent('mousemove', {
                clientX: touch.clientX,
                clientY: touch.clientY
            });
            this.drawingCanvas.dispatchEvent(mouseEvent);
        });
        
        this.drawingCanvas.addEventListener('touchend', (e) => {
            e.preventDefault();
            const mouseEvent = new MouseEvent('mouseup', {});
            this.drawingCanvas.dispatchEvent(mouseEvent);
        });

        // Cursor tracking
        this.drawingCanvas.addEventListener('mousemove', (e) => {
            const rect = this.drawingCanvas.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            this.onCursorMove({ x, y });
        });
    }

    getCanvasCoordinates(e) {
        const rect = this.drawingCanvas.getBoundingClientRect();
        // Don't multiply by DPR - context is already scaled in resizeCanvas
        return {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top
        };
    }

    startDrawing(e) {
        this.isDrawing = true;
        const coords = this.getCanvasCoordinates(e);
        
        this.currentPath = {
            id: this.generatePathId(),
            tool: this.tool,
            color: this.color,
            strokeWidth: this.strokeWidth,
            points: [coords],
            timestamp: Date.now()
        };

        this.drawingCtx.beginPath();
        this.drawingCtx.moveTo(coords.x, coords.y);
    }

    draw(e) {
        if (!this.isDrawing) return;

        const coords = this.getCanvasCoordinates(e);
        this.currentPath.points.push(coords);

        // Draw locally
        this.drawPoint(coords);

        // Throttle network updates (send every 3rd point for smoothness)
        if (this.currentPath.points.length % 3 === 0) {
            this.onDraw({
                pathId: this.currentPath.id,
                tool: this.currentPath.tool,
                color: this.currentPath.color,
                strokeWidth: this.currentPath.strokeWidth,
                points: this.currentPath.points.slice(-3), // Send last 3 points
                isComplete: false
            });
        }
    }

    drawPoint(coords) {
        const ctx = this.drawingCtx;
        
        // Set drawing properties
        if (this.tool === 'eraser') {
            ctx.globalCompositeOperation = 'destination-out';
            ctx.strokeStyle = 'rgba(0,0,0,1)';
        } else {
            ctx.globalCompositeOperation = 'source-over';
            ctx.strokeStyle = this.color;
        }

        ctx.lineWidth = this.strokeWidth;
        
        // Continue the path
        ctx.lineTo(coords.x, coords.y);
        ctx.stroke();
    }

    stopDrawing() {
        if (!this.isDrawing) return;
        
        this.isDrawing = false;

        if (this.currentPath && this.currentPath.points.length > 0) {
            // Send complete path
            this.onDraw({
                pathId: this.currentPath.id,
                tool: this.currentPath.tool,
                color: this.currentPath.color,
                strokeWidth: this.currentPath.strokeWidth,
                points: this.currentPath.points,
                isComplete: true
            });

            // Add to history
            this.addToHistory({
                type: 'draw',
                pathId: this.currentPath.id,
                tool: this.currentPath.tool,
                color: this.currentPath.color,
                strokeWidth: this.currentPath.strokeWidth,
                points: [...this.currentPath.points]
            });
        }

        this.currentPath = null;
    }

    applyRemoteDraw(data) {
        const ctx = this.drawingCtx;
        const savedComposite = ctx.globalCompositeOperation;
        const savedStrokeStyle = ctx.strokeStyle;
        const savedLineWidth = ctx.lineWidth;

        if (data.tool === 'eraser') {
            ctx.globalCompositeOperation = 'destination-out';
            ctx.strokeStyle = 'rgba(0,0,0,1)';
        } else {
            ctx.globalCompositeOperation = 'source-over';
            ctx.strokeStyle = data.color;
        }

        ctx.lineWidth = data.strokeWidth;
        ctx.beginPath();

        if (data.points.length > 0) {
            ctx.moveTo(data.points[0].x, data.points[0].y);
            for (let i = 1; i < data.points.length; i++) {
                ctx.lineTo(data.points[i].x, data.points[i].y);
            }
            ctx.stroke();
        }

        // Restore context
        ctx.globalCompositeOperation = savedComposite;
        ctx.strokeStyle = savedStrokeStyle;
        ctx.lineWidth = savedLineWidth;

        // Add to history if complete
        if (data.isComplete) {
            this.addToHistory({
                type: 'draw',
                pathId: data.pathId,
                tool: data.tool,
                color: data.color,
                strokeWidth: data.strokeWidth,
                points: [...data.points],
                isRemote: true
            });
        }
    }

    updateRemoteCursor(data) {
        if (data.userId === this.userName) return; // Don't show own cursor

        if (!this.remoteCursors.has(data.userId)) {
            // Create cursor indicator
            const indicator = document.createElement('div');
            indicator.className = 'cursor-indicator';
            indicator.style.borderColor = data.userColor;
            indicator.style.backgroundColor = data.userColor + '40';
            indicator.textContent = data.userName.charAt(0).toUpperCase();
            indicator.style.color = 'white';
            indicator.style.fontSize = '10px';
            indicator.style.display = 'flex';
            indicator.style.alignItems = 'center';
            indicator.style.justifyContent = 'center';
            indicator.style.fontWeight = 'bold';
            
            document.body.appendChild(indicator);
            this.remoteCursors.set(data.userId, indicator);
        }

        const indicator = this.remoteCursors.get(data.userId);
        const rect = this.drawingCanvas.getBoundingClientRect();
        indicator.style.left = (rect.left + data.x) + 'px';
        indicator.style.top = (rect.top + data.y) + 'px';
    }

    removeRemoteCursor(userId) {
        const indicator = this.remoteCursors.get(userId);
        if (indicator) {
            indicator.remove();
            this.remoteCursors.delete(userId);
        }
    }

    addToHistory(operation) {
        // Remove any operations after current index (when undoing then drawing)
        this.operationHistory = this.operationHistory.slice(0, this.historyIndex + 1);
        
        this.operationHistory.push(operation);
        this.historyIndex++;

        // Limit history size
        if (this.operationHistory.length > this.maxHistorySize) {
            this.operationHistory.shift();
            this.historyIndex--;
        }
    }

    applyUndo(data) {
        // Find and remove the operation from history
        const index = this.operationHistory.findIndex(op => op.pathId === data.pathId);
        if (index !== -1) {
            this.operationHistory.splice(index, 1);
            this.historyIndex = Math.min(this.historyIndex, this.operationHistory.length - 1);
        }

        // Redraw entire canvas
        this.redrawCanvas();
    }

    applyRedo(data) {
        // Re-add the operation to history
        this.addToHistory(data.operation);
        this.redrawCanvas();
    }

    redrawCanvas() {
        // Clear canvas
        this.drawingCtx.clearRect(0, 0, this.drawingCanvas.width, this.drawingCanvas.height);

        // Redraw all operations in history
        this.operationHistory.forEach(operation => {
            if (operation.type === 'draw') {
                const ctx = this.drawingCtx;
                const savedComposite = ctx.globalCompositeOperation;
                const savedStrokeStyle = ctx.strokeStyle;
                const savedLineWidth = ctx.lineWidth;

                if (operation.tool === 'eraser') {
                    ctx.globalCompositeOperation = 'destination-out';
                    ctx.strokeStyle = 'rgba(0,0,0,1)';
                } else {
                    ctx.globalCompositeOperation = 'source-over';
                    ctx.strokeStyle = operation.color;
                }

                ctx.lineWidth = operation.strokeWidth;
                ctx.beginPath();

                if (operation.points.length > 0) {
                    ctx.moveTo(operation.points[0].x, operation.points[0].y);
                    for (let i = 1; i < operation.points.length; i++) {
                        ctx.lineTo(operation.points[i].x, operation.points[i].y);
                    }
                    ctx.stroke();
                }

                ctx.globalCompositeOperation = savedComposite;
                ctx.strokeStyle = savedStrokeStyle;
                ctx.lineWidth = savedLineWidth;
            }
        });
    }

    clearCanvas() {
        this.drawingCtx.clearRect(0, 0, this.drawingCanvas.width, this.drawingCanvas.height);
        this.operationHistory = [];
        this.historyIndex = -1;
    }

    syncState(state) {
        // Clear current state
        this.clearCanvas();
        
        // Restore operations
        state.operations.forEach(op => {
            this.operationHistory.push(op);
            this.historyIndex++;
        });

        // Redraw
        this.redrawCanvas();
    }

    setTool(tool) {
        this.tool = tool;
    }

    setColor(color) {
        this.color = color;
    }

    setStrokeWidth(width) {
        this.strokeWidth = width;
    }

    generatePathId() {
        return `${this.userName}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    }
}

