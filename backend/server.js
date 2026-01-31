const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

const ACCESS_CODE = 'COLLAB2024';
const MAIN_ROOM = 'main-room';

// Store current code state
let currentCode = '// Start coding...';
let currentLanguage = 'javascript';
let lineAuthors = ['System'];

// Store connected users
const users = new Map();

function getRoomUsers() {
    return Array.from(users.values());
}

// Voting State
let pendingLanguageRequest = null;

io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    // Handle join with access code
    socket.on('join-room', ({ name, accessCode }) => {
        if (accessCode !== ACCESS_CODE) {
            socket.emit('error', 'Invalid access code');
            return;
        }

        // Store user info
        users.set(socket.id, { name });

        // Join the main room
        socket.join(MAIN_ROOM);
        console.log(`User ${name} (${socket.id}) joined main room`);

        // Send success and current state
        socket.emit('join-success', { code: currentCode, lineAuthors });
        socket.emit('language-update', currentLanguage);

        // Notify others
        io.to(MAIN_ROOM).emit('user-joined', name);
        io.to(MAIN_ROOM).emit('room-users', getRoomUsers());
    });

    // Handle code changes
    socket.on('code-change', ({ code, authors }) => {
        currentCode = code; // Persist code
        if (authors) {
            lineAuthors = authors; // Persist authors
        }
        socket.to(MAIN_ROOM).emit('code-update', { code, authors });
    });

    socket.on('request-language-change', (lang) => {
        console.log(`[Server] Language change request from ${socket.id} (${users.get(socket.id)?.name}) for ${lang}`);
        if (pendingLanguageRequest) {
            console.log('[Server] Request blocked: pending request exists');
            socket.emit('error', 'A language change request is already in progress.');
            return;
        }

        const requesterName = users.get(socket.id).name;
        pendingLanguageRequest = {
            requesterId: socket.id,
            requesterName: requesterName,
            targetLanguage: lang,
            votes: new Map()
        };

        // Auto-vote yes for requester
        pendingLanguageRequest.votes.set(socket.id, true);

        // Notify others
        console.log('[Server] Broadcasting request to others in', MAIN_ROOM);
        socket.to(MAIN_ROOM).emit('language-change-request', {
            requester: requesterName,
            language: lang
        });

        // Set timeout to clear request if not resolved in 30 seconds
        setTimeout(() => {
            if (pendingLanguageRequest && pendingLanguageRequest.requesterId === socket.id) {
                console.log('[Server] Request timed out.');
                io.to(MAIN_ROOM).emit('language-change-rejected', {
                    language: lang,
                    reason: 'Request timed out.'
                });
                pendingLanguageRequest = null;
            }
        }, 30000);
    });

    socket.on('vote-language-change', ({ vote }) => {
        console.log(`[Server] Vote from ${socket.id}: ${vote}`);
        if (!pendingLanguageRequest) {
            console.log('[Server] Vote ignored: no pending request');
            return;
        }

        pendingLanguageRequest.votes.set(socket.id, vote);

        if (!vote) {
            console.log('[Server] Vote rejected. Cancelling request.');
            // Immediate rejection
            io.to(MAIN_ROOM).emit('language-change-rejected', {
                language: pendingLanguageRequest.targetLanguage,
                reason: 'A user rejected the change.'
            });
            pendingLanguageRequest = null;
            return;
        }

        // Check if all accepted
        console.log(`[Server] Votes: ${pendingLanguageRequest.votes.size} / ${users.size}`);
        if (pendingLanguageRequest.votes.size === users.size) {
            console.log('[Server] All voted yes. Approving change.');
            // All voted yes (since we handled 'no' above)
            currentLanguage = pendingLanguageRequest.targetLanguage;

            // Clear code on language change
            currentCode = `// Switched to ${currentLanguage}`;
            lineAuthors = ['System']; // Reset authors

            io.to(MAIN_ROOM).emit('language-change-approved', currentLanguage);
            io.to(MAIN_ROOM).emit('language-update', currentLanguage); // Sync state
            io.to(MAIN_ROOM).emit('code-update', { code: currentCode, authors: lineAuthors }); // Clear editor

            pendingLanguageRequest = null;
        }
    });

    // Handle typing events
    socket.on('typing-start', () => {
        const user = users.get(socket.id);
        if (user) {
            socket.to(MAIN_ROOM).emit('typing-start', user.name);
        }
    });

    socket.on('typing-end', () => {
        const user = users.get(socket.id);
        if (user) {
            socket.to(MAIN_ROOM).emit('typing-end', user.name);
        }
    });

    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
        const user = users.get(socket.id);

        if (user) {
            users.delete(socket.id);
            io.to(MAIN_ROOM).emit('user-left', user.name);
            io.to(MAIN_ROOM).emit('room-users', getRoomUsers());
        }

        // Cancel pending request if the requester leaves
        if (pendingLanguageRequest && pendingLanguageRequest.requesterId === socket.id) {
            console.log('[Server] Requester left during voting. Cancelling request.');
            io.to(MAIN_ROOM).emit('language-change-rejected', {
                language: pendingLanguageRequest.targetLanguage,
                reason: 'The requester left the session.'
            });
            pendingLanguageRequest = null;
        }
    });
});


const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server is running on port ${PORT}`);
});
