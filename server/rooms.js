// Room and user management
class RoomManager {
    constructor() {
        this.rooms = new Map();
    }

    addUser(roomId, user) {
        if (!this.rooms.has(roomId)) {
            this.rooms.set(roomId, new Map());
        }
        
        const room = this.rooms.get(roomId);
        room.set(user.id, user);
    }

    removeUser(roomId, userId) {
        const room = this.rooms.get(roomId);
        if (room) {
            room.delete(userId);
            
            if (room.size === 0) {
                this.rooms.delete(roomId);
            }
        }
    }

    getUsers(roomId) {
        const room = this.rooms.get(roomId);
        if (!room) return [];
        
        return Array.from(room.values()).map(user => ({
            id: user.id,
            name: user.name,
            color: user.color
        }));
    }

    getUser(roomId, userId) {
        const room = this.rooms.get(roomId);
        if (!room) return null;
        return room.get(userId) || null;
    }
}

module.exports = RoomManager;

