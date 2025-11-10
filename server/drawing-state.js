// Canvas state management for undo/redo
class DrawingState {
    constructor() {
        this.operations = [];
        this.redoStack = [];
        this.maxHistorySize = 100;
    }

    addOperation(operation) {
        this.operations.push(operation);
        
        // Clear redo stack when new operation is added
        this.redoStack = [];
        
        // Limit history size
        if (this.operations.length > this.maxHistorySize) {
            this.operations.shift();
        }
    }

    removeOperation(pathId) {
        const index = this.operations.findIndex(op => op.pathId === pathId);
        if (index !== -1) {
            const operation = this.operations.splice(index, 1)[0];
            this.redoStack.push(operation);
            return operation;
        }
        return null;
    }

    getLastOperation() {
        return this.operations.length > 0 
            ? this.operations[this.operations.length - 1] 
            : null;
    }

    getRedoOperation() {
        return this.redoStack.length > 0 
            ? this.redoStack.pop() 
            : null;
    }

    getState() {
        return {
            operations: [...this.operations]
        };
    }

    clear() {
        this.operations = [];
        this.redoStack = [];
    }
}

module.exports = DrawingState;

