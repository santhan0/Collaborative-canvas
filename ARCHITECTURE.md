# Architecture Documentation

## System Overview

The Collaborative Canvas application is a real-time multi-user drawing system built with Node.js and WebSockets. It enables multiple users to draw simultaneously on a shared canvas with live synchronization.

## Data Flow Diagram

```
┌─────────────┐         ┌──────────────┐         ┌─────────────┐
│   Client 1  │────────▶│              │◀────────│   Client 2  │
│  (Browser)  │  WebSocket│   Server    │  WebSocket│  (Browser)  │
└─────────────┘         │  (Node.js)   │         └─────────────┘
                        │              │
                        │  ┌────────┐  │
                        │  │ Room   │  │
                        │  │Manager │  │
                        │  └────────┘  │
                        │  ┌────────┐  │
                        │  │Drawing │  │
                        │  │ State  │  │
                        │  └────────┘  │
                        └──────────────┘
```

### Drawing Event Flow

1. **User Draws** → `DrawingManager.draw()` captures mouse/touch events
2. **Local Rendering** → Canvas is updated immediately (client-side prediction)
3. **Network Send** → `WebSocketManager.sendDraw()` sends to server
4. **Server Broadcast** → Server receives and broadcasts to all other clients
5. **Remote Rendering** → Other clients receive and render via `applyRemoteDraw()`

## WebSocket Protocol

### Client → Server Messages

#### `join`
```javascript
{
  name: string,    // User's display name
  color: string    // User's assigned color (hex)
}
```

#### `draw`
```javascript
{
  pathId: string,      // Unique identifier for this drawing path
  tool: 'brush' | 'eraser',
  color: string,       // Hex color code
  strokeWidth: number,
  points: Array<{x: number, y: number}>,
  isComplete: boolean, // true when user finishes drawing
  userId: string,      // Sender's user ID
  userColor: string    // Sender's color
}
```

#### `cursorMove`
```javascript
{
  x: number,
  y: number,
  userId: string,
  userColor: string
}
```

#### `undo`
```javascript
{
  userId: string
}
```

#### `redo`
```javascript
{
  userId: string
}
```

#### `clear`
```javascript
{
  userId: string
}
```

### Server → Client Messages

#### `stateSync`
Sent to newly joined users to sync canvas state:
```javascript
{
  operations: Array<Operation>
}
```

#### `draw`
Broadcasted drawing event:
```javascript
{
  pathId: string,
  tool: string,
  color: string,
  strokeWidth: number,
  points: Array<{x: number, y: number}>,
  isComplete: boolean,
  userId: string,
  userColor: string
}
```

#### `cursorMove`
Broadcasted cursor position:
```javascript
{
  x: number,
  y: number,
  userId: string,
  userColor: string
}
```

#### `userJoined`
```javascript
{
  user: {id, name, color},
  users: Array<{id, name, color}>
}
```

#### `userLeft`
```javascript
{
  userId: string,
  users: Array<{id, name, color}>
}
```

#### `undo` / `redo` / `clear`
Broadcasted operation events.

## Undo/Redo Strategy

### Challenge
Global undo/redo is complex because:
- Multiple users can draw simultaneously
- Operations must be reversible across all clients
- State must remain consistent

### Solution

#### Operation History Structure
```javascript
{
  type: 'draw',
  pathId: string,        // Unique identifier
  tool: string,
  color: string,
  strokeWidth: number,
  points: Array<Point>,
  timestamp: number,
  isRemote: boolean      // Whether from another user
}
```

#### Undo Process
1. User clicks undo → Client sends `undo` request
2. Server finds last operation in global history
3. Server removes operation from state
4. Server broadcasts `undo` with `pathId` to all clients
5. All clients:
   - Find operation in their local history by `pathId`
   - Remove it from history
   - Redraw entire canvas from remaining operations

#### Redo Process
1. User clicks redo → Client sends `redo` request
2. Server retrieves from redo stack
3. Server adds back to state
4. Server broadcasts `redo` with full operation data
5. All clients:
   - Add operation back to history
   - Redraw entire canvas

#### Why Full Redraw?
- Ensures consistency across all clients
- Handles overlapping operations correctly
- Simpler than trying to selectively erase paths

### Conflict Resolution

When multiple users draw simultaneously:

