# Collaborative Code Editor

A real-time collaborative code editor built with Angular, Node.js, and Socket.io. Features live code synchronization, presence awareness, and code attribution.

## Features

-   **Real-time Collaboration**: Code changes are synced instantly across all connected clients.
-   **Monaco Editor Integration**: Uses the powerful Monaco Editor (VS Code's core) for a premium editing experience.
-   **Syntax Highlighting**: Full JavaScript syntax highlighting, validation, and IntelliSense.
-   **Presence Awareness**:
    -   See who is currently active in the session.
    -   Real-time typing indicators show when others are working.
-   **Code Attribution (Blame Mode)**:
    -   Inspect who wrote specific lines of code.
    -   Toggle "Show Blame" to see line authors.
    -   Click on code or use arrow keys to see attribution details.
-   **Notifications**: Toast notifications for user events (join/left) and system messages.

## Tech Stack

-   **Frontend**: Angular 19, Monaco Editor, Socket.io Client
-   **Backend**: Node.js, Express, Socket.io

## Prerequisites

-   Node.js (v18+ recommended)
-   npm (Node Package Manager)
-   Angular CLI (`npm install -g @angular/cli`)

## Installation & Setup

### 1. Backend Setup

The backend handles the websocket connections and collaborative state.

```bash
cd backend
npm install
npm start
```

The server will start on port `3000` (or configured port).

### 2. Frontend Setup

The frontend is the Angular application serving the editor UI.

```bash
cd frontend
npm install
ng serve
```

Access the application at `http://localhost:4200` (or the port shown in your terminal, e.g., `4312`).

## Usage

1.  Open the application in multiple browser tabs or windows.
2.  Enter a username when prompted (if applicable) or start editing.
3.  Type code in one window and watch it appear in the others.
4.  Click "Show Blame" in the top right to see who wrote which part of the code.

## Troubleshooting

-   **"Could not create web worker"**: If you see this error in the console, ensure you are running the latest version of the code where `MonacoEnvironment` is correctly configured in `main.ts` to use ES module workers.
-   **Connection Issues**: Ensure the backend server is running and reachable.
