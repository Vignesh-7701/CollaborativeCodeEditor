import { Injectable } from '@angular/core';
import { io, Socket } from 'socket.io-client';
import { Observable, BehaviorSubject } from 'rxjs';

@Injectable({
    providedIn: 'root'
})
export class SocketService {
    private socket: Socket;
    public codeSubject = new BehaviorSubject<string>('// Start coding...');
    public code$ = this.codeSubject.asObservable();

    public languageSubject = new BehaviorSubject<string>('javascript');
    public language$ = this.languageSubject.asObservable();

    public activeUsersSubject = new BehaviorSubject<any[]>([]);
    public activeUsers$ = this.activeUsersSubject.asObservable();

    public lineAuthorsSubject = new BehaviorSubject<string[]>(['System']);
    public lineAuthors$ = this.lineAuthorsSubject.asObservable();

    currentUser: string = '';
    currentAccessCode: string = '';

    constructor() {
        this.socket = io('http://localhost:3000');

        this.socket.on('connect', () => {
            console.log('Socket connected/reconnected');
            if (this.currentUser && this.currentAccessCode) {
                console.log('Auto-rejoining room...');
                this.joinRoom(this.currentUser, this.currentAccessCode);
            }
        });

        this.socket.on('join-success', (data: { code: string, lineAuthors: string[] }) => {
            // Handle both old string format (if any) and new object format
            if (typeof data === 'string') {
                this.codeSubject.next(data);
            } else {
                this.codeSubject.next(data.code);
                if (data.lineAuthors) {
                    this.lineAuthorsSubject.next(data.lineAuthors);
                }
            }
        });

        this.socket.on('code-update', (data: { code: string, authors: string[] } | string) => {
            if (typeof data === 'string') {
                this.codeSubject.next(data);
            } else {
                this.codeSubject.next(data.code);
                if (data.authors) {
                    this.lineAuthorsSubject.next(data.authors);
                }
            }
        });

        this.socket.on('language-update', (lang: string) => {
            this.languageSubject.next(lang);
        });

        this.socket.on('room-users', (users: any[]) => {
            this.activeUsersSubject.next(users);
        });
    }

    setLanguage(lang: string) {
        this.requestLanguageChange(lang);
    }

    requestLanguageChange(lang: string) {
        console.log('SocketService: Requesting language change to', lang);
        this.socket.emit('request-language-change', lang);
    }

    voteLanguageChange(vote: boolean) {
        this.socket.emit('vote-language-change', { vote });
    }

    onLanguageChangeRequest(): Observable<{ requester: string, language: string }> {
        return new Observable(observer => {
            this.socket.on('language-change-request', (data: { requester: string, language: string }) => {
                console.log('SocketService: Received language change request', data);
                observer.next(data);
            });
        });
    }

    onLanguageChangeApproved(): Observable<string> {
        return new Observable(observer => {
            this.socket.on('language-change-approved', (lang: string) => {
                observer.next(lang);
            });
        });
    }

    onLanguageChangeRejected(): Observable<{ language: string, reason: string }> {
        return new Observable(observer => {
            this.socket.on('language-change-rejected', (data: { language: string, reason: string }) => {
                observer.next(data);
            });
        });
    }

    login(name: string) {
        this.currentUser = name;
        this.socket.emit('login', name);
    }

    createRoom(roomName: string) {
        this.socket.emit('create-room', roomName);
    }

    getRooms() {
        this.socket.emit('get-rooms');
    }

    joinRoom(name: string, accessCode: string) {
        this.currentUser = name;
        this.currentAccessCode = accessCode;
        this.socket.emit('join-room', { name, accessCode });
    }

    sendMessage(code: string, authors: string[]) {
        this.socket.emit('code-change', { code, authors });
    }

    onLoginSuccess(): Observable<void> {
        return new Observable(observer => {
            this.socket.on('login-success', () => {
                observer.next();
            });
        });
    }

    onRoomCreated(): Observable<string> {
        return new Observable(observer => {
            this.socket.on('room-created', (roomId: string) => {
                observer.next(roomId);
            });
        });
    }

    onRoomList(): Observable<any[]> {
        return new Observable(observer => {
            this.socket.on('room-list', (rooms: any[]) => {
                observer.next(rooms);
            });
        });
    }

    onRoomListUpdate(): Observable<void> {
        return new Observable(observer => {
            this.socket.on('room-list-update', () => {
                observer.next();
            });
        });
    }

    onJoinSuccess(): Observable<string> {
        return new Observable(observer => {
            this.socket.on('join-success', (data: any) => {
                observer.next(typeof data === 'string' ? data : data.code);
            });
        });
    }

    onUserJoined(): Observable<string> {
        return new Observable(observer => {
            this.socket.on('user-joined', (name: string) => {
                observer.next(name);
            });
        });
    }

    onUserLeft(): Observable<string> {
        return new Observable(observer => {
            this.socket.on('user-left', (name: string) => {
                observer.next(name);
            });
        });
    }

    onError(): Observable<string> {
        return new Observable(observer => {
            this.socket.on('error', (message: string) => {
                observer.next(message);
            });
        });
    }

    onRoomUsers(): Observable<any[]> {
        return new Observable(observer => {
            this.socket.on('room-users', (users: any[]) => {
                observer.next(users);
            });
        });
    }

    onMessage(): Observable<string> {
        return new Observable(observer => {
            this.socket.on('code-update', (data: any) => {
                observer.next(typeof data === 'string' ? data : data.code);
            });
        });
    }

    sendTyping(isTyping: boolean) {
        if (isTyping) {
            this.socket.emit('typing-start');
        } else {
            this.socket.emit('typing-end');
        }
    }

    onTypingStart(): Observable<string> {
        return new Observable(observer => {
            this.socket.on('typing-start', (username: string) => {
                observer.next(username);
            });
        });
    }

    onTypingEnd(): Observable<string> {
        return new Observable(observer => {
            this.socket.on('typing-end', (username: string) => {
                observer.next(username);
            });
        });
    }

    disconnect() {
        if (this.socket) {
            this.socket.disconnect();
        }
    }

    connect() {
        if (this.socket && this.socket.disconnected) {
            this.socket.connect();
        }
    }
}