1. **Path Identification**: Each path has unique `pathId` (userId + timestamp + random)
2. **Point Batching**: Drawing points are sent in batches (every 3rd point) to reduce network traffic
3. **Completion Flag**: `isComplete` flag ensures final path state is synchronized
4. **Canvas Layering**: All operations are rendered in order, so last-drawn appears on top
5. **No Locking**: Users can draw anywhere, anytime - conflicts are resolved by rendering order

## Performance Decisions

### 1. Point Throttling
**Decision**: Send every 3rd point during drawing, full path on completion
**Reason**: Reduces network traffic while maintaining smooth drawing experience
**Trade-off**: Slight delay in remote rendering, but acceptable for real-time feel

### 2. Client-Side Prediction
**Decision**: Render locally immediately, then sync via network
**Reason**: Provides instant feedback, feels responsive
**Trade-off**: Potential for temporary inconsistencies (rare)

### 3. Full Canvas Redraw for Undo/Redo
**Decision**: Redraw entire canvas instead of selective erasure
**Reason**: Simpler, more reliable, ensures consistency
**Trade-off**: Slightly more CPU usage, but modern browsers handle this well

### 4. Operation History Limit
**Decision**: Limit to 100 operations
**Reason**: Prevents memory bloat, maintains performance
**Trade-off**: Very long drawing sessions may lose early history

### 5. Single Room Architecture
**Decision**: One shared canvas for all users
**Reason**: Simpler implementation, meets core requirements
**Trade-off**: Can't support multiple separate canvases (future enhancement)

## Canvas Optimization Techniques

### 1. High DPI Support
```javascript
const dpr = window.devicePixelRatio || 1;
canvas.width = rect.width * dpr;
canvas.height = rect.height * dpr;
ctx.scale(dpr, dpr);
```
Ensures crisp rendering on retina displays.

### 2. Path Optimization
- Use `lineCap: 'round'` and `lineJoin: 'round'` for smooth strokes
- Batch points to reduce draw calls
- Use `beginPath()` and `moveTo()` efficiently

### 3. Layer Management
- Separate canvas for drawing (`drawingCanvas`) and cursors (`cursorCanvas`)
- Cursor canvas has `pointer-events: none` to avoid interference
- Efficient clearing and redrawing strategies

### 4. Event Handling
- Throttle mouse move events (implicit via point batching)
- Use touch events for mobile support
- Proper cleanup on mouse leave

## State Management

### Server State
- **RoomManager**: Tracks users per room
- **DrawingState**: Maintains global operation history
- **Redo Stack**: Temporary storage for undone operations

### Client State
- **Local History**: Mirror of server state for undo/redo
- **Remote Cursors**: Map of other users' cursor positions
- **Current Path**: Active drawing path being created

### Synchronization
- New users receive full state on join (`stateSync`)
- All operations broadcasted to maintain consistency
- Undo/redo operations synchronized globally

## Security Considerations

### Current Limitations
- No authentication (anyone can join)
- No rate limiting (could be spammed)
- No input validation (malicious data possible)

### Future Enhancements
- User authentication
- Rate limiting per user
- Input sanitization
- Room passwords
- Admin controls

## Scalability

### Current Architecture
- Single server instance
- In-memory state (lost on restart)
- Suitable for small to medium groups (<50 users)

### Scaling Options
1. **Redis**: Store state in Redis for multi-server support
2. **Database**: Persist canvas state for recovery
3. **Load Balancing**: Multiple server instances with sticky sessions
4. **CDN**: Serve static files via CDN
5. **WebSocket Scaling**: Use Socket.io Redis adapter

## Testing Strategy

### Manual Testing
1. Open multiple browser tabs
2. Draw simultaneously from different tabs
3. Test undo/redo from different users
4. Test user join/leave scenarios
5. Test network disconnection/reconnection

### Edge Cases Handled
- Rapid clicking (throttled)
- Drawing off-canvas (handled by bounds)
- Multiple undo/redo (stack management)
- User disconnection (cleanup)
- Empty operations (validation)

## Future Enhancements

1. **Multiple Rooms**: Support for separate canvases
2. **Persistence**: Save canvas state to database
3. **Export/Import**: Download canvas as image
4. **More Tools**: Shapes, text, layers
5. **Authentication**: User accounts and permissions
6. **Mobile Optimization**: Better touch handling
7. **Performance**: WebGL rendering for large canvases
8. **Collaboration Features**: Chat, annotations, comments

